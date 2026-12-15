import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { handleApiRequest } from "../backend/core/handlers";
import {
  SlidingWindowRateLimiter,
  constantTimeEqual,
  redactSecrets,
  type BackendEnv,
} from "../backend/core/security";

const VALID_TINY_BASE64 = Buffer.from("fake-jpeg-bytes-for-unit-test").toString("base64");

function makeEnv(overrides: Partial<BackendEnv> = {}): BackendEnv {
  return {
    GEMINI_API_KEY: "AIzaSyTestSecretKey1234567890abcdef",
    GROQ_API_KEY: "gsk_TestSecretKey1234567890abcdef",
    ...overrides,
  };
}

test("Backend blocks disallowed CORS origins with 403 and allows configured origins", async () => {
  const env = makeEnv();

  const blocked = await handleApiRequest(
    new Request("https://api.example.com/api/health", {
      method: "GET",
      headers: { Origin: "https://evil-attacker.example" },
    }),
    env
  );
  assert.strictEqual(blocked.status, 403);
  assert.strictEqual(blocked.headers.get("access-control-allow-origin"), null);

  const allowed = await handleApiRequest(
    new Request("https://api.example.com/api/health", {
      method: "GET",
      headers: { Origin: "https://cuetolanderjohn-maker.github.io" },
    }),
    env
  );
  assert.strictEqual(allowed.status, 200);
  assert.strictEqual(
    allowed.headers.get("access-control-allow-origin"),
    "https://cuetolanderjohn-maker.github.io"
  );
  assert.strictEqual(allowed.headers.get("x-frame-options"), "DENY");
  assert.strictEqual(allowed.headers.get("x-content-type-options"), "nosniff");

  const body = (await allowed.json()) as {
    status: string;
    configuredProviders: { gemini: boolean; groq: boolean };
  };
  assert.strictEqual(body.status, "ok");
  assert.strictEqual(body.configuredProviders.gemini, true);
  assert.strictEqual(body.configuredProviders.groq, true);
  assert.strictEqual(JSON.stringify(body).includes("AIzaSy"), false);
  assert.strictEqual(JSON.stringify(body).includes("gsk_"), false);
});

test("Backend enforces optional APP_ACCESS_KEY with constant-time comparison", async () => {
  assert.strictEqual(constantTimeEqual("secret-pin-123", "secret-pin-123"), true);
  assert.strictEqual(constantTimeEqual("secret-pin-123", "secret-pin-124"), false);
  assert.strictEqual(constantTimeEqual("short", "longer-secret"), false);

  const env = makeEnv({ APP_ACCESS_KEY: "kat-2026-pin" });
  const limiter = new SlidingWindowRateLimiter();

  const missingKeyRes = await handleApiRequest(
    new Request("https://api.example.com/api/ai/scene-prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "Describe a bright classroom garden scene." }),
    }),
    env,
    { rateLimiter: limiter, clientIp: "10.0.0.1" }
  );
  assert.strictEqual(missingKeyRes.status, 401);

  const wrongKeyRes = await handleApiRequest(
    new Request("https://api.example.com/api/ai/scene-prompt", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Studio-Key": "wrong-pin",
      },
      body: JSON.stringify({ prompt: "Describe a bright classroom garden scene." }),
    }),
    env,
    { rateLimiter: limiter, clientIp: "10.0.0.1" }
  );
  assert.strictEqual(wrongKeyRes.status, 401);

  const validRes = await handleApiRequest(
    new Request("https://api.example.com/api/ai/scene-prompt", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Studio-Key": "kat-2026-pin",
      },
      body: JSON.stringify({ prompt: "Describe a bright classroom garden scene." }),
    }),
    env,
    {
      rateLimiter: limiter,
      clientIp: "10.0.0.1",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: "Two cheerful Filipino children watering plants." }],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        ),
    }
  );
  assert.strictEqual(validRes.status, 200);
  const json = (await validRes.json()) as { text: string };
  assert.ok(json.text.includes("watering plants"));
});

test("Backend validates inputs, blocks unsupported MIME types, and enforces rate limits", async () => {
  const env = makeEnv();
  const limiter = new SlidingWindowRateLimiter();

  const nonJson = await handleApiRequest(
    new Request("https://api.example.com/api/ai/lesson-plan", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: "hello",
    }),
    env,
    { rateLimiter: limiter, clientIp: "10.0.0.2" }
  );
  assert.strictEqual(nonJson.status, 415);

  const badMime = await handleApiRequest(
    new Request("https://api.example.com/api/ai/lesson-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: "Generate a valid structured lesson plan for Grade 1.",
        images: [{ base64Data: VALID_TINY_BASE64, mimeType: "image/svg+xml" }],
      }),
    }),
    env,
    { rateLimiter: limiter, clientIp: "10.0.0.2" }
  );
  assert.strictEqual(badMime.status, 400);

  const tooManyImages = await handleApiRequest(
    new Request("https://api.example.com/api/ai/lesson-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: "Generate a valid structured lesson plan for Grade 1.",
        images: Array.from({ length: 11 }, () => ({
          base64Data: VALID_TINY_BASE64,
          mimeType: "image/jpeg",
        })),
      }),
    }),
    env,
    { rateLimiter: limiter, clientIp: "10.0.0.2" }
  );
  assert.strictEqual(tooManyImages.status, 400);

  // Trigger rate limit (10 req/min on lesson-plan) using a fresh IP
  const burstLimiter = new SlidingWindowRateLimiter();
  let got429 = false;
  for (let i = 0; i < 12; i++) {
    const res = await handleApiRequest(
      new Request("https://api.example.com/api/ai/lesson-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ systemInstruction: "short" }),
      }),
      env,
      { rateLimiter: burstLimiter, clientIp: "10.0.0.99" }
    );
    if (res.status === 429) {
      got429 = true;
      assert.ok(Number(res.headers.get("retry-after")) >= 1);
      break;
    }
  }
  assert.strictEqual(got429, true);
});

test("Backend proxies Gemini/Groq server-side and redacts secrets from logs and errors", async () => {
  const secretStr =
    "Failed https://generativelanguage.googleapis.com/v1beta?key=AIzaSySecret12345678901234567 and Bearer gsk_SecretGroqToken123456789012";
  const redacted = redactSecrets(secretStr);
  assert.strictEqual(redacted.includes("AIzaSySecret"), false);
  assert.strictEqual(redacted.includes("gsk_SecretGroq"), false);
  assert.ok(redacted.includes("[REDACTED]"));

  const env = makeEnv();
  const limiter = new SlidingWindowRateLimiter();
  let capturedUrl = "";

  const res = await handleApiRequest(
    new Request("https://api.example.com/api/ai/lesson-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction:
          "You are a DepEd MATATAG lesson plan generator. Return structured JSON.",
        userPrompt: "Analyze this page.",
        images: [{ base64Data: VALID_TINY_BASE64, mimeType: "image/jpeg" }],
      }),
    }),
    env,
    {
      rateLimiter: limiter,
      clientIp: "10.0.0.3",
      fetchImpl: async (url) => {
        capturedUrl = String(url);
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      },
    }
  );

  assert.strictEqual(res.status, 200);
  assert.ok(capturedUrl.includes("generativelanguage.googleapis.com"));
  const bodyText = await res.text();
  assert.strictEqual(bodyText.includes("AIzaSyTestSecretKey"), false);
  assert.ok(bodyText.includes('"provider":"gemini"'));
});

test("Frontend source code contains zero hardcoded API keys, Puter script, or mixed content", () => {
  const root = path.resolve(__dirname, "..");
  const filesToScan: string[] = [];

  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) filesToScan.push(full);
    }
  };

  walk(path.join(root, "app"));
  walk(path.join(root, "components"));
  walk(path.join(root, "lib"));
  filesToScan.push(path.join(root, "capacitor.config.ts"));

  const forbiddenPatterns = [
    /_GM_BYTES/,
    /_GQ_BYTES/,
    /getInternalGeminiKey/,
    /getInternalGroqKey/,
    /js\.puter\.com/,
    /generativelanguage\.googleapis\.com/,
    /api\.groq\.com/,
    /allowMixedContent:\s*true/,
    /\bAIza[0-9A-Za-z_\-]{20,}\b/,
    /\bgsk_[0-9A-Za-z_\-]{20,}\b/,
  ];

  for (const file of filesToScan) {
    const text = fs.readFileSync(file, "utf8");
    for (const pattern of forbiddenPatterns) {
      assert.strictEqual(
        pattern.test(text),
        false,
        `Forbidden security pattern ${pattern} found in ${path.relative(root, file)}`
      );
    }
  }
});
