/**
 * Core backend security primitives shared across Cloudflare Workers,
 * Vercel Serverless Functions, and the local development proxy server.
 * Zero runtime dependencies so it works identically in Edge and Node runtimes.
 */

export interface BackendEnv {
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  MISTRAL_API_KEY?: string;
  APP_ACCESS_KEY?: string;
  ALLOWED_ORIGINS?: string;
  LOKI_URL?: string;
  LOKI_USER?: string;
  LOKI_PASSWORD?: string;
  LOKI_TOKEN?: string;
  LOKI_BEARER_TOKEN?: string;
  LOKI_TENANT_ID?: string;
}

export const DEFAULT_ALLOWED_ORIGINS = [
  "https://cuetolanderjohn-maker.github.io",
  "capacitor://localhost",
  "https://localhost",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3001",
];

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

export const MAX_IMAGES_PER_REQUEST = 10;
export const MAX_IMAGE_BASE64_CHARS = 4_500_000; // ~3.3 MB decoded per compressed image
export const MAX_LESSON_PLAN_BODY_BYTES = 12 * 1024 * 1024; // 12 MB
export const MAX_TEXT_BODY_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_SLIDE_BODY_BYTES = 6 * 1024 * 1024; // 6 MB
export const MAX_TELEMETRY_BODY_BYTES = 32 * 1024; // 32 KB

export function getAllowedOrigins(env: BackendEnv): string[] {
  const extra = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]));
}

export function isOriginAllowed(origin: string | null, env: BackendEnv): boolean {
  // Same-origin / native non-browser requests without Origin header are permitted
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, "");
  const allowed = getAllowedOrigins(env);
  return allowed.includes(normalized);
}

export function buildSecurityHeaders(
  origin: string | null,
  env: BackendEnv
): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cache-Control": "no-store, max-age=0",
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    Vary: "Origin",
  };

  if (origin && isOriginAllowed(origin, env)) {
    headers["Access-Control-Allow-Origin"] = origin.trim().replace(/\/+$/, "");
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type, X-Studio-Key";
    headers["Access-Control-Max-Age"] = "600";
  }

  return headers;
}

/**
 * Constant-time string comparison to prevent timing side-channel attacks
 * when checking optional APP_ACCESS_KEY / Studio PIN.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aBytes = enc.encode(a);
  const bBytes = enc.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

export function verifyAccessKey(request: Request, env: BackendEnv): boolean {
  const requiredKey = env.APP_ACCESS_KEY?.trim();
  if (!requiredKey) return true;
  const provided = request.headers.get("x-studio-key")?.trim() || "";
  if (!provided) return false;
  return constantTimeEqual(provided, requiredKey);
}

/**
 * In-memory sliding-window rate limiter per client IP and route bucket.
 * Protects backend AI quota against bursts and abuse.
 */
interface RateWindow {
  timestamps: number[];
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, RateWindow>();
  private lastCleanup = Date.now();

  public check(
    key: string,
    limit: number,
    windowMs: number,
    now = Date.now()
  ): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
    this.cleanupIfNeeded(now, windowMs);
    const cutoff = now - windowMs;
    const entry = this.buckets.get(key) || { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

    if (entry.timestamps.length >= limit) {
      const oldest = entry.timestamps[0] ?? now;
      const retryAfterMs = Math.max(1000, oldest + windowMs - now);
      this.buckets.set(key, entry);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    entry.timestamps.push(now);
    this.buckets.set(key, entry);
    return {
      allowed: true,
      remaining: Math.max(0, limit - entry.timestamps.length),
      retryAfterSeconds: 0,
    };
  }

  public reset(): void {
    this.buckets.clear();
  }

  private cleanupIfNeeded(now: number, windowMs: number): void {
    if (now - this.lastCleanup < 60_000 && this.buckets.size < 500) return;
    this.lastCleanup = now;
    const cutoff = now - Math.max(windowMs, 60_000);
    this.buckets.forEach((v, k) => {
      const active = v.timestamps.filter((ts: number) => ts > cutoff);
      if (active.length === 0) {
        this.buckets.delete(k);
      } else {
        v.timestamps = active;
      }
    });
  }
}

export const defaultRateLimiter = new SlidingWindowRateLimiter();

export function extractClientIp(request: Request, fallbackIp = "unknown"): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  return fallbackIp;
}

/**
 * Strips any API key patterns, Bearer tokens, or query secrets from strings
 * before logging or returning safe diagnostics.
 */
export function redactSecrets(input: string, knownSecrets: string[] = []): string {
  let out = input || "";
  for (const secret of knownSecrets) {
    if (secret && secret.length > 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  out = out
    .replace(/([?&](?:key|api_key|apikey|token)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, "$1[REDACTED]")
    .replace(/\b(AIza[0-9A-Za-z_\-]{15,})\b/g, "[REDACTED]")
    .replace(/\b(AQ\.[0-9A-Za-z_\-]{15,})\b/g, "[REDACTED]")
    .replace(/\b(gsk_[0-9A-Za-z_\-]{15,})\b/g, "[REDACTED]")
    .replace(/\b(sk-[0-9A-Za-z_\-]{15,})\b/g, "[REDACTED]");
  return out;
}

export async function parseJsonBodyWithLimit<T>(
  request: Request,
  maxBytes: number
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return {
      ok: false,
      status: 415,
      error: "Content-Type must be application/json.",
    };
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: "Request payload exceeds maximum allowed size.",
      };
    }
  }

  const rawText = await request.text();
  const actualBytes = new TextEncoder().encode(rawText).byteLength;
  if (actualBytes > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: "Request payload exceeds maximum allowed size.",
    };
  }

  try {
    const parsed = JSON.parse(rawText) as T;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        ok: false,
        status: 400,
        error: "Request body must be a JSON object.",
      };
    }
    return { ok: true, data: parsed };
  } catch {
    return {
      ok: false,
      status: 400,
      error: "Malformed JSON request body.",
    };
  }
}

export function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  headers: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...headers,
    },
  });
}

export function validateBase64Image(
  rawBase64: unknown,
  rawMimeType: unknown
): { ok: true; base64: string; mimeType: string } | { ok: false; error: string } {
  if (typeof rawBase64 !== "string" || rawBase64.trim().length < 16) {
    return { ok: false, error: "Invalid image payload." };
  }
  const mimeType =
    typeof rawMimeType === "string" && rawMimeType.trim()
      ? rawMimeType.trim().toLowerCase()
      : "image/jpeg";

  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return { ok: false, error: "Unsupported image MIME type." };
  }

  const stripped = rawBase64
    .trim()
    .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");

  if (stripped.length > MAX_IMAGE_BASE64_CHARS) {
    return { ok: false, error: "Image exceeds maximum allowed size." };
  }

  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(stripped)) {
    return { ok: false, error: "Image must be valid base64 data." };
  }

  return {
    ok: true,
    base64: stripped.replace(/[\r\n]+/g, ""),
    mimeType: mimeType === "image/jpg" ? "image/jpeg" : mimeType,
  };
}
