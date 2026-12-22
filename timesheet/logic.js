// Timesheet: all calculations, without DOM or storage (window.Hours). Times are 'HH:MM' strings of the
// wall clock, days are 'YYYY-MM-DD', amounts are minutes. index.html shows and saves.
//
// Settings: { name, state, law, models: [{ id, name, from, days: [min Mo … So], start, end, pause }],
//             extra: { 'YYYY-MM-DD': name }, years: { '2026': { carry, vacCarry, vac } } }   (missing year value = automatic)
// Entry:    { type, half, start, end, pause, breaks: [[from, to]], mobile, note }
//             pause = break minutes without times, breaks = breaks with times (last one open: to = '')
(function (root) {
  'use strict';
  // timed: worked hours count · credit: the planned time counts · flex: planned time stays, nothing counts
  // (time off for overtime) · unpaid: no planned time
  const TYPES = { work: 'timed', training: 'timed', vacation: 'credit', sick: 'credit', child: 'credit', paid: 'credit', flex: 'flex', unpaid: 'unpaid' };
  const STATES = { BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern',
    NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen' };
  const DAY = 1440;
  const MAX_OPEN = 16 * 60;   // a day clocked in and never out counts as forgotten after this time
  const pad = n => String(n).padStart(2, '0');

  /* ---------- Days and times ---------- */
  const keyOf = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const utc = key => new Date(key + 'T00:00:00Z');
  const validKey = key => /^(19|20|21)\d\d-\d\d-\d\d$/.test(key) && !isNaN(utc(key)) && utc(key).toISOString().slice(0, 10) === key;
  const addDays = (key, n) => { const d = utc(key); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const weekday = key => (utc(key).getUTCDay() + 6) % 7;   // 0 = Monday
  const monthDays = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const clock = s => { const x = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s || ''); return x ? x[1] * 60 + +x[2] : null; };
  function range(from, to) { const out = []; for (let k = from; k <= to && out.length < 400; k = addDays(k, 1)) out.push(k); return out; }

  /* ---------- Public holidays in Germany (by federal state) ---------- */
  function easter(y) {   // Gregorian calendar (Meeus/Jones/Butcher)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), z = h + l - 7 * m + 114;
    return keyOf(y, Math.floor(z / 31), z % 31 + 1);
  }
  const cache = new Map();
  function holidays(y, state) {   // → { key: holiday id }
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
      if (state === 'SN') for (let d = 16; d <= 22; d++) if (weekday(keyOf(y, 11, d)) === 2) fix(11, d, 'repentance');
    }
    cache.set(id, out);
    return out;
  }
  /** Holiday of a day: { id } from the calendar or { name } entered by the user, else null */
  function holiday(s, key) {
    if (s.extra[key]) return { name: s.extra[key] };
    const id = holidays(+key.slice(0, 4), s.state)[key];
    return id ? { id } : null;
  }

  /* ---------- Planned time ---------- */
  /** The working time model of a day: the one that started last; before the first start the earliest */
  function modelFor(s, key) {
    const list = [...s.models].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
    return list.filter(m => m.from <= key).pop() || list[0];
  }
  const planned = (s, key) => (holiday(s, key) ? 0 : modelFor(s, key).days[weekday(key)]);

  /* ---------- One entry ---------- */
  /** Times of an entry in minutes from midnight of its day (after midnight > 1440). now: same scale, for a running day */
  function times(e, now) {
    const s = clock(e.start);
    const pauses = [];
    if (s === null) return { start: null, end: null, gross: 0, pause: 0, net: 0, pauses };
    const after = (t, base) => (t < base ? t + DAY : t);
    const c = clock(e.end);
    const end = c !== null ? after(c, s) : (now == null ? null : Math.max(s, now));
    let pause = e.pause || 0;
    for (const [a, b] of e.breaks || []) {
      if (clock(a) === null) continue;
      const from = after(clock(a), s), to = clock(b) !== null ? after(clock(b), from) : end;
      if (to !== null && to > from) { pauses.push([from, to]); pause += to - from; }
    }
    const gross = end === null ? 0 : end - s;
    return { start: s, end, gross, pause, net: Math.max(0, gross - pause), pauses };
  }
  /** Checks an entry from the form or an agent → null or an error code */
  function check(e) {
    const mode = TYPES[e.type];
    if (!mode) return 'type';
    if (mode !== 'timed' && !e.half) return null;
    const s = clock(e.start), end = clock(e.end), breaks = e.breaks || [];
    if (s === null) return mode === 'timed' || end !== null || e.pause || breaks.length ? 'start' : null;
    if (!Number.isInteger(e.pause) || e.pause < 0 || e.pause >= DAY) return 'pause';
    if (end === s) return 'same';
    const t = times(e, end === null ? s + DAY - 1 : undefined);
    let last = s;
    for (let i = 0; i < breaks.length; i++) {
      const [a, b] = breaks[i].map(clock);
      const open = b === null && end === null && i === breaks.length - 1 && !breaks[i][1];
      if (a === null || (b === null && !open) || a === b) return 'breakTimes';
      const from = a < s ? a + DAY : a, to = open ? from : (b < from % DAY ? b + DAY * (Math.floor(from / DAY) + 1) : b + DAY * Math.floor(from / DAY));
      if (from < last || to > t.end) return 'breakRange';
      last = to;
    }
    return t.pause >= t.gross ? 'pauseLong' : null;
  }
  /** Only the fields that mean something, in a fixed form (for saving) */
  function clean(e) {
    if (!e || typeof e !== 'object' || !TYPES[e.type]) return null;
    const mode = TYPES[e.type], half = mode !== 'timed' && !!e.half;
    const out = { type: e.type };
    if (half) out.half = true;
    if ((mode === 'timed' || half) && clock(e.start) !== null) {
      out.start = e.start;
      out.end = clock(e.end) !== null ? e.end : '';
      out.pause = Number.isInteger(e.pause) && e.pause > 0 && e.pause < DAY ? e.pause : 0;
      out.breaks = (Array.isArray(e.breaks) ? e.breaks : []).filter(b => Array.isArray(b) && clock(b[0]) !== null)
        .map(b => [b[0], clock(b[1]) !== null ? b[1] : '']).slice(0, 20);
      if (e.mobile) out.mobile = true;
    } else if (mode === 'timed') return null;
    const note = String(e.note || '').trim().slice(0, 200);
    if (note) out.note = note;
    return out;
  }

  /* ---------- One day ---------- */
  /** now = { key, min }: today and the minutes since midnight. status: free (nothing planned, nothing entered), future,
      missing (planned, in the past, no entry), running, noEnd (forgotten to clock out), done.
      Only "done" days up to today count in a balance. */
  function day(s, entries, key, now, first) {
    const plan = planned(s, key), e = entries[key] || null;
    const d = { key, holiday: holiday(s, key), planned: plan, target: plan, entry: e, work: 0, pause: 0, credit: 0, actual: 0, diff: 0, days: 0, status: 'free' };
    if (!e) {
      if (plan > 0) d.status = key > now.key ? 'future' : key < now.key && first && key >= first ? 'missing' : 'none';
      return d;
    }
    const mode = TYPES[e.type], share = mode === 'timed' ? 0 : e.half ? 0.5 : 1;
    if (mode === 'unpaid') d.target = Math.round(plan * (1 - share));
    if (mode === 'credit') d.credit = Math.round(plan * share);
    if (plan > 0) d.days = share;
    d.status = 'done';
    if (e.start) {
      const since = now.min + (utc(now.key) - utc(key)) / 60000;
      const open = !e.end, running = open && since - clock(e.start) <= MAX_OPEN && since >= 0;
      const t = times(e, running ? since : undefined);
      d.times = t; d.work = t.net; d.pause = t.pause;
      if (open) d.status = running ? 'running' : 'noEnd';
      d.onBreak = running && !!e.breaks.length && !e.breaks[e.breaks.length - 1][1];
    }
    d.actual = d.work + d.credit;
    d.diff = d.actual - d.target;
    return d;
  }
  const firstKey = entries => Object.keys(entries).sort()[0] || null;

  /** Totals of a period. Balance = finished days up to today; days = absences by type (half days 0.5) */
  function sum(s, entries, from, to, now) {
    const r = { days: [], planned: 0, target: 0, work: 0, credit: 0, actual: 0, diff: 0, pause: 0, missing: 0, noEnd: 0, mobile: 0, worked: 0, types: {}, vacPlanned: 0 };
    const first = firstKey(entries);
    for (const key of range(from, to)) {
      const d = day(s, entries, key, now, first);
      r.days.push(d);
      r.planned += d.planned;
      if (d.status === 'missing') r.missing++;
      if (d.status === 'noEnd') r.noEnd++;
      if (d.days) {
        r.types[d.entry.type] = (r.types[d.entry.type] || 0) + d.days;
        if (d.entry.type === 'vacation' && key > now.key) r.vacPlanned += d.days;
      }
      if (d.status !== 'done' || key > now.key) continue;
      for (const k of ['target', 'work', 'credit', 'actual', 'diff', 'pause']) r[k] += d[k];
      if (d.work) { r.worked++; if (d.entry.mobile) r.mobile++; }
    }
    return r;
  }
  const month = (s, entries, y, m, now) => sum(s, entries, keyOf(y, m, 1), keyOf(y, m, monthDays(y, m)), now);
  function week(s, entries, key, now) { const mo = addDays(key, -weekday(key)); return sum(s, entries, mo, addDays(mo, 6), now); }

  /** A year with what comes over from the year before (automatic unless entered by hand) */
  function year(s, entries, y, now) {
    const used = [...Object.keys(entries).map(k => +k.slice(0, 4)), ...Object.keys(s.years).map(Number)];
    let prev = null, vac = null;
    for (let i = Math.min(y, ...used); i <= y; i++) {
      const set = s.years[i] || {}, r = sum(s, entries, keyOf(i, 1, 1), keyOf(i, 12, 31), now);
      if (set.vac != null) vac = set.vac;
      r.autoCarry = prev ? prev.balance : 0;
      r.autoVacCarry = prev && prev.vacLeft != null ? prev.vacLeft : 0;
      r.vac = vac;
      r.carry = set.carry != null ? set.carry : r.autoCarry;
      r.vacCarry = set.vacCarry != null ? set.vacCarry : r.autoVacCarry;
      r.balance = r.carry + r.diff;
      r.vacUsed = r.types.vacation || 0;
      r.vacLeft = vac == null ? null : vac + r.vacCarry - r.vacUsed;
      prev = r;
    }
    return prev;
  }

  /* ---------- Clocking in and out ---------- */
  /** The day the buttons work on: today, or yesterday while a night shift is still running */
  function currentKey(s, entries, now) {
    if (entries[now.key] && entries[now.key].start) return now.key;
    const y = addDays(now.key, -1);
    return entries[y] && day(s, entries, y, now).status === 'running' ? y : now.key;
  }
  /** action: start (clock in, end a break, or go on after clocking out), break, end → new entry; null = not possible now */
  function punch(e, action, time) {
    const c = e ? { ...e, breaks: (e.breaks || []).map(b => [...b]) } : { type: 'work', breaks: [] };
    const last = c.breaks[c.breaks.length - 1], onBreak = !!last && !last[1];
    const closeBreak = () => { if (last[0] === time) c.breaks.pop(); else last[1] = time; };
    if (action === 'start') {
      if (!c.start) { c.start = time; c.end = ''; c.pause = 0; c.breaks = []; }
      else if (c.end) {   // back again: the gap is a break
        const s = clock(c.start), rel = t => (clock(t) - s + DAY) % DAY;
        if (rel(time) > rel(c.end)) c.breaks.push([c.end, time]);
        c.end = '';
      } else if (onBreak) closeBreak();
      else return null;
    } else {
      if (!c.start || c.end) return null;
      if (action === 'break') { if (onBreak) return null; c.breaks.push([time, '']); }
      else { if (onBreak) closeBreak(); c.end = time; }
    }
    return c;
  }

  /* ---------- Hints: German Working Hours Act (ArbZG §§ 3–5), adults ---------- */
  function hints(s, entries, key, now) {
    const d = day(s, entries, key, now), out = [];
    if (!d.times || d.status === 'noEnd') return out;
    const e = d.entry, prev = entries[addDays(key, -1)];
    const real = (e.pause || 0) + d.times.pauses.reduce((n, [a, b]) => n + (b - a >= 15 ? b - a : 0), 0);   // only from 15 minutes
    if (d.work > 600) out.push('tenHours');
    if (d.work > 540 && real < 45) out.push('pause45');
    else if (d.work > 360 && real < 30) out.push('pause30');
    if (prev && prev.start && prev.end && d.times.start + DAY - times(prev).end < 660) out.push('rest11');
    return out;
  }

  /* ---------- Settings, amounts ---------- */
  const defaults = () => ({ name: '', state: '', law: true, models: [{ id: 'm1', name: '', from: '', days: [480, 480, 480, 480, 480, 0, 0], start: '08:00', end: '16:30', pause: 30 }], extra: {}, years: {} });
  function cleanSettings(x) {
    const s = defaults();
    if (!x || typeof x !== 'object') return s;
    if (typeof x.name === 'string') s.name = x.name.slice(0, 80);
    if (STATES[x.state]) s.state = x.state;
    s.law = x.law !== false;
    const minutes = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
    const models = (Array.isArray(x.models) ? x.models : []).filter(m => m && Array.isArray(m.days) && m.days.length === 7 && m.days.every(v => minutes(v, DAY)));
    if (models.length) {
      s.models = models.map((m, i) => ({ id: String(m.id || 'm' + (i + 1)), name: String(m.name || '').slice(0, 40), from: validKey(m.from) ? m.from : '', days: [...m.days],
        start: clock(m.start) === null ? '' : m.start, end: clock(m.end) === null ? '' : m.end, pause: minutes(m.pause, DAY - 1) ? m.pause : 0 }));
    }
    for (const [k, v] of Object.entries(x.extra || {})) if (validKey(k) && typeof v === 'string' && v) s.extra[k] = v.slice(0, 60);
    for (const [k, v] of Object.entries(x.years || {})) {
      if (!/^\d{4}$/.test(k) || !v) continue;
      const y = {};
      for (const f of ['carry', 'vacCarry', 'vac']) if (Number.isFinite(v[f])) y[f] = v[f];
      if (Object.keys(y).length) s.years[k] = y;
    }
    return s;
  }
  function cleanEntries(x) {
    const out = {};
    for (const [k, v] of Object.entries(x && typeof x === 'object' ? x : {})) { const e = validKey(k) && clean(v); if (e) out[k] = e; }
    return out;
  }
  /** 90 → "1:30", -5 → "−0:05"; sign: also "+" */
  function dur(min, sign) {
    const n = Math.round(min), a = Math.abs(n);
    return (n < 0 ? '−' : sign && n > 0 ? '+' : '') + Math.floor(a / 60) + ':' + pad(a % 60);
  }
  /** "7:48", "7,8", "-3:30" → minutes; NaN if it is not a time */
  function parseDur(text) {
    const t = String(text).trim().replace(/[−–]/g, '-').replace(/\s*h$/i, '');
    let x = /^([+-]?)(\d{1,5}):([0-5]\d)$/.exec(t);
    if (x) return (x[1] === '-' ? -1 : 1) * (x[2] * 60 + +x[3]);
    x = /^([+-]?)(\d{1,5}(?:[.,]\d{1,2})?)$/.exec(t);
    return x ? (x[1] === '-' ? -1 : 1) * Math.round(x[2].replace(',', '.') * 60) : NaN;
  }

  root.Hours = { TYPES, STATES, keyOf, validKey, addDays, weekday, monthDays, clock, range, easter, holidays, holiday, modelFor, planned, times, check, clean, day, sum, month, week, year,
    firstKey, currentKey, punch, hints, defaults, cleanSettings, cleanEntries, dur, parseDur };
})(globalThis);
