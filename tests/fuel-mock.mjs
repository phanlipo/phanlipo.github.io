// Stand-in for the Tankerkönig API (creativecommons.tankerkoenig.de, list.php / detail.php) and Nominatim for the
// fuel-prices tests – Playwright routes, nothing leaves the machine. The answers have the shape of the real API
// (checked against it in December 2026). Never put a real API key into the tests.

export const API = 'https://creativecommons.tankerkoenig.de/json/';
/** For test.use({ allowedProblems }) – the page talks to these (routed) services on purpose */
export const FUEL_PROBLEMS = /creativecommons\.tankerkoenig\.de|nominatim\.openstreetmap\.org|tile\.openstreetmap\.org/;
/** A made-up key in the right format */
export const KEY = '12345678-abcd-4ef0-9876-0123456789ab';
/** Kassel, Königsplatz */
export const PLACE = { lat: 51.315, lon: 9.494 };

const st = (id, name, brand, dist, e5, e10, diesel, isOpen = true, extra = {}) => ({
  id, name, brand, street: 'Teststraße', houseNumber: String(id.length), postCode: 34117, place: 'KASSEL',
  lat: 51.31 + dist / 100, lng: 9.49, dist, diesel, e5, e10, isOpen, ...extra,
});
/** Stations of the default answer (distance order as the API sends them) */
export const STATIONS = [
  st('a-near', 'Aral Tankstelle', 'ARAL', 0.4, 1.799, 1.739, 1.659),
  st('b-cheap', 'Freie Tankstelle Nord', 'Freie Tankstelle', 1.2, 1.749, 1.689, 1.609),
  st('c-closed', 'Shell Kassel Süd', 'Shell', 1.9, 1.699, 1.639, 1.559, false),
  st('d-diesel', 'Autohof Diesel', 'Autohof', 2.6, false, false, 1.589),
  st('e-same', 'Jet Kassel', 'JET', 3.1, 1.749, 1.689, 1.629),
];

const json = (route, body) => route.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });

/** Routes the API; returns the list of requested URLs (for counting and checking parameters) */
export async function mockFuel(page, { stations = STATIONS, list, places = [], detail } = {}) {
  const seen = [];
  await page.context().route(/^https:\/\/creativecommons\.tankerkoenig\.de\//, route => {
    const url = new URL(route.request().url());
    seen.push(url.href);
    if (url.pathname === '/json/list.php') {
      if (list) return json(route, typeof list === 'function' ? list(url) : list);
      return json(route, { ok: true, license: 'CC BY 4.0 -  https://creativecommons.tankerkoenig.de', data: 'MTS-K', status: 'ok', stations });
    }
    if (url.pathname === '/json/detail.php') {
      const s = stations.find(x => x.id === url.searchParams.get('id'));
      if (!s) return json(route, { ok: false, status: 'error', message: 'parameter error' });
      return json(route, detail || { ok: true, license: 'CC BY 4.0', data: 'MTS-K', status: 'ok', station: {
        ...s, street: s.street + ' ', openingTimes: [{ text: 'Mo-Fr', start: '06:00:00', end: '22:00:00' }, { text: 'Samstag, Sonntag, Feiertag', start: '07:00:00', end: '21:30:00' }],
        overrides: ['Wegen Umbau geschlossen bis 31.12.'], wholeDay: false, state: null } });
    }
    return route.fulfill({ status: 404, body: '' });
  });
  // A 1×1 grey PNG for every map tile
  await page.context().route(/^https:\/\/tile\.openstreetmap\.org\//, route => {
    seen.push(route.request().url());
    return route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' },
      body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNoAAAAggCBd81ytgAAAABJRU5ErkJggg==', 'base64') });
  });
  await page.context().route(/^https:\/\/nominatim\.openstreetmap\.org\//, route => {
    seen.push(route.request().url());
    return json(route, places);
  });
  return seen;
}
