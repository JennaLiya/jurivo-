/* Jurivo service worker: offline after the first visit.
   Change VERSION whenever you deploy a new build so users get the update. */
const VERSION = "jurivo-next-v7";
const SHELL = ["/", "/manifest.webmanifest", "/legacy/app.js", "/legacy/game.js", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png"];

// On a development machine the offline cache serves stale pages and code, so this worker removes itself.
const DEV = ["localhost", "127.0.0.1", "[::1]"].includes(self.location.hostname) || self.location.hostname.endsWith(".localhost");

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
  e.waitUntil((DEV ? Promise.resolve() : precache()).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  if (DEV) {
    e.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => self.registration.unregister())
        .then(() => self.clients.matchAll({ type: "window" }))
        .then((list) => list.forEach((c) => c.navigate(c.url).catch(() => {})))
    );
    return;
  }
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

function save(req, res) {
  if (res && (res.ok || res.type === "opaque")) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
  return res;
}

self.addEventListener("fetch", (e) => {
  if (DEV) return;
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Never cache Supabase (auth + live data): always go to the network.
  if (url.hostname.endsWith(".supabase.co")) return;
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put("/", copy)); return res; })
        .catch(() => caches.match("/"))
    );
    return;
  }
  // Build files have a content hash in their name, so a cached copy is never out of date: cache first.
  const hashed = url.origin === self.location.origin && url.pathname.startsWith("/_next/static/") && !url.pathname.endsWith(".css");
  if (hashed) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => save(req, res))));
    return;
  }
  // Everything else (legacy scripts, styles, icons, CDN files): network first, cache when offline.
  e.respondWith(
    fetch(req).then((res) => save(req, res)).catch(() => caches.match(req).then((hit) => hit || Response.error()))
  );
});
