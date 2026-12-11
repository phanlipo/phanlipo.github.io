/* Schlange – rules without DOM, window.SnakeEngine. The page (app.js) and the tests use the same code.
   Architecture: snake/README.md

   Field: COLS × ROWS cells, x to the right, y down. The snake is a list of cells, head first. Time in seconds;
   the page calls step() once per frame with the real time, the snake moves a whole cell at a time. */
(function (root) {
  'use strict';
  const COLS = 15, ROWS = 19;
  const SPEEDS = { slow: 5, normal: 8, fast: 12 };   // cells per second at the start
  const SPEEDUP = 0.12, MAX_SPEEDUP = 5;             // a little faster with every bite, at most +5 cells/s
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const QUEUE = 3;                                    // turns typed ahead (quick double swipes are not lost)

  function createGame({ rng = Math.random, speed = 'normal', walls = 'solid' } = {}) {
    const y = Math.floor(ROWS / 2), x = 4;
    const g = {
      body: [[x, y], [x - 1, y], [x - 2, y]], dir: 'right', queue: [], grow: 0,
      food: null, score: 0, speed, walls, rng, acc: 0, over: false, won: false, time: 0, moves: 0,
    };
    placeFood(g);
    return g;
  }
  const rate = g => SPEEDS[g.speed] + Math.min(MAX_SPEEDUP, g.score * SPEEDUP);
  const key = (x, y) => y * COLS + x;
  function placeFood(g) {
    const taken = new Set(g.body.map(([x, y]) => key(x, y)));
    const free = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!taken.has(key(x, y))) free.push([x, y]);
    g.food = free.length ? free[Math.floor(g.rng() * free.length)] : null;
    return !!g.food;
  }
  // A turn is queued; reversing onto the own neck and repeating the same direction are ignored
  function turn(g, dir) {
    if (g.over || !DIRS[dir]) return false;
    const lastDir = g.queue.length ? g.queue[g.queue.length - 1] : g.dir;
    if (dir === lastDir || dir === OPPOSITE[lastDir] || g.queue.length >= QUEUE) return false;
    g.queue.push(dir);
    return true;
  }
  // One cell forward. Events: 'move', 'eat', 'over' (crashed), 'won' (the snake fills the field)
  function advance(g) {
    if (g.queue.length) g.dir = g.queue.shift();
    const [dx, dy] = DIRS[g.dir], [hx, hy] = g.body[0];
    let nx = hx + dx, ny = hy + dy;
    if (g.walls === 'wrap') { nx = (nx + COLS) % COLS; ny = (ny + ROWS) % ROWS; }
    else if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) { g.over = true; return ['over']; }
    // The tail moves away in the same step unless the snake grows: moving into it is allowed
    const tailStays = g.grow > 0;
    const hit = g.body.some(([x, y], i) => x === nx && y === ny && (tailStays || i < g.body.length - 1));
    if (hit) { g.over = true; return ['over']; }
    g.body.unshift([nx, ny]);
    if (g.grow > 0) g.grow--; else g.body.pop();
    g.moves++;
    const ev = ['move'];
    if (g.food && nx === g.food[0] && ny === g.food[1]) {
      g.score++; g.grow++;
      ev.push('eat');
      if (!placeFood(g) && g.body.length + g.grow >= COLS * ROWS) { g.over = true; g.won = true; ev.push('won'); }
    }
    if (!g.food && !g.over) { g.over = true; g.won = true; ev.push('won'); }
    return ev;
  }
  function step(g, dt) {
    if (g.over) return [];
    g.time += dt;
    g.acc += dt * rate(g);
    const ev = [];
    while (g.acc >= 1 && !g.over) { g.acc -= 1; ev.push(...advance(g)); }
    return ev;
  }

  root.SnakeEngine = { COLS, ROWS, SPEEDS, SPEEDUP, MAX_SPEEDUP, DIRS, OPPOSITE, QUEUE, createGame, rate, placeFood, turn, advance, step };
})(typeof self !== 'undefined' ? self : globalThis);
