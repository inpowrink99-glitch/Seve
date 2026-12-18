// Sève — service worker : l'appli marche hors connexion.
// © 2026 Sève. Tous droits réservés. Reproduction interdite sans autorisation écrite.
// Change VERSION à chaque mise à jour des fichiers pour forcer le rafraîchissement.
const VERSION = "seve-v1.16.2";
const FILES = ["./", "index.html", "js/core.js", "js/demo.js", "js/bibliotheque.js", "js/views.js", "js/plus.js", "js/import.js", "js/carto.js", "js/pro.js", "js/suivi.js", "js/commander.js", "js/accueil.js", "js/previsionnel.js", "js/charge.js", "js/assistant.js", "js/tarifs.js", "js/prix.js", "js/machines.js", "js/vegetaux.js", "vendor/qrcode/qrcode.js", "vendor/qrcode/qrcode_UTF8.js", "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css", "vendor/leaflet/images/layers.png", "vendor/leaflet/images/layers-2x.png", "vendor/leaflet/images/marker-icon.png", "js/app.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin === location.origin) {
    e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
  } else {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return res; })));
  }
});
