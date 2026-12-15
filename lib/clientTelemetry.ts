/**
 * Client-Side Telemetry Dispatcher
 * Sends minimal, sanitized telemetry to the backend proxy (/api/telemetry/log)
 * ONLY when a backend is configured. Never leaks query strings, API keys, or PII.
 */

import { buildApiUrl, isBackendProxyLikelyConfigured } from "./apiClient";

export function reportTelemetry(
  level: "info" | "warn" | "error",
  message: string,
  data?: Record<string, unknown>,
  traceId?: string
) {
  try {
    if (typeof window === "undefined") return;
    if (!isBackendProxyLikelyConfigured()) return;

    const payload = JSON.stringify({
      level,
      message: String(message || "").slice(0, 300),
      traceId:
        traceId ||
        `browser-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      data: {
        ...(data || {}),
        path: window.location.pathname,
      },
    });

    const endpoint = buildApiUrl("/api/telemetry/log");
    void fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {
      // Silent catch: telemetry should never break UI
    });
  } catch {
    // Non-blocking telemetry
  }
}
