/* Public holidays in Germany by federal state – window.Holidays, without DOM or storage (timesheet, duty-roster).
     Holidays.STATES → { BW: 'Baden-Württemberg', … }
     Holidays.of(year, state) → { 'YYYY-MM-DD': id }   ({} for an unknown or empty state)
     Holidays.on('YYYY-MM-DD', state) → id or null
     Holidays.name(id, lang) → name, lang 'de' (default) or 'en'
     Holidays.easter(year) → 'YYYY-MM-DD'
   Holidays of single municipalities (e.g. Assumption Day in parts of Bavaria) are not included. */
(function (root) {
  'use strict';
  const STATES = { BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern',
    NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen' };
  const NAMES = {
    de: {
      newYear: 'Neujahr', epiphany: 'Heilige Drei Könige', women: 'Frauentag', goodFriday: 'Karfreitag',
      easterSunday: 'Ostersonntag', easterMonday: 'Ostermontag', labour: 'Tag der Arbeit', liberation: 'Tag der Befreiung',
      ascension: 'Christi Himmelfahrt', whitSunday: 'Pfingstsonntag', whitMonday: 'Pfingstmontag', corpus: 'Fronleichnam',
      uprising: 'Jahrestag 17. Juni', assumption: 'Mariä Himmelfahrt', children: 'Weltkindertag',
      unity: 'Tag der Deutschen Einheit', reformation: 'Reformationstag', allSaints: 'Allerheiligen',
      repentance: 'Buß- und Bettag', xmas1: '1. Weihnachtstag', xmas2: '2. Weihnachtstag',
    },
    en: {
      newYear: 'New Year’s Day', epiphany: 'Epiphany', women: 'Women’s Day', goodFriday: 'Good Friday',
      easterSunday: 'Easter Sunday', easterMonday: 'Easter Monday', labour: 'Labour Day', liberation: 'Liberation Day',
      ascension: 'Ascension Day', whitSunday: 'Whit Sunday', whitMonday: 'Whit Monday', corpus: 'Corpus Christi',
      uprising: '17 June anniversary', assumption: 'Assumption Day', children: 'Children’s Day', unity: 'German Unity Day',
      reformation: 'Reformation Day', allSaints: 'All Saints’ Day', repentance: 'Day of Repentance', xmas1: 'Christmas Day',
      xmas2: 'Boxing Day',
    },
  };
  const pad = n => String(n).padStart(2, '0');
  const keyOf = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const utc = key => new Date(key + 'T00:00:00Z');
  const addDays = (key, n) => { const d = utc(key); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

  function easter(y) {   // Gregorian calendar (Meeus/Jones/Butcher)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), z = h + l - 7 * m + 114;
    return keyOf(y, Math.floor(z / 31), z % 31 + 1);
  }
  const cache = new Map();
  function of(y, state) {   // → { key: holiday id }
    const id = y + state;
    if (cache.has(id)) return cache.get(id);
    const out = {}, E = easter(y);
    const is = list => list.split(' ').includes(state);
    const fix = (m, d, name) => { out[keyOf(y, m, d)] = name; };
    const mov = (n, name) => { out[addDays(E, n)] = name; };
    if (STATES[state]) {
      fix(1, 1, 'newYear'); mov(-2, 'goodFriday'); mov(1, 'easterMonday'); fix(5, 1, 'labour'); mov(39, 'ascension'); mov(50, 'whitMonday');
      fix(10, 3, 'unity'); fix(12, 25, 'xmas1'); fix(12, 26, 'xmas2');
      if (is('BW BY ST')) fix(1, 6, 'epiphany');
      if ((state === 'BE' && y >= 2019) || (state === 'MV' && y >= 2023)) fix(3, 8, 'women');
      if (state === 'BE' && (y === 2020 || y === 2025)) fix(5, 8, 'liberation');
      if (state === 'BE' && y === 2028) fix(6, 17, 'uprising');
      if (state === 'BB') { mov(0, 'easterSunday'); mov(49, 'whitSunday'); }
      if (is('BW BY HE NW RP SL')) mov(60, 'corpus');
      if (state === 'SL') fix(8, 15, 'assumption');
      if (state === 'TH' && y >= 2019) fix(9, 20, 'children');
      if (is('BB MV SN ST TH') || y === 2017 || (is('HB HH NI SH') && y >= 2018)) fix(10, 31, 'reformation');
      if (is('BW BY NW RP SL')) fix(11, 1, 'allSaints');
      // Wednesday before 23 November, so always 16–22 November
      if (state === 'SN') for (let d = 16; d <= 22; d++) if (utc(keyOf(y, 11, d)).getUTCDay() === 3) fix(11, d, 'repentance');
    }
    cache.set(id, out);
    return out;
  }
  const on = (key, state) => of(+key.slice(0, 4), state)[key] || null;
  const name = (id, lang) => (NAMES[lang] || NAMES.de)[id] || '';
  root.Holidays = { STATES, easter, of, on, name };
})(typeof self !== 'undefined' ? self : globalThis);
