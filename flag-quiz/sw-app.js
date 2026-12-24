// Part of the service worker (sw.js loads it with importScripts): puts all flags into the cache of the library
// flag-icons, so that the quiz works offline after the first visit. The page asks for it at every start; what is
// already there is skipped, so an interrupted download goes on the next time. Done here and not on the page because
// the worker finishes even if the page is closed.
/* global RUNTIME */
self.addEventListener('message', event => {
  const { type, codes } = event.data || {};
  if (type !== 'store-flags' || !Array.isArray(codes)) return;
  event.waitUntil((async () => {
    const [dir, name] = Object.entries(RUNTIME).find(([d]) => d.endsWith('/flag-icons/'));
    const cache = await caches.open(name), base = new URL(dir, self.location).href;
    const have = new Set((await cache.keys()).map(r => r.url));
    const todo = codes.map(c => `${base}${c}.svg`).filter(u => !have.has(u));
    const total = todo.length;
    let loaded = 0, failed = false;
    await Promise.all([1, 2, 3, 4].map(async () => {
      while (todo.length && !failed) {
        try {
          const url = todo.shift(), res = await fetch(url);
          if (!res.ok) throw new Error(String(res.status));
          await cache.put(url, res);
          loaded++;
        } catch (_) { failed = true; } // offline: go on at the next start
      }
    }));
    if (event.source) event.source.postMessage({ type: 'flags-stored', loaded, missing: total - loaded });
  })());
});
