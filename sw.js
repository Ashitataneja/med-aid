// Offline cache so Med-Aid opens without a network (speech recognition itself may still need one).
const CACHE = 'medaid-v4';
const FILES = ['./', 'index.html', 'config.js', 'css/styles.css', 'js/app.js', 'js/parser.js', 'js/words.js', 'js/speech.js', 'js/abha.js', 'js/medicines.js', 'js/sample.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // network first, so updates show up; cache as a fallback
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
