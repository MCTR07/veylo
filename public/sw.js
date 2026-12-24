// Only a generic document is cached. Never intercept credentials or API requests.
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches.open("veylo-offline-1").then((c) => c.add("/offline.html")),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.mode === "navigate" &&
    e.request.method === "GET" &&
    new URL(e.request.url).origin === self.location.origin
  )
    e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html")));
});
