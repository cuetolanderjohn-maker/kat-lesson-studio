const CACHE_NAME = "kat-studio-shell-v4";

const NETWORK_ONLY_HOSTS = [
  "workers.dev",
  "vercel.app",
  "hf.space",
  "pollinations.ai",
  "aihorde.net",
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

  // Never cache live AI vision, backend proxy, image generation, or telemetry endpoints
  if (
    url.origin !== self.location.origin ||
    NETWORK_ONLY_HOSTS.some((host) => url.hostname.includes(host)) ||
    url.pathname.includes("/api/")
  ) {
    return;
  }

  // Network-First for HTML navigations so users always get the latest secured release immediately
  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const fresh = await fetch(request, { cache: "no-cache" });
          if (fresh && fresh.status === 200 && fresh.type === "basic") {
            cache.put(request, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          const cached = await cache.match(request);
          if (cached) return cached;
          const scopeUrl = self.registration ? self.registration.scope : "./";
          const fallback = await cache.match(scopeUrl);
          if (fallback) return fallback;
          return new Response("Offline", { status: 503, statusText: "Offline" });
        }
      })()
    );
    return;
  }

  // Stale-while-revalidate for static assets on same origin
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

      return new Response("Offline", { status: 503, statusText: "Offline" });
    })()
  );
});
