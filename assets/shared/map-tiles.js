/* Map tiles for apps with a map (map-measure, treasure-hunt, weather, fuel-prices) – window.MapTiles. No library, no DOM.
   Drawn by the shared map view (assets/shared/map-view.js, MapView.tileLayer).
   Layers ("base"):
     'osm'  OpenStreetMap standard map (tile.openstreetmap.org) – kept in the app's Cache Storage cache, so an area
            seen once also works offline (the oldest are dropped above MAX_CACHED).
     'sat'  Esri World Imagery (server.arcgisonline.com) – kept only in memory: Esri does not allow storing this layer
            for offline use. With labels on, Esri's transparent "World Transportation" (roads and street names, partly
            from OpenStreetMap) and "World Boundaries and Places" (place names) are drawn on top (hybrid).
     'wb'   Esri World Imagery Wayback (wayback.maptiles.arcgis.com): earlier versions of World Imagery since 2014, the
            version chosen with setRelease(n) (n = release number "M" of Esri's list). Like 'sat': only in memory,
            roads and names on top. The server answers with a redirect to the release that holds the tile.
     null   no tiles: the app draws its own fallback (grid, radar).
   Every request tells the server which area is shown, so an app sets a layer only after the user agreed (the app
   asks; this module never decides that). Each app lists the hosts in <meta name="tool:connect"> and explains them in
   its help. Attribution for the shown layer: MapTiles.attribution(layer, labels, lang) (HTML of fixed strings).
   Usage:
     const tiles = MapTiles.create({ cache: 'my-app:tiles', log: Tools.diag.log });
     tiles.setLayer('osm' | 'sat' | 'wb' | null); tiles.setLabels(true); tiles.setRelease(10);
     // per visible tile (z ≤ MapTiles.MAX_TILE_Z, x already wrapped into 0 … 2^z−1):
     const state = tiles.draw(ctx, z, x, y, dx, dy, size, redraw, wanted);  // 'drawn' | 'pending' | 'none'
   redraw() is called when a tile arrives; wanted(z, x, y) says whether a queued tile is still on screen. */
window.MapTiles = (function () {
  'use strict';

  const TILE = 256, MAX_TILE_Z = 19, MAX_CACHED = 4000, MAX_MEMORY = 300, PARALLEL = 6;
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
  const WAYBACK = 'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/';
  // y before x in Esri's addresses
  const SOURCES = {
    osm: { url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`, cache: true },
    sat: { url: (z, x, y) => `${ESRI}World_Imagery/MapServer/tile/${z}/${y}/${x}` },
    wb: { url: (z, x, y, rel) => `${WAYBACK}${rel}/${z}/${y}/${x}`, release: true },
    roads: { url: (z, x, y) => `${ESRI}Reference/World_Transportation/MapServer/tile/${z}/${y}/${x}` },
    places: { url: (z, x, y) => `${ESRI}Reference/World_Boundaries_and_Places/MapServer/tile/${z}/${y}/${x}` },
  };
  const OVERLAYS = { sat: ['roads', 'places'], wb: ['roads', 'places'] };

  const TEXT = {
    de: { osm: 'OpenStreetMap-Mitwirkende', sat: 'Bild: Esri, Vantor, Earthstar Geographics', wb: 'Wayback: Esri, Vantor, Earthstar Geographics', labels: 'Straßen: Esri, HERE, Garmin, OpenStreetMap' },
    en: { osm: 'OpenStreetMap contributors', sat: 'Imagery: Esri, Vantor, Earthstar Geographics', wb: 'Wayback: Esri, Vantor, Earthstar Geographics', labels: 'Roads: Esri, HERE, Garmin, OpenStreetMap' },
  };
  function attribution(layer, labels, lang) {
    const tx = TEXT[lang] || TEXT.de;
    if (layer === 'osm') return `© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${tx.osm}</a>`;
    if (layer === 'sat' || layer === 'wb') return `<a href="https://www.esri.com/" target="_blank" rel="noopener">Powered by Esri</a> · ${tx[layer]}` +
      (labels ? ` · ${tx.labels}` : '');
    return '';
  }

  // Deleting the saved tiles bumps the generation of that cache: downloads that started before do not put their tile
  // back (shared by all instances on the same cache, e.g. the two halves of a comparison)
  const generation = new Map();

  function create(opts) {
    const cacheName = opts.cache, log = opts.log || (() => {});
    const mem = new Map(); // "source/z/x/y" -> { img, failed, pending }
    const queue = [];
    let layer = null, labels = true, release = 0, loading = 0, puts = 0;

    async function prune(cache) {
      try {
        const keys = await cache.keys();
        for (let i = 0; i < keys.length - MAX_CACHED; i++) await cache.delete(keys[i]);
      } catch (_) {}
    }
    const active = src => src === layer || (layer && labels && (OVERLAYS[layer] || []).includes(src));
    async function load(src, z, x, y, rel) {
      const def = SOURCES[src], url = def.url(z, x, y, rel), gen = generation.get(cacheName) || 0;
      let cache = null, res = null;
      if (def.cache) try { cache = await caches.open(cacheName); res = await cache.match(url); } catch (_) {}
      if (!res) {
        if (!active(src) || navigator.onLine === false) throw new Error('offline');
        res = await fetch(url, { credentials: 'omit', mode: 'cors' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        if (cache && gen === (generation.get(cacheName) || 0)) {
          try { await cache.put(url, res.clone()); } catch (_) {}
          if (++puts % 200 === 0) prune(cache);
        }
      }
      return createImageBitmap(await res.blob());
    }
    // At most PARALLEL downloads at once (OSM tile policy: no heavy parallel use); the newest wishes first
    function pump() {
      while (loading < PARALLEL && queue.length) {
        const job = queue.pop();
        if (!active(job.src) || (job.rel && job.rel !== release) || !job.wanted(job.z, job.x, job.y)) { mem.delete(job.key); continue; }
        loading++;
        load(job.src, job.z, job.x, job.y, job.rel).then(img => { job.t.img = img; job.redraw(); }, e => {
          job.t.failed = Date.now();
          if (layer && e.message !== 'offline') log('tile failed', { source: job.src, error: e.message });
        }).finally(() => { job.t.pending = false; loading--; pump(); });
      }
    }
    // Image of a tile if it is in memory; otherwise start loading it (fetch = true)
    function get(src, z, x, y, fetch, redraw, wanted) {
      if (!active(src)) return null;
      const rel = SOURCES[src].release ? release : 0;
      if (SOURCES[src].release && !rel) return null;
      const key = `${src}${rel ? ':' + rel : ''}/${z}/${x}/${y}`;
      let t = mem.get(key);
      if (t && (t.img || t.pending || Date.now() - t.failed < 15000)) return t.img;
      if (!fetch) return null;
      t = { img: null, failed: 0, pending: true };
      mem.set(key, t);
      // the oldest tiles are released (≈ 80 MB decoded at most)
      if (mem.size > MAX_MEMORY) {
        const [k, old] = mem.entries().next().value;
        mem.delete(k);
        if (old.img && old.img.close) old.img.close();
      }
      queue.push({ src, z, x, y, rel, key, t, redraw, wanted: wanted || (() => true) });
      if (queue.length > 160) queue.shift();
      Promise.resolve().then(pump);
      return null;
    }
    const isPending = (src, z, x, y) => {
      const t = mem.get(`${src}${SOURCES[src].release && release ? ':' + release : ''}/${z}/${x}/${y}`);
      return !!(t && t.pending);
    };

    // Draws the base tile (or a coarser one from memory while it loads) and the overlays on top
    function draw(ctx, z, x, y, dx, dy, size, redraw, wanted) {
      if (!layer) return 'none';
      let state = 'none';
      const img = get(layer, z, x, y, true, redraw, wanted);
      if (img) { ctx.drawImage(img, dx, dy, size + 0.5, size + 0.5); state = 'drawn'; }
      else {
        if (isPending(layer, z, x, y)) state = 'pending';
        for (let up = 1; up <= 5 && z - up >= 0; up++) {
          const k = 2 ** up, px = Math.floor(x / k), py = Math.floor(y / k);
          const pimg = get(layer, z - up, px, py, false);
          if (!pimg) continue;
          const sub = TILE / k;
          ctx.drawImage(pimg, (x - px * k) * sub, (y - py * k) * sub, sub, sub, dx, dy, size + 0.5, size + 0.5);
          state = 'drawn'; break;
        }
      }
      if (labels && OVERLAYS[layer]) {
        for (const src of OVERLAYS[layer]) {
          const o = get(src, z, x, y, true, redraw, wanted);
          if (o) ctx.drawImage(o, dx, dy, size + 0.5, size + 0.5);
        }
      }
      return state;
    }

    return {
      draw,
      setLayer(v) {
        layer = SOURCES[v] && !['roads', 'places'].includes(v) ? v : null;
        queue.length = 0;
        for (const [k, t] of mem) if (!t.img) mem.delete(k);
      },
      layer: () => layer,
      // Wayback version shown by 'wb' (release number); tiles of other versions stay in memory for switching back
      setRelease(n) {
        n = Number.isInteger(n) && n > 0 ? n : 0;
        if (n === release) return;
        release = n;
        for (let i = queue.length - 1; i >= 0; i--) if (queue[i].rel && queue[i].rel !== n) { mem.delete(queue[i].key); queue.splice(i, 1); }
      },
      release: () => release,
      setLabels(v) { labels = !!v; },
      labels: () => labels,
      // Only the saved copies go; images already in memory stay, so redrawing the view does not download and save
      // them again right away
      async clearCache() {
        generation.set(cacheName, (generation.get(cacheName) || 0) + 1);
        try { return await caches.delete(cacheName); } catch (_) { return false; }
      },
      async cachedCount() {
        try { if (!(await caches.has(cacheName))) return 0; return (await (await caches.open(cacheName)).keys()).length; } catch (_) { return 0; }
      },
    };
  }

  return { create, attribution, TILE, MAX_TILE_Z, SOURCES: Object.keys(SOURCES) };
})();
