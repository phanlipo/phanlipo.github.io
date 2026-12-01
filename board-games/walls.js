/* Wall Run (2–4 players on a 9 × 9 board): move your pawn to the opposite side or place a wall to slow the
   others down – but never shut anybody in. Rules, computer player and board. Contract: board-games/README.md.
   A wall { r, c, o } sits on the crossing below/right of cell (r, c), r and c 0–7, and is two cells long:
   o = 'h' lies between rows r and r + 1 (columns c, c + 1), o = 'v' between columns c and c + 1 (rows r, r + 1). */
(function () {
  'use strict';
  const B = window.BoardGames;
  const START = [[8, 4], [0, 4], [4, 0], [4, 8]];
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const WALLS = { 2: 10, 3: 7, 4: 5 };
  /** Has player p reached their goal side? */
  const atGoal = (p, r, c) => p === 0 ? r === 0 : p === 1 ? r === 8 : p === 2 ? c === 8 : c === 0;
  const inside = (r, c) => r >= 0 && r <= 8 && c >= 0 && c <= 8;
  const wkey = (o, r, c) => o + r + ',' + c;

  function setup(n, seed, opts, first) {
    return { n, rs: seed, pos: START.slice(0, n).map(p => p.slice()), walls: [], left: new Array(n).fill(WALLS[n]),
      turn: (first | 0) % n, last: null, moves: 0, winner: -1 };
  }
  const wallSet = st => new Set(st.walls.map(w => wkey(w.o, w.r, w.c)));
  /** Is the step from (r, c) by (dr, dc) cut by a wall? */
  function cut(ws, r, c, dr, dc) {
    if (dr === 1) return ws.has(wkey('h', r, c)) || ws.has(wkey('h', r, c - 1));
    if (dr === -1) return ws.has(wkey('h', r - 1, c)) || ws.has(wkey('h', r - 1, c - 1));
    if (dc === 1) return ws.has(wkey('v', r, c)) || ws.has(wkey('v', r - 1, c));
    return ws.has(wkey('v', r, c - 1)) || ws.has(wkey('v', r - 1, c - 1));
  }
  /** Shortest way to the goal side, ignoring pawns (Infinity = shut in) */
  function dist(ws, p, from) {
    const seen = new Uint8Array(81), q = [[from[0], from[1], 0]];
    seen[from[0] * 9 + from[1]] = 1;
    for (let i = 0; i < q.length; i++) {
      const [r, c, d] = q[i];
      if (atGoal(p, r, c)) return d;
      for (const [dr, dc] of DIRS) {
        const nr = r + dr, nc = c + dc;
        if (!inside(nr, nc) || seen[nr * 9 + nc] || cut(ws, r, c, dr, dc)) continue;
        seen[nr * 9 + nc] = 1; q.push([nr, nc, d + 1]);
      }
    }
    return Infinity;
  }
  function steps(st, p, ws) {
    const occ = (r, c) => st.pos.some(q => q[0] === r && q[1] === c);
    const [r, c] = st.pos[p], out = [], add = (a, b) => { if (!out.some(m => m.r === a && m.c === b)) out.push({ a: 'step', r: a, c: b }); };
    for (const [dr, dc] of DIRS) {
      const r1 = r + dr, c1 = c + dc;
      if (!inside(r1, c1) || cut(ws, r, c, dr, dc)) continue;
      if (!occ(r1, c1)) { add(r1, c1); continue; }
      // A pawn in the way: jump over it, or – with a wall or the edge behind it – step past it to the side
      const r2 = r1 + dr, c2 = c1 + dc;
      if (inside(r2, c2) && !cut(ws, r1, c1, dr, dc) && !occ(r2, c2)) { add(r2, c2); continue; }
      for (const [er, ec] of DIRS) {
        if ((er !== 0) === (dr !== 0)) continue;     // only the two directions at right angles
        const r3 = r1 + er, c3 = c1 + ec;
        if (inside(r3, c3) && !cut(ws, r1, c1, er, ec) && !occ(r3, c3)) add(r3, c3);
      }
    }
    return out;
  }
  /** Can this wall go here (inside, no overlap or crossing, nobody shut in)? */
  function wallOk(st, ws, w) {
    const { r, c, o } = w;
    if (r < 0 || r > 7 || c < 0 || c > 7) return false;
    if (ws.has(wkey('h', r, c)) || ws.has(wkey('v', r, c))) return false;
    if (o === 'h' && (ws.has(wkey('h', r, c - 1)) || ws.has(wkey('h', r, c + 1)))) return false;
    if (o === 'v' && (ws.has(wkey('v', r - 1, c)) || ws.has(wkey('v', r + 1, c)))) return false;
    ws.add(wkey(o, r, c));
    const ok = st.pos.every((p, i) => dist(ws, i, p) < Infinity);
    ws.delete(wkey(o, r, c));
    return ok;
  }
  const turn = st => st.winner >= 0 ? -1 : st.turn;
  function moves(st, seat) {
    if (st.winner >= 0 || seat !== st.turn) return [];
    const ws = wallSet(st), out = steps(st, seat, ws);
    if (st.left[seat] > 0) for (const o of ['h', 'v']) for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++)
      if (wallOk(st, ws, { r, c, o })) out.push({ a: 'wall', r, c, o });
    return out;
  }
  function apply(st, seat, m) {
    st.moves++;
    if (m.a === 'wall') {
      st.walls.push({ r: m.r, c: m.c, o: m.o, p: seat });
      st.left[seat]--;
      st.last = { p: seat, a: 'wall' };
    } else {
      st.pos[seat] = [m.r, m.c];
      st.last = { p: seat, a: 'step' };
      if (atGoal(seat, m.r, m.c)) { st.winner = seat; st.last.won = true; return; }
    }
    st.turn = (st.turn + 1) % st.n;
  }
  function result(st) {
    if (st.winner < 0) return null;
    return { winners: [st.winner], scores: st.pos.map((_, p) => p === st.winner ? 1 : 0) };
  }

  /* ---------- Computer ---------- */
  function rate(st, seat, ws) {
    const mine = dist(ws, seat, st.pos[seat]);
    let opp = Infinity;
    st.pos.forEach((p, i) => { if (i !== seat) opp = Math.min(opp, dist(ws, i, p)); });
    return { mine, opp };
  }
  function bestStep(st, seat, ws) {
    let best = null, bd = Infinity;
    for (const m of steps(st, seat, ws)) {
      if (atGoal(seat, m.r, m.c)) return m;
      const d = dist(ws, seat, [m.r, m.c]);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }
  function bot(st, seat, level) {
    if (st.winner >= 0 || seat !== st.turn) return null;
    const ws = wallSet(st), step = bestStep(st, seat, ws);
    if (!st.left[seat]) return step || moves(st, seat)[0];
    const now = rate(st, seat, ws);
    if (level === 'easy') {
      if (B.pick(st, [0, 1, 2, 3, 4]) === 0) { const ws2 = moves(st, seat).filter(m => m.a === 'wall'); if (ws2.length) return B.pick(st, ws2); }
      return step || moves(st, seat)[0];
    }
    // Ahead (or level): run. Behind: the wall that costs the leading opponent most and me least
    if (now.mine < now.opp || (now.mine === now.opp && level === 'medium')) return step || moves(st, seat)[0];
    let best = null, gain = level === 'hard' ? 0 : 1;
    for (const m of moves(st, seat)) {
      if (m.a !== 'wall') continue;
      ws.add(wkey(m.o, m.r, m.c));
      const after = rate(st, seat, ws);
      ws.delete(wkey(m.o, m.r, m.c));
      const g = (after.opp - now.opp) - (after.mine - now.mine);
      if (g > gain) { gain = g; best = m; }
    }
    return best || step || moves(st, seat)[0];
  }
  function describe(m) {
    if (m.a === 'step') return `Move the pawn to row ${m.r + 1}, column ${m.c + 1}`;
    return m.o === 'h' ? `Place a horizontal wall below rows ${m.r + 1}, columns ${m.c + 1}–${m.c + 2}` : `Place a vertical wall right of column ${m.c + 1}, rows ${m.r + 1}–${m.r + 2}`;
  }
  const GOAL_EN = ['row 1 (top)', 'row 9 (bottom)', 'column 9 (right)', 'column 1 (left)'];
  function summary(st) {
    const ws = wallSet(st);
    return { players: st.pos.map((p, i) => ({ seat: i, row: p[0] + 1, column: p[1] + 1, goal: GOAL_EN[i], walls_left: st.left[i], shortest_path: dist(ws, i, p) })),
      walls: st.walls.map(w => ({ orientation: w.o === 'h' ? 'horizontal' : 'vertical', below_row: w.o === 'h' ? w.r + 1 : undefined, right_of_column: w.o === 'v' ? w.c + 1 : undefined,
        rows: w.o === 'v' ? [w.r + 1, w.r + 2] : undefined, columns: w.o === 'h' ? [w.c + 1, w.c + 2] : undefined })),
      rules: 'Each turn: move one step (jump over a pawn in the way) or place a wall two cells long. Walls must never shut anybody in. First to reach the far side wins.' };
  }

  /* ---------- Board: 9 × 9 cells with grooves; walls in the grooves ---------- */
  const G = 0.25, U = 9 + 8 * G;                     // groove width in cells, board width in cells
  const pc = k => (k * 100 / U).toFixed(3) + '%';
  let mode = 'step', pending = null, seen = -1;      // page-local: what a tap does, wall waiting for "place"
  function board(v, x) {
    const st = v.st, wrap = x.el('div', 'wl-wrap');
    if (st.moves !== seen) { seen = st.moves; mode = 'step'; pending = null; }
    const walls = v.moves.filter(m => m.a === 'wall'), stepsNow = v.moves.filter(m => m.a === 'step');
    if (!walls.length) { mode = 'step'; pending = null; }
    if (pending && !walls.some(m => m.r === pending.r && m.c === pending.c && m.o === pending.o)) pending = null;
    if (v.moves.length && walls.length) {
      const seg = x.el('div', 'seg wl-mode');
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', x.t('wl.mode'));
      for (const [k, label] of [['step', 'wl.modeStep'], ['wall', 'wl.modeWall']]) {
        const b = x.el('button', '', x.t(label));
        b.type = 'button'; b.dataset.mode = k;
        b.setAttribute('aria-pressed', String(mode === k));
        b.addEventListener('click', () => { mode = k; pending = null; x.redraw(); });
        seg.append(b);
      }
      wrap.append(seg);
    }
    const grid = x.el('div', 'wl-board sq');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', x.t('wl.board'));
    // Goal sides in the colours of the players
    st.pos.forEach((_, p) => { const g = x.el('i', 'wl-goal g' + p); g.dataset.c = B.COLORS[p]; grid.append(g); });
    const stepTo = new Map(stepsNow.map(m => [m.r * 9 + m.c, m]));
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
      const m = mode === 'step' ? stepTo.get(r * 9 + c) : null;
      const e = x.el(m ? 'button' : 'div', 'wl-cell' + (m ? ' can' : ''));
      e.style.gridRow = String(2 * r + 1); e.style.gridColumn = String(2 * c + 1);
      e.dataset.cell = r + ',' + c;
      const who = st.pos.findIndex(p => p[0] === r && p[1] === c);
      if (who >= 0) { const pw = x.el('span', 'wl-pawn'); pw.dataset.c = B.COLORS[who]; e.append(pw); }
      if (m) {
        e.type = 'button';
        e.setAttribute('aria-label', x.t('wl.cellGo', { r: r + 1, c: c + 1 }));
        e.addEventListener('click', () => x.move(m));
        grid.append(e);
      } else if (who >= 0) { e.setAttribute('role', 'img'); e.setAttribute('aria-label', x.t('wl.cellWho', { r: r + 1, c: c + 1, p: x.name(who) })); grid.append(e); } else grid.append(e);
    }
    const wallEl = (w, cls) => {
      const e = x.el('i', 'wl-wall ' + cls);
      if (w.o === 'h') { e.style.gridRow = String(2 * w.r + 2); e.style.gridColumn = (2 * w.c + 1) + ' / span 3'; } else { e.style.gridColumn = String(2 * w.c + 2); e.style.gridRow = (2 * w.r + 1) + ' / span 3'; }
      if (w.p != null) e.dataset.c = B.COLORS[w.p];
      return e;
    };
    for (const w of st.walls) grid.append(wallEl(w, w.o));
    if (pending) grid.append(wallEl(pending, pending.o + ' preview'));
    // Wall mode: one button per crossing (the square between four cells)
    if (mode === 'wall' && walls.length) {
      const can = new Set(walls.map(m => wkey(m.o, m.r, m.c)));
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        if (!can.has(wkey('h', r, c)) && !can.has(wkey('v', r, c))) continue;
        const b = x.el('button', 'wl-x' + (pending && pending.r === r && pending.c === c ? ' sel' : ''));
        b.type = 'button'; b.dataset.x = r + ',' + c;
        b.style.left = pc(c * (1 + G) + 0.5); b.style.top = pc(r * (1 + G) + 0.5);
        b.style.width = b.style.height = pc(1 + G);
        b.setAttribute('aria-label', x.t('wl.cross', { r: r + 1, c: c + 1 }));
        b.addEventListener('click', () => {
          if (pending && pending.r === r && pending.c === c) {
            const o = pending.o === 'h' ? 'v' : 'h';
            if (can.has(wkey(o, r, c))) pending = { r, c, o };
          } else pending = { r, c, o: can.has(wkey('h', r, c)) ? 'h' : 'v' };
          x.redraw();
        });
        grid.append(b);
      }
    }
    wrap.append(grid);
    return wrap;
  }
  B.register({
    id: 'walls', icon: 'wall', players: { min: 2, max: 4 },
    strings: {
      de: { 'wl.title': 'Mauerlauf', 'wl.desc': 'Die eigene Figur als Erster auf die andere Seite bringen. Statt zu ziehen kannst du eine Mauer setzen und den anderen den Weg verlängern – einsperren ist verboten.',
        'wl.board': 'Spielfeld 9 × 9', 'wl.mode': 'Was tun?', 'wl.modeStep': 'Ziehen', 'wl.modeWall': 'Mauer', 'wl.cellGo': 'Reihe {r}, Spalte {c}: hierhin ziehen',
        'wl.cellWho': 'Reihe {r}, Spalte {c}: {p}', 'wl.cross': 'Mauer an der Kreuzung unter Reihe {r}, rechts von Spalte {c}', 'wl.place': 'Mauer setzen', 'wl.turnWall': 'Drehen', 'wl.cancel': 'Abbrechen',
        'wl.hintStep': 'Hervorgehobenes Feld antippen', 'wl.hintWall': 'Kreuzung antippen; nochmal tippen dreht die Mauer', 'wl.hintPlace': 'Mauer setzen oder andere Kreuzung wählen',
        'wl.stepped': '{p} zieht.', 'wl.walled': '{p} setzt eine Mauer.', 'wl.left': '{n} Mauern', 'wl.left1': '1 Mauer', 'wl.way': 'noch {n} Felder', 'wl.way1': 'noch 1 Feld' },
      en: { 'wl.title': 'Wall Run', 'wl.desc': 'Be first to bring your pawn to the other side. Instead of moving you can place a wall and make the way longer for the others – shutting someone in is not allowed.',
        'wl.board': 'Board 9 × 9', 'wl.mode': 'What to do?', 'wl.modeStep': 'Move', 'wl.modeWall': 'Wall', 'wl.cellGo': 'Row {r}, column {c}: move here',
        'wl.cellWho': 'Row {r}, column {c}: {p}', 'wl.cross': 'Wall at the crossing below row {r}, right of column {c}', 'wl.place': 'Place wall', 'wl.turnWall': 'Rotate', 'wl.cancel': 'Cancel',
        'wl.hintStep': 'Tap a highlighted square', 'wl.hintWall': 'Tap a crossing; tap again to rotate the wall', 'wl.hintPlace': 'Place the wall or pick another crossing',
        'wl.stepped': '{p} moves.', 'wl.walled': '{p} places a wall.', 'wl.left': '{n} walls', 'wl.left1': '1 wall', 'wl.way': '{n} squares to go', 'wl.way1': '1 square to go' },
    },
    setup, turn, moves, apply, result, bot, describe, summary, dist, wallSet,
    ui: {
      board,
      buttons: v => {
        if (!pending || !v.moves.length) return [];
        const out = [{ m: { a: 'wall', r: pending.r, c: pending.c, o: pending.o }, label: 'wl.place', primary: true, after: () => { pending = null; } }];
        const o = pending.o === 'h' ? 'v' : 'h';
        if (v.moves.some(m => m.a === 'wall' && m.r === pending.r && m.c === pending.c && m.o === o))
          out.push({ local: () => { pending = { r: pending.r, c: pending.c, o }; }, label: 'wl.turnWall', icon: 'rotate-clockwise' });
        out.push({ local: () => { pending = null; }, label: 'wl.cancel' });
        return out;
      },
      hint: (v, x) => !v.moves.length ? '' : pending ? x.t('wl.hintPlace') : mode === 'wall' ? x.t('wl.hintWall') : x.t('wl.hintStep'),
      last: (v, x) => { const l = v.st.last; return l ? x.t(l.a === 'wall' ? 'wl.walled' : 'wl.stepped', { p: x.name(l.p) }) : ''; },
      seat: (v, s, x) => x.t(v.st.left[s] === 1 ? 'wl.left1' : 'wl.left', { n: v.st.left[s] }),
      info: (v, x) => { if (v.st.winner >= 0) return ''; const n = dist(wallSet(v.st), v.st.turn, v.st.pos[v.st.turn]); return x.t(n === 1 ? 'wl.way1' : 'wl.way', { n }); },
    },
  });
})();
