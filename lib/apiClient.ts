/**
 * Secure frontend-to-backend API client.
 * Zero upstream AI API keys ever exist in the browser or native app bundles.
 * All AI requests go through the configured backend proxy (Cloudflare Worker,
 * Vercel Serverless Functions, or local dev proxy).
 */

const SESSION_ACCESS_CODE_KEY = "kat_studio_access_code";
export const DEFAULT_BACKEND_API_BASE_URL =
  "https://kat-lesson-studio-api.kat-lesson-studio.workers.dev";

/**
 * Cross-browser timeout AbortSignal helper (works on older iOS/iPadOS Safari < 16.4
 * where AbortSignal.timeout is undefined).
 */
export function createTimeoutSignal(timeoutMs: number): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`));
  }, timeoutMs);
  return {
    signal: controller.signal,
    cleanup: () => clearTimeout(timer),
  };
}

export function getApiBaseUrl(): string {
  const configured =
    typeof process !== "undefined"
      ? (process.env.NEXT_PUBLIC_API_BASE_URL || "").trim().replace(/\/+$/, "")
      : "";

  if (configured) {
    return configured;
  }

  if (typeof window !== "undefined") {
    const { hostname, port, protocol } = window.location;
    if (
      (hostname === "localhost" || hostname === "127.0.0.1") &&
      (port === "3000" || port === "3001")
    ) {
      return "http://127.0.0.1:8787";
    }
    if (
      hostname.endsWith(".github.io") ||
      protocol === "capacitor:" ||
      hostname === "localhost"
    ) {
      return DEFAULT_BACKEND_API_BASE_URL;
    }
  }

  return "";
}

export function isBackendProxyLikelyConfigured(): boolean {
  const base = getApiBaseUrl();
  if (base) return true;
  if (typeof window === "undefined") return false;
  return true;
}

export function buildApiUrl(path: string, overrideBase?: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const base = (overrideBase ?? getApiBaseUrl()).replace(/\/+$/, "");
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

async function fetchBackendOnce<T>(
  url: string,
  headers: Record<string, string>,
  payload: Record<string, unknown>,
  timeoutMs: number
): Promise<T> {
  const { signal, cleanup } = createTimeoutSignal(timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      signal,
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
  } finally {
    cleanup();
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

  const primaryBase = getApiBaseUrl();
  try {
    return await fetchBackendOnce<T>(
      buildApiUrl(path, primaryBase),
      headers,
      payload,
      timeoutMs
    );
  } catch (err) {
    // If local dev proxy (127.0.0.1:8787) isn't running, seamlessly fall back to deployed Worker
    if (primaryBase === "http://127.0.0.1:8787") {
      return await fetchBackendOnce<T>(
        buildApiUrl(path, DEFAULT_BACKEND_API_BASE_URL),
        headers,
        payload,
        timeoutMs
      );
    }
    throw err;
  }
}
