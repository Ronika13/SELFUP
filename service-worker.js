
const CACHE_PREFIX = "self-up-pwa-";
const CACHE_NAME = `${CACHE_PREFIX}v1.0.0`;

const APP_SHELL = new URL(
  "index.html",
  self.registration.scope
).href;

// Install
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      const response = await fetch(APP_SHELL, {
        cache: "reload"
      });

      if (!response.ok) {
        throw new Error("Unable to cache SELF UP application");
      }

      await cache.put(APP_SHELL, response.clone());

      await self.skipWaiting();
    })()
  );
});

// Activate and remove old versions
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(
            (key) =>
              key.startsWith(CACHE_PREFIX) &&
              key !== CACHE_NAME
          )
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

// Fetch
self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Only cache resources from this application origin
  if (url.origin !== self.location.origin) return;

  // Navigation: network first, offline fallback
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(APP_SHELL, response.clone());
          }

          return response;
        } catch (error) {
          const cache = await caches.open(CACHE_NAME);
          const cachedPage = await cache.match(APP_SHELL);

          if (cachedPage) return cachedPage;

          return new Response(
            "برای اولین بار اتصال اینترنت لازم است.",
            {
              status: 503,
              headers: {
                "Content-Type": "text/plain; charset=utf-8"
              }
            }
          );
        }
      })()
    );

    return;
  }

  // Local resources: cache first, then network
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      const cachedResponse = await cache.match(request);

      if (cachedResponse) return cachedResponse;

      try {
        const response = await fetch(request);

        if (response.ok && response.type === "basic") {
          await cache.put(request, response.clone());
        }

        return response;
      } catch (error) {
        return new Response("Offline", {
          status: 503
        });
      }
    })()
  );
});
