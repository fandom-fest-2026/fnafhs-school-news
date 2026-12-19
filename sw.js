/* Caché sencilla: los archivos del colegio cargan al instante y sin gastar datos.
   Solo se guardan archivos de este mismo sitio; la API (/api) nunca pasa por aquí, salvo las imágenes públicas. */
const CACHE = "fnafhs-v34";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.includes("/api/") && !u.pathname.includes("/api/storage/public/")) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request), net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});