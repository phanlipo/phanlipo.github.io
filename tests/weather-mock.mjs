// Stand-in for Bright Sky (api.brightsky.dev, DWD data) and Nominatim for the weather tests – Playwright routes,
// nothing leaves the machine. The answers have the shape of the real API (checked against it in December 2026).
import { deflateSync } from 'node:zlib';

export const API = 'https://api.brightsky.dev';
/** For test.use({ allowedProblems }) – the page talks to these (routed) services on purpose */
export const WEATHER_PROBLEMS = /air-quality-api\.open-meteo\.com|api\.brightsky\.dev|tile\.openstreetmap\.org|nominatim\.openstreetmap\.org/;
/** Fixed "now" of the tests (with timezoneId Europe/Berlin: 13:00 local time) */
export const NOW = Date.parse('2026-12-06T12:00:00Z');
/** Braunschweig */
export const PLACE = { lat: 52.27, lon: 10.52 };

/* ---------- RADOLAN projection, written independently of weather/radar.js (Snyder, polar stereographic on WGS84;
   reference values from PROJ in the spec) ---------- */
const A = 6378137, B = 6356752.3142451802, E = Math.sqrt(1 - B * B / (A * A)), RAD = Math.PI / 180;
const t = p => Math.tan(Math.PI / 4 - p / 2) / ((1 - E * Math.sin(p)) / (1 + E * Math.sin(p))) ** (E / 2);
const m = p => Math.cos(p) / Math.sqrt(1 - (E * Math.sin(p)) ** 2);
export function grid(lat, lon) {
  const r = A * m(60 * RAD) / t(60 * RAD) * t(lat * RAD), d = (lon - 10) * RAD;
  return { x: (r * Math.sin(d) + 543196.83521776402) / 1000, y: (r * Math.cos(d) - 3622588.8619310018) / 1000 };
}

/** Bright Sky radar answer for a bbox; rain(col, row, time) → mm/h. Frames every 5 min from `from` to `to`;
    the latest measurement is `measuredUntil`, later frames are nowcast. */
export function radarAnswer(bbox, from, to, measuredUntil, rain) {
  const [top, left, bottom, right] = bbox, W = right - left + 1, H = bottom - top + 1;
  const radar = [];
  for (let time = Math.ceil(from / 300000) * 300000; time <= to; time += 300000) {
    const buf = Buffer.alloc(W * H * 2);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const mmh = rain(left + c, top + r, time);
      if (mmh > 0) buf.writeUInt16LE(Math.min(4095, Math.round(mmh / 0.12)), (r * W + c) * 2);
    }
    const src = new Date(Math.min(time, measuredUntil)).toISOString().replace('.000Z', '+00:00');
    radar.push({ timestamp: new Date(time).toISOString().replace('.000Z', '+00:00'), source: `RADARCOMP::RV::${src}`,
      precipitation_5: deflateSync(buf).toString('base64') });
  }
  return { radar, geometry: { type: 'Polygon', coordinates: [] } };
}

/** Hourly MOSMIX-like forecast from `from` for 11 days; temperature follows a daily wave, rain on the 2nd day */
export function weatherAnswer(from, { station = 'BRAUNSCHWEIG' } = {}) {
  const weather = [];
  const start = Math.floor(from / 3600000) * 3600000;
  for (let i = 0; i < 24 * 11; i++) {
    const ts = start + i * 3600000, h = new Date(ts).getUTCHours() + 1; // local hour (CET)
    const day = Math.floor((ts - Date.parse('2026-12-06T00:00:00+01:00')) / 864e5);
    const rainy = day === 1 && h >= 10 && h <= 15;
    weather.push({
      timestamp: new Date(ts).toISOString().replace('.000Z', '+00:00'), source_id: 2382,
      precipitation: rainy ? 0.8 : 0, pressure_msl: 1020, sunshine: rainy ? 0 : 30,
      temperature: Math.round((2 + day * 0.5 + 4 * Math.sin((h - 9) / 24 * 2 * Math.PI)) * 10) / 10,
      wind_direction: 270, wind_speed: 12 + day, cloud_cover: rainy ? 100 : 40, dew_point: -1, relative_humidity: null,
      visibility: 20000, wind_gust_direction: null, wind_gust_speed: 25 + day, condition: rainy ? 'rain' : 'dry',
      precipitation_probability: rainy ? 80 : 5, precipitation_probability_6h: null, solar: 0.1,
      icon: rainy ? 'rain' : h >= 8 && h <= 16 ? 'partly-cloudy-day' : 'partly-cloudy-night',
    });
  }
  return { weather, sources: [{ id: 2382, dwd_station_id: '00662', observation_type: 'forecast', lat: 52.29, lon: 10.45, height: 81, station_name: station, distance: 5200 }] };
}

export const CURRENT = {
  weather: { source_id: 303711, timestamp: '2026-12-06T11:50:00+00:00', cloud_cover: 88, condition: 'dry', dew_point: -2.1,
    precipitation_60: 0.2, pressure_msl: 1018.4, relative_humidity: 91, visibility: 7700, wind_direction_10: 290, wind_speed_10: 14.4,
    wind_gust_speed_10: 31.7, temperature: 3.4, icon: 'cloudy' },
  sources: [{ id: 303711, dwd_station_id: '00662', observation_type: 'synop', lat: 52.29, lon: 10.45, station_name: 'Braunschweig', distance: 5600 }],
};

export const ALERTS = {
  alerts: [{ id: 3081503, alert_id: 'x', effective: '2026-12-06T10:26:00+00:00', onset: '2026-12-06T11:00:00+00:00', expires: '2026-12-07T09:00:00+00:00',
    category: 'met', response_type: 'prepare', urgency: 'immediate', severity: 'minor', certainty: 'likely', event_code: 22, event_en: 'frost', event_de: 'FROST',
    headline_en: 'Official WARNING of FROST', headline_de: 'Amtliche WARNUNG vor FROST', description_en: 'There is a risk of frost (level 1 of 2).',
    description_de: 'Es tritt leichter Frost um -2 °C auf.', instruction_en: '', instruction_de: '', status: 'actual' }],
  location: { warn_cell_id: 103101000, name: 'Stadt Braunschweig' },
};

/** A rain band moving east at 60 km/h: its front reaches the column of PLACE `arrive` ms after NOW, `width` km wide */
export function band({ arrive = 25 * 60000, width = 30, rate = 3 } = {}) {
  const px = grid(PLACE.lat, PLACE.lon).x;
  return (col, row, time) => {
    const front = px + (time - NOW - arrive) / 60000; // 1 km per minute
    return col <= front && col > front - width ? rate : 0;
  };
}

/** Routes the services. Options: rain(col,row,time) for the radar, current (null → 404, or a function(url) → answer
    or null), alerts (for a place), alertsAll (/alerts without a place: all of Germany), weather.
    Returns the list of requests (method + URL) for checks. */
export async function mockWeather(page, { rain = () => 0, current = CURRENT, alerts = ALERTS, alertsAll = { alerts: [] }, weather = null, measuredUntil = NOW - 5 * 60000, places = [] } = {}) {
  const seen = [];
  await page.context().route('https://air-quality-api.open-meteo.com/**',route=>route.fulfill({json:{hourly:{time:[]}}}));
  await page.context().route(/^https:\/\/api\.brightsky\.dev\//, async route => {
    const url = new URL(route.request().url());
    seen.push(url.pathname + url.search);
    const json = body => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (url.pathname === '/radar') {
      const bbox = url.searchParams.get('bbox').split(',').map(Number);
      return json(radarAnswer(bbox, Date.parse(url.searchParams.get('date')), Date.parse(url.searchParams.get('last_date')), measuredUntil, rain));
    }
    if (url.pathname === '/weather') return json(weather || weatherAnswer(Date.parse(url.searchParams.get('date'))));
    if (url.pathname === '/current_weather') {
      const cur = typeof current === 'function' ? current(url) : current;
      if (!cur) return route.fulfill({ status: 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"detail":"No sources match your criteria"}' });
      return json(cur);
    }
    if (url.pathname === '/alerts') return json(url.search ? alerts : alertsAll);
    return route.fulfill({ status: 404, body: '' });
  });
  await page.context().route(/^https:\/\/nominatim\.openstreetmap\.org\//, route => {
    seen.push(route.request().url());
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(places) });
  });
  return seen;
}
