/* Affentour – rules without DOM: movement on foot, in water and on every ride, partners, collisions, bananas, foes,
   bonus rooms. Bosses: bosses.js. See README.md.
   Units are tiles and seconds, y points UP, the normal ground surface is y = 0. Fixed step: the same input gives the
   same run at every frame rate. Foes move by the clock alone, so a game can be copied cheaply (search in the tests). */
(function (root) {
  'use strict';
  const B = root.MonkeyBosses;
  const DT = 1 / 120, LOW = -12, HIGH = 14, GRAV = 40, JUMP = 14.6, BOUNCE = 9, SPRING = 21, EXTRA = 50;
  const AIR = 0, SOLID = 1, PLANK = 2, CRATE = 3, THORN = 4, RAIL = 6;
  // Half width and height of the box around monkey and ride
  const SIZE = { run: [0.32, 1.15], boar: [0.55, 1.35], fish: [0.55, 0.85], swim: [0.4, 0.85], cart: [0.5, 1.25], bird: [0.5, 1.1], rocket: [0.65, 0.8] };
  const AUTO = { cart: 8, rocket: 8.5 };
  const HEARTS = { easy: 5, normal: 3 };
  // Partners and what they can do on foot: second jump in the air / gliding / knocking over crates and small foes
  const PARTNERS = ['frog', 'squirrel', 'armadillo'], GLIDE = -2.5, WORD = 4, ROOM_PRIZE = 15, BOSS_PRIZE = 40, CLOCK = 5;
  const wet = m => m === 'fish' || m === 'swim';
  // stomp: can be jumped on; r: radius
  const FOES = {
    snail: { r: 0.42, stomp: true }, hog: { r: 0.42 }, bee: { r: 0.4, stomp: true }, bat: { r: 0.42, stomp: true },
    jelly: { r: 0.48 }, urchin: { r: 0.45 }, rock: { r: 0.45 }, meteor: { r: 0.85 }, mine: { r: 0.5 }
  };

  const tile = (g, x, y) => {
    const L = g.level;
    if (y < LOW) return AIR;
    if (y >= HIGH || x < 0 || x >= L.w) return AIR;
    const i = (y - LOW) * L.w + x, k = L.tiles[i];
    return k === CRATE && g.broken.has(i) ? AIR : k;
  };
  const FISH = 1.7;   // where the fish waits behind the start of its water
  const sectionAt = (L, x) => { let s = L.sections[0]; for (const q of L.sections) if (x >= q.x0) s = q; return s; };

  // On foot into the water: the monkey swims alone until it meets the fish
  /* Barrels turn by the clock from one direction to the next (0 = right, then in steps of 45° to the left). The
     monkey jumps in, a press of the jump button shoots it out in a straight line up to the next barrel or wall. */
  const SHOT = 17, FAR = 10, BEAT = 0.75;
  const aim = (n, time) => n.dirs[Math.floor(time / BEAT) % n.dirs.length];
  const startMode = (g, i) => { const m = g.level.sections[i].mode; return m === 'fish' && !g.mounted.has(i) ? 'swim' : m; };

  // partner: chosen before the level; known: partners met before; hearts, shield, magnet, clock: from the shop
  function createGame({ level, difficulty = 'normal', partner = null, known = [], hearts = 0, shield = false, magnet = false, clock = false }) {
    const max = HEARTS[difficulty] + hearts;
    const g = {
      level, difficulty, time: 0, acc: 0, x: 1.5, y: 0, vx: 0, vy: 0, face: 1, ground: true, mode: level.sections[0].mode, section: 0,
      coyote: 0, buffer: 0, held: false, inv: 0, hearts: max, max, bananas: 0, extra: 0, taken: new Set(), gold: new Set(), dead: new Set(), broken: new Set(),
      falls: 0, over: null, mounted: new Set(), partner, known: new Set(known), second: false, shield, magnet, clock,
      letters: new Set(), barrel: null, fly: 0, from: null, room: null, rooms: new Set(), lock: null, boss: level.boss ? B.create(level.boss) : null, shots: []
    };
    return g;
  }
  // Sets are never changed, only replaced (adding is rare), so copies of a game can share them
  const clone = g => ({ ...g, room: g.room && { ...g.room }, boss: g.boss && { ...g.boss } });
  const add = (g, key, id) => { g[key] = new Set(g[key]).add(id); };
  function foeAt(f, time) {
    const k = f.range ? Math.sin(time * f.speed + f.phase) * f.range : 0;
    return f.axis === 'y' ? [f.x, f.y + k] : [f.x + k, f.y];
  }
  const checkpoint = (g, x = g.x) => { let c = g.level.chunks[0]; for (const q of g.level.chunks) if (x >= q) c = q; return c; };

  function hurt(g, ev, fall) {
    if (!fall && g.inv > 0) return;
    g.fly = 0; g.from = null;
    if (g.room) { leaveRoom(g, false, ev); return; }   // costs no heart, only the bonus
    if (!fall && carried(g)) { g.mode = 'run'; g.inv = 1.6; g.vy = 7; g.ground = false; ev.push({ type: 'unseated', x: g.x, y: g.y }); return; }
    if (g.shield) { g.shield = false; ev.push({ type: 'shield' }); if (fall) respawn(g); else g.inv = 1.6; return; }
    g.hearts--;
    ev.push({ type: 'hurt', fall });
    if (g.hearts <= 0) { g.over = 'lost'; ev.push({ type: 'over' }); return; }
    if (fall) respawn(g);
    else {
      g.inv = 1.6;
      if (g.mode === 'run' || g.mode === 'boar') { g.vx = -g.face * 5; g.vy = 7; g.ground = false; }
    }
  }
  // The boar comes along into the next stretch on foot, until something hits it
  const carried = g => g.mode === 'boar' && g.level.sections[g.section].mode !== 'boar';
  const strong = g => g.mode === 'boar' || (g.mode === 'run' && g.partner === 'armadillo');

  /* Bonus rooms: a small level of its own with a task and a time limit; the big level waits meanwhile */
  const KEPT = ['level', 'time', 'x', 'y', 'mode', 'section', 'taken', 'gold', 'dead', 'broken', 'mounted'];
  function enterRoom(g, door, ev) {
    const room = g.level.rooms[door.n], saved = {};
    for (const k of KEPT) saved[k] = g[k];
    Object.assign(g, { level: room, time: 0, x: 1.5, y: wet(room.sections[0].mode) ? -4 : room.sections[0].mode === 'bird' ? 2 : 0, vx: 0, vy: 0, section: 0, mode: room.sections[0].mode, face: 1, buffer: 0, inv: 0, ground: false, barrel: null, fly: 0, from: null, lock: door.id });
    for (const k of ['taken', 'gold', 'dead', 'broken', 'mounted']) g[k] = new Set();
    g.room = { n: door.n, task: room.task, left: room.seconds + (g.clock ? CLOCK : 0), saved };
    ev.push({ type: 'room', task: room.task });
  }
  function leaveRoom(g, won, ev) {
    const { n, saved } = g.room;
    Object.assign(g, saved, { room: null, barrel: null, fly: 0, from: null, vx: 0, vy: 0, buffer: 0, inv: 2, ground: false });
    if (won) { add(g, 'rooms', n); collect(g, ROOM_PRIZE, ev); }
    ev.push({ type: won ? 'roomWon' : 'roomLost' });
  }
  // How much of the task is still to do
  function roomRest(g) {
    const L = g.level;
    if (g.room.task === 'collect') return L.items.filter(i => i.kind === 'banana').length - g.taken.size;
    if (g.room.task === 'stomp') return L.foes.length - g.dead.size;
    if (g.room.task === 'crates') return L.crates - g.broken.size;
    return g.room.task === 'medal' ? 1 - g.gold.size : 1;
  }

  // Back to the start of the current part of the level, always on safe ground
  function respawn(g) {
    const c = checkpoint(g);
    g.x = c + 0.9; g.mode = startMode(g, g.level.sections.indexOf(sectionAt(g.level, g.x))); g.vx = 0; g.vy = 0; g.inv = 2; g.face = 1; g.falls++;
    g.y = wet(g.mode) ? -4 : g.mode === 'bird' || g.mode === 'rocket' ? 2 : 0;
    g.ground = false; g.buffer = 0; g.barrel = null; g.fly = 0; g.from = null;
  }
  // "Go on from here" after losing all hearts: bananas are gone, gold stays
  function goOn(g) { g.over = null; g.hearts = g.max; g.bananas = 0; g.extra = 0; respawn(g); }

  const solid = k => k === SOLID || k === CRATE;
  function smash(g, x, y, ev) {
    const i = (y - LOW) * g.level.w + x;
    if (g.broken.has(i)) return;
    add(g, 'broken', i); collect(g, 2, ev); ev.push({ type: 'crate', x: x + 0.5, y: y + 0.5 });
  }
  function collect(g, n, ev) {
    g.bananas += n;
    if (Math.floor(g.bananas / EXTRA) > g.extra) { g.extra++; if (g.hearts < Math.max(HEARTS.easy, g.max)) { g.hearts++; ev.push({ type: 'heart' }); } }
  }

  function moveX(g, d, ev) {
    const [w, h] = SIZE[g.mode], dir = Math.sign(d);
    g.x += d;
    if (!dir) return;
    const col = Math.floor(g.x + dir * w);
    for (let y = Math.floor(g.y + 0.02); y <= Math.floor(g.y + h - 0.02); y++) {
      const k = tile(g, col, y);
      if (!solid(k)) continue;
      if (k === CRATE && strong(g)) { smash(g, col, y, ev); continue; }
      g.x = dir > 0 ? col - w - 0.001 : col + 1 + w + 0.001;
      if (AUTO[g.mode]) { hurt(g, ev, true); return; }
      g.vx = 0;
      return;
    }
  }
  function moveY(g, d, ev) {
    const [w, h] = SIZE[g.mode], from = g.y;
    g.y += d; g.ground = false;
    const x0 = Math.floor(g.x - w + 0.02), x1 = Math.floor(g.x + w - 0.02);
    if (d > 0) {
      const row = Math.floor(g.y + h);
      for (let x = x0; x <= x1; x++) {
        const k = tile(g, x, row);
        if (!solid(k)) continue;
        if (k === CRATE) smash(g, x, row, ev);
        g.y = row - h - 0.001; g.vy = Math.min(0, g.vy); return;
      }
      return;
    }
    for (let row = Math.floor(from + 0.001) - (from % 1 === 0 ? 1 : 0); row >= Math.floor(g.y); row--) {
      if (from < row + 1 - 0.002 || g.y > row + 1) continue;
      let land = false, crate = null;
      for (let x = x0; x <= x1; x++) {
        const k = tile(g, x, row);
        if (k === CRATE) crate = x;
        if (solid(k) || k === PLANK || k === RAIL) land = true;
      }
      if (!land) continue;
      g.y = row + 1;
      if (crate !== null && g.vy < -6 && g.mode !== 'cart') { smash(g, crate, row, ev); g.vy = BOUNCE; return; }
      if (g.vy < -4) ev.push({ type: 'land' });
      g.vy = 0; g.ground = true; return;
    }
  }

  const toward = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);
  // input: { dir: -1 | 0 | 1, jump: held down }
  function tick(g, input, ev) {
    const L = g.level, m = g.mode, dir = Math.sign(input.dir || 0), jump = !!input.jump, press = jump && !g.held;
    g.time += DT; g.inv = Math.max(0, g.inv - DT);
    g.coyote = g.ground ? 0.09 : Math.max(0, g.coyote - DT);
    g.buffer = press ? 0.13 : Math.max(0, g.buffer - DT);
    if (g.barrel !== null) { inBarrel(g, press, ev); g.held = jump; roomClock(g, g.room, ev); return; }
    if (g.fly > 0) { g.fly -= DT; if (g.fly <= 0) { g.vx *= 0.45; g.vy = Math.min(6, g.vy * 0.45); g.from = null; } }
    const flies = g.fly > 0, vx0 = g.vx, vy0 = g.vy;
    if (dir && !AUTO[m] && !flies) g.face = dir;
    if (flies) g.coyote = 0;
    else if (m === 'run' || m === 'boar' || m === 'cart') {
      if (m === 'cart') g.vx = AUTO.cart; else g.vx = toward(g.vx, dir * (m === 'boar' ? 8.5 : 6.5), (g.ground ? 60 : 38) * DT);
      if (g.buffer > 0 && g.coyote > 0) { g.vy = JUMP; g.buffer = 0; g.coyote = 0; g.ground = false; g.second = false; ev.push({ type: 'jump' }); }
      else if (press && m === 'run' && g.partner === 'frog' && !g.second) { g.vy = 13; g.buffer = 0; g.second = true; ev.push({ type: 'jump' }); }
      if (g.ground) g.second = false;
      if (!jump && g.held && g.vy > 5) g.vy *= 0.5;
      g.vy = Math.max(m === 'run' && jump && g.partner === 'squirrel' ? GLIDE : -19, g.vy - GRAV * DT);
    } else if (m === 'swim') {   // strokes: every press pushes up, holding paddles slowly
      const above = g.y > -0.55;
      g.vx = toward(g.vx, dir * 4.2, 20 * DT);
      if (above) { if (jump && g.vy > 0 && g.vy < 11 && g.y < -0.3) g.vy = 11; g.vy -= GRAV * DT; }
      else { if (press) { g.vy = 5; ev.push({ type: 'swim' }); } g.vy = toward(g.vy, jump ? 3.4 : -2.2, 14 * DT); }
    } else if (m === 'fish') {
      const above = g.y > -0.55;
      g.vx = toward(g.vx, dir * 5.6, 22 * DT);
      if (above) { if (jump && g.vy > 0 && g.vy < 11 && g.y < -0.3) g.vy = 11; g.vy -= GRAV * DT; } else g.vy = toward(g.vy, jump ? 5.5 : -2.6, 26 * DT);
      if (press && !above) ev.push({ type: 'swim' });
    } else if (m === 'bird') {
      g.vx = toward(g.vx, dir * 6.6, 24 * DT);
      if (press) { g.vy = 8.6; ev.push({ type: 'flap' }); }
      g.vy = Math.max(jump ? -3 : -9, g.vy - 23 * DT);
    } else {
      g.vx = AUTO.rocket;
      g.vy = Math.max(-8, Math.min(8, g.vy + (jump ? 32 : -26) * DT));
    }
    g.held = jump;

    const room = g.room;
    moveX(g, g.vx * DT, ev); if (g.over || g.room !== room) return;
    const cur = sectionAt(L, g.x);
    if (g.vy !== 0 || !g.ground) moveY(g, g.vy * DT, ev);
    if (flies && (g.vx !== vx0 || g.vy !== vy0)) { g.fly = 0; g.from = null; g.vx = Math.max(-6, Math.min(6, g.vx)); }
    // The way back into an earlier section is closed, so nobody walks into water without a fish
    const sec = L.sections[g.section];
    if (g.x < sec.x0 + 0.5) { g.x = sec.x0 + 0.5; g.vx = Math.max(0, g.vx); }
    if (cur.mode === 'bird' || cur.mode === 'rocket') {
      if (g.y > 10) { g.y = 10; g.vy = Math.min(0, g.vy); }
      // Towards the landing the lowest height rises to the ground, so the far bank is never a wall
      const end = cur.x1 - g.x, low = end < 8 ? 0.05 - end * 0.9 : -7;
      if (g.y < low) { if (end < 8 || cur.mode === 'rocket') { g.y = low; g.vy = Math.max(0, g.vy); } }
    }
    if (g.x >= sec.x1 && L.sections[g.section + 1]) {
      g.section++;
      const before = g.mode, next = startMode(g, g.section), to = next === 'run' && before === 'boar' ? 'boar' : next;
      g.mode = to;
      if (to === 'bird' || to === 'rocket') g.vy = 8;
      if (to === 'run' || to === 'boar' || to === 'cart') { g.y = Math.max(g.y, 0); }
      if (to !== before) ev.push({ type: 'ride', mode: to, from: before, x: g.x, y: g.y });
    }
    // The fish waits just below the surface
    if (g.mode === 'swim' && L.sections[g.section].mode === 'fish' && Math.abs(g.x - L.sections[g.section].x0 - FISH) < 1 && g.y < 0.6 && g.y > -2.2) {
      add(g, 'mounted', g.section); g.mode = 'fish'; g.x = Math.max(g.x, L.sections[g.section].x0 + 0.6); ev.push({ type: 'ride', mode: 'fish', from: 'swim', x: g.x, y: g.y });
    }
    if (g.y < (wet(g.mode) ? LOW : -7.5)) { hurt(g, ev, true); return; }

    // Things to touch
    const [w, h] = SIZE[g.mode], x0 = g.x - w, x1 = g.x + w, y0 = g.y, y1 = g.y + h;
    for (let x = Math.floor(x0 + 0.12); x <= Math.floor(x1 - 0.12); x++) for (let y = Math.floor(y0); y <= Math.floor(y1); y++)
      if (tile(g, x, y) === THORN && y0 < y + 0.55 && y1 > y) { hurt(g, ev, false); if (g.over || g.room !== room) return; }
    let door = false;
    for (const n of near(L.items, g.x)) {
      if (g.magnet && n.kind === 'banana' && Math.abs(n.x - g.x) < 1.9 && Math.abs(n.y - g.y - h / 2) < 1.9 && !g.taken.has(n.id)) { add(g, 'taken', n.id); collect(g, 1, ev); ev.push({ type: 'banana', x: n.x, y: n.y }); continue; }
      if (n.x < x0 - 0.45 || n.x > x1 + 0.45 || n.y < y0 - 0.45 || n.y > y1 + 0.45) continue;
      if (n.kind === 'banana' && !g.taken.has(n.id)) { add(g, 'taken', n.id); collect(g, 1, ev); ev.push({ type: 'banana', x: n.x, y: n.y }); }
      else if (n.kind === 'barrel' && n.id !== g.from && (g.mode === 'run' || g.mode === 'boar')) {
        g.barrel = n.id; g.x = n.x; g.y = n.y - h / 2; g.vx = g.vy = 0; g.fly = 0; g.ground = false; g.buffer = 0; ev.push({ type: 'barrel', x: n.x, y: n.y }); return;
      }
      else if (n.kind === 'gold' && !g.gold.has(n.id)) { add(g, 'gold', n.id); ev.push({ type: 'gold', x: n.x, y: n.y }); }
      else if (n.kind === 'letter' && !g.letters.has(n.n)) {
        add(g, 'letters', n.n); ev.push({ type: 'letter', x: n.x, y: n.y });
        if (g.letters.size === WORD) { collect(g, 20, ev); if (g.hearts < Math.max(HEARTS.easy, g.max)) g.hearts++; ev.push({ type: 'word' }); }
      } else if (n.kind === 'partner' && !g.taken.has(n.id)) {
        add(g, 'taken', n.id);
        const joins = !g.partner || !g.known.has(n.who);   // a partner chosen on the start card stays
        add(g, 'known', n.who); if (joins) g.partner = n.who;
        ev.push({ type: 'partner', who: n.who, joins, x: n.x, y: n.y });
      } else if (n.kind === 'door' && !g.room && !g.rooms.has(n.n)) {
        door = true;
        if (g.lock === n.id) continue;
        if (!n.need || g.mode === n.need || (g.mode === 'run' && g.partner === n.need)) { enterRoom(g, n, ev); return; }
        g.lock = n.id; ev.push({ type: 'locked', need: n.need });
      }
      else if (n.kind === 'spring' && g.vy <= 0 && g.y < n.y + 0.2 && (g.mode === 'run' || g.mode === 'boar')) { g.vy = SPRING; g.ground = false; g.coyote = 0; g.held = false; g.second = false; ev.push({ type: 'spring', x: n.x, y: n.y }); }
    }
    if (!door && !g.room) g.lock = null;
    for (const f of near(L.foes, g.x)) {
      if (g.dead.has(f.id)) continue;
      const [fx, fy] = foeAt(f, g.time), k = FOES[f.type];
      const cx = Math.max(x0, Math.min(fx, x1)), cy = Math.max(y0, Math.min(fy, y1));
      if ((cx - fx) ** 2 + (cy - fy) ** 2 > (k.r * 0.85) ** 2) continue;
      const stomp = k.stomp && g.vy < 0 && g.y > fy - 0.1 && (g.mode === 'run' || g.mode === 'boar' || g.mode === 'cart' || g.mode === 'bird');
      if (stomp || (strong(g) && k.stomp)) {
        add(g, 'dead', f.id); collect(g, 1, ev);
        if (stomp) { g.vy = jump ? JUMP : BOUNCE; g.ground = false; g.second = false; }
        ev.push({ type: 'stomp', x: fx, y: fy, foe: f.type });
      } else { hurt(g, ev, false); if (g.over || g.room !== room) return; }
    }
    if (g.boss) { fight(g, jump, ev); if (g.over) return; }
    if (room) { roomClock(g, room, ev); return; }
    if (g.x >= L.goal) { g.over = 'won'; ev.push({ type: 'won' }); }
  }
  function roomClock(g, room, ev) {
    if (!room) return;
    room.left -= DT;
    if (room.task === 'last' ? room.left <= 0 : !roomRest(g)) leaveRoom(g, true, ev);
    else if (room.left <= 0) leaveRoom(g, false, ev);
  }
  function inBarrel(g, press, ev) {
    if (!press) return;
    const n = g.level.items.find(i => i.id === g.barrel), a = aim(n, g.time) * Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
    g.vx = Math.abs(c) < 0.01 ? 0 : c * SHOT; g.vy = Math.abs(s) < 0.01 ? 0 : s * SHOT;
    g.fly = FAR / SHOT; g.from = n.id; g.barrel = null; g.buffer = 0; g.second = false; if (g.vx) g.face = Math.sign(g.vx);
    ev.push({ type: 'shot', x: n.x, y: n.y });
  }
  function fight(g, jump, ev) {
    const b = g.boss, a = g.level.boss, [w, h] = SIZE[g.mode], r = B.KINDS[b.type].r;
    B.move(b, a, g, DT, ev); B.shots(g, DT);
    if (b.mode === 'down') return;
    if (b.mode !== 'sleep') g.x = Math.max(g.x, a.x0 + w);   // no way out until it is beaten
    if (g.x > a.x1 - w) { g.x = a.x1 - w; g.vx = Math.min(0, g.vx); }
    const touch = (x, y, k) => (Math.max(g.x - w, Math.min(x, g.x + w)) - x) ** 2 + (Math.max(g.y, Math.min(y, g.y + h)) - y) ** 2 < k * k;
    if (touch(b.x, b.y, r * 0.85)) {
      if (B.isOpen(b)) {
        if (g.vy < 0 && g.y > b.y - 0.1) {
          const down = B.hit(b);
          g.vy = jump ? JUMP : BOUNCE; g.ground = false; g.second = false; g.inv = Math.max(g.inv, 0.8);
          ev.push({ type: down ? 'bossDown' : 'bossHit', x: b.x, y: b.y });
          if (down) { g.shots = []; collect(g, BOSS_PRIZE, ev); }
        }
      } else if (B.danger(b)) hurt(g, ev, false);
    }
    if (!g.over && g.shots.some(s => touch(s.x, s.y, 0.28))) hurt(g, ev, false);
  }
  // Lists are sorted by x; foes and items reach at most 5 tiles from their place
  function near(list, x) {
    let lo = 0, hi = list.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].x < x - 6) lo = m + 1; else hi = m; }
    let end = lo;
    while (end < list.length && list[end].x <= x + 6) end++;
    return list.slice(lo, end);
  }
  function step(g, input, dt) {
    const ev = [];
    g.acc += dt;
    while (g.acc >= DT - 1e-9 && !g.over) { g.acc -= DT; tick(g, input, ev); }
    return ev;
  }

  root.MonkeyEngine = { DT, LOW, HIGH, AIR, SOLID, PLANK, CRATE, THORN, RAIL, SIZE, FOES, HEARTS, EXTRA, PARTNERS, WORD, FISH, wet, startMode, roomRest, aim, BEAT, bossOpen: g => !!g.boss && B.isOpen(g.boss), createGame, clone, step, goOn, tile, foeAt, sectionAt, checkpoint };
})(typeof self !== 'undefined' ? self : globalThis);
