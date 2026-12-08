/* Spritpreise: station data without DOM – shapes the Tankerkönig answers (list.php, detail.php) into what the
   page shows and stores, sorts them and sums them up. Used by index.html and the tests (window.Stations). */
(function (root) {
  'use strict';
  const FUELS = ['e5', 'e10', 'diesel'];
  const str = (v, max = 80) => (v == null ? '' : String(v)).trim().slice(0, max);
  const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  // Tankerkönig sends false (fuel not sold), null or 0 for "no price"; only plausible prices count
  const price = v => (typeof v === 'number' && v > 0.3 && v < 10 ? Math.round(v * 1000) / 1000 : null);
  // Brand names come in many spellings ("ARAL", "Aral"); the page shows the name, the brand only if it adds something
  const titleCase = s => (s && s === s.toUpperCase() && s.length > 3 ? s.charAt(0) + s.slice(1).toLowerCase() : s);

  /** One station from list.php or detail.php → the stored shape (only what the page shows) */
  function station(s) {
    if (!s || typeof s !== 'object') return null;
    const lat = num(s.lat), lng = num(s.lng);
    if (lat == null || lng == null || !str(s.id)) return null;
    const pc = s.postCode == null ? '' : String(s.postCode).padStart(5, '0').slice(0, 10);
    return {
      id: str(s.id, 60), name: str(s.name) || str(s.brand) || '–', brand: titleCase(str(s.brand, 40)),
      street: [str(s.street), str(s.houseNumber, 20)].filter(Boolean).join(' '),
      place: [pc === '00000' ? '' : pc, titleCase(str(s.place, 60))].filter(Boolean).join(' '),
      lat, lng, dist: num(s.dist), open: s.isOpen === true,
      e5: price(s.e5), e10: price(s.e10), diesel: price(s.diesel),
    };
  }

  /** list.php answer → { stations } or { error } (the message of the server, shown as it is) */
  function fromList(json) {
    if (!json || typeof json !== 'object') return { error: 'bad answer' };
    if (json.ok !== true) return { error: str(json.message, 200) || 'unknown error' };
    if (!Array.isArray(json.stations)) return { error: 'bad answer' };
    return { stations: json.stations.map(station).filter(Boolean).slice(0, 500) };
  }

  /** detail.php answer → { detail } or { error } */
  function fromDetail(json) {
    if (!json || typeof json !== 'object') return { error: 'bad answer' };
    if (json.ok !== true) return { error: str(json.message, 200) || 'unknown error' };
    const s = station(json.station);
    if (!s) return { error: 'bad answer' };
    const times = Array.isArray(json.station.openingTimes) ? json.station.openingTimes : [];
    s.wholeDay = json.station.wholeDay === true;
    s.times = times.slice(0, 20).map(o => ({ text: str(o && o.text, 60), start: str(o && o.start, 8).slice(0, 5), end: str(o && o.end, 8).slice(0, 5) }))
      .filter(o => o.text);
    s.overrides = (Array.isArray(json.station.overrides) ? json.station.overrides : []).slice(0, 10).map(o => str(o, 200)).filter(Boolean);
    return { detail: s };
  }

  /** Sorted copy. By price: open stations by price, then closed ones by price, then those without a price for
      this fuel (nothing is left out – Tankerkönig does not allow hiding results the user did not ask to hide).
      Same price: the nearer one first. By distance: nearest first. */
  function sort(list, fuel, by) {
    const d = s => (s.dist == null ? Infinity : s.dist);
    const rank = s => (s[fuel] == null ? 2 : s.open ? 0 : 1);
    return list.slice().sort(by === 'dist'
      ? (a, b) => d(a) - d(b)
      : (a, b) => rank(a) - rank(b) || (a[fuel] ?? 0) - (b[fuel] ?? 0) || d(a) - d(b));
  }

  /** Cheapest, average and count of the open stations with a price for this fuel */
  function stats(list, fuel) {
    const open = list.filter(s => s.open && s[fuel] != null);
    if (!open.length) return { count: list.length, priced: 0, min: null, max: null, avg: null, cheapest: [] };
    const ps = open.map(s => s[fuel]);
    const min = Math.min(...ps), max = Math.max(...ps);
    return {
      count: list.length, priced: open.length, min, max,
      // summed in tenths of a cent, so 1.6215 rounds to 1.622 and not by float noise to 1.621
      avg: Math.round(ps.reduce((a, b) => a + Math.round(b * 1000), 0) / ps.length) / 1000,
      cheapest: open.filter(s => s[fuel] === min).map(s => s.id),
    };
  }

  /** "1.779" → ["1.77", "9"]: the last digit is shown small, as on the price boards */
  function split(p) {
    const s = p.toFixed(3);
    return [s.slice(0, -1), s.slice(-1)];
  }

  root.Stations = { FUELS, station, fromList, fromDetail, sort, stats, split };
})(typeof window !== 'undefined' ? window : globalThis);
