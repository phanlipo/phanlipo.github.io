/* Tycoon – rules of a build-up game with waiting times (collect, produce, sell, grow), without DOM and without any
   topic of its own. What is collected, produced and upgraded, all numbers and all words come from a theme object;
   assets/shared/tycoon-ui.js draws the game. Example: brewery/theme.js, how to make another game: brewery/README.md.

     const game = Tycoon.create(theme, { state, now: () => ms, seed });   // state: saved game or null = new game
     game.sync()              time went by: finishes tours and training, new day; call before reading or drawing
     game.state               plain JSON to save (Tools.save); unknown or broken parts are replaced when loading
     game.takeNews()          what happened since the last call: [{ t, k: key, v: { … } }] (also kept in state.log)
   Actions return { ok: true, … } or { ok: false, why: 'money' | 'material' | 'busy' | 'full' | 'level' | 'rep' | … }:
     startTour(id) · startTraining(skill) · startBatch(product, params) · collect(batchId) · buy(material, lots)
     hire(staffId) · applyGrant(staffId) · pause(staffId) · setPlan({ product, reserve }) · sellMaterial(material, n) · sell(lotId, n) · upgrade() · buyExtra(id) · enterContest(lotId)
   Waiting is never punished: finished batches stay (and get a little better), nothing spoils or gets lost.

   Money is counted in cents. Names and texts are pairs [German, English]. The theme:
     start      { money, materials: { id: amount } }
     materials  { id, icon, name, unit?, div?, digits?, lot, price, sell? }   price per lot; shown as amount / div unit;
                sell: true = the player can sell it (at SELL_BACK of the price); buy: false = cannot be bought
     pack       id of the material each finished unit needs when it is collected (e.g. empty bottles), or null
     uses       { material: amount } each unit takes when a batch starts, besides the recipe (optional)
     tours      { id, icon, name, minutes, finds: { material: [min, max] } }
     params     { id, name, unit, min, max, step, start, low, high, material?, per? }   the recipe; per = amount of the
                material per unit and value; low/high: what a taster says if there is too little/too much
     products   { id, icon, name, text, minutes, price, level, ideal: { param: [target, tolerance, weight] } }
                weights add up to 90 at most; level = level of the skill theme.craft that unlocks it,
                or needs instead of level (see below)
     craft      id of the skill whose levels unlock products (only for products with level)
     skills     { id, icon, name, text, max, cost, minutes, effects }        effects count per level
     extras     { id, icon, name, text, cost, stage, effects, group?, needs?, rep? }   bought once; group = id in groups
     groups     { id, name }                                                headings for the extras (optional)
     staff      { id, icon, name, text, cost, minutes, wage, max, effects, needs?, from?, grant?, grows? }   optional; effects
                per head, wage = cents taken off every unit sold, minutes = until they start. from = staff member who is trained
                for it and changes over; grant { minutes, share } = funding the player can apply for before hiring, one
                per head: cost and wage fall to that share; grows { into, batches } = becomes other staff after so many batches
                does [tasks] = works without the player, also while the app is closed (at most AWAY_MAX at a stretch):
                'collect' finished batches · 'start' the planned product with the player's best recipe · 'buy' what the next
                batch needs, down to the player's reserve · 'sell' until the price drops, a little below what the player gets
     hands      places the player can fill without help; places in use = the smaller of rooms and hands (optional)
     stream     { material, perHour } arrives by itself, at 100 % automation perHour × the size of all places (optional),
                until enough for STREAM_BATCHES rounds is waiting
     stages     { id, icon, name, text, slots, size, market, prize, cost, rep }   first = start (cost 0, rep 0)
     rivals     { id, name, text, rep, skill }
     contest    { units, money: [1st, 2nd, 3rd], rep: [1st, 2nd, 3rd] }      money × stage.prize
     ranks      { rep, name }                                               titles by reputation
     goals      { stat, n, money, text }                                    one after the other, see stat()
    icons, text, agent, scene: for the screens, see tycoon-ui.js
   Effects (shares, added up): gather (more finds), sell (higher prices), buy (cheaper), speed (shorter production),
   quality (points), calm (less bad luck), protect (> 0: no pests), rooms (more places), hands (places that can be staffed),
   reach (bigger market), size (more units per batch), auto (automation, 1 = 100 %).
   needs: { stage: index, skills: { id: level }, staff: { id: heads }, extras: [ids] } – all of it.
   Saved games refer to ids and to the position in goals: never rename ids, add new goals only at the end. */
(function (root) {
  'use strict';

  const MIN = 60000, HOUR = 60 * MIN;
  const VERSION = 1;
  const EARLY = 0.6;          // from this share of the time a batch may be collected
  const EARLY_LOSS = 0.5;     // share that is lost at that point (falls to 0 at the end)
  const EARLY_QUALITY = 15;   // … and points of quality
  const AGE_BONUS = 5;        // points for letting a batch rest as long again as it took
  const BAD_LUCK = 15;        // at most this many points are lost by chance
  const PEST_RISK = 0.25, PEST_LOSS = 0.15;
  const SELL_BACK = 0.6;
  const SATURATION_HALF = 2 * HOUR;
  const JURY_SHIFT = 2, JURY_WEIGHT = 2;   // the jury wants one value this many tolerances off and minds it doubly
  const CONTEST_DAYS = 3;
  const LOG_MAX = 30;
  const STREAM_BATCHES = 2;
  const AWAY_MAX = 48 * HOUR; // so long the staff goes on without the player
  const TICK = HOUR / 2;      // while away the staff looks at the market this often
  const STAFF_PRICE = 0.9;    // the staff gets this share of what the player would
  const STAFF_FLOOD = 0.5, STAFF_LEAST = 0.1;   // sells up to this saturation, in portions of at least this (shares of the market)
  const STOCK_BATCHES = 2;    // starts nothing new while the stock holds this many times the market
  const WAGE_LIMIT = 0.75;    // wages never take more than this share of a price

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const byId = (list, id) => list.find(x => x.id === id) || null;
  const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const nat = (v, d) => Math.max(0, Math.round(num(v, d)));

  // Number in [0, 1) that depends only on the text: prices of a day stay the same after a reload
  function hash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  // Day number in local time
  function dayOf(ms) { const d = new Date(ms); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / (24 * HOUR)); }

  /* ---------- Quality ---------- */
  // How far each value of the recipe is from what is wanted, in tolerances (− too little, + too much)
  function offsets(theme, product, values, wish) {
    const out = {};
    for (const p of theme.params) {
      const ideal = product.ideal[p.id];
      if (!ideal) continue;
      let target = ideal[0];
      if (wish && wish.param === p.id) target = clamp(target + wish.dir * JURY_SHIFT * ideal[1], p.min, p.max);
      out[p.id] = (values[p.id] - target) / ideal[1];
    }
    return out;
  }
  // 100 = exactly as wanted; one tolerance off costs an eighth of the weight, four or more all of it
  function taste(theme, product, values, wish) {
    const off = offsets(theme, product, values, wish);
    let q = 100;
    for (const id in off) {
      const w = product.ideal[id][2] * (wish && wish.param === id ? JURY_WEIGHT : 1);
      q -= w * Math.min(1, Math.pow(Math.abs(off[id]) / 4, 1.5));
    }
    return Math.max(0, q);
  }
  // What a taster notices: [{ param, dir: −1 | 1, much }], the strongest first
  function hints(theme, product, values) {
    const off = offsets(theme, product, values);
    return Object.keys(off).filter(id => Math.abs(off[id]) > 0.6)
      .sort((a, b) => Math.abs(off[b]) - Math.abs(off[a]))
      .map(id => ({ param: id, dir: Math.sign(off[id]), much: Math.abs(off[id]) > 2 }));
  }

  /* ---------- Saved game ---------- */
  function fresh(theme, now, seed) {
    return {
      version: VERSION, seed, rng: seed >>> 0, started: now, seen: now, nextId: 1,
      money: theme.start.money, rep: 0, stage: 0, goal: 0, won: false,
      materials: Object.fromEntries(theme.materials.map(m => [m.id, nat((theme.start.materials || {})[m.id], 0)])),
      skills: Object.fromEntries(theme.skills.map(s => [s.id, 0])), extras: [],
      staff: Object.fromEntries((theme.staff || []).map(x => [x.id, 0])), hired: {}, grants: {}, funded: {}, grown: {}, hiring: null, streamAt: now, streamRest: 0, plan: { product: '', reserve: 0 }, paused: [],
      tour: null, training: null, batches: [], lots: [], best: {}, last: {},
      sat: {}, satAt: now, contests: [], rivals: Object.fromEntries(theme.rivals.map(r => [r.id, r.rep])),
      stats: { tours: 0, batches: 0, sold: 0, earned: 0, contests: 0, wins: 0, quality: 0 }, log: [],
    };
  }
  const valuesOk = (theme, v) => v && theme.params.every(p => typeof v[p.id] === 'number' && v[p.id] >= p.min && v[p.id] <= p.max);
  // A saved game (maybe from an older version of the theme or damaged): keep what is valid, the rest as in a new game
  function restore(theme, saved, now, seed) {
    const s = fresh(theme, now, seed);
    if (!saved || typeof saved !== 'object' || saved.version !== VERSION) return s;
    for (const k of ['seed', 'rng', 'started', 'seen', 'nextId', 'money', 'goal', 'satAt', 'streamAt']) s[k] = nat(saved[k], s[k]);
    s.rep = Math.max(0, num(saved.rep, 0));
    s.nextId = Math.max(1, s.nextId);
    s.stage = Math.min(nat(saved.stage, 0), theme.stages.length - 1);
    s.goal = Math.min(s.goal, theme.goals.length);
    s.won = saved.won === true;
    const obj = v => (v && typeof v === 'object' ? v : {});
    const list = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
    for (const k in s.materials) s.materials[k] = nat(obj(saved.materials)[k], s.materials[k]);
    for (const x of theme.skills) s.skills[x.id] = Math.min(nat(obj(saved.skills)[x.id], 0), x.max);
    s.extras = theme.extras.map(x => x.id).filter(id => Array.isArray(saved.extras) && saved.extras.includes(id));
    const job = (j, all) => (j && byId(all, j.id) && num(j.at, null) !== null && num(j.end, null) !== null ? { id: j.id, at: j.at, end: j.end } : null);
    for (const x of theme.staff || []) {
      s.staff[x.id] = Math.min(nat(obj(saved.staff)[x.id], 0), x.max);
      for (const k of ['hired', 'grants', 'funded', 'grown']) if (x.id in obj(saved[k])) s[k][x.id] = nat(obj(saved[k])[x.id], 0);
    }
    s.plan = { product: byId(theme.products, obj(saved.plan).product) ? saved.plan.product : '', reserve: nat(obj(saved.plan).reserve, 0) };
    s.paused = (theme.staff || []).map(x => x.id).filter(id => Array.isArray(saved.paused) && saved.paused.includes(id));
    s.streamRest = clamp(num(saved.streamRest, 0), 0, 1);
    s.hiring = job(saved.hiring, theme.staff || []);
    if (s.hiring) s.hiring.grant = saved.hiring.grant === true;
    s.tour = job(saved.tour, theme.tours);
    s.training = job(saved.training, theme.skills);
    s.batches = list(saved.batches).filter(b => byId(theme.products, b.p) && valuesOk(theme, b.v) && num(b.n, 0) > 0 && num(b.at, null) !== null && num(b.end, 0) > b.at)
      .map(b => ({ id: nat(b.id, 0), p: b.p, v: b.v, n: nat(b.n, 1), at: b.at, end: b.end, luck: num(b.luck, 0), pest: b.pest === true, ...(b.staff === true ? { staff: true } : {}) }));
    s.lots = list(saved.lots).filter(l => byId(theme.products, l.p) && valuesOk(theme, l.v) && nat(l.n, 0) > 0)
      .map(l => ({ id: nat(l.id, 0), p: l.p, v: l.v, n: nat(l.n, 1), q: clamp(nat(l.q, 0), 0, 100), adj: num(l.adj, 0) }));
    for (const p of theme.products) {
      for (const k of ['best', 'last']) {
        const b = obj(saved[k])[p.id];
        if (b && valuesOk(theme, b.v)) s[k][p.id] = { v: b.v, q: clamp(nat(b.q, 0), 0, 100) };
      }
      const sat = num(obj(saved.sat)[p.id], 0);
      if (sat > 0) s.sat[p.id] = sat;
    }
    s.contests = list(saved.contests).filter(c => byId(theme.products, c.p) && byId(theme.params, c.param) && Number.isInteger(c.day) && Math.abs(c.dir) === 1)
      .map(c => ({ day: c.day, p: c.p, param: c.param, dir: c.dir, done: list(obj(c.done).table).length ? c.done : null }));
    for (const r of theme.rivals) s.rivals[r.id] = Math.max(0, num(obj(saved.rivals)[r.id], r.rep));
    for (const k in s.stats) s.stats[k] = nat(obj(saved.stats)[k], 0);
    s.log = list(saved.log).filter(e => typeof e.k === 'string' && num(e.t, null) !== null).slice(0, LOG_MAX);
    return s;
  }

  function create(theme, opt = {}) {
    const clock = opt.now || (() => Date.now());
    const seed = opt.seed != null ? opt.seed >>> 0 : Math.floor(Math.random() * 4294967296);
    const s = restore(theme, opt.state, clock(), seed);
    const news = [];
    let shift = null, worked = false;   // what the staff did in this sync; whether it did anything since takeWorked()

    const no = (why, more) => Object.assign({ ok: false, why }, more);
    const stage = () => theme.stages[s.stage];
    const day = () => dayOf(s.seen);
    function random() {   // mulberry32; the state is saved, so reloading does not change what comes next
      s.rng = (s.rng + 0x6D2B79F5) >>> 0;
      let t = s.rng;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function tell(k, v = {}, t = s.seen) {
      const e = { t, k, v };
      news.push(e); s.log.unshift(e); s.log.length = Math.min(s.log.length, LOG_MAX);
    }
    function effect(name) {
      let sum = 0;
      for (const x of theme.skills) sum += (x.effects[name] || 0) * s.skills[x.id];
      for (const x of theme.extras) if (s.extras.includes(x.id)) sum += x.effects[name] || 0;
      for (const x of theme.staff || []) sum += (x.effects[name] || 0) * s.staff[x.id];
      return sum;
    }
    // What is missing for { skills, staff, extras }: [{ kind, id, n }]
    function lacking(needs) {
      const out = [], want = needs || {};
      if (s.stage < want.stage) out.push({ kind: 'stages', id: theme.stages[want.stage].id, n: 1 });
      for (const id in want.skills) if (s.skills[id] < want.skills[id]) out.push({ kind: 'skills', id, n: want.skills[id] });
      for (const id in want.staff) if (s.staff[id] < want.staff[id]) out.push({ kind: 'staff', id, n: want.staff[id] });
      for (const id of want.extras || []) if (!s.extras.includes(id)) out.push({ kind: 'extras', id, n: 1 });
      return out;
    }
    const unlocked = p => (p.needs ? !lacking(p.needs).length : !p.level || s.skills[theme.craft] >= p.level);
    // Runs a change and tells which products it unlocked
    function unlocking(change, t) {
      const before = theme.products.filter(unlocked);
      change();
      for (const p of theme.products) if (unlocked(p) && !before.includes(p)) tell('unlocked', { product: p.id }, t);
    }
    const rooms = () => stage().slots + effect('rooms');
    const slots = () => (theme.hands ? Math.min(rooms(), theme.hands + effect('hands')) : rooms());
    // Units per batch, also of another stage (to compare); running batches keep the number they started with
    const size = (at = stage()) => Math.round(at.size * (1 + effect('size')));
    const market = () => stage().market * (1 + effect('reach'));
    const automation = () => Math.min(1, effect('auto'));
    // Wages in cents per unit sold; a funded head costs only the share of its grant
    const wage = () => (theme.staff || []).reduce((sum, x) => { const f = Math.min(s.funded[x.id] || 0, s.staff[x.id]); return sum + x.wage * (s.staff[x.id] - f + f * (x.grant ? x.grant.share : 1)); }, 0);

    /* ---------- Time ---------- */
    // For the screen: also lets the staff act at this very moment. Moves of the player use catchUp(), so that a move
    // (a break, another plan) counts before the staff goes on.
    function sync() {
      const from = s.seen;
      catchUp();
      if (s.seen === from && working()) { shift = null; work(); if (shift) report(0); }
    }
    function catchUp() {
      const now = clock();
      // Clock set back: running work keeps its remaining time instead of taking days
      if (now < s.seen) {
        const back = s.seen - now;
        for (const j of [s.tour, s.training, s.hiring, ...s.batches]) if (j) { j.at -= back; j.end -= back; }
        s.satAt = Math.min(s.satAt, now); s.streamAt = Math.min(s.streamAt, now);
      }
      // With staff at work the time away is played through event by event, otherwise it is one step
      const from = s.seen, end = Math.min(now, from + AWAY_MAX);
      shift = null;
      while (s.seen < end && working()) { step(nextEvent(end)); work(); }
      step(now);
      if (shift) report(now - from);
    }
    // The next moment something happens, at most end
    function nextEvent(end) {
      let t = Math.min(end, (Math.floor(s.seen / TICK) + 1) * TICK);
      for (const j of [s.tour, s.training, s.hiring, ...s.batches]) if (j && j.end > s.seen) t = Math.min(t, j.end);
      return t;
    }
    function step(now) {
      s.seen = now;
      const fade = Math.pow(0.5, (now - s.satAt) / SATURATION_HALF);
      for (const id in s.sat) { s.sat[id] *= fade; if (s.sat[id] < 0.05) delete s.sat[id]; }
      s.satAt = now;
      if (s.tour && now >= s.tour.end) finishTour();
      if (theme.stream) stream(now);
      if (s.training && now >= s.training.end) {
        const x = s.training; s.training = null;
        tell('trained', { skill: x.id, level: s.skills[x.id] + 1 }, x.end);
        unlocking(() => { s.skills[x.id]++; }, x.end);
      }
      if (s.hiring && now >= s.hiring.end) finishHiring();
      contests();
      goals();
    }
    function stream(now) {
      const m = theme.stream.material, full = slots() * size();
      const room = Math.max(0, full * STREAM_BATCHES - s.materials[m]);
      const come = s.streamRest + (now - s.streamAt) / HOUR * theme.stream.perHour * full * automation();
      const n = Math.min(room, Math.floor(come));
      s.materials[m] += n; s.streamRest = n < room ? clamp(come - n, 0, 1) : 0; s.streamAt = now;
    }
    function finishHiring() {
      const job = s.hiring, x = byId(theme.staff, job.id); s.hiring = null;
      if (job.grant) { s.grants[x.id] = (s.grants[x.id] || 0) + 1; tell('granted', { staff: x.id }, job.end); return; }
      tell('hired', { staff: x.id }, job.end);
      unlocking(() => { if (x.from) s.staff[x.from]--; join(x.id); }, job.end);
    }
    function join(id) { s.staff[id]++; s.hired[id] = (s.hired[id] || 0) + 1; }
    function finishTour() {
      const job = s.tour, tour = byId(theme.tours, job.id); s.tour = null;
      const found = {};
      for (const id in tour.finds) {
        const [lo, hi] = tour.finds[id];
        found[id] = Math.round((lo + random() * (hi - lo)) * (1 + effect('gather')));
        s.materials[id] += found[id];
      }
      s.stats.tours++;
      tell('found', { tour: tour.id, found }, job.end);
    }

    /* ---------- Goals ---------- */
    function stat(name) {
      if (name === 'stage') return s.stage;
      if (name === 'skills') return Object.values(s.skills).reduce((a, b) => a + b, 0);
      if (name === 'extras') return s.extras.length;
      if (name === 'staff') return Object.values(s.staff).reduce((a, b) => a + b, 0);
      if (name === 'auto') return Math.round(automation() * 100);
      if (name.startsWith('hired:')) return s.hired[name.slice(6)] || 0;
      if (name.startsWith('group:')) return theme.extras.filter(x => x.group === name.slice(6) && s.extras.includes(x.id)).length;
      return s.stats[name] || 0;
    }
    function goals() {
      while (s.goal < theme.goals.length && stat(theme.goals[s.goal].stat) >= theme.goals[s.goal].n) {
        const g = theme.goals[s.goal];
        s.money += g.money;
        tell('goal', { goal: s.goal, money: g.money });
        s.goal++;
      }
      if (!s.won && s.stage === theme.stages.length - 1 && standing()[0].me) { s.won = true; tell('won'); }
    }
    // The player and the rivals by reputation
    function standing() {
      return [{ me: true, id: null, rep: s.rep }, ...theme.rivals.map(r => ({ me: false, id: r.id, rep: s.rivals[r.id] }))].sort((a, b) => b.rep - a.rep);
    }
    const rank = () => theme.ranks.filter(r => s.rep >= r.rep).pop() || theme.ranks[0];

    /* ---------- Collecting and learning ---------- */
    function startTour(id) {
      catchUp();
      const x = byId(theme.tours, id);
      if (!x) return no('unknown');
      if (s.tour) return no('busy');
      s.tour = { id, at: s.seen, end: s.seen + x.minutes * MIN };
      return { ok: true, end: s.tour.end };
    }
    // Price and time of the next level
    function training(id) {
      const x = byId(theme.skills, id), l = s.skills[id];
      return l >= x.max ? null : { level: l + 1, cost: Math.round(x.cost * Math.pow(2.2, l) / 50) * 50, minutes: Math.min(480, x.minutes * Math.pow(2, l)) };
    }
    function startTraining(id) {
      catchUp();
      const x = byId(theme.skills, id);
      if (!x) return no('unknown');
      const next = training(id);
      if (!next) return no('max');
      if (s.training) return no('busy');
      if (s.money < next.cost) return no('money', { missing: next.cost - s.money });
      s.money -= next.cost;
      s.training = { id, at: s.seen, end: s.seen + next.minutes * MIN };
      return { ok: true, end: s.training.end };
    }

    /* ---------- Staff ---------- */
    // Cost of the next head and whether a grant pays for part of it
    function hiring(id) {
      const x = byId(theme.staff, id), funded = (s.grants[id] || 0) > 0;
      return { cost: Math.round(x.cost * (funded ? x.grant.share : 1)), minutes: x.minutes, funded, lacking: lacking(x.needs), full: s.staff[id] >= x.max,
        // Nobody is hired to fill places that do not exist – that would only cost wages
        crowded: !!(theme.hands && x.effects.hands) && theme.hands + effect('hands') >= rooms() };
    }
    function hire(id) {
      catchUp();
      const x = byId(theme.staff || [], id);
      if (!x) return no('unknown');
      const h = hiring(id);
      if (h.full) return no('max');
      if (h.lacking.length) return no('needs', { needs: h.lacking });
      if (h.crowded) return no('crowded');
      if (x.from && !s.staff[x.from]) return no('needs', { needs: [{ kind: 'staff', id: x.from, n: 1 }] });
      if (s.hiring) return no('busy');
      if (s.money < h.cost) return no('money', { missing: h.cost - s.money });
      s.money -= h.cost;
      if (h.funded) { s.grants[id]--; s.funded[id] = (s.funded[id] || 0) + 1; }
      s.hiring = { id, at: s.seen, end: s.seen + x.minutes * MIN, grant: false };
      return { ok: true, end: s.hiring.end };
    }
    function applyGrant(id) {
      catchUp();
      const x = byId(theme.staff || [], id);
      if (!x || !x.grant) return no('unknown');
      const h = hiring(id);
      if (h.full || h.funded) return no('max');
      if (h.lacking.length) return no('needs', { needs: h.lacking });
      if (h.crowded) return no('crowded');
      if (s.hiring) return no('busy');
      s.hiring = { id, at: s.seen, end: s.seen + x.grant.minutes * MIN, grant: true };
      return { ok: true, end: s.hiring.end };
    }
    const canDo = task => (theme.staff || []).some(x => x.does && x.does.includes(task) && s.staff[x.id] > 0 && !s.paused.includes(x.id));
    const working = () => ['collect', 'start', 'buy', 'sell'].some(canDo);
    function pause(id) {
      catchUp();
      const x = byId(theme.staff || [], id);
      if (!x || !x.does || !s.staff[id]) return no('unknown');
      if (s.paused.includes(id)) s.paused = s.paused.filter(y => y !== id); else s.paused.push(id);
      return { ok: true, paused: s.paused.includes(id) };
    }
    function setPlan({ product = s.plan.product, reserve = s.plan.reserve } = {}) {
      catchUp();
      if (product && !byId(theme.products, product)) return no('unknown');
      s.plan = { product, reserve: nat(reserve, 0) };
      return { ok: true };
    }
    const stockFull = () => stocked() >= market() * STOCK_BATCHES;   // then the staff starts nothing new
    const stocked = id => [...s.lots, ...s.batches].reduce((sum, x) => sum + (!id || x.p === id ? x.n : 0), 0);
    // What the staff makes next: the player's choice, or what pays best with what is already around. Only what the player
    // has made before, because the staff works from the best recipe so far.
    function planned() {
      const known = theme.products.filter(p => unlocked(p) && s.best[p.id]);
      const pays = p => p.price * demand(p.id) * (0.3 + 0.9 * Math.pow(s.best[p.id].q / 100, 1.5)) / (1 + ((s.sat[p.id] || 0) + stocked(p.id)) / market());
      return known.find(p => p.id === s.plan.product) || known.sort((a, b) => pays(b) - pays(a))[0] || null;
    }
    function note(what, n) { shift = shift || { started: 0, made: 0, sold: 0, money: 0, spent: 0 }; shift[what] += n; worked = true; }
    function staffBuys(lots) {
      const cost = Object.keys(lots).reduce((sum, id) => sum + lots[id] * materialPrice(id), 0);
      if (!cost || !canDo('buy') || s.money - cost < s.plan.reserve) return;
      for (const id in lots) buyNow(id, lots[id]);
      note('spent', cost);
    }
    function work() {
      if (canDo('collect')) for (const b of s.batches.filter(x => s.seen >= x.end)) {
        const lack = theme.pack ? b.n - s.materials[theme.pack] : 0, pack = theme.pack && byId(theme.materials, theme.pack);
        if (lack > 0 && pack.buy !== false) staffBuys({ [pack.id]: Math.ceil(lack / pack.lot) });
        const r = collectNow(b, true);
        if (r.ok) note('made', r.units);
      }
      if (canDo('sell')) staffSells();
      const next = planned();
      if (next) staffBuys(missing(s.best[next.id].v).lots);
      while (canDo('start') && s.batches.length < slots() && !stockFull()) {
        const p = planned();
        if (!p) break;
        const v = s.best[p.id].v;
        staffBuys(missing(v).lots);
        const r = startNow(p, v);
        if (!r.ok) break;
        byId(s.batches, r.id).staff = true;
        note('started', 1);
      }
    }
    // Sells the best first, but leaves enough of the best lot for each contest that is known and not entered yet
    function staffSells() {
      const keep = {};
      for (const c of s.contests) if (!c.done) {
        const best = s.lots.filter(l => l.p === c.p && l.n >= theme.contest.units).sort((a, b) => b.q - a.q)[0];
        if (best) keep[best.id] = theme.contest.units;
      }
      for (const lot of [...s.lots].sort((a, b) => b.q - a.q)) {
        const free = lot.n - (keep[lot.id] || 0), n = Math.min(free, Math.floor(market() * STAFF_FLOOD - (s.sat[lot.p] || 0)));
        if (n < 1 || n < Math.min(free, market() * STAFF_LEAST)) continue;
        note('money', sellNow(lot, n, true).money); note('sold', n);
      }
    }
    // One line in the news per hour instead of one per move; after a while away the player is told
    function report(away) {
      const last = s.log[0];
      if (last && last.k === 'worked' && s.seen - last.v.since < HOUR) { for (const k in shift) last.v[k] += shift[k]; last.t = s.seen; }
      else { s.log.unshift({ t: s.seen, k: 'worked', v: { since: s.seen, ...shift } }); s.log.length = Math.min(s.log.length, LOG_MAX); }
      if (away >= 5 * MIN) news.push({ t: s.seen, k: 'worked', v: { ...shift } });
    }
    // Every finished batch is experience; then a trainee becomes other staff
    function gainExperience() {
      for (const x of theme.staff || []) {
        if (!x.grows || !s.staff[x.id] || s.staff[x.grows.into] >= byId(theme.staff, x.grows.into).max) continue;
        s.grown[x.id] = (s.grown[x.id] || 0) + 1;
        if (s.grown[x.id] < x.grows.batches) continue;
        s.grown[x.id] = 0;
        tell('grown', { staff: x.id, into: x.grows.into });
        unlocking(() => { s.staff[x.id]--; if (s.funded[x.id]) s.funded[x.id]--; join(x.grows.into); });
      }
    }

    /* ---------- Producing ---------- */
    // Values on the steps of the sliders; missing ones from the middle recipe
    function cleanValues(values) {
      const out = {};
      for (const p of theme.params) {
        const v = clamp(num((values || {})[p.id], p.start), p.min, p.max);
        out[p.id] = Math.round((p.min + Math.round((v - p.min) / p.step) * p.step) * 1000) / 1000;
      }
      return out;
    }
    function needs(values) {
      const v = cleanValues(values), out = {};
      for (const id in theme.uses) out[id] = Math.ceil(theme.uses[id] * size());
      for (const p of theme.params) if (p.material) out[p.material] = (out[p.material] || 0) + Math.ceil(v[p.id] * p.per * size() - 1e-9);
      return out;
    }
    // What is missing for a recipe, in lots to buy, and what that costs
    function missing(values) {
      const need = needs(values), lots = {}, short = {};   // short: what cannot be bought
      let cost = 0;
      for (const id in need) {
        const lack = need[id] - s.materials[id];
        if (lack <= 0) continue;
        if (byId(theme.materials, id).buy === false) { short[id] = lack; continue; }
        lots[id] = Math.ceil(lack / byId(theme.materials, id).lot); cost += lots[id] * materialPrice(id);
      }
      return { lots, cost, short };
    }
    const duration = p => Math.round(p.minutes * MIN * Math.max(0.4, 1 - effect('speed')));
    function startBatch(id, values) {
      catchUp();
      const p = byId(theme.products, id);
      if (!p) return no('unknown');
      return startNow(p, values);
    }
    function startNow(p, values) {
      if (!unlocked(p)) return p.needs ? no('needs', { needs: lacking(p.needs) }) : no('level', { level: p.level });
      if (s.batches.length >= slots()) return no('full');
      const v = cleanValues(values), need = needs(v);
      for (const m in need) if (s.materials[m] < need[m]) return no('material', { material: m, missing: need[m] - s.materials[m] });
      for (const m in need) s.materials[m] -= need[m];
      const b = { id: s.nextId++, p: p.id, v, n: size(), at: s.seen, end: s.seen + duration(p),
        luck: Math.round(random() * BAD_LUCK * Math.max(0, 1 - effect('calm')) * 10) / 10,
        pest: random() < PEST_RISK && !(effect('protect') > 0) };
      s.batches.push(b);
      return { ok: true, id: b.id, end: b.end };
    }
    // What collecting a batch now would mean: { ready, may, at, lost, units }
    function outlook(b) {
      const share = clamp((s.seen - b.at) / (b.end - b.at), 0, 1);
      const early = clamp((1 - share) / (1 - EARLY), 0, 1);
      const lost = Math.round(b.n * EARLY_LOSS * early);
      return { ready: share >= 1, may: share >= EARLY, from: b.at + (b.end - b.at) * EARLY, early, lost, units: b.n };
    }
    function collect(batchId) {
      catchUp();
      const b = byId(s.batches, batchId);
      return b ? collectNow(b) : no('unknown');
    }
    function collectNow(b, quiet) {
      const o = outlook(b);
      if (!o.may) return no('early');
      if (theme.pack && s.materials[theme.pack] < b.n) return no('material', { material: theme.pack, missing: b.n - s.materials[theme.pack] });
      const product = byId(theme.products, b.p);
      const base = taste(theme, product, b.v);
      const rest = AGE_BONUS * clamp((s.seen - b.end) / (b.end - b.at), 0, 1);
      const adj = Math.round((effect('quality') + rest - b.luck - EARLY_QUALITY * o.early) * 10) / 10;
      const q = clamp(Math.round(base + adj), 0, 100);
      const pests = b.pest ? Math.round(b.n * PEST_LOSS) : 0;
      const n = Math.max(1, b.n - o.lost - pests);
      if (theme.pack) s.materials[theme.pack] -= b.n;
      s.batches.splice(s.batches.indexOf(b), 1);
      const lot = { id: s.nextId++, p: b.p, v: b.v, n, q, adj };
      s.lots.push(lot);
      const better = !s.best[b.p] || q > s.best[b.p].q;
      if (better) s.best[b.p] = { v: b.v, q };
      if (!b.staff || !s.last[b.p]) s.last[b.p] = { v: b.v, q };   // what the player tried last stays readable
      s.stats.batches++;
      s.stats.quality = Math.max(s.stats.quality, q);
      if (!quiet) tell('collected', { product: b.p, n, q });
      if (o.lost) tell('lost', { n: o.lost });
      if (pests && !quiet) tell('pests', { n: pests });
      gainExperience();
      goals();
      return { ok: true, lot: lot.id, units: n, quality: q, lost: o.lost, pests, better };
    }

    /* ---------- Market ---------- */
    const daily = (id, lo, hi, d = day()) => lo + hash(`${s.seed}:${d}:${id}`) * (hi - lo);
    const materialPrice = (id, d) => Math.max(1, Math.round(byId(theme.materials, id).price * daily(id, 0.8, 1.25, d) * Math.max(0.5, 1 - effect('buy'))));
    // Selling: a share of the price of the day per piece – not raised by the player's discounts for buying
    const materialValue = (id, n) => { const m = byId(theme.materials, id); return Math.floor(n * m.price * daily(id, 0.8, 1.25) * SELL_BACK * (1 + effect('sell')) / m.lot); };
    function buy(id, lots = 1) {
      catchUp();
      const m = byId(theme.materials, id);
      if (!m || m.buy === false || !Number.isInteger(lots) || lots < 1) return no('unknown');
      const cost = lots * materialPrice(id);
      if (s.money < cost) return no('money', { missing: cost - s.money });
      buyNow(id, lots);
      return { ok: true, cost, amount: lots * m.lot };
    }
    function buyNow(id, lots) { s.money -= lots * materialPrice(id); s.materials[id] += lots * byId(theme.materials, id).lot; }
    function buyMissing(values) {
      catchUp();
      const { lots, cost } = missing(values);
      if (s.money < cost) return no('money', { missing: cost - s.money });
      for (const id in lots) buyNow(id, lots[id]);
      return { ok: true, cost };
    }
    function sellMaterial(id, n) {
      catchUp();
      const m = byId(theme.materials, id);
      if (!m || !m.sell || !Number.isInteger(n) || n < 1) return no('unknown');
      if (s.materials[id] < n) return no('material', { material: id, missing: n - s.materials[id] });
      const money = materialValue(id, n);
      s.materials[id] -= n; s.money += money; s.stats.earned += money;
      goals();
      return { ok: true, money };
    }
    const demand = (id, d) => daily('want:' + id, 0.75, 1.35, d);
    // Money for n units of a lot: every sold unit lowers the price, which recovers within hours
    function quote(lot, n) {
      const p = byId(theme.products, lot.p), size = market(), pay = wage();
      const unit = p.price * (0.3 + 0.9 * Math.pow(lot.q / 100, 1.5)) * demand(p.id) * (1 + effect('sell'));
      let sum = 0;
      for (let i = 0; i < n; i++) { const price = unit / (1 + ((s.sat[p.id] || 0) + i) / size); sum += Math.max(price * (1 - WAGE_LIMIT), price - pay); }
      return Math.round(sum);
    }
    function takeFrom(lot, n) { lot.n -= n; if (!lot.n) s.lots.splice(s.lots.indexOf(lot), 1); }
    function sell(lotId, n) {
      catchUp();
      const lot = byId(s.lots, lotId);
      if (!lot || !Number.isInteger(n) || n < 1) return no('unknown');
      if (lot.n < n) return no('stock');
      return sellNow(lot, n);
    }
    function sellNow(lot, n, staff) {
      const money = Math.round(quote(lot, n) * (staff ? STAFF_PRICE : 1));
      // Fame comes with good quality, but a flooded market hardly notices one more
      s.rep += n * lot.q / 100 * 0.1 / (1 + ((s.sat[lot.p] || 0) + n / 2) / market());
      s.sat[lot.p] = (s.sat[lot.p] || 0) + n;
      s.money += money;
      s.stats.sold += n; s.stats.earned += money;
      if (!staff) tell('sold', { product: lot.p, n, money });
      takeFrom(lot, n);
      goals();
      return { ok: true, money };
    }

    /* ---------- Growing ---------- */
    function upgrade() {
      catchUp();
      const next = theme.stages[s.stage + 1];
      if (!next) return no('max');
      if (s.rep < next.rep) return no('rep', { missing: Math.ceil(next.rep - s.rep) });
      if (s.money < next.cost) return no('money', { missing: next.cost - s.money });
      s.money -= next.cost; s.stage++;
      tell('moved', { stage: next.id });
      goals();
      return { ok: true };
    }
    function buyExtra(id) {
      catchUp();
      const x = byId(theme.extras, id);
      if (!x) return no('unknown');
      if (s.extras.includes(id)) return no('max');
      if (s.stage < x.stage) return no('stage', { stage: theme.stages[x.stage].id });
      if (lacking(x.needs).length) return no('needs', { needs: lacking(x.needs) });
      if (s.rep < (x.rep || 0)) return no('rep', { missing: Math.ceil(x.rep - s.rep) });
      if (s.money < x.cost) return no('money', { missing: x.cost - s.money });
      s.money -= x.cost;
      tell('extra', { extra: id });
      unlocking(() => { s.extras.push(id); });
      goals();
      return { ok: true };
    }

    /* ---------- Contests ----------
       One a day; the next days are known, so a batch can be made for the jury's wish. */
    function contests() {
      const d = day();
      s.contests = s.contests.filter(c => c.day >= d && c.day < d + CONTEST_DAYS);
      for (let i = 0; i < CONTEST_DAYS; i++) {
        if (s.contests.some(c => c.day === d + i)) continue;
        const open = theme.products.filter(unlocked);
        const p = open[Math.floor(random() * open.length)];
        const wishes = theme.params.filter(x => p.ideal[x.id]);
        const param = wishes[Math.floor(random() * wishes.length)];
        s.contests.push({ day: d + i, p: p.id, param: param.id, dir: random() < 0.5 ? -1 : 1, done: null });
      }
      s.contests.sort((a, b) => a.day - b.day);
    }
    const today = () => s.contests.find(c => c.day === day());
    function enterContest(lotId) {
      catchUp();
      const c = today(), lot = byId(s.lots, lotId);
      if (c.done) return no('done');
      if (!lot) return no('unknown');
      if (lot.p !== c.p) return no('product');
      if (lot.n < theme.contest.units) return no('stock');
      const score = clamp(Math.round(taste(theme, byId(theme.products, lot.p), lot.v, c) + lot.adj), 0, 100);
      takeFrom(lot, theme.contest.units);
      const table = [{ me: true, id: null, score }, ...theme.rivals.map(r => ({ me: false, id: r.id, score: clamp(Math.round(r.skill - 10 + random() * 20), 0, 100) }))]
        .sort((a, b) => b.score - a.score || (a.me ? -1 : b.me ? 1 : 0));   // a tie goes to the player
      const place = table.findIndex(x => x.me) + 1;
      const money = Math.round((theme.contest.money[place - 1] || 0) * stage().prize);
      table.forEach((x, i) => { const rep = theme.contest.rep[i] || 0; if (x.me) s.rep += rep; else s.rivals[x.id] += rep / 5; });
      s.money += money; s.stats.contests++;
      if (place === 1) s.stats.wins++;
      c.done = { place, money, table };
      tell('contest', { product: c.p, place, money });
      goals();
      return { ok: true, place, money, score, table };
    }

    if (!opt.state) tell('start');
    catchUp();
    return {
      theme, state: s, sync, takeNews: () => news.splice(0), takeWorked: () => { const w = worked; worked = false; return w; },
      startTour, startTraining, startBatch, collect, buy, buyMissing, sellMaterial, sell, upgrade, buyExtra, hire, applyGrant, pause, setPlan, enterContest,
      effect, canDo, planned, stockFull, lacking, hiring, rooms, slots, size, market, automation, wage, stage, day, unlocked, training, cleanValues, needs, missing, duration, outlook, materialPrice, materialValue,
      demand, quote, stat, standing, rank, today,
      hints: (product, values) => hints(theme, byId(theme.products, product), values),
    };
  }

  root.Tycoon = { create, taste: (theme, product, values, wish) => taste(theme, byId(theme.products, product), values, wish), hash, dayOf };
})(typeof window !== 'undefined' ? window : self);
