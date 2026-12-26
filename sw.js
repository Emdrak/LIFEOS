// LifeOS : fonctionnement hors connexion.
// À chaque mise à jour de l'appli, change le numéro de version ci-dessous.
const CACHE = "lifeos-v26";
const ASSETS = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  // "lifeos-cal" garde le fichier calendrier préparé par l'appli : on ne le supprime pas
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== "lifeos-cal").map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.pathname.startsWith("/api/")) return; // IA : jamais en cache
  // Fichier calendrier (.ics) préparé sur le téléphone par l'appli
  if (url.origin === self.location.origin && url.pathname.includes("/calendrier/")){
    e.respondWith(caches.open("lifeos-cal").then(c => c.match(url.origin + url.pathname)).then(hit => hit
      ? new Response(hit.body, {headers:{"Content-Type":"text/calendar; charset=utf-8", "Cache-Control":"no-store"}})
      : new Response("Fichier introuvable. Retourne dans LifeOS et touche à nouveau « Ajouter au calendrier ».", {status:404, headers:{"Content-Type":"text/plain; charset=utf-8"}})));
    return;
  }
  // Page : réseau d'abord (pour recevoir les mises à jour), cache si hors connexion
  if (req.mode === "navigate"){
    e.respondWith(fetch(req).then(res => {
      const html = (res.headers.get("content-type") || "").includes("text/html");
      if (res.ok && html){ const cp = res.clone(); caches.open(CACHE).then(c => c.put("./index.html", cp)); }
      return res;
    }).catch(() => caches.match("./index.html")));
    return;
  }
  // Fichiers et polices : cache d'abord
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok && (req.url.startsWith(self.location.origin) || req.url.includes("fonts.g"))){ const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return res;
  })));
});
