/* Shifting Maze (2–4 players): push the spare tile into the maze to shift a row or column, then walk
   along the open paths. Everybody's treasure list lies open. Rules, computer player and board.
   Contract: board-games/README.md.
   Tiles: [mask, treasure] – mask of open sides N = 1, E = 2, S = 4, W = 8; treasure -1 = none.
   Insertion points ("at") 0–11: 0–2 top (columns 1, 3, 5, pushing down), 3–5 right (rows 1, 3, 5, pushing left),
   6–8 bottom (pushing up), 9–11 left (pushing right). The opposite point of at is (at + 6) % 12. */
(function () {
  'use strict';
  const B = window.BoardGames;
  const N = 1, E = 2, S = 4, W = 8;
  const DIRS = [[N, -1, 0, S], [E, 0, 1, W], [S, 1, 0, N], [W, 0, -1, E]];
  const rot = m => ((m << 1) | (m >> 3)) & 15;
  const rotN = (m, k) => { for (let i = 0; i < k; i++) m = rot(m); return m; };
  // Treasures: Tabler icons (names written out so the icon sprite contains them)
  const TREASURES = [{ icon: 'crown' }, { icon: 'key' }, { icon: 'diamond' }, { icon: 'star' }, { icon: 'heart' }, { icon: 'moon' },
    { icon: 'sun' }, { icon: 'flame' }, { icon: 'bell' }, { icon: 'anchor' }, { icon: 'feather' }, { icon: 'leaf' },
    { icon: 'apple' }, { icon: 'fish' }, { icon: 'ghost' }, { icon: 'map' }, { icon: 'book' }, { icon: 'umbrella' },
    { icon: 'music' }, { icon: 'bolt' }, { icon: 'cherry' }, { icon: 'mushroom' }, { icon: 'shield' }, { icon: 'trophy' }];
  const CORNERS = [[0, 0], [0, 6], [6, 6], [6, 0]];
  const cornersFor = n => n === 2 ? [0, 2] : [0, 1, 2, 3].slice(0, n);
  const LINES = [1, 3, 5];

  function setup(n, seed, opts, first) {
    const st = { n, rs: seed, grid: [], spare: null, pos: [], home: [], targets: [], found: [], turn: 0, phase: 'push',
      lastPush: -1, last: null, moves: 0, winner: -1 };
    const fixed = { '0,0': E | S, '0,2': E | S | W, '0,4': E | S | W, '0,6': S | W, '2,0': N | E | S, '2,2': N | E | S, '2,4': E | S | W, '2,6': N | S | W,
      '4,0': N | E | S, '4,2': N | E | W, '4,4': N | S | W, '4,6': N | S | W, '6,0': N | E, '6,2': N | E | W, '6,4': N | E | W, '6,6': N | W };
    const loose = [];
    for (let i = 0; i < 12; i++) loose.push([N | S, -1]);
    for (let i = 0; i < 10; i++) loose.push([N | E, -1]);
    for (let i = 0; i < 6; i++) loose.push([N | E, 12 + i]);
    for (let i = 0; i < 6; i++) loose.push([E | S | W, 18 + i]);
    B.shuffle(st, loose);
    let tr = 0;
    for (let r = 0; r < 7; r++) {
      const row = [];
      for (let c = 0; c < 7; c++) {
        const f = fixed[r + ',' + c];
        if (f !== undefined) row.push([f, (r === 0 || r === 6) && (c === 0 || c === 6) ? -1 : tr++]);
        else { const t = loose.pop(); row.push([rotN(t[0], B.int(st, 4)), t[1]]); }
      }
      st.grid.push(row);
    }
    st.spare = loose.pop();
    const corners = cornersFor(n);
    st.home = corners.map(k => CORNERS[k].slice());
    st.pos = corners.map(k => CORNERS[k].slice());
    const per = opts && opts.count ? Math.min(opts.count, Math.floor(24 / n)) : Math.floor(24 / n);
    const deck = B.shuffle(st, Array.from({ length: 24 }, (_, i) => i));
    for (let p = 0; p < n; p++) { st.targets.push(deck.splice(0, per)); st.found.push(0); }
    st.turn = (first | 0) % n;
    return st;
  }
  /** Current goal of a player: a treasure id, or 'home' after all treasures */
  const goal = (st, p) => st.found[p] < st.targets[p].length ? st.targets[p][st.found[p]] : 'home';
  function goalPos(st, p) {
    const g = goal(st, p);
    if (g === 'home') return st.home[p];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (st.grid[r][c][1] === g) return [r, c];
    return null;   // on the spare tile
  }
  function reach(grid, from) {
    const seen = new Set([from[0] * 7 + from[1]]), q = [from], out = [from];
    while (q.length) {
      const [r, c] = q.shift(), m = grid[r][c][0];
      for (const [d, dr, dc, back] of DIRS) {
        const nr = r + dr, nc = c + dc;
        if (!(m & d) || nr < 0 || nr > 6 || nc < 0 || nc > 6 || !(grid[nr][nc][0] & back)) continue;
        const k = nr * 7 + nc;
        if (seen.has(k)) continue;
        seen.add(k); q.push([nr, nc]); out.push([nr, nc]);
      }
    }
    return out;
  }
  /** Smallest rotation that gives the same tile (a straight tile has only two looks) */
  const normRot = (m, k) => { const t = rotN(m, k); for (let i = 0; i < 4; i++) if (rotN(m, i) === t) return i; return 0; };
  const turn = st => st.winner >= 0 ? -1 : st.turn;
  function moves(st, seat) {
    if (st.winner >= 0 || seat !== st.turn) return [];
    if (st.phase === 'push') {
      const out = [], rots = [0, 1, 2, 3].filter(k => normRot(st.spare[0], k) === k);
      for (let at = 0; at < 12; at++) if (at !== (st.lastPush + 6) % 12 || st.lastPush < 0) for (const k of rots) out.push({ a: 'push', at, rot: k });
      return out;
    }
    return reach(st.grid, st.pos[seat]).map(([r, c]) => ({ a: 'go', r, c }));
  }
  function push(st, at, k) {
    const line = LINES[at % 3], side = Math.floor(at / 3), g = st.grid;
    const tile = [rotN(st.spare[0], k), st.spare[1]];
    const cells = [];
    for (let i = 0; i < 7; i++) cells.push(side === 0 || side === 2 ? [i, line] : [line, i]);
    if (side === 1 || side === 2) cells.reverse();        // pushing from the end of the line towards its start
    // cells[0] gets the new tile, everything moves one step along, the last tile drops out
    const out = g[cells[6][0]][cells[6][1]];
    for (let i = 6; i > 0; i--) g[cells[i][0]][cells[i][1]] = g[cells[i - 1][0]][cells[i - 1][1]];
    g[cells[0][0]][cells[0][1]] = tile;
    st.spare = out;
    // Pawns move along; a pawn pushed out comes back in on the new tile
    for (const p of st.pos) {
      const i = cells.findIndex(([r, c]) => r === p[0] && c === p[1]);
      if (i < 0) continue;
      const [r, c] = cells[(i + 1) % 7];
      p[0] = r; p[1] = c;
    }
  }
  function apply(st, seat, m) {
    st.moves++;
    if (m.a === 'push') {
      push(st, m.at, m.rot);
      st.lastPush = m.at; st.phase = 'move';
      st.last = { p: seat, a: 'push', at: m.at };
      return;
    }
    st.pos[seat] = [m.r, m.c];
    st.last = { p: seat, a: 'go' };
    const g = goal(st, seat);
    if (g === 'home') {
      if (m.r === st.home[seat][0] && m.c === st.home[seat][1]) { st.winner = seat; st.last.won = true; return; }
    } else if (st.grid[m.r][m.c][1] === g) { st.found[seat]++; st.last.found = g; }
    st.phase = 'push';
    st.turn = (st.turn + 1) % st.n;
  }
  function result(st) {
    if (st.winner < 0) return null;
    return { winners: [st.winner], scores: st.found.map((_, p) => p === st.winner ? 1 : 0) };
  }

  /* ---------- Computer ---------- */
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  /** Best place to walk to: the goal if reachable, else as close as possible */
  function bestGo(st, seat) {
    const gp = goalPos(st, seat), cells = reach(st.grid, st.pos[seat]);
    if (!gp) return { cell: st.pos[seat], score: -8 };
    let best = cells[0], bs = Infinity;
    for (const c of cells) { const d = dist(c, gp); if (d < bs) { bs = d; best = c; } }
    return { cell: best, score: bs === 0 ? 100 : -bs };
  }
  function bot(st, seat, level) {
    const ms = moves(st, seat);
    if (!ms.length) return null;
    if (st.phase === 'move') {
      if (level === 'easy' && B.pick(st, [0, 1, 2]) === 0) return B.pick(st, ms);
      const { cell } = bestGo(st, seat);
      return { a: 'go', r: cell[0], c: cell[1] };
    }
    if (level === 'easy') return B.pick(st, ms);
    const scored = ms.map(m => {
      const s2 = B.clone(st);
      push(s2, m.at, m.rot);
      const { score, cell } = bestGo(s2, seat);
      return { m, score, s2, cell };
    }).sort((a, b) => b.score - a.score);
    if (level === 'hard') {
      // Among the good pushes, prefer one after which the next player cannot reach their goal at once
      const nx = (seat + 1) % st.n, top = scored.filter(s => s.score >= scored[0].score - 1).slice(0, 6);
      for (const s of top) {
        const s3 = s.s2;
        s3.pos[seat] = s.cell; s3.lastPush = s.m.at; s3.phase = 'push'; s3.turn = nx;
        const danger = moves(s3, nx).some(m2 => { const s4 = B.clone(s3); push(s4, m2.at, m2.rot); return bestGo(s4, nx).score === 100; });
        s.score -= danger ? 1.5 : 0;
      }
      top.sort((a, b) => b.score - a.score);
      return top[0].m;
    }
    return scored[0].m;
  }
  const SIDE = ['top', 'right', 'bottom', 'left'];
  const TNAMES = ['crown', 'key', 'diamond', 'star', 'heart', 'moon', 'sun', 'flame', 'bell', 'anchor', 'feather', 'leaf', 'apple', 'fish', 'ghost', 'map',
    'book', 'umbrella', 'music', 'bolt', 'cherry', 'mushroom', 'shield', 'trophy'];
  const atText = at => `${SIDE[Math.floor(at / 3)]} ${Math.floor(at / 3) % 2 ? 'row' : 'column'} ${LINES[at % 3] + 1}`;
  function describe(m) {
    if (m.a === 'push') return `Push the spare tile in at the ${atText(m.at)}, turned ${m.rot * 90}° clockwise`;
    return `Walk to row ${m.r + 1}, column ${m.c + 1}`;
  }
  const sides = m => ['N', 'E', 'S', 'W'].filter((_, i) => m & (1 << i)).join('');
  function summary(st) {
    return { phase: st.phase,
      board: st.grid.map(row => row.map(([m, t]) => sides(m) + (t >= 0 ? ':' + TNAMES[t] : ''))),
      spare_tile: sides(st.spare[0]) + (st.spare[1] >= 0 ? ':' + TNAMES[st.spare[1]] : ''),
      blocked_insertion: st.lastPush >= 0 ? atText((st.lastPush + 6) % 12) : null,
      players: st.pos.map((p, s) => ({ seat: s, row: p[0] + 1, column: p[1] + 1, home: { row: st.home[s][0] + 1, column: st.home[s][1] + 1 },
        treasures: st.targets[s].map(t => TNAMES[t]), found: st.found[s], looking_for: goal(st, s) === 'home' ? 'home' : TNAMES[goal(st, s)] })),
      rules: 'Tiles list their open sides (N, E, S, W). First push the spare tile into row or column 2, 4 or 6, then walk along connected paths. Collect your treasures in order, then return home.' };
  }

  /* ---------- Board ---------- */
  let spin = 0;          // rotation of the spare tile chosen on this page
  function tileEl(x, t, tag) {
    const e = x.el(tag, 'mz-tile');
    for (let i = 0; i < 4; i++) if (t[0] & (1 << i)) e.append(x.el('i', 'arm a' + i));
    e.append(x.el('i', 'hub'));
    if (t[1] >= 0) { const s = x.el('span', 'mz-tr'); s.innerHTML = x.icon(TREASURES[t[1]].icon); s.dataset.t = String(t[1]); e.append(s); }
    return e;
  }
  const tName = (x, t) => x.t('mz.t.' + TNAMES[t]);
  function board(v, x) {
    const st = v.st, wrap = x.el('div', 'mz-wrap');
    const grid = x.el('div', 'mz-board sq');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', x.t('mz.board'));
    const pushing = v.moves.some(m => m.a === 'push');
    const goes = new Set(v.moves.filter(m => m.a === 'go').map(m => m.r * 7 + m.c));
    const myGoal = st.winner < 0 ? goal(st, st.turn) : null;   // the goal of the player on turn (everything is open)
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const t = st.grid[r][c], can = goes.has(r * 7 + c);
      const e = tileEl(x, t, can ? 'button' : 'div');
      e.style.gridRow = String(r + 2); e.style.gridColumn = String(c + 2);
      if ((r % 2 === 0) && (c % 2 === 0)) e.classList.add('fixed');
      st.home.forEach((h, p) => { if (h[0] === r && h[1] === c) { e.classList.add('home'); e.dataset.c = B.COLORS[p]; } });
      if (myGoal !== null && myGoal !== 'home' && t[1] === myGoal) e.classList.add('goal');
      const who = [];
      st.pos.forEach((p, s) => {
        if (p[0] !== r || p[1] !== c) return;
        const d = x.el('span', 'mz-pawn p' + s); d.dataset.c = B.COLORS[s];
        e.append(d); who.push(x.name(s));
      });
      let label = x.t('mz.cell', { r: r + 1, c: c + 1 });
      if (t[1] >= 0) label += ', ' + tName(x, t[1]);
      if (who.length) label += ', ' + who.join(', ');
      e.setAttribute('aria-label', label);
      e.dataset.cell = r + ',' + c;
      if (can) { e.type = 'button'; e.classList.add('can'); e.addEventListener('click', () => x.move({ a: 'go', r, c })); } else e.setAttribute('role', 'img');
      grid.append(e);
    }
    // Insertion arrows around the board
    for (let at = 0; at < 12; at++) {
      const side = Math.floor(at / 3), line = LINES[at % 3] + 2;
      const blocked = st.lastPush >= 0 && at === (st.lastPush + 6) % 12;
      const b = x.el(pushing && !blocked ? 'button' : 'span', 'mz-arrow s' + side + (blocked ? ' blocked' : ''));
      b.style.gridRow = String(side === 0 ? 1 : side === 2 ? 9 : line);
      b.style.gridColumn = String(side === 3 ? 1 : side === 1 ? 9 : line);
      b.dataset.at = String(at);
      if (pushing && !blocked) {
        b.type = 'button';
        b.setAttribute('aria-label', x.t('mz.push' + side, { n: LINES[at % 3] + 1 }));
        b.addEventListener('click', () => { const k = normRot(st.spare[0], spin); spin = 0; x.move({ a: 'push', at, rot: k }); });
      } else b.setAttribute('aria-hidden', 'true');
      grid.append(b);
    }
    wrap.append(grid);
    // Spare tile, rotation and the goal of the player on turn
    const side = x.el('div', 'mz-side');
    const spare = tileEl(x, [rotN(st.spare[0], pushing ? spin : 0), st.spare[1]], 'div');
    spare.classList.add('spare');
    spare.setAttribute('role', 'img');
    spare.setAttribute('aria-label', x.t('mz.spare') + (st.spare[1] >= 0 ? ', ' + tName(x, st.spare[1]) : ''));
    const sp = x.el('div', 'mz-spare');
    sp.append(x.el('span', 'mz-lbl', x.t('mz.spare')), spare);
    if (pushing) {
      const rb = x.el('button', 'btn');
      rb.type = 'button'; rb.id = 'mzRotate';
      rb.innerHTML = x.icon('rotate-clockwise');
      rb.append(x.el('span', '', x.t('mz.rotate')));
      rb.addEventListener('click', () => { spin = (spin + 1) % 4; x.redraw(); });
      sp.append(rb);
    }
    side.append(sp);
    const goals = x.el('ul', 'mz-goals');
    goals.setAttribute('aria-label', x.t('mz.goals'));
    for (let p = 0; p < st.n; p++) {
      const li = x.el('li', p === st.turn && st.winner < 0 ? 'active' : '');
      li.dataset.c = B.COLORS[p];
      li.append(x.el('span', 'mz-who', x.name(p)));
      const list = x.el('span', 'mz-list');
      st.targets[p].forEach((t, i) => {
        const s = x.el('span', 'mz-tr' + (i < st.found[p] ? ' done' : i === st.found[p] ? ' now' : ''));
        s.innerHTML = x.icon(TREASURES[t].icon);
        s.setAttribute('role', 'img');
        s.setAttribute('aria-label', tName(x, t) + (i < st.found[p] ? ' (' + x.t('mz.foundShort') + ')' : i === st.found[p] ? ' (' + x.t('mz.nowShort') + ')' : ''));
        list.append(s);
      });
      const h = x.el('span', 'mz-tr home' + (goal(st, p) === 'home' ? ' now' : ''));
      h.innerHTML = x.icon('home');
      h.setAttribute('role', 'img');
      h.setAttribute('aria-label', x.t('mz.homeGoal'));
      list.append(h);
      li.append(list);
      goals.append(li);
    }
    side.append(goals);
    wrap.append(side);
    return wrap;
  }
  const strings = {
    de: { 'mz.title': 'Schiebe-Labyrinth', 'mz.desc': 'Erst die lose Karte ins Labyrinth schieben und so eine Reihe verschieben, dann über offene Wege laufen. Wer zuerst alle eigenen Schätze gefunden hat und zurück am Start ist, gewinnt. Alle Ziele liegen offen.',
      'mz.board': 'Labyrinth', 'mz.cell': 'Reihe {r}, Spalte {c}', 'mz.spare': 'Lose Karte', 'mz.rotate': 'Drehen', 'mz.goals': 'Schätze der Spieler',
      'mz.push0': 'Von oben in Spalte {n} schieben', 'mz.push1': 'Von rechts in Reihe {n} schieben', 'mz.push2': 'Von unten in Spalte {n} schieben', 'mz.push3': 'Von links in Reihe {n} schieben',
      'mz.hintPush': 'Karte drehen und an einem Pfeil einschieben', 'mz.hintGo': 'Ziel antippen (oder die eigene Karte: stehen bleiben)', 'mz.stay': 'Stehen bleiben',
      'mz.pushed': '{p} schiebt ein.', 'mz.went': '{p} ist gezogen.', 'mz.found': '{p} findet: {t}!', 'mz.seek': '{p} sucht: {t}', 'mz.homeGoal': 'zurück zum Start', 'mz.foundShort': 'gefunden', 'mz.nowShort': 'gesucht',
      'mz.score': '{f} von {n}', 'mz.count': 'Schätze je Spieler', 'mz.all': 'Alle',
      'mz.t.crown': 'Krone', 'mz.t.key': 'Schlüssel', 'mz.t.diamond': 'Diamant', 'mz.t.star': 'Stern', 'mz.t.heart': 'Herz', 'mz.t.moon': 'Mond', 'mz.t.sun': 'Sonne', 'mz.t.flame': 'Flamme',
      'mz.t.bell': 'Glocke', 'mz.t.anchor': 'Anker', 'mz.t.feather': 'Feder', 'mz.t.leaf': 'Blatt', 'mz.t.apple': 'Apfel', 'mz.t.fish': 'Fisch', 'mz.t.ghost': 'Gespenst', 'mz.t.map': 'Karte',
      'mz.t.book': 'Buch', 'mz.t.umbrella': 'Schirm', 'mz.t.music': 'Note', 'mz.t.bolt': 'Blitz', 'mz.t.cherry': 'Kirsche', 'mz.t.mushroom': 'Pilz', 'mz.t.shield': 'Schild', 'mz.t.trophy': 'Pokal' },
    en: { 'mz.title': 'Shifting Maze', 'mz.desc': 'First push the loose tile into the maze to shift a row, then walk along open paths. Whoever finds all their treasures and gets back to the start first wins. All goals lie open.',
      'mz.board': 'Maze', 'mz.cell': 'Row {r}, column {c}', 'mz.spare': 'Loose tile', 'mz.rotate': 'Rotate', 'mz.goals': 'Treasures of the players',
      'mz.push0': 'Push in from the top into column {n}', 'mz.push1': 'Push in from the right into row {n}', 'mz.push2': 'Push in from the bottom into column {n}', 'mz.push3': 'Push in from the left into row {n}',
      'mz.hintPush': 'Rotate the tile and push it in at an arrow', 'mz.hintGo': 'Tap where to go (or your own tile: stay)', 'mz.stay': 'Stay',
      'mz.pushed': '{p} pushes the tile in.', 'mz.went': '{p} has moved.', 'mz.found': '{p} finds: {t}!', 'mz.seek': '{p} looks for: {t}', 'mz.homeGoal': 'back to the start', 'mz.foundShort': 'found', 'mz.nowShort': 'wanted',
      'mz.score': '{f} of {n}', 'mz.count': 'Treasures per player', 'mz.all': 'All',
      'mz.t.crown': 'Crown', 'mz.t.key': 'Key', 'mz.t.diamond': 'Diamond', 'mz.t.star': 'Star', 'mz.t.heart': 'Heart', 'mz.t.moon': 'Moon', 'mz.t.sun': 'Sun', 'mz.t.flame': 'Flame',
      'mz.t.bell': 'Bell', 'mz.t.anchor': 'Anchor', 'mz.t.feather': 'Feather', 'mz.t.leaf': 'Leaf', 'mz.t.apple': 'Apple', 'mz.t.fish': 'Fish', 'mz.t.ghost': 'Ghost', 'mz.t.map': 'Map',
      'mz.t.book': 'Book', 'mz.t.umbrella': 'Umbrella', 'mz.t.music': 'Note', 'mz.t.bolt': 'Lightning', 'mz.t.cherry': 'Cherry', 'mz.t.mushroom': 'Mushroom', 'mz.t.shield': 'Shield', 'mz.t.trophy': 'Trophy' },
  };
  B.register({
    id: 'maze', icon: 'route', players: { min: 2, max: 4 }, strings,
    options: [{ id: 'count', label: 'mz.count', values: [3, 5, 0], def: 5, text: (v, x) => v ? String(v) : x.t('mz.all') }],
    setup, turn, moves, apply, result, bot, describe, summary, reach, push, goal, TREASURES,
    ui: {
      board,
      buttons: v => {
        if (!v.moves.some(m => m.a === 'go')) return [];
        const [r, c] = v.st.pos[v.you];
        return [{ m: { a: 'go', r, c }, label: 'mz.stay' }];
      },
      hint: (v, x) => v.moves.some(m => m.a === 'push') ? x.t('mz.hintPush') : v.moves.length ? x.t('mz.hintGo') : '',
      info: (v, x) => {
        const p = v.st.turn, g = goal(v.st, p);
        return v.st.winner >= 0 ? '' : x.t('mz.seek', { p: x.name(p), t: g === 'home' ? x.t('mz.homeGoal') : tName(x, g) });
      },
      last: (v, x) => {
        const l = v.st.last;
        if (!l) return '';
        if (l.found != null) return x.t('mz.found', { p: x.name(l.p), t: tName(x, l.found) });
        return x.t(l.a === 'push' ? 'mz.pushed' : 'mz.went', { p: x.name(l.p) });
      },
      seat: (v, s, x) => x.t('mz.score', { f: v.st.found[s], n: v.st.targets[s].length }),
    },
  });
})();
