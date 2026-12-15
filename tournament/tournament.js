/* Tournament – rules without DOM: drawing teams, schedules (round robin, home and away, knockout),
   results and the table. The page (index.html) only renders what these functions return.
   Architecture and data format: tournament/README.md */
(function () {
  'use strict';
  const MODES = ['rr', 'rr2', 'ko'];

  /* ---------- Random: seeded, so the same seed always gives the same teams ---------- */
  function newSeed() { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] >>> 1; }
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, seed) {
    const out = list.slice(), r = rng(seed);
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }

  /* ---------- Teams ----------
     Either size people per team (count null) – if it does not add up, the first teams get one person more –
     or a fixed number of teams (count), as equal in size as possible (e.g. two sides of 7 and 6).
     seed null = keep the order as entered. */
  function makeTeams(players, size, seed, count) {
    const order = seed == null ? players.slice() : shuffle(players, seed);
    if (count) {
      const k = Math.min(count, order.length);
      if (!k) return [];
      const base = Math.floor(order.length / k), extra = order.length % k;
      let at = 0;
      return Array.from({ length: k }, (_, i) => { const len = base + (i < extra ? 1 : 0), t = { members: order.slice(at, at + len) }; at += len; return t; });
    }
    const n = Math.floor(order.length / size);
    if (!n) return order.length ? [{ members: order }] : [];
    const teams = Array.from({ length: n }, (_, i) => ({ members: order.slice(i * size, i * size + size) }));
    order.slice(n * size).forEach((p, i) => teams[i % n].members.push(p));
    return teams;
  }

  /* ---------- Balanced teams ----------
     ratings: { name: { s, g, d, a } } – strength 1–5 overall (s) or per position: goal (g), defence (d),
     attack (a); missing values count as 3. positions: null (overall strength), 'da' (defence / attack,
     e.g. table football) or 'gda' (one goalkeeper per team, the others defence / attack, e.g. football).
     Same team sizes as makeTeams. Several random starts (from the seed), each improved by the best swap
     of two players between two teams while the teams get closer; the closest result wins. Equal strengths
     therefore still give different teams on every new seed. */
  const RATING_MIN = 1, RATING_MAX = 5, RATING_DEFAULT = 3, POSITIONS = ['da', 'gda'];
  function ratingOf(ratings, name, key) {
    const v = ratings && ratings[name] && ratings[name][key];
    return Number.isInteger(v) && v >= RATING_MIN && v <= RATING_MAX ? v : RATING_DEFAULT;
  }
  /** Strength of one team: { avg, g, def, att (averages per position, null if nobody plays it),
      members (goalkeeper, defence, attack), pos ('g' | 'd' | 'a' per member, null without positions) }.
      Positions: a goalkeeper (with 'gda'), then ceil(rest/2) in defence, the others in attack – chosen so the
      team gets the most out of its members. */
  function teamStrength(members, ratings, positions) {
    const n = members.length;
    if (!POSITIONS.includes(positions)) {
      const sum = members.reduce((x, m) => x + ratingOf(ratings, m, 's'), 0);
      return { avg: n ? sum / n : 0, g: null, def: null, att: null, members: members.slice(), pos: null };
    }
    const keeper = positions === 'gda';
    // Whoever gains most from defence over attack goes to defence first (stable: ties keep the entered order)
    const rows = members.map((m, i) => ({ m, i, g: ratingOf(ratings, m, 'g'), d: ratingOf(ratings, m, 'd'), a: ratingOf(ratings, m, 'a') }))
      .sort((x, y) => (y.d - y.a) - (x.d - x.a) || x.i - y.i);
    const pd = [0], pa = [0];
    rows.forEach((r, j) => { pd.push(pd[j] + r.d); pa.push(pa[j] + r.a); });
    // Best defence / attack split of the rows without row skip (-1: all rows)
    const split = skip => {
      const rest = n - (skip < 0 ? 0 : 1), nd = Math.ceil(rest / 2);
      if (skip < 0 || skip >= nd) return { nd, na: rest - nd, def: pd[nd], att: pa[n] - pa[nd] - (skip < 0 ? 0 : rows[skip].a) };
      return { nd, na: rest - nd, def: pd[nd + 1] - rows[skip].d, att: pa[n] - pa[nd + 1] };
    };
    let k = -1, best = null;
    if (keeper) {
      for (let j = 0; j < n; j++) {
        const s = split(j), total = rows[j].g + s.def + s.att;
        if (!best || total > best.total) { best = { ...s, total }; k = j; }
      }
    } else { const s = split(-1); best = { ...s, total: s.def + s.att }; }
    const out = [], pos = [];
    if (k >= 0) { out.push(rows[k].m); pos.push('g'); }
    const rest = rows.filter((_, j) => j !== k);
    rest.forEach((r, j) => { out.push(r.m); pos.push(j < best.nd ? 'd' : 'a'); });
    return { avg: n ? best.total / n : 0, g: k >= 0 ? rows[k].g : null, def: best.nd ? best.def / best.nd : null,
      att: best.na ? best.att / best.na : null, members: out, pos };
  }
  /* Cost = squared distance of the team values from their mean: the average strength fully, each position
     (goal, defence, attack) at half weight if every team has it. Kept as sums, so a swap only recomputes
     the two teams involved. */
  const WEIGHT = { avg: 1, g: 0.5, def: 0.5, att: 0.5 };
  function costOf(sums, n, keys) {
    let c = 0;
    for (const k of keys) c += WEIGHT[k] * (sums[k][1] - sums[k][0] ** 2 / n);
    return c;
  }
  function balanceTeams(players, size, seed, ratings, positions, count) {
    if (!POSITIONS.includes(positions)) positions = null;
    const r = rng(seed), starts = players.length > 24 ? 3 : 8;
    const sig = m => positions ? ratingOf(ratings, m, 'g') * 64 + ratingOf(ratings, m, 'd') * 8 + ratingOf(ratings, m, 'a') : ratingOf(ratings, m, 's');
    let best = null;
    for (let s = 0; s < starts; s++) {
      const groups = makeTeams(players, size, Math.floor(r() * 2147483647), count).map(t => t.members);
      const n = groups.length;
      if (n < 2) { best = { groups, cost: 0 }; break; }
      let stats = groups.map(g => teamStrength(g, ratings, positions));
      // Team sizes never change by swapping, so which positions every team has stays the same
      const keys = Object.keys(WEIGHT).filter(k => stats.every(st => st[k] != null));
      const sums = {};
      for (const k of keys) sums[k] = [stats.reduce((x, st) => x + st[k], 0), stats.reduce((x, st) => x + st[k] ** 2, 0)];
      let cost = costOf(sums, n, keys);
      for (let pass = 0; pass < 200 && cost > 1e-9; pass++) {
        let move = null;
        for (let x = 0; x < n; x++) for (let y = x + 1; y < n; y++) {
          for (let i = 0; i < groups[x].length; i++) for (let j = 0; j < groups[y].length; j++) {
            if (sig(groups[x][i]) === sig(groups[y][j])) continue;   // same strengths: nothing changes
            const gx = groups[x].slice(), gy = groups[y].slice();
            [gx[i], gy[j]] = [gy[j], gx[i]];
            const sx = teamStrength(gx, ratings, positions), sy = teamStrength(gy, ratings, positions);
            const t = {};
            for (const k of keys) {
              const o1 = stats[x][k], o2 = stats[y][k], n1 = sx[k], n2 = sy[k];
              t[k] = [sums[k][0] - o1 - o2 + n1 + n2, sums[k][1] - o1 * o1 - o2 * o2 + n1 * n1 + n2 * n2];
            }
            const c = costOf(t, n, keys);
            if (c < cost - 1e-9 && (!move || c < move.c - 1e-9)) move = { c, x, y, gx, gy, sx, sy, t };
          }
        }
        if (!move) break;
        groups[move.x] = move.gx; groups[move.y] = move.gy;
        stats = stats.slice(); stats[move.x] = move.sx; stats[move.y] = move.sy;
        Object.assign(sums, move.t); cost = move.c;
      }
      if (!best || cost < best.cost - 1e-9) best = { groups: groups.map(g => g.slice()), cost };
    }
    return best.groups.map(g => {
      const st = teamStrength(g, ratings, positions);
      const team = { members: positions ? st.members : g, strength: Math.round(st.avg * 10) / 10 };
      if (positions) team.pos = st.pos;
      return team;
    });
  }

  /** "Anna", "Anna & Ben", "Anna, Ben & Cem"; bigger teams (more than 4) by number: "Team 2" (index i) */
  function teamName(team, i) {
    const m = team.members;
    if (m.length > 4 && Number.isInteger(i)) return 'Team ' + (i + 1);
    return m.length < 2 ? (m[0] || '') : m.slice(0, -1).join(', ') + ' & ' + m[m.length - 1];
  }

  /* ---------- Schedules (depend only on mode and number of teams) ---------- */
  // Circle method: one team stays, the others rotate; with an odd number one team sits out per round
  function roundRobin(n, twice) {
    const ids = Array.from({ length: n }, (_, i) => i);
    if (n % 2) ids.push(null);
    const m = ids.length, rounds = m - 1, games = [], byes = new Map();
    let no = 0;
    const legs = [];
    for (let r = 0; r < rounds; r++) {
      const pairs = [];
      for (let i = 0; i < m / 2; i++) {
        let x = ids[i], y = ids[m - 1 - i];
        if (x == null || y == null) { byes.set(r + 1, [x == null ? y : x]); continue; }
        if (i === 0 && r % 2) [x, y] = [y, x];   // the fixed team alternates between first and second
        pairs.push([x, y]);
      }
      legs.push(pairs);
      ids.splice(1, 0, ids.pop());
    }
    legs.forEach((pairs, r) => pairs.forEach(([a, b]) => games.push({ no: ++no, round: r + 1, a, b })));
    if (twice) {
      legs.forEach((pairs, r) => pairs.forEach(([a, b]) => games.push({ no: ++no, round: rounds + r + 1, a: b, b: a })));
      for (const [r, t] of [...byes]) byes.set(r + rounds, t);
    }
    return { games, byes, rounds: twice ? 2 * rounds : rounds };
  }
  // Seed order of a bracket of size p: 1 meets p, the two best seeds can only meet in the final
  function seedOrder(p) {
    let order = [1];
    while (order.length < p) {
      const k = order.length * 2;
      order = order.flatMap(s => [s, k + 1 - s]);
    }
    return order;
  }
  // Knockout: byes (smallest power of two ≥ n) only in round 1, never two byes against each other
  function knockout(n) {
    let p = 1;
    while (p < n) p *= 2;
    const order = seedOrder(p), games = [], byes = new Map([[1, []]]);
    let no = 0, prev = [];
    for (let s = 0; s < p / 2; s++) {
      const x = order[2 * s] - 1, y = order[2 * s + 1] - 1;
      if (y >= n) { byes.get(1).push(x); prev.push({ team: x }); continue; }
      const g = { no: ++no, round: 1, a: x, b: y };
      games.push(g); prev.push({ game: g.no });
    }
    let round = 1;
    while (prev.length > 1) {
      round++;
      const next = [];
      for (let s = 0; s < prev.length; s += 2) {
        const A = prev[s], B = prev[s + 1];
        const g = { no: ++no, round, a: A.team ?? null, b: B.team ?? null, fromA: A.game ?? null, fromB: B.game ?? null };
        games.push(g); next.push({ game: g.no });
      }
      prev = next;
    }
    return { games, byes, rounds: round };
  }
  const cache = new Map();
  function schedule(mode, n) {
    const key = mode + n;
    if (!cache.has(key)) cache.set(key, mode === 'ko' ? knockout(n) : roundRobin(n, mode === 'rr2'));
    return cache.get(key);
  }
  function stats(mode, n) {
    const s = schedule(mode, n);
    return { games: s.games.length, rounds: s.rounds };
  }

  /* ---------- A tournament ----------
     { v: 1, mode, teams: [{ members, pos?, strength? }], results: { "<match no>": [scoreA, scoreB] }, created, view } */
  function create(mode, teams, seed) {
    return { v: 1, mode, teams: teams.map(t => {
      const out = { members: t.members.slice() };
      if (Array.isArray(t.pos)) out.pos = t.pos.slice();
      if (typeof t.strength === 'number') out.strength = t.strength;
      return out;
    }), results: {}, seed: seed ?? null, created: Date.now() };
  }
  function valid(c) {
    return !!c && typeof c === 'object' && MODES.includes(c.mode) && Array.isArray(c.teams) && c.teams.length >= 2 && c.teams.length <= 64 &&
      c.teams.every(t => t && Array.isArray(t.members) && t.members.length && t.members.every(m => typeof m === 'string') &&
        (t.pos == null || (Array.isArray(t.pos) && t.pos.length === t.members.length && t.pos.every(p => p === 'g' || p === 'd' || p === 'a'))) &&
        (t.strength == null || (typeof t.strength === 'number' && t.strength >= RATING_MIN && t.strength <= RATING_MAX))) &&
      !!c.results && typeof c.results === 'object' && !Array.isArray(c.results) &&
      Object.values(c.results).every(r => Array.isArray(r) && r.length === 2 && r.every(x => Number.isInteger(x) && x >= 0 && x <= 999));
  }
  const winnerOf = g => !g.score || g.score[0] === g.score[1] ? null : g.score[0] > g.score[1] ? g.a : g.b;
  /** All matches in order with the teams known so far (knockout: winners move on) and their scores */
  function games(c) {
    const won = new Map();
    return schedule(c.mode, c.teams.length).games.map(s => {
      const g = { no: s.no, round: s.round, a: s.a, b: s.b, fromA: s.fromA ?? null, fromB: s.fromB ?? null };
      if (g.fromA != null) g.a = won.get(g.fromA) ?? null;
      if (g.fromB != null) g.b = won.get(g.fromB) ?? null;
      const r = c.results[g.no];
      g.score = r && g.a != null && g.b != null ? r.slice() : null;
      won.set(g.no, winnerOf(g));
      return g;
    });
  }
  const sitsOut = (c, round) => schedule(c.mode, c.teams.length).byes.get(round) || [];
  const koRounds = c => schedule(c.mode, c.teams.length).rounds;
  // Knockout: matches that depend on match no (directly or further down the bracket)
  function dependents(c, no) {
    const out = [], todo = [no];
    const list = schedule(c.mode, c.teams.length).games;
    while (todo.length) {
      const n = todo.pop();
      for (const g of list) if (g.fromA === n || g.fromB === n) { out.push(g.no); todo.push(g.no); }
    }
    return out.sort((a, b) => a - b);
  }
  function resetDependents(c, no) {
    const reset = [];
    for (const d of dependents(c, no)) if (c.results[d]) { delete c.results[d]; reset.push(d); }
    return reset;
  }
  /** Enters a score; knockout: no draws, and a changed winner resets the later matches of that branch */
  function setResult(c, no, a, b) {
    const g = games(c).find(x => x.no === no);
    if (!g || g.a == null || g.b == null) return { error: 'noMatch' };
    if (c.mode === 'ko' && a === b) return { error: 'noDraw' };
    const before = winnerOf(g);
    c.results[no] = [a, b];
    const reset = c.mode === 'ko' && g.score && before !== winnerOf({ a: g.a, b: g.b, score: [a, b] }) ? resetDependents(c, no) : [];
    return { reset };
  }
  function clearResult(c, no) {
    delete c.results[no];
    return c.mode === 'ko' ? resetDependents(c, no) : [];
  }
  /** Table (round robin): 3 points a win, 1 a draw; then goal difference, goals scored, draw order */
  function standings(c) {
    const rows = c.teams.map((_, i) => ({ team: i, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 }));
    for (const g of games(c)) {
      if (!g.score) continue;
      const [x, y] = g.score, A = rows[g.a], B = rows[g.b];
      A.played++; B.played++; A.gf += x; A.ga += y; B.gf += y; B.ga += x;
      if (x > y) { A.won++; B.lost++; A.points += 3; } else if (y > x) { B.won++; A.lost++; B.points += 3; } else { A.drawn++; B.drawn++; A.points++; B.points++; }
    }
    const cmp = (p, q) => q.points - p.points || (q.gf - q.ga) - (p.gf - p.ga) || q.gf - p.gf;
    rows.sort((p, q) => cmp(p, q) || p.team - q.team);
    rows.forEach((r, i) => { r.place = i && !cmp(rows[i - 1], r) ? rows[i - 1].place : i + 1; });
    return rows;
  }
  /** Winner once decided: the knockout final, or the round robin leader when every match is played (alone on top) */
  function champion(c) {
    const list = games(c);
    if (c.mode === 'ko') return winnerOf(list[list.length - 1]);
    if (list.some(g => !g.score)) return null;
    const s = standings(c);
    return s.length > 1 && s[1].place === 1 ? null : s[0].team;
  }

  window.Tournament = { newSeed, shuffle, makeTeams, balanceTeams, teamStrength, RATING_MIN, RATING_MAX, RATING_DEFAULT, POSITIONS, teamName, stats, create, valid, games, sitsOut, koRounds, setResult, clearResult, standings, champion, dependents };
})();
