// The root scope includes every app. Only handle the shelf and its own resources.
// Never claim open app tabs or remove caches belonging to other workers.
const cacheName = 'launcher-__VERSION__';
const files = [/*FILES*/];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('launcher-') && key !== cacheName)
    .map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const home = path => path === '/' || path === '/index.html';
  const navigation = request.mode === 'navigate' && home(url.pathname);
  if (!navigation && (!files.includes(url.pathname) || !request.referrer || !home(new URL(request.referrer).pathname))) return;
  event.respondWith(fetch(request).catch(() => caches.match(navigation ? '/' : url.pathname, { cacheName })));
});
