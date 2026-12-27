/* Which special day is when – window.SpecialDays, without DOM (needs days.js and assets/shared/holidays.js for Easter).
     SpecialDays.TOPICS, SpecialDays.ENTRIES   → [{ when, topic, origin, de, en, noteDe, noteEn }, …]
     SpecialDays.dateOf(when, year)            → 'YYYY-MM-DD' or null (29 February in other years)
     SpecialDays.shift('YYYY-MM-DD', n)        → the day n days later
     SpecialDays.of(year)                      → Map 'YYYY-MM-DD' → entries, every day of the year in order */
(function (root) {
  'use strict';
  const TOPICS = ['food', 'nature', 'fun', 'culture', 'science', 'health', 'people', 'memory'];
  const ENTRIES = root.SPECIAL_DAYS.trim().split('\n').map(line => {
    const [head, de, en, noteDe = '', noteEn = ''] = line.split('|');
    const [when, topic, origin] = head.split(' ');
    return { when, topic, origin, de, en, noteDe, noteEn };
  });
  // Calendar days in UTC, so that no clock change gets in the way
  const utc = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
  const key = date => date.toISOString().slice(0, 10);
  const plus = (date, n) => utc(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate() + n);

  function dateOf(when, year) {
    let m;
    if ((m = /^(\d\d)-(\d\d)$/.exec(when))) {
      const d = utc(year, +m[1], +m[2]);
      return d.getUTCMonth() + 1 === +m[1] ? key(d) : null;
    }
    if ((m = /^([EAY])([+-]\d+)$/.exec(when))) {
      if (m[1] === 'E') return key(plus(new Date(root.Holidays.easter(year) + 'T00:00:00Z'), +m[2]));
      if (m[1] === 'Y') return key(utc(year, 1, +m[2]));
      const advent = utc(year, 11, 27);   // first Sunday in Advent: 27 November to 3 December
      return key(plus(advent, (7 - advent.getUTCDay()) % 7 + +m[2]));
    }
    if ((m = /^(\d\d)\/end$/.exec(when))) return key(utc(year, +m[1] + 1, 0));
    if (when === '10/-1/w') {
      let d = utc(year, 10, 30);
      while (d.getUTCDay() % 6 === 0) d = plus(d, -1);
      return key(d);
    }
    if ((m = /^(\d\d)\/(-1|[1-4])\/([0-6])$/.exec(when))) {
      if (m[2] === '-1') { const last = utc(year, +m[1] + 1, 0); return key(plus(last, -((last.getUTCDay() - +m[3] + 7) % 7))); }
      const first = utc(year, +m[1], 1);
      return key(plus(first, (+m[3] - first.getUTCDay() + 7) % 7 + (+m[2] - 1) * 7));
    }
    throw new Error('unknown date rule: ' + when);
  }

  const cache = new Map();
  const rank = e => e.topic === 'memory' ? 0 : /^\d\d-/.test(e.when) ? 2 : 1;
  function of(year) {
    if (cache.has(year)) return cache.get(year);
    const days = new Map();
    for (let d = utc(year, 1, 1); d.getUTCFullYear() === year; d = plus(d, 1)) days.set(key(d), []);
    for (const e of ENTRIES) { const k = dateOf(e.when, year); if (k) days.get(k).push(e); }
    for (const list of days.values()) list.sort((a, b) => rank(a) - rank(b));   // stable: otherwise the order of days.js
    cache.set(year, days);
    return days;
  }
  const shift = (day, n) => key(plus(new Date(day + 'T00:00:00Z'), n));
  root.SpecialDays = { TOPICS, ENTRIES, dateOf, of, shift };
})(typeof self !== 'undefined' ? self : globalThis);
