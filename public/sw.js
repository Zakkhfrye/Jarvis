// The root route is a public demo shell. Do not add authenticated routes or API responses to this cache.
const cacheName = "jarvis-shell-v3";
const staticAsset = (path) => path.startsWith("/_next/static/") || path.startsWith("/icons/") || path === "/manifest.webmanifest";

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const shell = await fetch("/", { cache: "reload" });
    if (!shell.ok || shell.redirected || !shell.headers.get("content-type")?.includes("text/html")) return;
    const html = await shell.clone().text();
    const assets = new Set(Array.from(html.matchAll(/(?:href|src)="(\/_next\/static\/[^"]+)"/g), (match) => match[1]));
    await cache.addAll([...assets, "/manifest.webmanifest", "/icons/jarvis-192.png", "/icons/jarvis-180.png"]);
    await cache.put("/", shell);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith("jarvis-shell-") && key !== cacheName).map((key) => caches.delete(key)),
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate" && url.pathname === "/" && !url.search) {
    event.respondWith(fetch(event.request).then(async (response) => {
      if (response.ok && !response.redirected && response.headers.get("content-type")?.includes("text/html")) {
        const cache = await caches.open(cacheName);
        await cache.put("/", response.clone()).catch(() => {});
      }
      return response;
    }).catch(async () => (await caches.match("/")) || Response.error()));
  } else if (staticAsset(url.pathname)) {
    event.respondWith(caches.open(cacheName).then(async (cache) => {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const response = await fetch(event.request);
      if (response.ok && !response.redirected) await cache.put(event.request, response.clone()).catch(() => {});
      return response;
    }));
  }
});
