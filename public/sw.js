// Réseau d'abord, copie locale si la connexion manque
const CACHE = "pofima-VERSION", SONS = "pofima-sons-2";
const FICHIERS = ["/", "app.js", "lecteur.js?v=VERSION_MOTEUR", "hors-ligne.js", "archivo.woff2", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: "no-cache" })))).then(() => self.skipWaiting())));
// La version précédente reste une fois : une page ouverte avant la mise à jour retrouve son propre lecteur
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE && x !== SONS).slice(0, -1).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // Les sons ne changent pas : gardés dès la première écoute, puis disponibles sans connexion
  if (u.pathname.startsWith("/sons/")) return e.respondWith(caches.open(SONS).then(async (c) => (await c.match(e.request)) || fetch(e.request).then((r) => { if (r.status === 200 && /^audio|octet-stream/.test(r.headers.get("content-type"))) c.put(e.request, r.clone()); return r; })));
  // Le lecteur demandé avec son numéro de version ne change jamais
  if (u.pathname === "/lecteur.js" && u.search) return e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
  e.respondWith(fetch(e.request).catch(() => caches.open(CACHE).then(async (c) => (await c.match(e.request, { ignoreSearch: true })) || c.match("/"))));
});
