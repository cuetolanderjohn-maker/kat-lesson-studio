const CACHE_NAME = "kat-studio-shell-v1";

const NETWORK_ONLY_HOSTS = [
  "api.groq.com",
  "generativelanguage.googleapis.com",
  "openrouter.ai",
  "api.mistral.ai",
  "api.puter.com",
  "js.puter.com",
  "stablehorde.net",
  "aihorde.net",
  "picsum.photos",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  // Never cache live AI vision, image generation, or telemetry endpoints
  if (
    url.origin !== self.location.origin ||
    NETWORK_ONLY_HOSTS.some((host) => url.hostname.includes(host)) ||
    url.pathname.includes("/api/")
  ) {
    return;
  }

  // Stale-while-revalidate for static app shell & assets on same origin
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);

      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        })
        .catch(() => cached);

      if (cached) {
        return cached;
      }

      const networkResponse = await networkFetch;
      if (networkResponse) {
        return networkResponse;
      }

      if (request.mode === "navigate") {
        const scopeUrl = self.registration ? self.registration.scope : "./";
        const fallback = await cache.match(scopeUrl);
        if (fallback) return fallback;
      }

      return new Response("Offline", { status: 503, statusText: "Offline" });
    })()
  );
});
