/* Spielzettel: template format, validation, built-in templates, scoring and print layout – no DOM
   (window.GameSheets). Drawing takes a canvas 2D context from the page.

   Template format (JSON, "format": "phanlipo-game-sheet", "version": 1) – one of four types:
     categories  Kategorien-Raster: sections[{categories[]}] ("" = leere Spalte zum Selbstbeschriften), rows, scoreColumn, rowNumbers
     tracks      Zahlenleisten: tracks[{label, color, numbers[], lock}], tally[], misses{slots, penalty}
     rounds      Runden-Matrix: rounds, roundsByPlayers{"3":20,…}, subColumns[], sumColumn, players{min,max,default}
     scorecard   Würfel-Wertung: sections[{title, categories["Name" | {name, hint}], subtotal, bonus{threshold, points}, total}],
                 finalTotal, recap, columns ("players" | "games"), players{min,max,default}
   Every type also has title and optional note. Limits are in LIMITS; validate() rejects everything else with
   error codes (the page translates them). The drafts from the issue (type category-grid, number-track,
   round-matrix, category-scorecard, rowCount, crossTally …) are accepted too and converted.

   Fill-in values are stored by cell id, built from positions (not texts): switching the language of a built-in
   template or renaming a category keeps what was entered.

   Layout: compile() turns a template into blocks of table rows; layout() measures them in "units" (1 unit =
   the base font size) and fits them into a rectangle in mm; draw() paints them on a canvas. */
(function (root) {
  'use strict';

  const FORMAT = 'phanlipo-game-sheet';
  const TYPES = ['categories', 'tracks', 'rounds', 'scorecard'];
  const LIMITS = {
    title: 40, note: 160, text: 24, label: 12, number: 4,
    sections: 3, categories: 8, categoriesTotal: 16, rows: 20,
    tracks: 6, numbers: 13, tally: 16, missSlots: 8, penalty: 99,
    rounds: 30, subColumns: 3, players: 8,
    scoreSections: 4, scoreCategories: 24, value: 999,
    templates: 30, fileBytes: 200000,
  };
  // Track colours: light fill (print and screen) and a dark ink with good contrast on it
  const COLORS = {
    red: { fill: '#f9d3ce', ink: '#8f1d14' },
    yellow: { fill: '#fbefb0', ink: '#6b5600' },
    green: { fill: '#d2ecd0', ink: '#1d5c24' },
    blue: { fill: '#d3e3f8', ink: '#1c4a87' },
    purple: { fill: '#e6d9f3', ink: '#5b2b85' },
    orange: { fill: '#fde0c2', ink: '#8a4300' },
    gray: { fill: '#e4e4e4', ink: '#333333' },
  };
  const COLOR_NAMES = Object.keys(COLORS);
  const PEN = '#1a3f8f'; // filled-in values are printed in "ballpoint blue"

  /* ================= Validation ================= */
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const str = v => (typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : null);

  // Collects problems as {code, path, max?}; returns a clean template or null
  function validate(input) {
    const errors = [];
    const err = (code, path, extra) => { errors.push(Object.assign({ code, path }, extra || {})); return null; };
    if (!isObj(input)) { err('notObject', ''); return { template: null, errors }; }
    const d = fromDraft(input);
    if (d.format != null && d.format !== FORMAT) err('format', 'format');
    if (d.version != null && d.version !== 1) err('version', 'version');
    const text = (v, path, max, required) => {
      const s = str(v);
      if (s == null) { if (required || v != null) err(required && v == null ? 'missing' : 'type', path); return ''; }
      const t = s.trim().replace(/\s+/g, ' ');
      if (required && !t) err('empty', path);
      if (t.length > max) err('tooLong', path, { max });
      return t;
    };
    const int = (v, path, min, max, def) => {
      if (v == null) { if (def === undefined) err('missing', path); return def; }
      if (!Number.isInteger(v)) { err('type', path); return def ?? min; }
      if (v < min || v > max) { err('range', path, { min, max }); return Math.min(max, Math.max(min, v)); }
      return v;
    };
    const list = (v, path, min, max) => {
      if (!Array.isArray(v)) { err(v == null ? 'missing' : 'type', path); return []; }
      if (v.length < min || v.length > max) err('count', path, { min, max });
      return v.slice(0, max);
    };
    const bool = (v, path, def) => { if (v == null) return def; if (typeof v !== 'boolean') err('type', path); return !!v; };
    const players = (v, path, def) => {
      if (v == null) return def;
      if (!isObj(v)) { err('type', path); return def; }
      const min = int(v.min, path + '.min', 1, LIMITS.players, def.min), max = int(v.max, path + '.max', 1, LIMITS.players, def.max);
      if (min > max) err('minMax', path);
      const r = { min: Math.min(min, max), max: Math.max(min, max) };
      if (v.default != null) r.default = int(v.default, path + '.default', r.min, r.max, r.min);
      return r;
    };

    const out = { format: FORMAT, version: 1 };
    out.title = text(d.title, 'title', LIMITS.title, true);
    if (!TYPES.includes(d.type)) { err(d.type == null ? 'missing' : 'typeUnknown', 'type'); return { template: null, errors }; }
    out.type = d.type;
    if (d.type === 'categories') {
      out.sections = list(d.sections, 'sections', 1, LIMITS.sections).map((s, i) => {
        const p = `sections[${i}]`;
        if (!isObj(s)) { err('type', p); return { categories: [] }; }
        // An empty category is a column with a blank heading to write in
        return { categories: list(s.categories, p + '.categories', 1, LIMITS.categories).map((c, j) => text(c, `${p}.categories[${j}]`, LIMITS.text, false)) };
      });
      if (out.sections.reduce((n, s) => n + s.categories.length, 0) > LIMITS.categoriesTotal) err('count', 'sections', { min: 1, max: LIMITS.categoriesTotal });
      out.rows = int(d.rows, 'rows', 1, LIMITS.rows);
      out.scoreColumn = bool(d.scoreColumn, 'scoreColumn', true);
      out.alternateRows = bool(d.alternateRows, 'alternateRows', true);
      out.rowNumbers = bool(d.rowNumbers, 'rowNumbers', true);
    } else if (d.type === 'tracks') {
      out.tracks = list(d.tracks, 'tracks', 1, LIMITS.tracks).map((tr, i) => {
        const p = `tracks[${i}]`;
        if (!isObj(tr)) { err('type', p); return { label: '', color: 'gray', numbers: [], lock: false }; }
        const color = tr.color == null ? COLOR_NAMES[i % COLOR_NAMES.length] : tr.color;
        if (!COLORS[color]) err('color', p + '.color', { list: COLOR_NAMES.join(', ') });
        return {
          label: text(tr.label ?? '', p + '.label', LIMITS.label, false),
          color: COLORS[color] ? color : 'gray',
          numbers: list(tr.numbers, p + '.numbers', 2, LIMITS.numbers).map((n, j) => text(n, `${p}.numbers[${j}]`, LIMITS.number, true)),
          lock: bool(tr.lock, p + '.lock', false),
        };
      });
      out.tally = list(d.tally ?? [], 'tally', 0, LIMITS.tally).map((n, i) => int(n, `tally[${i}]`, -LIMITS.value, LIMITS.value, 0));
      const m = d.misses ?? { slots: 0, penalty: 0 };
      if (!isObj(m)) { err('type', 'misses'); out.misses = { slots: 0, penalty: 0 }; } else {
        out.misses = { slots: int(m.slots, 'misses.slots', 0, LIMITS.missSlots, 0), penalty: int(m.penalty, 'misses.penalty', 0, LIMITS.penalty, 0) };
      }
    } else if (d.type === 'rounds') {
      out.players = players(d.players, 'players', { min: 2, max: 6 });
      out.rounds = int(d.rounds, 'rounds', 1, LIMITS.rounds);
      if (d.roundsByPlayers != null) {
        if (!isObj(d.roundsByPlayers)) err('type', 'roundsByPlayers');
        else {
          out.roundsByPlayers = {};
          for (const [k, v] of Object.entries(d.roundsByPlayers)) {
            const n = Number(k);
            if (!Number.isInteger(n) || n < 1 || n > LIMITS.players) { err('playersKey', 'roundsByPlayers.' + k); continue; }
            out.roundsByPlayers[n] = int(v, 'roundsByPlayers.' + k, 1, LIMITS.rounds, out.rounds);
          }
        }
      }
      out.subColumns = list(d.subColumns ?? [], 'subColumns', 0, LIMITS.subColumns).map((s, i) => text(s, `subColumns[${i}]`, LIMITS.label, true));
      // Column per player that is added up (1 = first); the others are narrower
      const nSub = Math.max(1, out.subColumns.length);
      out.sumColumn = int(d.sumColumn, 'sumColumn', 1, nSub, nSub);
      out.total = bool(d.total, 'total', true);
    } else {
      out.players = players(d.players, 'players', { min: 1, max: 6 });
      out.sections = list(d.sections, 'sections', 1, LIMITS.scoreSections).map((s, i) => {
        const p = `sections[${i}]`;
        if (!isObj(s)) { err('type', p); return { title: '', categories: [], subtotal: false, total: false }; }
        const sec = {
          title: text(s.title ?? '', p + '.title', LIMITS.text, false),
          categories: list(s.categories, p + '.categories', 1, LIMITS.scoreCategories).map((c, j) => {
            const q = `${p}.categories[${j}]`;
            if (!isObj(c)) return text(c, q, LIMITS.text, true);
            const name = text(c.name, q + '.name', LIMITS.text, true), hint = text(c.hint ?? '', q + '.hint', LIMITS.text, false);
            return hint ? { name, hint } : name;
          }),
          subtotal: bool(s.subtotal, p + '.subtotal', true),
        };
        if (s.bonus != null) {
          if (!isObj(s.bonus)) err('type', p + '.bonus');
          else sec.bonus = { threshold: int(s.bonus.threshold, p + '.bonus.threshold', 0, LIMITS.value), points: int(s.bonus.points, p + '.bonus.points', 0, LIMITS.value) };
        }
        sec.total = bool(s.total, p + '.total', !!sec.bonus);
        return sec;
      });
      if (out.sections.reduce((n, s) => n + s.categories.length, 0) > LIMITS.scoreCategories) err('count', 'sections', { min: 1, max: LIMITS.scoreCategories });
      out.finalTotal = bool(d.finalTotal, 'finalTotal', true);
      out.recap = bool(d.recap, 'recap', false);
      if (d.columns != null && !['players', 'games'].includes(d.columns)) err('columns', 'columns');
      out.columns = d.columns === 'games' ? 'games' : 'players';
    }
    if (d.note != null) { const n = text(d.note, 'note', LIMITS.note, false); if (n) out.note = n; }
    return { template: errors.length ? null : out, errors };
  }

  // Converts the draft format from the issue (and keeps everything else as it is)
  function fromDraft(d) {
    const map = { 'category-grid': 'categories', 'number-track': 'tracks', 'round-matrix': 'rounds', 'category-scorecard': 'scorecard' };
    if (!map[d.type]) return d;
    const o = { title: d.title, type: map[d.type], note: d.note };
    if (o.type === 'categories') {
      o.sections = d.sections; o.rows = d.rowCount ?? d.rows; o.scoreColumn = d.scoreColumn;
      if (d.style && typeof d.style.alternateRowFill === 'boolean') o.alternateRows = d.style.alternateRowFill;
    } else if (o.type === 'tracks') {
      o.tracks = Array.isArray(d.tracks) ? d.tracks.map((t, i) => isObj(t) ? {
        label: t.label ?? String.fromCharCode(65 + i), color: t.color, numbers: t.numbers, lock: t.lock ?? (t.endMarker === 'lock'),
      } : t) : d.tracks;
      o.tally = isObj(d.crossTally) ? d.crossTally.values : d.tally;
      if (isObj(d.misses)) o.misses = { slots: d.misses.slots, penalty: d.misses.penaltyPerMiss ?? d.misses.penalty };
    } else if (o.type === 'rounds') {
      const r = d.rounds;
      o.rounds = isObj(r) && Number.isInteger(r.from) && Number.isInteger(r.to) ? r.to - r.from + 1 : r;
      if (Array.isArray(d.playerCountLayouts)) {
        o.roundsByPlayers = {};
        for (const l of d.playerCountLayouts) if (isObj(l)) o.roundsByPlayers[l.players] = l.roundCount;
        const ns = Object.keys(o.roundsByPlayers).map(Number).filter(Number.isInteger);
        if (ns.length) o.players = { min: Math.min(...ns), max: Math.max(...ns) };
      }
      o.subColumns = d.subColumns; o.total = d.total;
    } else {
      o.players = d.playerCount; o.finalTotal = d.finalTotal;
      o.sections = Array.isArray(d.sections) ? d.sections.map(s => isObj(s) ? {
        title: s.title, categories: s.categories, subtotal: s.subtotal, bonus: s.bonus, total: s.total,
      } : s) : d.sections;
    }
    for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k];
    return o;
  }

  // A file may hold one template, a list, {"templates": […]} or the issue's {"draftTemplateExamples": […]}
  function parseFile(text) {
    if (typeof text !== 'string' || text.length > LIMITS.fileBytes) return { templates: [], errors: [{ code: 'fileSize', path: '' }] };
    let data;
    try { data = JSON.parse(text); } catch (_) { return { templates: [], errors: [{ code: 'json', path: '' }] }; }
    const items = Array.isArray(data) ? data : isObj(data) && Array.isArray(data.templates) ? data.templates
      : isObj(data) && Array.isArray(data.draftTemplateExamples) ? data.draftTemplateExamples : [data];
    if (!items.length) return { templates: [], errors: [{ code: 'noTemplates', path: '' }] };
    if (items.length > LIMITS.templates) return { templates: [], errors: [{ code: 'tooMany', path: '', max: LIMITS.templates }] };
    const templates = [], errors = [];
    items.forEach((it, i) => {
      const r = validate(it);
      if (r.template) templates.push(r.template);
      else for (const e of r.errors) errors.push(Object.assign({}, e, { path: (items.length > 1 ? `[${i}]` + (e.path ? '.' : '') : '') + e.path }));
    });
    return { templates, errors };
  }

  // Template for export: without ids/internal fields, in a stable order
  function exportTemplate(t) {
    const { id, ...rest } = t;
    return Object.assign({ format: FORMAT, version: 1 }, rest);
  }

  /* ================= Built-in templates (neutral, made up) ================= */
  const BUILTIN_IDS = ['b-categories', 'b-tracks', 'b-rounds', 'b-scorecard'];
  const TRI = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66, 78];
  const hinted = ([name, hint]) => ({ name, hint });
  const up = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(String), down = up.slice().reverse();
  const BUILTIN = {
    de: {
      'b-categories': { type: 'categories', title: 'Kategorien-Runden', rows: 8, scoreColumn: true, alternateRows: true, rowNumbers: false,
        sections: [{ categories: ['Stadt', 'Land', 'Fluss', 'Tier', 'Beruf', 'Name'] }, { categories: ['Pflanze', 'Sport', 'Haushalt', 'Schule', 'Lebensmittel', ''] }],
        note: 'Je Runde ein Buchstabe. Doppelte Antworten 5, einzigartige 10 Punkte.' },
      'b-tracks': { type: 'tracks', title: 'Zahlenleisten',
        tracks: [{ label: 'Rot', color: 'red', numbers: up, lock: true }, { label: 'Gelb', color: 'yellow', numbers: up, lock: true },
          { label: 'Grün', color: 'green', numbers: down, lock: true }, { label: 'Blau', color: 'blue', numbers: down, lock: true }],
        tally: TRI, misses: { slots: 4, penalty: 5 }, note: 'Kreuze je Leiste von links nach rechts.' },
      'b-rounds': { type: 'rounds', title: 'Runden und Ansagen', rounds: 20, roundsByPlayers: { 3: 20, 4: 15, 5: 12, 6: 10 },
        players: { min: 3, max: 6 }, subColumns: ['Punkte', 'Ansage'], sumColumn: 1, total: false },
      'b-scorecard': { type: 'scorecard', title: 'Würfel-Wertung', columns: 'games', players: { min: 1, max: 6, default: 5 }, finalTotal: true, recap: true,
        sections: [{ title: 'Oberer Teil', categories: [['Einser', 'nur Einser zählen'], ['Zweier', 'nur Zweier zählen'], ['Dreier', 'nur Dreier zählen'],
          ['Vierer', 'nur Vierer zählen'], ['Fünfer', 'nur Fünfer zählen'], ['Sechser', 'nur Sechser zählen']].map(hinted), subtotal: true, bonus: { threshold: 63, points: 35 }, total: true },
        { title: 'Unterer Teil', categories: [['Dreierpasch', 'alle Augen zählen'], ['Viererpasch', 'alle Augen zählen'], ['Volles Haus', '25 Punkte'],
          ['Kleine Folge', '30 Punkte'], ['Große Folge', '40 Punkte'], ['Fünf Gleiche', '50 Punkte'], ['Chance', 'alle Augen zählen']].map(hinted), subtotal: true, total: false }] },
    },
    en: {
      'b-categories': { type: 'categories', title: 'Category Rounds', rows: 8, scoreColumn: true, alternateRows: true, rowNumbers: false,
        sections: [{ categories: ['City', 'Country', 'River', 'Animal', 'Job', 'Name'] }, { categories: ['Plant', 'Sport', 'Household', 'School', 'Food', ''] }],
        note: 'One letter per round. Same answers 5, unique ones 10 points.' },
      'b-tracks': { type: 'tracks', title: 'Number Tracks',
        tracks: [{ label: 'Red', color: 'red', numbers: up, lock: true }, { label: 'Yellow', color: 'yellow', numbers: up, lock: true },
          { label: 'Green', color: 'green', numbers: down, lock: true }, { label: 'Blue', color: 'blue', numbers: down, lock: true }],
        tally: TRI, misses: { slots: 4, penalty: 5 }, note: 'Cross off each track from left to right.' },
      'b-rounds': { type: 'rounds', title: 'Rounds and Bids', rounds: 20, roundsByPlayers: { 3: 20, 4: 15, 5: 12, 6: 10 },
        players: { min: 3, max: 6 }, subColumns: ['Points', 'Bid'], sumColumn: 1, total: false },
      'b-scorecard': { type: 'scorecard', title: 'Dice Scorecard', columns: 'games', players: { min: 1, max: 6, default: 5 }, finalTotal: true, recap: true,
        sections: [{ title: 'Upper part', categories: [['Ones', 'count ones only'], ['Twos', 'count twos only'], ['Threes', 'count threes only'],
          ['Fours', 'count fours only'], ['Fives', 'count fives only'], ['Sixes', 'count sixes only']].map(hinted), subtotal: true, bonus: { threshold: 63, points: 35 }, total: true },
        { title: 'Lower part', categories: [['Three of a kind', 'count all dice'], ['Four of a kind', 'count all dice'], ['Full house', '25 points'],
          ['Small straight', '30 points'], ['Large straight', '40 points'], ['Five alike', '50 points'], ['Chance', 'count all dice']].map(hinted), subtotal: true, total: false }] },
    },
  };
  const builtin = (id, lang) => {
    const t = BUILTIN[lang === 'en' ? 'en' : 'de'][id];
    return t ? Object.assign(JSON.parse(JSON.stringify(t)), { id, format: FORMAT, version: 1 }) : null;
  };

  /* ================= Players and rounds ================= */
  const hasPlayerColumns = t => t.type === 'rounds' || t.type === 'scorecard';
  const playerRange = t => (hasPlayerColumns(t) ? t.players : { min: 1, max: 1 });
  const clampPlayers = (t, n) => { const r = playerRange(t); return Math.min(r.max, Math.max(r.min, Number.isInteger(n) ? n : r.min)); };
  const catName = c => (typeof c === 'string' ? c : c.name);
  const catHint = c => (typeof c === 'string' ? '' : c.hint || '');
  const defaultPlayers = t => (hasPlayerColumns(t) ? t.players.default ?? Math.min(t.players.max, Math.max(t.players.min, 4)) : 1);
  const roundCount = (t, players) => (t.roundsByPlayers && t.roundsByPlayers[players]) || t.rounds;

  /* ================= Scoring ================= */
  function num(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v !== 'string') return null;
    const s = v.trim().replace(/\s/g, '').replace('−', '-').replace(',', '.');
    return /^[-+]?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
  }
  // Sum of the numbers among the given cells, null if none is filled in
  function sum(values, ids) {
    let s = 0, any = false;
    for (const id of ids) { const n = num(values[id]); if (n != null) { s += n; any = true; } }
    return any ? Math.round(s * 100) / 100 : null;
  }
  // Computed cells: id → number or null (empty)
  function compute(t, players, values) {
    const v = values || {}, out = {};
    if (t.type === 'categories') {
      const totals = [];
      t.sections.forEach((s, si) => {
        if (!t.scoreColumn) return;
        out['P' + si] = sum(v, Array.from({ length: t.rows }, (_, r) => `p${si}.${r}`));
        totals.push(out['P' + si]);
      });
      if (t.scoreColumn) out.T = totals.some(x => x != null) ? totals.reduce((a, b) => a + (b || 0), 0) : null;
    } else if (t.type === 'tracks') {
      let total = 0, any = false;
      t.tracks.forEach((tr, i) => {
        let n = tr.numbers.filter((_, j) => v[`t${i}.${j}`] === true).length;
        if (tr.lock && v[`t${i}.L`] === true) n++;
        out['tc' + i] = n;
        const sc = n === 0 ? 0 : t.tally.length ? t.tally[Math.min(n, t.tally.length) - 1] : n;
        out['ts' + i] = n ? sc : null;
        if (n) { total += sc; any = true; }
      });
      const m = Array.from({ length: t.misses.slots }, (_, k) => v['m' + k] === true).filter(Boolean).length;
      out.mc = m;
      out.mp = m ? -m * t.misses.penalty : null;
      if (m) { total -= m * t.misses.penalty; any = true; }
      out.T = any ? total : null;
    } else if (t.type === 'rounds') {
      const rounds = roundCount(t, players), sc = (t.sumColumn || Math.max(1, t.subColumns.length)) - 1;
      for (let p = 0; p < players; p++) out['R' + p] = sum(v, Array.from({ length: rounds }, (_, r) => `r${r}.${p}.${sc}`));
    } else {
      for (let p = 0; p < players; p++) {
        let grand = 0, any = false;
        t.sections.forEach((s, si) => {
          const st = sum(v, s.categories.map((_, ci) => `s${si}.${ci}.${p}`));
          out[`S${si}.${p}`] = st;
          let tot = st;
          if (s.bonus) {
            const b = st == null ? null : st >= s.bonus.threshold ? s.bonus.points : 0;
            out[`B${si}.${p}`] = b;
            if (b) tot += b;
          }
          out[`U${si}.${p}`] = tot;
          if (tot != null) { grand += tot; any = true; }
        });
        out['T' + p] = any ? grand : null;
      }
    }
    return out;
  }

  /* ================= Compile: template → blocks of rows ================= */
  // Cell kinds: head (column heading), label (row heading), text/num (input), name (player name input),
  // calc (computed), box (cross off; number shown), lock, check (empty tick box), static (fixed text)
  // L: localized words {round, points, total, name, player, crosses, misses, perMiss, bonus, sum, result, track}
  function compile(t, players, L) {
    const fmt = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => (o[k] != null ? o[k] : ''));
    const blocks = [];
    const nameBlock = () => blocks.push({ cols: [{ grow: 0 }, { grow: 1 }], rows: [{ h: 2.3, cells: [
      { k: 'label', text: L.name + ':' }, { k: 'name', id: 'n0', label: L.name, line: true },
    ] }], plain: true });
    if (t.type === 'categories') {
      nameBlock();
      t.sections.forEach((s, si) => {
        const num = t.rowNumbers;
        const cols = [...(num ? [{ grow: 0, min: 2.2 }] : []), ...s.categories.map(() => ({ grow: 1, min: 5.5 }))];
        if (t.scoreColumn) cols.push({ grow: 0.3, min: 3.4 });
        // A blank category gets a heading to write in (own category)
        const head = [...(num ? [{ k: 'head', text: '#' }] : []), ...s.categories.map((c, ci) => (c ? { k: 'head', text: c } : { k: 'name', id: `h${si}.${ci}`, label: L.ownCategory }))];
        if (t.scoreColumn) head.push({ k: 'head', text: L.points });
        const rows = [{ h: 1.9, cells: head, head: true }];
        for (let r = 0; r < t.rows; r++) {
          const cells = num ? [{ k: 'label', text: String(r + 1), center: true }] : [];
          s.categories.forEach((c, ci) => cells.push({ k: 'text', id: `c${si}.${r}.${ci}`, label: `${c || L.ownCategory}, ${L.round} ${r + 1}` }));
          if (t.scoreColumn) cells.push({ k: 'num', id: `p${si}.${r}`, label: `${L.points}, ${L.round} ${r + 1}` });
          rows.push({ h: 2.3, cells, alt: t.alternateRows && r % 2 === 0 });
        }
        if (t.scoreColumn) rows.push({ h: 2.1, cells: [{ k: 'label', text: L.sum, span: s.categories.length + (num ? 1 : 0), right: true }, { k: 'calc', id: 'P' + si, label: L.sum }] });
        blocks.push({ cols, rows });
      });
      if (t.scoreColumn) blocks.push({ cols: [{ grow: 1 }, { grow: 0, min: 5 }], rows: [{ h: 2.3, cells: [
        { k: 'label', text: L.total, right: true, bold: true }, { k: 'calc', id: 'T', label: L.total, bold: true },
      ] }] });
    } else if (t.type === 'tracks') {
      nameBlock();
      const n = Math.max(...t.tracks.map(tr => tr.numbers.length + (tr.lock ? 1 : 0)));
      const cols = [{ grow: 0, min: 3 }, ...Array.from({ length: n }, () => ({ grow: 1, min: 2.4 }))];
      const rows = t.tracks.map((tr, i) => {
        const c = COLORS[tr.color], lab = tr.label || String.fromCharCode(65 + i);
        const cells = [{ k: 'label', text: lab, fill: c.fill, ink: c.ink, bold: true }];
        tr.numbers.forEach((x, j) => cells.push({ k: 'box', id: `t${i}.${j}`, text: x, fill: c.fill, ink: c.ink, label: `${lab} ${x}` }));
        if (tr.lock) cells.push({ k: 'box', id: `t${i}.L`, lock: true, fill: c.fill, ink: c.ink, label: `${lab} ${L.lock}` });
        const used = tr.numbers.length + (tr.lock ? 1 : 0);
        if (used < n) cells.push({ k: 'empty', span: n - used });
        return { h: 2.5, cells };
      });
      blocks.push({ cols, rows, gapRows: 0.35 });
      if (t.tally.length) {
        blocks.push({ cols: [{ grow: 0 }, ...t.tally.map(() => ({ grow: 1, min: 2 }))], small: true, rows: [
          { h: 1.7, cells: [{ k: 'label', text: L.crosses }, ...t.tally.map((_, i) => ({ k: 'static', text: `${i + 1}×` }))], head: true },
          { h: 1.7, cells: [{ k: 'label', text: L.points }, ...t.tally.map(x => ({ k: 'static', text: String(x) }))] },
        ] });
      }
      const res = [{ grow: 0 }];
      const rh = [], rv = [];
      t.tracks.forEach((tr, i) => {
        res.push({ grow: 1, min: 3.6 });
        rh.push({ k: 'head', text: tr.label || String.fromCharCode(65 + i), fill: COLORS[tr.color].fill, ink: COLORS[tr.color].ink });
        rv.push({ k: 'calc', id: 'ts' + i, label: `${L.points} ${tr.label || String.fromCharCode(65 + i)}` });
      });
      if (t.misses.slots) {
        res.push({ grow: 1, min: 3.6 });
        rh.push({ k: 'head', text: L.misses });
        rv.push({ k: 'calc', id: 'mp', label: L.misses });
      }
      res.push({ grow: 1, min: 4.2 });
      rh.push({ k: 'head', text: L.total, bold: true });
      rv.push({ k: 'calc', id: 'T', label: L.total, bold: true });
      if (t.misses.slots) {
        blocks.push({ cols: [{ grow: 0 }, ...Array.from({ length: t.misses.slots }, () => ({ grow: 0, min: 2.4 })), { grow: 1 }], plain: true, rows: [{ h: 2.4, cells: [
          { k: 'label', text: L.misses + ':' },
          ...Array.from({ length: t.misses.slots }, (_, k) => ({ k: 'box', id: 'm' + k, miss: true, label: `${L.misses} ${k + 1}` })),
          { k: 'static', text: fmt(L.perMiss, { n: t.misses.penalty }), left: true, muted: true },
        ] }] });
      }
      blocks.push({ cols: res, rows: [
        { h: 1.9, cells: [{ k: 'label', text: '' }, ...rh], head: true },
        { h: 2.4, cells: [{ k: 'label', text: L.result }, ...rv] },
      ] });
    } else if (t.type === 'rounds') {
      const rounds = roundCount(t, players), subs = t.subColumns.length ? t.subColumns : [null];
      const sc = (t.sumColumn || subs.length) - 1;
      const cols = [{ grow: 0, min: 2.6 }];
      // The column that is added up is wide, the others (e.g. the bid) narrow
      for (let p = 0; p < players; p++) for (let s = 0; s < subs.length; s++) cols.push(subs.length === 1 ? { grow: 1, min: 4.5 } : s === sc ? { grow: 1, min: 3.4 } : { grow: 0.45, min: 2.4 });
      const rows = [{ h: 2.2, head: true, cells: [{ k: 'head', text: L.round }, ...Array.from({ length: players }, (_, p) => ({ k: 'name', id: 'n' + p, span: subs.length, label: fmt(L.player, { n: p + 1 }), placeholder: fmt(L.player, { n: p + 1 }) }))] }];
      if (subs[0] != null) rows.push({ h: 1.6, head: true, cells: [{ k: 'head', text: '' }, ...Array.from({ length: players }, () => subs.map(s => ({ k: 'head', text: s, small: true }))).flat()] });
      for (let r = 0; r < rounds; r++) {
        const cells = [{ k: 'label', text: String(r + 1), center: true }];
        for (let p = 0; p < players; p++) subs.forEach((s, si) => cells.push({ k: 'num', id: `r${r}.${p}.${si}`, label: `${fmt(L.player, { n: p + 1 })}, ${L.round} ${r + 1}${s ? ', ' + s : ''}`, signed: true, narrow: subs.length > 1 && si !== sc }));
        rows.push({ h: 2.1, cells, alt: r % 2 === 1 });
      }
      if (t.total) rows.push({ h: 2.3, cells: [{ k: 'label', text: L.sum, bold: true }, ...Array.from({ length: players }, (_, p) => ({ k: 'calc', id: 'R' + p, span: subs.length, label: `${L.sum} ${fmt(L.player, { n: p + 1 })}`, bold: true }))] });
      blocks.push({ cols, rows });
    } else {
      // Columns are players (name at the top of each) or games of one player (one name line above)
      const games = t.columns === 'games', col = p => fmt(games ? L.game : L.player, { n: p + 1 });
      const hints = t.sections.some(s => s.bonus || s.categories.some(catHint));
      if (games) nameBlock();
      const cols = [{ grow: 0.5, min: 6 }, ...(hints ? [{ grow: 0.2, min: 3 }] : []), ...Array.from({ length: players }, () => ({ grow: 1, min: 3.8 }))];
      const lead = (label, hint) => [label, ...(hints ? [{ k: 'static', text: hint || '', small: true, hint: true }] : [])];
      const rows = [{ h: 2.2, head: true, cells: [...lead({ k: 'head', text: '' }), ...Array.from({ length: players }, (_, p) => (games
        ? { k: 'head', text: col(p) } : { k: 'name', id: 'n' + p, label: col(p), placeholder: col(p) }))] }];
      const pl = (fn) => Array.from({ length: players }, (_, p) => fn(p));
      const sumRow = (s, si, bold) => ({ h: 2.0, cells: [...lead({ k: 'label', text: `${L.sum} ${s.title || L.part}`, right: true, bold }),
        ...pl(p => ({ k: 'calc', id: `U${si}.${p}`, label: `${L.sum} ${s.title || L.part}, ${col(p)}`, bold }))] });
      t.sections.forEach((s, si) => {
        if (s.title) rows.push({ h: 1.7, section: true, cells: [{ k: 'head', text: s.title, span: players + 1 + (hints ? 1 : 0), left: true }] });
        s.categories.forEach((c, ci) => rows.push({ h: 2.1, cells: [...lead({ k: 'label', text: catName(c) }, catHint(c)), ...pl(p => ({ k: 'num', id: `s${si}.${ci}.${p}`, label: `${catName(c)}, ${col(p)}` }))] }));
        const name = s.title || L.part;
        if (s.subtotal) rows.push({ h: 2.0, cells: [...lead({ k: 'label', text: s.total || s.bonus ? L.sum : `${L.sum} ${name}`, right: true }), ...pl(p => ({ k: 'calc', id: `S${si}.${p}`, label: `${L.sum} ${name}, ${col(p)}` }))] });
        if (s.bonus) rows.push({ h: 2.0, cells: [...lead({ k: 'label', text: fmt(L.bonusAt, { n: s.bonus.threshold }), right: true }, fmt(L.plus, { p: s.bonus.points })), ...pl(p => ({ k: 'calc', id: `B${si}.${p}`, label: `${L.bonus} ${name}, ${col(p)}` }))] });
        if (s.total) rows.push(sumRow(s, si, true));
      });
      // Recap: the totals of the earlier parts again above the grand total (as on paper sheets)
      if (t.finalTotal && t.recap) t.sections.slice(0, -1).forEach((s, si) => rows.push(sumRow(s, si, false)));
      if (t.finalTotal) rows.push({ h: 2.4, cells: [...lead({ k: 'label', text: L.grand, right: true, bold: true }), ...pl(p => ({ k: 'calc', id: 'T' + p, label: `${L.grand}, ${col(p)}`, bold: true }))] });
      blocks.push({ cols, rows });
    }
    return { title: t.title, note: t.note || '', blocks };
  }

  // All input cells of a compiled sheet (for the agent tools and "new game")
  function inputCells(sheet) {
    const out = [];
    for (const b of sheet.blocks) for (const r of b.rows) for (const c of r.cells) if (c.id && c.k !== 'calc') out.push(c);
    return out;
  }

  /* ================= Layout (units) and fitting (mm) ================= */
  const PADX = 0.45;
  const sizeOf = c => (c.small || c.k === 'static' ? 0.8 : c.k === 'head' ? 0.9 : 1);
  // textW(text, bold) → width at font size 1 unit
  function measure(sheet, textW) {
    const blocks = sheet.blocks.map(b => {
      const w = b.cols.map(c => c.min || 0);
      for (const r of b.rows) {
        let i = 0;
        for (const c of r.cells) {
          const span = c.span || 1;
          const need = c.text ? textW(c.text, !!(c.bold || c.k === 'head')) * sizeOf(c) + 2 * PADX : 0;
          const have = w.slice(i, i + span).reduce((a, x) => a + x, 0);
          if (need > have) for (let j = i; j < i + span; j++) w[j] += (need - have) / span;
          i += span;
        }
      }
      const h = b.rows.reduce((a, r) => a + r.h, 0) + (b.gapRows || 0) * Math.max(0, b.rows.length - 1);
      return { w, width: w.reduce((a, x) => a + x, 0), h };
    });
    const titleW = textW(sheet.title, true) * 1.5;
    const noteW = sheet.note ? Math.min(textW(sheet.note, false) * 0.8, 40) : 0;
    const GAP = 1.1, TITLE_H = 2.6;
    const noteH = sheet.note ? 1.5 : 0;
    const width = Math.max(titleW, noteW, ...blocks.map(b => b.width));
    const rowsH = blocks.reduce((a, b) => a + b.h, 0);
    const fixedH = TITLE_H + GAP * blocks.length + noteH;
    return { blocks, width, rowsH, fixedH, height: rowsH + fixedH, GAP, TITLE_H, noteH };
  }
  const UMAX = 4.6; // largest font unit in mm (about 13 pt), so one sheet per page does not get giant letters
  // Fits the sheet into W×H mm; returns u (mm per unit), row stretch k, column widths per block and offsets
  function fit(m, W, H) {
    const margin = Math.min(W, H) * 0.045, aw = W - 2 * margin, ah = H - 2 * margin;
    const u = Math.min(aw / m.width, ah / m.height, UMAX);
    const k = Math.max(1, Math.min(1.7, (ah / u - m.fixedH) / m.rowsH));
    const unitsW = aw / u;
    const cols = m.blocks.map((b, bi) => {
      const src = m.sheetBlocks[bi].cols, extra = Math.max(0, unitsW - b.width);
      const gs = src.reduce((a, c) => a + (c.grow || 0), 0);
      // extra width goes to the growing columns; without any, the block stays as it is and is centred
      return b.w.map((x, i) => (gs ? x + extra * (src[i].grow || 0) / gs : x));
    });
    const usedH = (m.rowsH * k + m.fixedH) * u;
    return { u, k, cols, margin, x0: margin, y0: margin + Math.max(0, (ah - usedH) / 2) * 0.25, width: unitsW };
  }
  function layout(sheet, W, H, textW) {
    const m = measure(sheet, textW);
    m.sheetBlocks = sheet.blocks;
    return Object.assign(fit(m, W, H), { m });
  }

  /* ================= Pages (A4, several sheets) ================= */
  const PER = [1, 2, 4, 6, 8];
  const GRIDS = { 1: [1, 1], 2: [1, 2], 4: [2, 2], 6: [2, 3], 8: [2, 4] };
  const PAGE_M = 6; // mm printable margin
  // Grid of cells on an A4 page; orientation 'portrait' or 'landscape' (cols/rows swap for landscape)
  function pageGrid(per, orient) {
    const [c, r] = GRIDS[per] || GRIDS[1];
    const land = orient === 'landscape';
    const PW = land ? 297 : 210, PH = land ? 210 : 297;
    const cols = land ? r : c, rows = land ? c : r;
    return { PW, PH, cols, rows, W: (PW - 2 * PAGE_M) / cols, H: (PH - 2 * PAGE_M) / rows, x0: PAGE_M, y0: PAGE_M, orient: land ? 'landscape' : 'portrait' };
  }
  // 'auto' picks the orientation with the larger font
  function bestGrid(sheet, per, orient, textW) {
    const opts = orient === 'auto' ? ['portrait', 'landscape'] : [orient];
    let best = null;
    for (const o of opts) {
      const g = pageGrid(per, o), L = layout(sheet, g.W, g.H, textW);
      if (!best || L.u > best.L.u + 1e-9) best = { g, L };
    }
    return best;
  }

  /* ================= Drawing ================= */
  // ctx: 2D context; X: pixels per mm; ox/oy: offset in mm; values/calc: filled-in values or null for a blank sheet
  function draw(ctx, sheet, Lay, X, ox, oy, opt) {
    const { u, k, cols } = Lay, m = Lay.m;
    const font = opt.font || 'system-ui,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';
    const values = opt.values || null, calc = opt.calc || {};
    const P = v => v * X;
    const setFont = (size, bold) => { ctx.font = `${bold ? '700 ' : ''}${size * u * X}px ${font}`; };
    const text = (s, x, y, size, bold, align, color, maxW) => {
      setFont(size, bold); ctx.fillStyle = color || '#111'; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
      if (maxW != null) {
        let t = String(s);
        if (ctx.measureText(t).width > P(maxW)) { while (t.length > 1 && ctx.measureText(t + '…').width > P(maxW)) t = t.slice(0, -1); t += '…'; }
        ctx.fillText(t, P(x), P(y));
      } else ctx.fillText(String(s), P(x), P(y));
    };
    const lw = Math.max(0.14, u * 0.055);
    const rect = (x, y, w, h, fill, stroke) => {
      if (fill) { ctx.fillStyle = fill; ctx.fillRect(P(x), P(y), P(w), P(h)); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = P(lw); ctx.strokeRect(P(x), P(y), P(w), P(h)); }
    };
    const fmtV = v => (opt.fmt ? opt.fmt(v) : String(v));
    const x0 = ox + Lay.x0;
    let y = oy + Lay.y0;
    // Title
    text(sheet.title, x0 + Lay.width * u / 2, y + m.TITLE_H * u / 2, 1.5, true, 'center', '#111', Lay.width * u);
    y += m.TITLE_H * u;
    sheet.blocks.forEach((b, bi) => {
      y += m.GAP * u;
      const w = cols[bi].map(x => x * u), bw = w.reduce((a, x) => a + x, 0);
      const bx = x0 + (Lay.width * u - bw) / 2;
      b.rows.forEach((r, ri) => {
        const h = r.h * k * u;
        let x = bx, ci = 0;
        for (const c of r.cells) {
          const span = c.span || 1, cw = w.slice(ci, ci + span).reduce((a, v) => a + v, 0);
          drawCell(c, r, b, x, y, cw, h);
          x += cw; ci += span;
        }
        y += h + (b.gapRows || 0) * u * (ri < b.rows.length - 1 ? 1 : 0);
      });
    });
    if (sheet.note) {
      y += m.GAP * u;
      text(sheet.note, x0 + Lay.width * u / 2, y + m.noteH * u / 2, 0.8, false, 'center', '#444', Lay.width * u);
    }
    function drawCell(c, r, b, x, y, w, h) {
      const plainBlock = b.plain && c.k === 'label';
      const fill = c.fill || (c.k === 'head' || r.section ? '#ececec' : c.k === 'calc' ? '#f5f5f5' : r.alt ? '#f6f6f6' : null);
      if (c.k === 'empty') return;
      if (c.k === 'name' && c.line) {
        ctx.strokeStyle = '#222'; ctx.lineWidth = P(lw); ctx.beginPath(); ctx.moveTo(P(x), P(y + h * 0.8)); ctx.lineTo(P(x + w), P(y + h * 0.8)); ctx.stroke();
        if (values && values[c.id]) text(values[c.id], x + PADX * u, y + h * 0.5, 1.1, false, 'left', PEN, w - PADX * u);
        return;
      }
      if (plainBlock) { text(c.text, x + PADX * u * 0.3, y + h * 0.5, 1, false, 'left', '#111'); return; }
      if (c.k === 'static' && c.left) { text(c.text, x + PADX * u, y + h / 2, 0.8, false, 'left', '#444'); return; }
      if (c.k === 'box' && c.miss) {
        const s = Math.min(w, h) * 0.72, bx = x + (w - s) / 2, by = y + (h - s) / 2;
        rect(bx, by, s, s, null, '#222');
        if (values && values[c.id] === true) cross(bx, by, s, s);
        return;
      }
      rect(x, y, w, h, fill, '#222');
      const pad = PADX * u;
      if (c.k === 'box') {
        if (c.lock) lockIcon(x + w / 2, y + h / 2, Math.min(w, h) * 0.5, c.ink);
        else text(c.text, x + w / 2, y + h / 2, 1, true, 'center', c.ink, w - pad);
        if (values && values[c.id] === true) cross(x + w * 0.12, y + h * 0.12, w * 0.76, h * 0.76);
        return;
      }
      if (c.k === 'head') { text(c.text, c.left ? x + pad : x + w / 2, y + h / 2, c.small ? 0.8 : 0.9, true, c.left ? 'left' : 'center', c.ink || '#111', w - pad); return; }
      if (c.k === 'label') { text(c.text, c.center ? x + w / 2 : c.right ? x + w - pad : x + pad, y + h / 2, 1, !!c.bold, c.center ? 'center' : c.right ? 'right' : 'left', c.ink || '#111', w - pad); return; }
      if (c.k === 'static') { text(c.text, x + w / 2, y + h / 2, 0.8, false, 'center', '#333', w - pad / 2); return; }
      if (c.k === 'calc') { const v = values ? calc[c.id] : null; if (v != null) text(fmtV(v), x + w / 2, y + h / 2, 1.1, !!c.bold, 'center', PEN, w - pad); return; }
      if (c.k === 'name') { if (values && values[c.id]) text(values[c.id], x + w / 2, y + h / 2, 1, false, 'center', PEN, w - pad); return; }
      if (values && values[c.id] != null && values[c.id] !== '') {
        text(values[c.id], c.k === 'num' ? x + w / 2 : x + pad, y + h / 2, 1.05, false, c.k === 'num' ? 'center' : 'left', PEN, w - pad * 1.5);
      }
    }
    function cross(x, y, w, h) {
      ctx.strokeStyle = PEN; ctx.lineWidth = P(Math.max(0.3, u * 0.14)); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(P(x), P(y)); ctx.lineTo(P(x + w), P(y + h)); ctx.moveTo(P(x + w), P(y)); ctx.lineTo(P(x), P(y + h)); ctx.stroke();
      ctx.lineCap = 'butt';
    }
    function lockIcon(cx, cy, s, ink) {
      ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = P(s * 0.12);
      const bw = s * 0.8, bh = s * 0.55;
      ctx.fillRect(P(cx - bw / 2), P(cy - bh * 0.15), P(bw), P(bh));
      ctx.beginPath(); ctx.arc(P(cx), P(cy - bh * 0.15), P(s * 0.26), Math.PI, 0); ctx.stroke();
    }
  }

  const api = {
    FORMAT, TYPES, LIMITS, COLORS, COLOR_NAMES, BUILTIN_IDS, PER, PEN,
    validate, parseFile, exportTemplate, builtin, fromDraft,
    hasPlayerColumns, playerRange, clampPlayers, roundCount, catName, catHint, defaultPlayers,
    num, compute, compile, inputCells, measure, layout, pageGrid, bestGrid, draw,
  };
  root.GameSheets = api;
})(typeof self !== 'undefined' ? self : this);
