/* Esri World Imagery Wayback – window.Wayback. No DOM.
   Esri keeps every version ("release") of its World Imagery satellite image since February 2014. The tiles of a
   release come from assets/shared/map-tiles.js (layer 'wb'); this module finds out which releases there are and which
   of them differ at one place, and when the image shown there was taken.
     await Wayback.releases()                  [{ id: 10, date: '2014-02-20', name: 'WB_2014_R01' }, …], newest first
     await Wayback.local(z, x, y, signal)      releases whose image differs at this tile, newest first
     await Wayback.taken(release, lat, lon, z, signal)   { date: Date, res: m per pixel, source } or null
   All requests go to wayback.maptiles.arcgis.com and metadata.maptiles.arcgis.com (both Esri, CORS open, no key) and
   only after the user agreed (the app asks). Nothing is stored: the list and answers stay in memory for this visit.
   How "local" works: the tile map of a release says for a tile which release really holds its image ("select").
   Starting with the newest release, the next older one to ask is the one right before that holder – so a place with
   20 different images needs about 20 small requests (the browser caches them for a day). */
window.Wayback = (function () {
  'use strict';

  const BASE = 'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer';
  const META = 'https://metadata.maptiles.arcgis.com/arcgis/rest/services/';
  let list = null, loading = null;
  const localMemo = new Map(), takenMemo = new Map();

  async function json(url, signal) {
    const res = await fetch(url, { credentials: 'omit', mode: 'cors', signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  // Esri's list: { Selection: [{ Name: 'World Imagery (Wayback 2014-02-20)', M: '10', ID: 'WB_2014_R01' }, …] }
  function parseList(data) {
    const out = [];
    for (const r of (data && Array.isArray(data.Selection) ? data.Selection : [])) {
      const id = Number(r && r.M), m = /(\d{4}-\d{2}-\d{2})\)?$/.exec(String(r && r.Name || ''));
      const name = String(r && r.ID || '');
      if (!Number.isInteger(id) || id <= 0 || !m || !/^WB_\d{4}_R\d{2}$/.test(name)) continue;
      out.push({ id, date: m[1], name });
    }
    return out.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  }
  function releases() {
    if (list) return Promise.resolve(list);
    loading ??= json(BASE + '?f=json').then(d => {
      const l = parseList(d);
      if (!l.length) throw new Error('empty list');
      return (list = l);
    }).finally(() => { loading = null; });
    return loading;
  }

  async function local(z, x, y, signal) {
    const key = `${z}/${x}/${y}`;
    if (localMemo.has(key)) return localMemo.get(key);
    const all = await releases(), index = new Map(all.map((r, i) => [r.id, i])), out = [];
    for (let i = 0; i < all.length;) {
      const t = await json(`${BASE}/tilemap/${all[i].id}/${z}/${y}/${x}`, signal);
      if (!t || !Array.isArray(t.data) || t.data[0] !== 1) break; // no image here in this and older releases
      const sel = Array.isArray(t.select) && index.has(Number(t.select[0])) ? Number(t.select[0]) : all[i].id;
      const j = index.get(sel);
      if (j < i) break; // never loop
      out.push(all[j]);
      i = j + 1;
    }
    if (localMemo.size > 200) localMemo.delete(localMemo.keys().next().value);
    localMemo.set(key, out);
    return out;
  }

  // Acquisition date, resolution and source of the image at a point. Esri's metadata service of the release has one
  // layer per resolution: layer 0 for zoom 23 … layer 13 for zoom 10 and below.
  async function taken(release, lat, lon, z, signal) {
    const r = (await releases()).find(v => v.id === release);
    if (!r) return null;
    const layer = Math.max(0, Math.min(13, 23 - Math.round(z)));
    const service = 'World_Imagery_Metadata_' + r.name.slice(3).toLowerCase(); // WB_2014_R01 → …_2014_r01
    const key = `${release}/${layer}/${lat.toFixed(4)}/${lon.toFixed(4)}`;
    if (takenMemo.has(key)) return takenMemo.get(key);
    const q = new URLSearchParams({ f: 'json', where: '1=1', geometry: `${lon.toFixed(6)},${lat.toFixed(6)}`, geometryType: 'esriGeometryPoint',
      inSR: '4326', spatialRel: 'esriSpatialRelIntersects', outFields: 'SRC_DATE2,SRC_RES,NICE_DESC', returnGeometry: 'false' });
    const d = await json(`${META}${service}/MapServer/${layer}/query?${q}`, signal);
    const a = d && Array.isArray(d.features) && d.features[0] && d.features[0].attributes;
    let out = null;
    if (a) {
      const date = Number.isFinite(a.SRC_DATE2) ? new Date(a.SRC_DATE2) : null;
      out = { date: date && !isNaN(date) ? date : null, res: Number.isFinite(a.SRC_RES) && a.SRC_RES > 0 ? a.SRC_RES : null,
        source: typeof a.NICE_DESC === 'string' ? a.NICE_DESC.slice(0, 40) : '' };
    }
    if (takenMemo.size > 200) takenMemo.delete(takenMemo.keys().next().value);
    takenMemo.set(key, out);
    return out;
  }

  return { releases, local, taken, parseList, BASE, META };
})();
