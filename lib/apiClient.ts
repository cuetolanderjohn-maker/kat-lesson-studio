/**
 * Secure frontend-to-backend API client.
 * Zero upstream AI API keys ever exist in the browser or native app bundles.
 * All AI requests go through the configured backend proxy (Cloudflare Worker,
 * Vercel Serverless Functions, or local dev proxy).
 */

const SESSION_ACCESS_CODE_KEY = "kat_studio_access_code";
export const DEFAULT_BACKEND_API_BASE_URL =
  "https://kat-lesson-studio-api.kat-lesson-studio.workers.dev";

export function getApiBaseUrl(): string {
  const configured =
    typeof process !== "undefined"
      ? (process.env.NEXT_PUBLIC_API_BASE_URL || "").trim().replace(/\/+$/, "")
      : "";

  if (configured) {
    return configured;
  }

  // On localhost dev, default to the local backend proxy if running on Next dev port
  if (typeof window !== "undefined") {
    const { hostname, port } = window.location;
    if (
      (hostname === "localhost" || hostname === "127.0.0.1") &&
      (port === "3000" || port === "3001")
    ) {
      return "http://127.0.0.1:8787";
    }
    // Static GitHub Pages or Capacitor native WebView routes to the deployed Cloudflare Worker proxy
    if (
      hostname.endsWith(".github.io") ||
      window.location.protocol === "capacitor:" ||
      hostname === "localhost"
    ) {
      return DEFAULT_BACKEND_API_BASE_URL;
    }
  }

  // Same-origin (e.g. Vercel full-stack deployment hosting both frontend & /api/*)
  return "";
}

export function isBackendProxyLikelyConfigured(): boolean {
  const base = getApiBaseUrl();
  if (base) return true;
  if (typeof window === "undefined") return false;
  return true;
}

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const base = getApiBaseUrl();
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

/**
 * Optional Studio Access Code (stored only in sessionStorage — cleared when tab closes).
 * Used only if the server operator configures APP_ACCESS_KEY on the backend.
 */
export function getStudioAccessCode(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(SESSION_ACCESS_CODE_KEY)?.trim() || "";
  } catch {
    return "";
  }
}

export function setStudioAccessCode(code: string): void {
  if (typeof window === "undefined") return;
  try {
    const trimmed = code.trim();
    if (trimmed) {
      window.sessionStorage.setItem(SESSION_ACCESS_CODE_KEY, trimmed);
    } else {
      window.sessionStorage.removeItem(SESSION_ACCESS_CODE_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

export async function postBackendJson<T>(
  path: string,
  payload: Record<string, unknown>,
  timeoutMs = 30_000
): Promise<T> {
  if (!isBackendProxyLikelyConfigured()) {
    throw new Error(
      "Secure AI backend proxy URL is not configured yet. Using offline textbook reader."
    );
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  const accessCode = getStudioAccessCode();
  if (accessCode) {
    headers["X-Studio-Key"] = accessCode;
  }

  const res = await fetch(buildApiUrl(path), {
    method: "POST",
    headers,
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    let errMsg = `Backend request failed (HTTP ${res.status})`;
    try {
      const errJson = (await res.json()) as { error?: string };
      if (errJson?.error && typeof errJson.error === "string") {
        errMsg = errJson.error;
      }
    } catch {
      // keep generic error message
    }
    throw new Error(errMsg);
  }

  return (await res.json()) as T;
}
