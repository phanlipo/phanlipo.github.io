/* Tycoon – rules of a build-up game with waiting times (collect, produce, sell, grow), without DOM and without any
   topic of its own. What is collected, produced and upgraded, all numbers and all words come from a theme object;
   assets/shared/tycoon-ui.js draws the game. Example: brewery/theme.js, how to make another game: brewery/README.md.

     const game = Tycoon.create(theme, { state, now: () => ms, seed });   // state: saved game or null = new game
     game.sync()              time went by: finishes tours and training, new day; call before reading or drawing
     game.state               plain JSON to save (Tools.save); unknown or broken parts are replaced when loading
     game.takeNews()          what happened since the last call: [{ t, k: key, v: { … } }] (also kept in state.log)
   Actions return { ok: true, … } or { ok: false, why: 'money' | 'material' | 'busy' | 'full' | 'level' | 'rep' | … }:
     startTour(id) · startTraining(skill) · startBatch(product, params) · collect(batchId) · buy(material, lots)
     sellMaterial(material, n) · sell(lotId, n) · upgrade() · buyExtra(id) · enterContest(lotId)
   Waiting is never punished: finished batches stay (and get a little better), nothing spoils or gets lost.

   Money is counted in cents. Names and texts are pairs [German, English]. The theme:
     start      { money, materials: { id: amount } }
     materials  { id, icon, name, unit?, div?, digits?, lot, price, sell? }   price per lot; shown as amount / div unit;
                sell: true = the player can sell it (at SELL_BACK of the price)
     pack       id of the material each finished unit needs when it is collected (e.g. empty bottles), or null
     tours      { id, icon, name, minutes, finds: { material: [min, max] } }
     params     { id, name, unit, min, max, step, start, low, high, material?, per? }   the recipe; per = amount of the
                material per unit and value; low/high: what a taster says if there is too little/too much
     products   { id, icon, name, text, minutes, price, level, ideal: { param: [target, tolerance, weight] } }
                weights add up to 90 at most; level = level of the skill theme.craft that unlocks it
     craft      id of the skill that unlocks products
     skills     { id, icon, name, text, max, cost, minutes, effects }        effects count per level
     extras     { id, icon, name, text, cost, stage, effects }               bought once
     stages     { id, icon, name, text, slots, size, market, prize, cost, rep }   first = start (cost 0, rep 0)
     rivals     { id, name, text, rep, skill }
     contest    { units, money: [1st, 2nd, 3rd], rep: [1st, 2nd, 3rd] }      money × stage.prize
     ranks      { rep, name }                                               titles by reputation
     goals      { stat, n, money, text }                                    one after the other, see stat()
    icons, text, agent, scene: for the screens, see tycoon-ui.js
   Effects (shares, added up): gather (more finds), sell (higher prices), buy (cheaper), speed (shorter production),
   quality (points), calm (less bad luck), protect (> 0: no pests). */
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
    for (const k of ['seed', 'rng', 'started', 'seen', 'nextId', 'money', 'goal', 'satAt']) s[k] = nat(saved[k], s[k]);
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
    s.tour = job(saved.tour, theme.tours);
    s.training = job(saved.training, theme.skills);
    s.batches = list(saved.batches).filter(b => byId(theme.products, b.p) && valuesOk(theme, b.v) && num(b.n, 0) > 0 && num(b.at, null) !== null && num(b.end, 0) > b.at)
      .map(b => ({ id: nat(b.id, 0), p: b.p, v: b.v, n: nat(b.n, 1), at: b.at, end: b.end, luck: num(b.luck, 0), pest: b.pest === true }));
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
      return sum;
    }
    const unlocked = p => s.skills[theme.craft] >= p.level;

    /* ---------- Time ---------- */
    function sync() {
      const now = clock();
      // Clock set back: running work keeps its remaining time instead of taking days
      if (now < s.seen) {
        const back = s.seen - now;
        for (const j of [s.tour, s.training, ...s.batches]) if (j) { j.at -= back; j.end -= back; }
        s.satAt = Math.min(s.satAt, now);
      }
      s.seen = now;
      const fade = Math.pow(0.5, (now - s.satAt) / SATURATION_HALF);
      for (const id in s.sat) { s.sat[id] *= fade; if (s.sat[id] < 0.05) delete s.sat[id]; }
      s.satAt = now;
      if (s.tour && now >= s.tour.end) finishTour();
      if (s.training && now >= s.training.end) {
        const x = s.training; s.training = null; s.skills[x.id]++;
        tell('trained', { skill: x.id, level: s.skills[x.id] }, x.end);
        if (x.id === theme.craft) for (const p of theme.products) if (p.level === s.skills[x.id]) tell('unlocked', { product: p.id }, x.end);
      }
      contests();
      goals();
    }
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
      sync();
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
      sync();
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
      for (const p of theme.params) if (p.material) out[p.material] = (out[p.material] || 0) + Math.ceil(v[p.id] * p.per * stage().size - 1e-9);
      return out;
    }
    // What is missing for a recipe, in lots to buy, and what that costs
    function missing(values) {
      const need = needs(values), lots = {};
      let cost = 0;
      for (const id in need) {
        const lack = need[id] - s.materials[id];
        if (lack > 0) { lots[id] = Math.ceil(lack / byId(theme.materials, id).lot); cost += lots[id] * materialPrice(id); }
      }
      return { lots, cost };
    }
    const duration = p => Math.round(p.minutes * MIN * Math.max(0.4, 1 - effect('speed')));
    function startBatch(id, values) {
      sync();
      const p = byId(theme.products, id);
      if (!p) return no('unknown');
      if (!unlocked(p)) return no('level', { level: p.level });
      if (s.batches.length >= stage().slots) return no('full');
      const v = cleanValues(values), need = needs(v);
      for (const m in need) if (s.materials[m] < need[m]) return no('material', { material: m, missing: need[m] - s.materials[m] });
      for (const m in need) s.materials[m] -= need[m];
      const b = { id: s.nextId++, p: id, v, n: stage().size, at: s.seen, end: s.seen + duration(p),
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
      sync();
      const b = byId(s.batches, batchId);
      if (!b) return no('unknown');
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
      s.last[b.p] = { v: b.v, q };
      s.stats.batches++;
      s.stats.quality = Math.max(s.stats.quality, q);
      tell('collected', { product: b.p, n, q });
      if (o.lost) tell('lost', { n: o.lost });
      if (pests) tell('pests', { n: pests });
      goals();
      return { ok: true, lot: lot.id, units: n, quality: q, lost: o.lost, pests, better };
    }

    /* ---------- Market ---------- */
    const daily = (id, lo, hi, d = day()) => lo + hash(`${s.seed}:${d}:${id}`) * (hi - lo);
    const materialPrice = (id, d) => Math.max(1, Math.round(byId(theme.materials, id).price * daily(id, 0.8, 1.25, d) * Math.max(0.5, 1 - effect('buy'))));
    // Selling: a share of the price of the day per piece – not raised by the player's discounts for buying
    const materialValue = (id, n) => { const m = byId(theme.materials, id); return Math.floor(n * m.price * daily(id, 0.8, 1.25) * SELL_BACK * (1 + effect('sell')) / m.lot); };
    function buy(id, lots = 1) {
      sync();
      const m = byId(theme.materials, id);
      if (!m || !Number.isInteger(lots) || lots < 1) return no('unknown');
      const cost = lots * materialPrice(id);
      if (s.money < cost) return no('money', { missing: cost - s.money });
      s.money -= cost; s.materials[id] += lots * m.lot;
      return { ok: true, cost, amount: lots * m.lot };
    }
    function buyMissing(values) {
      sync();
      const { lots, cost } = missing(values);
      if (s.money < cost) return no('money', { missing: cost - s.money });
      for (const id in lots) { s.money -= lots[id] * materialPrice(id); s.materials[id] += lots[id] * byId(theme.materials, id).lot; }
      return { ok: true, cost };
    }
    function sellMaterial(id, n) {
      sync();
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
      const p = byId(theme.products, lot.p), size = stage().market;
      const unit = p.price * (0.3 + 0.9 * Math.pow(lot.q / 100, 1.5)) * demand(p.id) * (1 + effect('sell'));
      let sum = 0;
      for (let i = 0; i < n; i++) sum += unit / (1 + ((s.sat[p.id] || 0) + i) / size);
      return Math.round(sum);
    }
    function takeFrom(lot, n) { lot.n -= n; if (!lot.n) s.lots.splice(s.lots.indexOf(lot), 1); }
    function sell(lotId, n) {
      sync();
      const lot = byId(s.lots, lotId);
      if (!lot || !Number.isInteger(n) || n < 1) return no('unknown');
      if (lot.n < n) return no('stock');
      const money = quote(lot, n);
      // Fame comes with good quality, but a flooded market hardly notices one more
      s.rep += n * lot.q / 100 * 0.1 / (1 + ((s.sat[lot.p] || 0) + n / 2) / stage().market);
      s.sat[lot.p] = (s.sat[lot.p] || 0) + n;
      s.money += money;
      s.stats.sold += n; s.stats.earned += money;
      tell('sold', { product: lot.p, n, money });
      takeFrom(lot, n);
      goals();
      return { ok: true, money };
    }

    /* ---------- Growing ---------- */
    function upgrade() {
      sync();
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
      sync();
      const x = byId(theme.extras, id);
      if (!x) return no('unknown');
      if (s.extras.includes(id)) return no('max');
      if (s.stage < x.stage) return no('stage', { stage: theme.stages[x.stage].id });
      if (s.money < x.cost) return no('money', { missing: x.cost - s.money });
      s.money -= x.cost; s.extras.push(id);
      tell('extra', { extra: id });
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
      sync();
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
    sync();
    return {
      theme, state: s, sync, takeNews: () => news.splice(0),
      startTour, startTraining, startBatch, collect, buy, buyMissing, sellMaterial, sell, upgrade, buyExtra, enterContest,
      effect, stage, day, unlocked, training, cleanValues, needs, missing, duration, outlook, materialPrice, materialValue,
      demand, quote, stat, standing, rank, today,
      hints: (product, values) => hints(theme, byId(theme.products, product), values),
    };
  }

  root.Tycoon = { create, taste: (theme, product, values, wish) => taste(theme, byId(theme.products, product), values, wish), hash, dayOf };
})(typeof window !== 'undefined' ? window : self);
