/* What to wear outside – for the kids mode, without DOM – window.Outfit.
   Input are the forecast rows of Forecast.hours (temp °C, wind km/h, gust, rain mm, prob %, sun minutes, icon).
   Usage:
     Outfit.feels(temp, wind) → felt temperature (wind chill below 10 °C, otherwise the temperature)
     Outfit.summarize(rows, { current, nowcast }) → weather of a time window, dressed for its coldest part:
       { temp, tempMax, feels, feelsMax, rain, snow, storm, windy, sunny, night } or null without temperatures
       current: observation (Forecast.current) as the first row; nowcast: { known, raining, start } from the radar
     Outfit.pick(summary) → { band, precip: 'rain'|'snow'|null, items: [ITEM ids, outer to inner, head to feet], hints: [HINT ids] }
   ITEMS: the clothes in drawing order of KidFigure; the page names them (i18n 'kid.i.<id>'). */
(function (root) {
  'use strict';
  const ITEMS = ['beanie', 'cap', 'sunhat', 'sunglasses', 'scarf', 'snowsuit', 'winterjacket', 'raincoat', 'jacket', 'sweater', 'tshirt',
    'raintrousers', 'trousers', 'shorts', 'gloves', 'winterboots', 'rainboots', 'sneakers', 'sandals', 'sunscreen'];
  const HINTS = ['storm', 'wind', 'ice', 'layers', 'drink'];
  const NIGHT = ['clear-night', 'partly-cloudy-night'];
  const WET = ['rain', 'sleet', 'snow', 'hail', 'thunderstorm'];
  const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);

  // Wind chill (Environment Canada / DWD "gefühlte Temperatur" in the cold): only below 10 °C and above 4.8 km/h
  function feels(temp, wind) {
    if (temp == null) return null;
    if (temp > 10 || wind == null || wind < 4.8) return temp;
    const v = wind ** 0.16;
    return Math.min(temp, 13.12 + 0.6215 * temp - 11.37 * v + 0.3965 * temp * v);
  }

  function summarize(rows, { current = null, nowcast = null } = {}) {
    const list = (rows || []).filter(Boolean).slice();
    if (current) list.unshift({ temp: current.temp, wind: current.wind, gust: current.gust, icon: current.icon, rain: current.rain, sun: null, prob: null });
    const temps = list.map(h => num(h.temp)).filter(v => v != null);
    if (!temps.length) return null;
    const fl = list.filter(h => num(h.temp) != null).map(h => feels(h.temp, num(h.wind)));
    const icons = list.map(h => h.icon).filter(Boolean);
    let rain = list.some(h => (num(h.rain) || 0) >= 0.2 || (num(h.prob) || 0) >= 50) || icons.some(i => WET.includes(i));
    // the radar knows best for the next two hours
    if (nowcast && nowcast.known && (nowcast.raining || nowcast.start)) rain = true;
    const temp = Math.min(...temps);
    const snow = icons.some(i => i === 'snow' || i === 'sleet') || (rain && temp <= 1);
    const night = icons.length > 0 && icons.every(i => NIGHT.includes(i));
    const day = list.filter(h => !NIGHT.includes(h.icon));
    const sunnyRows = day.filter(h => (num(h.sun) || 0) >= 30 || h.icon === 'clear-day' || h.icon === 'partly-cloudy-day');
    return {
      temp, tempMax: Math.max(...temps),
      feels: Math.round(Math.min(...fl) * 10) / 10, feelsMax: Math.round(Math.max(...fl) * 10) / 10,
      rain, snow, storm: icons.includes('thunderstorm'),
      windy: list.some(h => (num(h.gust) || 0) >= 50 || (num(h.wind) || 0) >= 35),
      sunny: !night && day.length > 0 && sunnyRows.length >= Math.max(1, day.length * 0.4),
      night,
    };
  }

  function pick(s) {
    if (!s || s.feels == null) return null;
    const F = s.feels, hi = s.tempMax;
    const band = F >= 27 ? 'hot' : F >= 20 ? 'warm' : F >= 14 ? 'mild' : F >= 7 ? 'cool' : F >= 0 ? 'cold' : 'freezing';
    const snowsuit = (s.snow && F <= 3) || F <= -5;
    const has = new Set();
    // head
    if (F < 8) has.add('beanie');
    else if (s.sunny && hi >= 18) has.add(hi >= 24 ? 'sunhat' : 'cap');
    if (s.sunny && hi >= 22) has.add('sunglasses');
    if (F < 4) has.add('scarf');
    // body
    if (snowsuit) has.add('snowsuit');
    else if (F < 5) has.add('winterjacket');
    else if (s.rain) has.add('raincoat');
    else if (F < 14) has.add('jacket');
    has.add(F >= 20 ? 'tshirt' : 'sweater');
    if (s.rain && !snowsuit && F < 15) has.add('raintrousers');
    if (!snowsuit) has.add(F >= 21 && !has.has('raintrousers') ? 'shorts' : 'trousers');
    // hands and feet
    if (F < 4 || s.snow) has.add('gloves');
    has.add(snowsuit || F < 3 ? 'winterboots' : s.rain ? 'rainboots' : F >= 22 ? 'sandals' : 'sneakers');
    if (s.sunny && hi >= 18) has.add('sunscreen');
    const hints = [];
    if (s.storm) hints.push('storm');
    if (s.windy) hints.push('wind');
    if (s.rain && s.temp <= 1) hints.push('ice');
    if (s.feelsMax - F >= 8 && !snowsuit) hints.push('layers');
    if (hi >= 28) hints.push('drink');
    return { band, precip: s.snow ? 'snow' : s.rain ? 'rain' : null, items: ITEMS.filter(i => has.has(i)), hints };
  }

  root.Outfit = { ITEMS, HINTS, feels, summarize, pick };
})(typeof window !== 'undefined' ? window : globalThis);
