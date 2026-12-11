/* Jurivo service worker: offline after the first visit.
   Change VERSION whenever you deploy a new build so users get the update. */
const VERSION = "jurivo-next-v7";
const SHELL = ["/", "/manifest.webmanifest", "/legacy/app.js", "/legacy/game.js", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png"];

// Save the page shell plus every Next.js asset the page points to, so the first offline visit works.
async function precache() {
  const c = await caches.open(VERSION);
  await c.addAll(SHELL);
  try {
    const html = await (await fetch("/", { cache: "reload" })).text();
    const urls = [...new Set(html.match(/\/_next\/static\/[^"'\\\s<>)]+/g) || [])];
    await Promise.all(urls.map((u) => c.add(u).catch(() => {})));
  } catch (err) { /* offline during install: runtime caching will fill in */ }
}

self.addEventListener("install", (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  // Never cache Supabase (auth + live data): always go to the network.
  if (new URL(req.url).hostname.endsWith(".supabase.co")) return;
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put("/", copy)); return res; })
        .catch(() => caches.match("/"))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && (res.ok || res.type === "opaque")) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
