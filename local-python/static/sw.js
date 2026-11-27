const CACHE_NAME = 'recipemanager-v271-local-v1';
const ASSETS = ['/', '/static/styles.css', '/static/app.js', '/static/manifest.json', '/static/icon.svg'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)).catch(() => {}));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || e.request.url.includes('/api/')) return;
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
