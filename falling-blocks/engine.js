/* Fallende Blöcke – rules without DOM, window.BlocksEngine. The page (app.js) and the tests use the same code.
   Architecture: falling-blocks/README.md

   Board: COLS × ROWS cells, row 0 at the top, plus HIDDEN rows above it where a new piece appears. Cells hold 0
   (empty) or the piece type 1…7. Time in seconds; the page calls step() once per frame with the real time. */
(function (root) {
  'use strict';
  const COLS = 10, ROWS = 20, HIDDEN = 2;
  const TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
  // Shapes in their spawn rotation as square matrices; rotating turns the matrix (the O never turns)
  const SHAPES = {
    I: ['....', '####', '....', '....'],
    O: ['##', '##'],
    T: ['.#.', '###', '...'],
    S: ['.##', '##.', '...'],
    Z: ['##.', '.##', '...'],
    J: ['#..', '###', '...'],
    L: ['..#', '###', '...'],
  };
  // Tried one after another when a turn does not fit: beside, one up (floor kick), two beside (the long piece)
  const KICKS = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1]];
  const LOCK_DELAY = 0.5;     // seconds a piece rests on the stack before it locks
  const LOCK_RESETS = 15;     // moves/turns on the stack that restart the lock delay (no endless stalling)
  const SOFT_RATE = 30;       // rows per second while soft dropping
  const LINES_PER_LEVEL = 10, MAX_LEVEL = 20;
  const LINE_POINTS = [0, 100, 300, 500, 800];

  // Seconds per row at a level: 0.8 s at level 1, about 15 % faster per level, never below 0.03 s
  const fallTime = level => Math.max(0.03, 0.8 * Math.pow(0.85, level - 1));

  function cellsOf(type, rot) {
    let m = SHAPES[type].map(r => r.split(''));
    if (type !== 'O') for (let k = 0; k < ((rot % 4) + 4) % 4; k++) m = m[0].map((_, c) => m.map(r => r[c]).reverse());
    const out = [];
    m.forEach((r, y) => r.forEach((ch, x) => { if (ch === '#') out.push([x, y]); }));
    return out;
  }
  // 7-bag: every type once in random order, then the next bag – no long droughts, no floods
  function nextFromBag(g) {
    if (!g.bag.length) {
      const b = TYPES.slice();
      for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(g.rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
      g.bag = b;
    }
    return g.bag.shift();
  }

  function createGame({ rng = Math.random, startLevel = 1 } = {}) {
    const g = {
      board: new Array((ROWS + HIDDEN) * COLS).fill(0), rng, bag: [], queue: [],
      piece: null, hold: null, holdUsed: false,
      score: 0, lines: 0, level: startLevel, startLevel,
      fall: 0, lockTimer: 0, lockResets: 0, soft: false, over: false, time: 0, pieces: 0,
      lastClear: null,   // { rows, at } for the flash on the page
    };
    for (let i = 0; i < 5; i++) g.queue.push(nextFromBag(g));
    spawn(g);
    return g;
  }
  const at = (g, x, y) => g.board[(y + HIDDEN) * COLS + x];
  // Free for a piece: inside the walls and above the floor, empty (rows above the hidden ones count as free)
  function fits(g, type, rot, px, py) {
    for (const [cx, cy] of cellsOf(type, rot)) {
      const x = px + cx, y = py + cy;
      if (x < 0 || x >= COLS || y >= ROWS) return false;
      if (y >= -HIDDEN && at(g, x, y)) return false;
    }
    return true;
  }
  function spawn(g, type) {
    if (!type) { type = g.queue.shift(); g.queue.push(nextFromBag(g)); }
    const size = SHAPES[type].length;
    const p = { type, rot: 0, x: Math.floor((COLS - size) / 2), y: type === 'I' ? -2 : -1 };
    g.piece = p; g.fall = 0; g.lockTimer = 0; g.lockResets = 0;
    if (!fits(g, p.type, p.rot, p.x, p.y)) { g.over = true; return false; }
    // Drop straight into view when there is room
    if (fits(g, p.type, p.rot, p.x, p.y + 1)) p.y++;
    return true;
  }
  const onStack = g => !fits(g, g.piece.type, g.piece.rot, g.piece.x, g.piece.y + 1);
  function touched(g) {   // a move or turn while resting on the stack restarts the lock delay a few times
    if (onStack(g) && g.lockResets < LOCK_RESETS) { g.lockTimer = 0; g.lockResets++; }
  }

  function move(g, dx) {
    if (g.over || !g.piece) return false;
    const p = g.piece;
    if (!fits(g, p.type, p.rot, p.x + dx, p.y)) return false;
    p.x += dx; touched(g);
    return true;
  }
  function rotate(g, dir = 1) {
    if (g.over || !g.piece) return false;
    const p = g.piece, rot = (p.rot + dir + 4) % 4;
    if (p.type === 'O') return true;
    for (const [kx, ky] of KICKS) {
      if (fits(g, p.type, rot, p.x + kx, p.y + ky)) { p.rot = rot; p.x += kx; p.y += ky; touched(g); return true; }
    }
    return false;
  }
  function ghostY(g) {
    const p = g.piece;
    let y = p.y;
    while (fits(g, p.type, p.rot, p.x, y + 1)) y++;
    return y;
  }
  // Hard drop: straight down and lock at once, 2 points per row
  function hardDrop(g) {
    if (g.over || !g.piece) return [];
    const y = ghostY(g), rows = y - g.piece.y;
    g.piece.y = y; g.score += 2 * rows;
    return ['drop', ...lock(g)];
  }
  function setSoft(g, on) { g.soft = !!on; }
  function hold(g) {
    if (g.over || g.holdUsed || !g.piece) return false;
    const cur = g.piece.type, prev = g.hold;
    g.hold = cur; g.holdUsed = true;
    spawn(g, prev || undefined);
    return true;
  }

  function lock(g) {
    const p = g.piece, ev = ['lock'];
    let above = true;
    for (const [cx, cy] of cellsOf(p.type, p.rot)) {
      const x = p.x + cx, y = p.y + cy;
      if (y >= -HIDDEN) g.board[(y + HIDDEN) * COLS + x] = TYPES.indexOf(p.type) + 1;
      if (y >= 0) above = false;
    }
    g.pieces++;
    // Full rows go; everything above moves down
    const full = [];
    for (let y = 0; y < ROWS; y++) {
      let n = 0;
      for (let x = 0; x < COLS; x++) if (at(g, x, y)) n++;
      if (n === COLS) full.push(y);
    }
    if (full.length) {
      for (const y of full) {
        g.board.splice((y + HIDDEN) * COLS, COLS);
        g.board.unshift(...new Array(COLS).fill(0));
      }
      g.lines += full.length;
      g.score += LINE_POINTS[full.length] * g.level;
      g.lastClear = { rows: full, at: g.time };
      ev.push('clear' + full.length);
      const lv = Math.min(MAX_LEVEL, Math.max(g.startLevel, 1 + Math.floor(g.lines / LINES_PER_LEVEL)));
      if (lv > g.level) { g.level = lv; ev.push('level'); }
    }
    g.holdUsed = false;
    // Locked completely above the visible board: the stack is too high
    if (above) { g.over = true; g.piece = null; ev.push('over'); return ev; }
    if (!spawn(g)) ev.push('over');
    return ev;
  }

  // Advance by dt seconds: gravity (faster while soft dropping), lock delay. Returns the events.
  function step(g, dt) {
    if (g.over) return [];
    g.time += dt;
    const ev = [];
    const rate = g.soft ? Math.max(SOFT_RATE, 1 / fallTime(g.level)) : 1 / fallTime(g.level);
    g.fall += dt * rate;
    while (g.fall >= 1 && !g.over) {
      if (onStack(g)) { g.fall = 0; break; }
      g.piece.y++; g.fall -= 1;
      if (g.soft) g.score += 1;
    }
    if (!g.over && onStack(g)) {
      g.lockTimer += dt;
      if (g.lockTimer >= LOCK_DELAY) ev.push(...lock(g));
    } else g.lockTimer = 0;
    return ev;
  }

  root.BlocksEngine = { COLS, ROWS, HIDDEN, TYPES, SHAPES, KICKS, LOCK_DELAY, LOCK_RESETS, SOFT_RATE, LINES_PER_LEVEL, MAX_LEVEL, LINE_POINTS,
    fallTime, cellsOf, createGame, fits, at, move, rotate, ghostY, hardDrop, setSoft, hold, step, lock };
})(typeof self !== 'undefined' ? self : globalThis);
