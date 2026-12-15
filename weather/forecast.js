/* Weather forecast and observations of the DWD (MOSMIX, SYNOP via Bright Sky) without DOM – window.Forecast.
   Bright Sky units ("dwd"): °C, km/h, hPa, mm, minutes of sunshine, % for clouds and probabilities.
   Usage:
     Forecast.hours(json) → compact hourly rows (see slim) sorted by time
     Forecast.days(hours, timeZone) → [{ date: 'YYYY-MM-DD', min, max, rain, prob, wind, gust, sun, icon, n }]
     Forecast.current(json) → compact current observation or null
     Forecast.alerts(json) → compact DWD warnings, most severe first
     Forecast.districtAlerts(json) → all warnings in Germany by district; Forecast.districtLevels(list, ms) → { ags: level }
     Forecast.compass(deg) → 'N', 'NO' … index 0 … 7   Forecast.ICONS: the icon names Bright Sky uses */
(function (root) {
  'use strict';
  const ICONS = ['clear-day', 'clear-night', 'partly-cloudy-day', 'partly-cloudy-night', 'cloudy', 'fog', 'wind', 'rain', 'sleet', 'snow', 'hail', 'thunderstorm'];
  const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const icon = v => (ICONS.includes(v) ? v : null);

  // One hour of forecast: only what the app shows (keeps the offline copy small)
  function slim(w) {
    return {
      t: Date.parse(w.timestamp), temp: num(w.temperature), icon: icon(w.icon), rain: num(w.precipitation),
      prob: num(w.precipitation_probability), wind: num(w.wind_speed), gust: num(w.wind_gust_speed), dir: num(w.wind_direction),
      sun: num(w.sunshine), cloud: num(w.cloud_cover), cond: typeof w.condition === 'string' ? w.condition.slice(0, 20) : null,
    };
  }
  function hours(json) {
    const list = json && Array.isArray(json.weather) ? json.weather : [];
    return list.map(slim).filter(h => Number.isFinite(h.t)).sort((a, b) => a.t - b.t);
  }

  // Calendar date of a moment in a time zone (en-CA formats as YYYY-MM-DD)
  function dateKey(t, timeZone) {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t); } catch (_) {
      const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
  }
  function hourOf(t, timeZone) {
    try { return +new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(t); } catch (_) { return new Date(t).getHours(); }
  }
  // Icon of a day: the worst weather that comes in daytime (thunderstorm > hail > snow > sleet > rain), otherwise
  // the sky by the mean cloud cover of 8–20 h
  const SEVERE = ['thunderstorm', 'hail', 'snow', 'sleet', 'rain'];
  function dayIcon(list, timeZone) {
    const day = list.filter(h => { const hr = hourOf(h.t, timeZone); return hr >= 8 && hr <= 20; });
    const use = day.length ? day : list;
    for (const s of SEVERE) {
      const n = use.filter(h => h.icon === s).length;
      if (n >= 2 || (n && (s === 'thunderstorm' || s === 'hail'))) return s;
    }
    const clouds = use.map(h => h.cloud).filter(v => v != null);
    if (use.filter(h => h.icon === 'fog').length >= use.length / 2) return 'fog';
    if (!clouds.length) return use.find(h => h.icon)?.icon || null;
    const c = clouds.reduce((a, b) => a + b, 0) / clouds.length;
    return c < 25 ? 'clear-day' : c < 75 ? 'partly-cloudy-day' : 'cloudy';
  }
  function days(hrs, timeZone) {
    const map = new Map();
    for (const h of hrs) {
      const k = dateKey(h.t, timeZone);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(h);
    }
    const out = [];
    for (const [date, list] of map) {
      const vals = f => list.map(f).filter(v => v != null);
      const temps = vals(h => h.temp), rains = vals(h => h.rain), probs = vals(h => h.prob), winds = vals(h => h.wind),
        gusts = vals(h => h.gust), suns = vals(h => h.sun);
      out.push({
        date, n: list.length,
        min: temps.length ? Math.min(...temps) : null, max: temps.length ? Math.max(...temps) : null,
        rain: rains.length ? Math.round(rains.reduce((a, b) => a + b, 0) * 10) / 10 : null,
        prob: probs.length ? Math.max(...probs) : null,
        wind: winds.length ? Math.max(...winds) : null, gust: gusts.length ? Math.max(...gusts) : null,
        sun: suns.length ? Math.round(suns.reduce((a, b) => a + b, 0)) : null,
        icon: dayIcon(list, timeZone),
      });
    }
    return out;
  }

  function current(json) {
    const w = json && json.weather;
    if (!w || typeof w !== 'object') return null;
    const src = json.sources && json.sources.find(s => s.id === w.source_id);
    return {
      t: Date.parse(w.timestamp), temp: num(w.temperature), icon: icon(w.icon), cond: typeof w.condition === 'string' ? w.condition.slice(0, 20) : null,
      wind: num(w.wind_speed_10), gust: num(w.wind_gust_speed_10), dir: num(w.wind_direction_10), hum: num(w.relative_humidity),
      pressure: num(w.pressure_msl), rain: num(w.precipitation_60), cloud: num(w.cloud_cover), dew: num(w.dew_point), vis: num(w.visibility),
      station: src && typeof src.station_name === 'string' ? src.station_name.slice(0, 60) : null,
      distance: src ? num(src.distance) : null,
    };
  }

  const SEVERITY = { extreme: 4, severe: 3, moderate: 2, minor: 1 };
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  function alerts(json) {
    const list = json && Array.isArray(json.alerts) ? json.alerts : [];
    return list.map(a => ({
      id: String(a.id), severity: SEVERITY[a.severity] ? a.severity : 'minor',
      onset: Date.parse(a.onset), expires: Date.parse(a.expires),
      headline: { de: str(a.headline_de, 200), en: str(a.headline_en, 200) },
      description: { de: str(a.description_de, 2000), en: str(a.description_en, 2000) },
      instruction: { de: str(a.instruction_de, 2000), en: str(a.instruction_en, 2000) },
    })).sort((a, b) => SEVERITY[b.severity] - SEVERITY[a.severity] || a.onset - b.onset);
  }

  /* All warnings in Germany (/alerts without a place) by district: Bright Sky lists the DWD warn cells of the
     municipalities (8 + 8-digit AGS, Berlin and Hamburg districts 7 + …); their first 5 digits after the type are the
     AGS of the district (weather/districts.js). → [{ id, level 1–4, onset, expires, headline, districts: [ags] }] */
  function districtAlerts(json) {
    const list = json && Array.isArray(json.alerts) ? json.alerts : [];
    return list.map(a => {
      const ags = new Set();
      for (const c of Array.isArray(a.warn_cell_ids) ? a.warn_cell_ids : []) {
        const s = String(c);
        if (/^[78]\d{8}$/.test(s)) ags.add(s.slice(1, 6));
      }
      return {
        id: String(a.id), level: SEVERITY[a.severity] || 1, onset: Date.parse(a.onset), expires: Date.parse(a.expires),
        headline: { de: str(a.headline_de, 200), en: str(a.headline_en, 200) }, districts: [...ags].sort(),
      };
    }).filter(a => a.districts.length).sort((a, b) => b.level - a.level || a.onset - b.onset);
  }
  // Highest level per district at a moment → { ags: level }
  function districtLevels(list, at) {
    const out = {};
    for (const a of list || []) {
      if (a.onset > at || !(a.expires > at)) continue;
      for (const g of a.districts) if (!(out[g] >= a.level)) out[g] = a.level;
    }
    return out;
  }

  const compass = deg => (deg == null ? null : Math.round(((deg % 360) + 360) % 360 / 45) % 8);

  root.Forecast = { ICONS, hours, days, current, alerts, districtAlerts, districtLevels, compass, dateKey };
})(typeof window !== 'undefined' ? window : globalThis);
