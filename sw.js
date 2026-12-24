// tools/build.mjs が作るファイル。直接編集しない
const PREFIX = 'delivery-mobile-', CACHE = PREFIX + '58f216daf6cc';
const FILES = [
  "./",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/apple-touch-icon.png",
  "assets/font.css",
  "css/style.css",
  "js/core.js",
  "js/audio.js",
  "js/people.js",
  "js/enemies.js",
  "js/ui.js",
  "js/scenery.js",
  "js/field.js",
  "js/battle.js",
  "js/maps.js",
  "js/movies.js",
  "js/story.js",
  "js/touch.js",
  "js/main.js",
  "icons/icon-512.png",
  "icons/maskable-512.png"
];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => (e.request.mode === 'navigate' ? await c.match('./') : await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)));
});
