/**
 * Local development backend proxy server (Node.js)
 * Loads secrets from .env.local (never exposed to browser) and serves /api/*
 * Run with: npm run dev:api
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { handleApiRequest } from "./core/handlers";
import type { BackendEnv } from "./core/security";

function loadEnvFile(filePath: string): void {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const rootDir = path.resolve(__dirname, "..");
loadEnvFile(path.join(rootDir, ".env.local"));
loadEnvFile(path.join(rootDir, ".env"));

const PORT = Number(process.env.API_PORT || 8787);
const HOST = process.env.API_HOST || "127.0.0.1";

function getBackendEnv(): BackendEnv {
  return {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    MISTRAL_API_KEY: process.env.MISTRAL_API_KEY,
    APP_ACCESS_KEY: process.env.APP_ACCESS_KEY,
    ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
    LOKI_URL: process.env.LOKI_URL,
    LOKI_USER: process.env.LOKI_USER,
    LOKI_PASSWORD: process.env.LOKI_PASSWORD,
    LOKI_TOKEN: process.env.LOKI_TOKEN,
    LOKI_BEARER_TOKEN: process.env.LOKI_BEARER_TOKEN,
    LOKI_TENANT_ID: process.env.LOKI_TENANT_ID,
  };
}

const server = http.createServer(async (req, res) => {
  try {
    const url = `http://${HOST}:${PORT}${req.url || "/"}`;
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === "string") headers.set(k, v);
      else if (Array.isArray(v)) headers.set(k, v.join(", "));
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const hardLimit = 13 * 1024 * 1024;
    for await (const chunk of req) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > hardLimit) {
        res.writeHead(413, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Request payload too large." }));
        return;
      }
      chunks.push(buf);
    }

    const method = req.method || "GET";
    const body =
      method !== "GET" && method !== "HEAD" && chunks.length > 0
        ? Buffer.concat(chunks)
        : undefined;

    const webRequest = new Request(url, { method, headers, body });
    const webResponse = await handleApiRequest(webRequest, getBackendEnv(), {
      clientIp: req.socket.remoteAddress || "127.0.0.1",
    });

    const outHeaders: Record<string, string> = {};
    webResponse.headers.forEach((value, key) => {
      outHeaders[key] = value;
    });
    res.writeHead(webResponse.status, outHeaders);
    const buf = Buffer.from(await webResponse.arrayBuffer());
    res.end(buf);
  } catch (err) {
    console.error("[Local API Proxy] Unhandled error:", err instanceof Error ? err.message : "unknown");
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Internal server error." }));
  }
});

server.listen(PORT, HOST, () => {
  const env = getBackendEnv();
  console.log(`[Kat's Studio API] Secure backend proxy listening on http://${HOST}:${PORT}`);
  console.log(
    `[Kat's Studio API] Configured secrets: Gemini=${Boolean(env.GEMINI_API_KEY)}, Groq=${Boolean(env.GROQ_API_KEY)}, AccessPIN=${Boolean(env.APP_ACCESS_KEY)}`
  );
});
