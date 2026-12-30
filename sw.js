/* Service worker: la app funciona sin conexión.
   Con conexión pide siempre la versión nueva (red primero) y guarda una copia; sin conexión usa la copia.
   Sube CACHE cuando cambie cualquier archivo. */
const CACHE = 'cuaderno-v5.10.0';
const ASSETS = ['./', './icon-16.png', './icon-32.png', './index.html', './app.css', './i18n.js', './exercises.js', './videos.js', './core.js', './grip.js', './analysis.js', './plan.js', './predict.js', './views.js', './activity.js', './kcal.js', './foods.js', './dishes.js', './nutrition.js', './vendor/zxing-reader.js', './vendor/zxing_reader.wasm', './progress.js', './milestones.js', './bodymap.js', './muscles.js', './settings.js', './flow.js', './focus.js', './coach.js', './rest.js', './finish.js', './icons.js', './main.js', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon-maskable.png', './apple-touch-icon.png', './fonts/archivo.woff2', './fonts/plexmono-500.woff2', './fonts/plexmono-600.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('cuaderno-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const isFont = url.pathname.includes('/fonts/') || url.pathname.includes('/vendor/') || /\.png$/.test(url.pathname);
  e.respondWith(caches.open(CACHE).then(async cache => {
    if (isFont) { const hit = await cache.match(req, { ignoreSearch: true }); if (hit) return hit; }
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      return hit || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error());
    }
  }));
});
/* Al tocar el aviso de descanso se vuelve a la app. */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => list.length ? list[0].focus() : self.clients.openWindow('./')));
});
