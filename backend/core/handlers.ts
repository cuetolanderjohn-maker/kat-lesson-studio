/**
 * Server-side AI & Telemetry route handlers.
 * All upstream API keys (Gemini, Groq, OpenRouter, Mistral, Loki) live ONLY
 * in backend environment variables and are never sent to the browser or mobile apps.
 */

import {
  type BackendEnv,
  MAX_IMAGES_PER_REQUEST,
  MAX_LESSON_PLAN_BODY_BYTES,
  MAX_SLIDE_BODY_BYTES,
  MAX_TELEMETRY_BODY_BYTES,
  MAX_TEXT_BODY_BYTES,
  SlidingWindowRateLimiter,
  buildSecurityHeaders,
  defaultRateLimiter,
  extractClientIp,
  isOriginAllowed,
  jsonResponse,
  parseJsonBodyWithLimit,
  redactSecrets,
  validateBase64Image,
  verifyAccessKey,
} from "./security";

export const ALLOWED_GEMINI_VISION_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.8-flash",
  "gemini-flash-latest",
  "gemini-3.5-flash",
  "gemini-3.1-pro-preview",
] as const;

export const ALLOWED_GEMINI_TEXT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-flash-latest",
] as const;

export const ALLOWED_GEMINI_IMAGE_MODELS = [
  "gemini-3-pro-image-preview",
  "gemini-2.5-flash-image",
  "gemini-3.1-flash-image-preview",
] as const;

export const ALLOWED_GROQ_VISION_MODELS = [
  "qwen/qwen3.8-27b",
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "meta-llama/llama-4-maverick-17b-128e-instruct",
] as const;

const FREE_CLOUD_MODELS = [
  "nvidia/nemotron-3.5-super-vl:free",
  "dots-studio/dots-3-note-preview:free",
  "openrouter/free",
  "kilo-auto/free",
] as const;

const OPENROUTER_FREE_MODELS = [
  "google/gemma-4-31b-it:free",
  "dots-studio/dots-3-note-preview:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "openrouter/free",
] as const;

const ALLOWED_PROVIDERS = new Set([
  "gemini",
  "groq",
  "openrouter",
  "mistral",
  "free_cloud",
]);

function splitEnvKeys(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[\n,;]+/)
    .map((k) => k.trim())
    .filter((k) => k.length > 5);
}

function getAllEnvSecrets(env: BackendEnv): string[] {
  return [
    ...splitEnvKeys(env.GEMINI_API_KEY),
    ...splitEnvKeys(env.GROQ_API_KEY),
    ...splitEnvKeys(env.OPENROUTER_API_KEY),
    ...splitEnvKeys(env.MISTRAL_API_KEY),
    env.APP_ACCESS_KEY || "",
    env.LOKI_PASSWORD || "",
    env.LOKI_TOKEN || "",
    env.LOKI_BEARER_TOKEN || "",
  ].filter(Boolean);
}

async function callGeminiGenerateContent(
  apiKeys: string[],
  models: readonly string[],
  parts: Array<Record<string, unknown>>,
  generationConfig: Record<string, unknown>,
  timeoutMs: number,
  knownSecrets: string[],
  fetchImpl: typeof fetch
): Promise<Record<string, unknown> | null> {
  for (const apiKey of apiKeys) {
    for (const model of models) {
      try {
        const res = await fetchImpl(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(timeoutMs),
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig,
            }),
          }
        );

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          console.warn(
            `[Backend AI] Gemini model ${model} returned HTTP ${res.status}: ${redactSecrets(errText.slice(0, 160), knownSecrets)}`
          );
          if (errText.includes("API_KEY_INVALID")) {
            break;
          }
          continue;
        }

        const data = (await res.json()) as Record<string, unknown>;
        return data;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(
          `[Backend AI] Gemini model ${model} request error: ${redactSecrets(msg, knownSecrets)}`
        );
      }
    }
  }
  return null;
}

function extractGeminiText(data: Record<string, unknown> | null): string {
  if (!data) return "";
  const candidates = data.candidates as
    | Array<{ content?: { parts?: Array<{ text?: string }> } }>
    | undefined;
  return (candidates?.[0]?.content?.parts || [])
    .map((p) => (typeof p.text === "string" ? p.text : ""))
    .join("")
    .trim();
}

async function callOpenAiCompatibleVisionServer(
  endpointUrl: string,
  apiKey: string | undefined,
  model: string,
  promptText: string,
  images: Array<{ base64: string; mimeType: string }>,
  extraHeaders: Record<string, string>,
  knownSecrets: string[],
  fetchImpl: typeof fetch
): Promise<string | null> {
  const content: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  > = [{ type: "text", text: promptText }];

  for (const img of images) {
    content.push({
      type: "image_url",
      image_url: {
        url: `data:${img.mimeType};base64,${img.base64}`,
      },
    });
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...extraHeaders,
  };
  if (apiKey && apiKey.trim()) {
    headers["Authorization"] = `Bearer ${apiKey.trim()}`;
  }

  const send = async (withJsonFormat: boolean): Promise<Response> => {
    const payload: Record<string, unknown> = {
      model,
      messages: [{ role: "user", content }],
      temperature: 0.2,
      max_tokens: 4096,
    };
    if (withJsonFormat) {
      payload.response_format = { type: "json_object" };
    }
    return fetchImpl(endpointUrl, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify(payload),
    });
  };

  try {
    let res = await send(true);
    if (!res.ok && res.status === 400) {
      const errBody = await res.text().catch(() => "");
      if (errBody.includes("response_format") || errBody.includes("json_object")) {
        res = await send(false);
      } else {
        console.warn(
          `[Backend AI] Provider ${model} HTTP 400: ${redactSecrets(errBody.slice(0, 160), knownSecrets)}`
        );
        return null;
      }
    }

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.warn(
        `[Backend AI] Provider ${model} HTTP ${res.status}: ${redactSecrets(errBody.slice(0, 160), knownSecrets)}`
      );
      return null;
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string; reasoning?: string } }>;
    };
    const msg = data.choices?.[0]?.message;
    let text = typeof msg?.content === "string" ? msg.content.trim() : "";
    if (!text && typeof msg?.reasoning === "string" && msg.reasoning.includes("{")) {
      text = msg.reasoning.trim();
    }
    return text || null;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(
      `[Backend AI] Provider ${model} error: ${redactSecrets(msg, knownSecrets)}`
    );
    return null;
  }
}

interface LessonPlanRequestBody {
  images?: Array<{ base64Data?: unknown; mimeType?: unknown }>;
  systemInstruction?: unknown;
  userPrompt?: unknown;
  preferredProvider?: unknown;
  preferredModel?: unknown;
}

async function handleLessonPlan(
  request: Request,
  env: BackendEnv,
  secHeaders: Record<string, string>,
  fetchImpl: typeof fetch
): Promise<Response> {
  const parsed = await parseJsonBodyWithLimit<LessonPlanRequestBody>(
    request,
    MAX_LESSON_PLAN_BODY_BYTES
  );
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, parsed.status, secHeaders);
  }

  const { images, systemInstruction, userPrompt, preferredProvider, preferredModel } =
    parsed.data;

  if (
    typeof systemInstruction !== "string" ||
    systemInstruction.trim().length < 20 ||
    systemInstruction.length > 40_000
  ) {
    return jsonResponse(
      { error: "Invalid or out-of-range systemInstruction." },
      400,
      secHeaders
    );
  }

  const safeUserPrompt =
    typeof userPrompt === "string" && userPrompt.trim().length > 0
      ? userPrompt.trim().slice(0, 4_000)
      : "Analyze the attached textbook photos and return the complete structured lesson plan JSON.";

  if (!Array.isArray(images) || images.length === 0 || images.length > MAX_IMAGES_PER_REQUEST) {
    return jsonResponse(
      { error: `Between 1 and ${MAX_IMAGES_PER_REQUEST} images are required.` },
      400,
      secHeaders
    );
  }

  const validatedImages: Array<{ base64: string; mimeType: string }> = [];
  for (const img of images) {
    if (!img || typeof img !== "object") {
      return jsonResponse({ error: "Invalid image entry." }, 400, secHeaders);
    }
    const v = validateBase64Image(img.base64Data, img.mimeType);
    if (!v.ok) {
      return jsonResponse({ error: v.error }, 400, secHeaders);
    }
    validatedImages.push({ base64: v.base64, mimeType: v.mimeType });
  }

  const provider =
    typeof preferredProvider === "string" && ALLOWED_PROVIDERS.has(preferredProvider)
      ? preferredProvider
      : "gemini";

  const knownSecrets = getAllEnvSecrets(env);
  const geminiKeys = splitEnvKeys(env.GEMINI_API_KEY);
  const groqKeys = splitEnvKeys(env.GROQ_API_KEY);
  const openRouterKeys = splitEnvKeys(env.OPENROUTER_API_KEY);
  const mistralKeys = splitEnvKeys(env.MISTRAL_API_KEY);

  const combinedTextPrompt = `${systemInstruction.trim()}\n\n${safeUserPrompt}`;

  const tryGemini = async (): Promise<string | null> => {
    if (geminiKeys.length === 0) return null;
    const models: string[] = [];
    if (
      typeof preferredModel === "string" &&
      (ALLOWED_GEMINI_VISION_MODELS as readonly string[]).includes(preferredModel)
    ) {
      models.push(preferredModel);
    }
    for (const m of ALLOWED_GEMINI_VISION_MODELS) {
      if (!models.includes(m)) models.push(m);
    }

    const parts: Array<Record<string, unknown>> = [
      { text: systemInstruction.trim() },
      { text: safeUserPrompt },
      ...validatedImages.map((img) => ({
        inlineData: { data: img.base64, mimeType: img.mimeType },
      })),
    ];

    const data = await callGeminiGenerateContent(
      geminiKeys,
      models,
      parts,
      { responseMimeType: "application/json", temperature: 0.2 },
      25_000,
      knownSecrets,
      fetchImpl
    );
    const text = extractGeminiText(data);
    return text || null;
  };

  const tryGroq = async (): Promise<string | null> => {
    if (groqKeys.length === 0) return null;
    const model =
      typeof preferredModel === "string" &&
      (ALLOWED_GROQ_VISION_MODELS as readonly string[]).includes(preferredModel)
        ? preferredModel
        : ALLOWED_GROQ_VISION_MODELS[0];
    for (const key of groqKeys) {
      const text = await callOpenAiCompatibleVisionServer(
        "https://api.groq.com/openai/v1/chat/completions",
        key,
        model,
        combinedTextPrompt,
        validatedImages,
        {},
        knownSecrets,
        fetchImpl
      );
      if (text) return text;
    }
    return null;
  };

  const tryOpenRouter = async (): Promise<string | null> => {
    if (openRouterKeys.length === 0) return null;
    for (const key of openRouterKeys) {
      for (const model of OPENROUTER_FREE_MODELS) {
        const text = await callOpenAiCompatibleVisionServer(
          "https://openrouter.ai/api/v1/chat/completions",
          key,
          model,
          combinedTextPrompt,
          validatedImages,
          {
            "HTTP-Referer": "https://cuetolanderjohn-maker.github.io/kat-lesson-studio/",
            "X-Title": "Kat's Studio Lesson Plan Maker",
          },
          knownSecrets,
          fetchImpl
        );
        if (text) return text;
      }
    }
    return null;
  };

  const tryMistral = async (): Promise<string | null> => {
    if (mistralKeys.length === 0) return null;
    for (const key of mistralKeys) {
      const text = await callOpenAiCompatibleVisionServer(
        "https://api.mistral.ai/v1/chat/completions",
        key,
        "pixtral-12b-2409",
        combinedTextPrompt,
        validatedImages,
        {},
        knownSecrets,
        fetchImpl
      );
      if (text) return text;
    }
    return null;
  };

  const tryFreeCloud = async (): Promise<string | null> => {
    for (const model of FREE_CLOUD_MODELS) {
      const text = await callOpenAiCompatibleVisionServer(
        "https://api.kilo.ai/api/gateway/chat/completions",
        undefined,
        model,
        combinedTextPrompt,
        validatedImages,
        {},
        knownSecrets,
        fetchImpl
      );
      if (text) return text;
    }
    return null;
  };

  const order: Array<{ name: string; run: () => Promise<string | null> }> =
    provider === "groq"
      ? [
          { name: "groq", run: tryGroq },
          { name: "gemini", run: tryGemini },
          { name: "free_cloud", run: tryFreeCloud },
        ]
      : provider === "openrouter"
      ? [
          { name: "openrouter", run: tryOpenRouter },
          { name: "gemini", run: tryGemini },
          { name: "free_cloud", run: tryFreeCloud },
        ]
      : provider === "mistral"
      ? [
          { name: "mistral", run: tryMistral },
          { name: "gemini", run: tryGemini },
          { name: "free_cloud", run: tryFreeCloud },
        ]
      : provider === "free_cloud"
      ? [{ name: "free_cloud", run: tryFreeCloud }]
      : [
          { name: "gemini", run: tryGemini },
          { name: "groq", run: tryGroq },
          { name: "free_cloud", run: tryFreeCloud },
        ];

  for (const step of order) {
    const text = await step.run();
    if (text) {
      return jsonResponse({ text, provider: step.name }, 200, secHeaders);
    }
  }

  return jsonResponse(
    {
      error:
        "Cloud AI vision providers are currently unavailable. Please try again shortly or use offline OCR mode.",
    },
    503,
    secHeaders
  );
}

interface ScenePromptRequestBody {
  prompt?: unknown;
  temperature?: unknown;
  maxOutputTokens?: unknown;
}

async function handleScenePrompt(
  request: Request,
  env: BackendEnv,
  secHeaders: Record<string, string>,
  fetchImpl: typeof fetch
): Promise<Response> {
  const parsed = await parseJsonBodyWithLimit<ScenePromptRequestBody>(
    request,
    MAX_TEXT_BODY_BYTES
  );
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, parsed.status, secHeaders);
  }

  const { prompt, temperature, maxOutputTokens } = parsed.data;
  if (typeof prompt !== "string" || prompt.trim().length < 10 || prompt.length > 8_000) {
    return jsonResponse({ error: "Invalid prompt." }, 400, secHeaders);
  }

  const geminiKeys = splitEnvKeys(env.GEMINI_API_KEY);
  if (geminiKeys.length === 0) {
    return jsonResponse(
      { error: "AI scene prompt service is not configured on backend." },
      503,
      secHeaders
    );
  }

  const safeTemp =
    typeof temperature === "number" && Number.isFinite(temperature)
      ? Math.max(0, Math.min(1, temperature))
      : 0.35;
  const safeMaxTokens =
    typeof maxOutputTokens === "number" && Number.isFinite(maxOutputTokens)
      ? Math.max(20, Math.min(256, Math.floor(maxOutputTokens)))
      : 90;

  const data = await callGeminiGenerateContent(
    geminiKeys,
    ALLOWED_GEMINI_TEXT_MODELS,
    [{ text: prompt.trim() }],
    { temperature: safeTemp, maxOutputTokens: safeMaxTokens },
    10_000,
    getAllEnvSecrets(env),
    fetchImpl
  );

  const text = extractGeminiText(data);
  if (!text) {
    return jsonResponse(
      { error: "AI scene prompt service is temporarily busy." },
      503,
      secHeaders
    );
  }

  return jsonResponse({ text }, 200, secHeaders);
}

interface SlideTextRequestBody {
  prompt?: unknown;
  inlineImage?: { base64?: unknown; mimeType?: unknown };
}

async function handleSlideText(
  request: Request,
  env: BackendEnv,
  secHeaders: Record<string, string>,
  fetchImpl: typeof fetch
): Promise<Response> {
  const parsed = await parseJsonBodyWithLimit<SlideTextRequestBody>(
    request,
    MAX_SLIDE_BODY_BYTES
  );
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, parsed.status, secHeaders);
  }

  const { prompt, inlineImage } = parsed.data;
  if (typeof prompt !== "string" || prompt.trim().length < 10 || prompt.length > 30_000) {
    return jsonResponse({ error: "Invalid slide prompt." }, 400, secHeaders);
  }

  const geminiKeys = splitEnvKeys(env.GEMINI_API_KEY);
  if (geminiKeys.length === 0) {
    return jsonResponse(
      { error: "Slide AI text service is not configured on backend." },
      503,
      secHeaders
    );
  }

  const parts: Array<Record<string, unknown>> = [{ text: prompt.trim() }];
  if (inlineImage && typeof inlineImage === "object") {
    const v = validateBase64Image(inlineImage.base64, inlineImage.mimeType);
    if (!v.ok) {
      return jsonResponse({ error: v.error }, 400, secHeaders);
    }
    parts.push({
      inline_data: {
        mime_type: v.mimeType,
        data: v.base64,
      },
    });
  }

  const data = await callGeminiGenerateContent(
    geminiKeys,
    ALLOWED_GEMINI_TEXT_MODELS,
    parts,
    { responseMimeType: "application/json", temperature: 0.4 },
    18_000,
    getAllEnvSecrets(env),
    fetchImpl
  );

  const text = extractGeminiText(data);
  if (!text) {
    return jsonResponse(
      { error: "Slide AI service is temporarily unavailable." },
      503,
      secHeaders
    );
  }

  return jsonResponse({ text }, 200, secHeaders);
}

interface SlideImageRequestBody {
  prompt?: unknown;
  templateImage?: { base64?: unknown; mimeType?: unknown };
}

async function handleSlideImage(
  request: Request,
  env: BackendEnv,
  secHeaders: Record<string, string>,
  fetchImpl: typeof fetch
): Promise<Response> {
  const parsed = await parseJsonBodyWithLimit<SlideImageRequestBody>(
    request,
    MAX_SLIDE_BODY_BYTES
  );
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, parsed.status, secHeaders);
  }

  const { prompt, templateImage } = parsed.data;
  if (typeof prompt !== "string" || prompt.trim().length < 10 || prompt.length > 8_000) {
    return jsonResponse({ error: "Invalid slide image prompt." }, 400, secHeaders);
  }

  const geminiKeys = splitEnvKeys(env.GEMINI_API_KEY);
  if (geminiKeys.length === 0) {
    return jsonResponse(
      { error: "Slide image AI service is not configured on backend." },
      503,
      secHeaders
    );
  }

  const parts: Array<Record<string, unknown>> = [{ text: prompt.trim() }];
  if (templateImage && typeof templateImage === "object") {
    const v = validateBase64Image(templateImage.base64, templateImage.mimeType);
    if (!v.ok) {
      return jsonResponse({ error: v.error }, 400, secHeaders);
    }
    parts.push({
      inline_data: {
        mime_type: v.mimeType,
        data: v.base64,
      },
    });
  }

  const data = await callGeminiGenerateContent(
    geminiKeys,
    ALLOWED_GEMINI_IMAGE_MODELS,
    parts,
    { responseModalities: ["TEXT", "IMAGE"] },
    25_000,
    getAllEnvSecrets(env),
    fetchImpl
  );

  const candidates = data?.candidates as
    | Array<{
        content?: {
          parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
        };
      }>
    | undefined;
  const imgPart = (candidates?.[0]?.content?.parts || []).find(
    (p) => p.inlineData?.data
  );

  if (!imgPart?.inlineData?.data) {
    return jsonResponse(
      { error: "Slide image generation unavailable; use canvas fallback." },
      503,
      secHeaders
    );
  }

  const mime = imgPart.inlineData.mimeType || "image/png";
  return jsonResponse(
    { dataUri: `data:${mime};base64,${imgPart.inlineData.data}` },
    200,
    secHeaders
  );
}

interface TelemetryRequestBody {
  level?: unknown;
  message?: unknown;
  traceId?: unknown;
  data?: unknown;
}

async function handleTelemetryLog(
  request: Request,
  env: BackendEnv,
  secHeaders: Record<string, string>,
  fetchImpl: typeof fetch
): Promise<Response> {
  const parsed = await parseJsonBodyWithLimit<TelemetryRequestBody>(
    request,
    MAX_TELEMETRY_BODY_BYTES
  );
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, parsed.status, secHeaders);
  }

  const level =
    parsed.data.level === "info" ||
    parsed.data.level === "warn" ||
    parsed.data.level === "error"
      ? parsed.data.level
      : "info";

  const knownSecrets = getAllEnvSecrets(env);
  const message =
    typeof parsed.data.message === "string"
      ? redactSecrets(parsed.data.message.slice(0, 300), knownSecrets)
      : "client_event";

  const traceId =
    typeof parsed.data.traceId === "string"
      ? parsed.data.traceId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64)
      : "anonymous";

  const lokiUrl = env.LOKI_URL?.trim().replace(/\/+$/, "");
  if (lokiUrl) {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (env.LOKI_TENANT_ID) {
      headers["X-Scope-OrgID"] = env.LOKI_TENANT_ID;
    }
    if (env.LOKI_USER && (env.LOKI_PASSWORD || env.LOKI_TOKEN)) {
      const secret = env.LOKI_PASSWORD || env.LOKI_TOKEN || "";
      headers["Authorization"] = `Basic ${btoa(`${env.LOKI_USER}:${secret}`)}`;
    } else if (env.LOKI_BEARER_TOKEN) {
      headers["Authorization"] = `Bearer ${env.LOKI_BEARER_TOKEN}`;
    }

    const timestampNs = `${Date.now()}000000`;
    try {
      await fetchImpl(`${lokiUrl}/loki/api/v1/push`, {
        method: "POST",
        headers,
        signal: AbortSignal.timeout(5_000),
        body: JSON.stringify({
          streams: [
            {
              stream: {
                app: "kat-lesson-studio",
                level,
                source: "browser-proxy",
              },
              values: [[timestampNs, JSON.stringify({ message, traceId })]],
            },
          ],
        }),
      });
    } catch {
      // Non-blocking telemetry
    }
  }

  return new Response(null, { status: 204, headers: secHeaders });
}

export interface HandleApiOptions {
  clientIp?: string;
  rateLimiter?: SlidingWindowRateLimiter;
  fetchImpl?: typeof fetch;
}

/**
 * Main router for all backend endpoints.
 * Enforces CORS origin allowlist, optional APP_ACCESS_KEY auth, rate limits,
 * method restrictions, and sanitized security headers before executing handlers.
 */
export async function handleApiRequest(
  request: Request,
  env: BackendEnv,
  options: HandleApiOptions = {}
): Promise<Response> {
  const origin = request.headers.get("origin");
  const secHeaders = buildSecurityHeaders(origin, env);
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, "") || "/";

  if (!isOriginAllowed(origin, env)) {
    return jsonResponse({ error: "Origin not allowed." }, 403, secHeaders);
  }

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: secHeaders });
  }

  if (pathname === "/api/health") {
    if (request.method !== "GET") {
      return jsonResponse({ error: "Method not allowed." }, 405, secHeaders);
    }
    return jsonResponse(
      {
        status: "ok",
        authRequired: Boolean(env.APP_ACCESS_KEY?.trim()),
        configuredProviders: {
          gemini: splitEnvKeys(env.GEMINI_API_KEY).length > 0,
          groq: splitEnvKeys(env.GROQ_API_KEY).length > 0,
          openrouter: splitEnvKeys(env.OPENROUTER_API_KEY).length > 0,
          mistral: splitEnvKeys(env.MISTRAL_API_KEY).length > 0,
          freeCloud: true,
        },
      },
      200,
      secHeaders
    );
  }

  const limiter = options.rateLimiter || defaultRateLimiter;
  const clientIp = extractClientIp(request, options.clientIp || "unknown");
  const fetchImpl = options.fetchImpl || fetch;

  // All mutating routes require POST
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405, secHeaders);
  }

  // Telemetry has its own generous rate limit and never needs AI secrets
  if (pathname === "/api/telemetry/log") {
    const rate = limiter.check(`telemetry:${clientIp}`, 30, 60_000);
    if (!rate.allowed) {
      return jsonResponse(
        { error: "Too many requests." },
        429,
        { ...secHeaders, "Retry-After": String(rate.retryAfterSeconds) }
      );
    }
    return handleTelemetryLog(request, env, secHeaders, fetchImpl);
  }

  // Protected AI endpoints require optional APP_ACCESS_KEY if configured
  if (!verifyAccessKey(request, env)) {
    return jsonResponse(
      { error: "Unauthorized. Please enter your Studio Access Code in Profile." },
      401,
      secHeaders
    );
  }

  if (pathname === "/api/ai/lesson-plan") {
    const rate = limiter.check(`lesson-plan:${clientIp}`, 10, 60_000);
    if (!rate.allowed) {
      return jsonResponse(
        { error: "Too many lesson plan requests. Please wait a minute and try again." },
        429,
        { ...secHeaders, "Retry-After": String(rate.retryAfterSeconds) }
      );
    }
    return handleLessonPlan(request, env, secHeaders, fetchImpl);
  }

  if (pathname === "/api/ai/scene-prompt") {
    const rate = limiter.check(`scene-prompt:${clientIp}`, 20, 60_000);
    if (!rate.allowed) {
      return jsonResponse(
        { error: "Too many requests. Please wait a moment." },
        429,
        { ...secHeaders, "Retry-After": String(rate.retryAfterSeconds) }
      );
    }
    return handleScenePrompt(request, env, secHeaders, fetchImpl);
  }

  if (pathname === "/api/ai/slide-text") {
    const rate = limiter.check(`slide-text:${clientIp}`, 20, 60_000);
    if (!rate.allowed) {
      return jsonResponse(
        { error: "Too many requests. Please wait a moment." },
        429,
        { ...secHeaders, "Retry-After": String(rate.retryAfterSeconds) }
      );
    }
    return handleSlideText(request, env, secHeaders, fetchImpl);
  }

  if (pathname === "/api/ai/slide-image") {
    const rate = limiter.check(`slide-image:${clientIp}`, 10, 60_000);
    if (!rate.allowed) {
      return jsonResponse(
        { error: "Too many image requests. Please wait a minute." },
        429,
        { ...secHeaders, "Retry-After": String(rate.retryAfterSeconds) }
      );
    }
    return handleSlideImage(request, env, secHeaders, fetchImpl);
  }

  return jsonResponse({ error: "Not found." }, 404, secHeaders);
}
