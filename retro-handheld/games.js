/* Retro-Handheld – the games, without DOM. Each game: create(rng) → state, tick(state, input) → events
   (one tick = 1/60 s), draw(state, screen, info). input = { held: {up,down,left,right,a,b}, pressed: {…} }
   (pressed: went down since the last tick). Shared fields of every state: score, over, lives (or null).
   window.RetroGames = { list, byId }. See README.md. */
(function (root) {
  'use strict';
  const W = 160, H = 144, HUD = 10;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const pad = (n, d = 5) => String(Math.max(0, Math.floor(n))).padStart(d, '0');
  const HEART = ['.3.3.', '33333', '33333', '.333.', '..3..'];
  function hudLives(s, lives, x) { for (let i = 0; i < lives; i++) s.sprite(HEART, x - i * 7 - 5, 2); }

  /* ---------- Läufer / Runner: jump over rocks, duck under bats ---------- */
  const R = { GROUND: 128, PX: 22, JUMP: 3.6, G_HOLD: 0.14, G: 0.32, G_FAST: 0.6, SPEED: 1.6, MAX: 4, ACCEL: 1 / 2500 };
  const RUN = [
    ['..3333..', '.333333.', '.303303.', '.333333.', '..3333..', '...22...', '.222222.', '2.2222.2', '..2222..', '..2..2..', '.22...2.', '......22'],
    ['..3333..', '.333333.', '.303303.', '.333333.', '..3333..', '...22...', '.222222.', '2.2222.2', '..2222..', '..2..2..', '..2..22.', '.22.....'],
  ];
  const JUMPS = ['..3333..', '.333333.', '.303303.', '.333333.', '..3333..', '2..22..2', '.222222.', '..2222..', '..2222..', '.2....2.', '.2....2.', '........'];
  const DUCK = ['....3333..', '...333333.', '22.303303.', '.22333333.', '..2223333.', '.2.2..2...', '.........'];
  const OBST = {
    rock: { w: 8, h: 8, rows: ['..3333..', '.322223.', '32222223', '32122223', '32222213', '32222223', '.322223.', '33333333'] },
    tall: { w: 7, h: 16, rows: ['..333..', '.32223.', '.32123.', '.32223.', '3322233', '3222223', '3222223', '3322233', '.32223.', '.32213.', '.32223.', '.32223.', '.31223.', '.32223.', '.32223.', '3333333'] },
    wide: { w: 16, h: 10, rows: ['....3333....3...', '..33222233.323..', '.3222222223222..', '32222122222223..', '322222222222223.', '3222222212222223', '3222222222222223', '3222122222222223', '.32222222222223.', '3333333333333333'] },
    bat: { w: 11, h: 6, rows: [['3.........3', '33.......33', '.333.3.333.', '..3333333..', '....303....', '...........'], ['...........', '...........', '...3.3.3...', '.333333333.', '33..303..33', '3.........3']] },
  };
  const runner = {
    id: 'runner',
    create(rng) {
      return { rng, t: 0, score: 0, dist: 0, speed: R.SPEED, y: 0, vy: 0, ground: true, duck: false, obs: [], gap: 120, over: false, lives: null, mark: 0 };
    },
    box(g) {
      const h = g.duck ? 6 : 11, w = g.duck ? 9 : 6;
      return { x: R.PX + 1, y: R.GROUND - g.y - h, w, h };
    },
    spawn(g) {
      const r = g.rng(), late = g.dist > 1500;
      let o;
      if (late && r < 0.25) o = { type: 'bat', w: 11, h: 6, bottom: g.rng() < 0.5 ? 8 : 20 };
      else if (r < 0.55) o = { type: 'rock', w: 8, h: 8, bottom: 0 };
      else if (r < 0.8) o = { type: 'tall', w: 7, h: 16, bottom: 0 };
      else o = { type: 'wide', w: 16, h: 10, bottom: 0 };
      o.x = W; o.y = R.GROUND - o.bottom - o.h;
      g.obs.push(o);
      g.gap = 70 + g.speed * 36 + g.rng() * 80;
    },
    tick(g, inp) {
      if (g.over) return [];
      const ev = [];
      g.t++;
      const up = inp.pressed.a || inp.pressed.up, hold = inp.held.a || inp.held.up;
      if (g.ground && up) { g.vy = R.JUMP; g.ground = false; ev.push('jump'); }
      if (!g.ground) {
        const grav = inp.held.down ? R.G_FAST : hold && g.vy > 0 ? R.G_HOLD : R.G;
        g.y += g.vy; g.vy -= grav;
        if (g.y <= 0) { g.y = 0; g.vy = 0; g.ground = true; }
      }
      g.duck = g.ground && !!inp.held.down;
      g.speed = Math.min(R.MAX, R.SPEED + g.dist * R.ACCEL);
      g.dist += g.speed;
      for (const o of g.obs) o.x -= g.speed + (o.type === 'bat' ? 0.4 : 0);
      g.obs = g.obs.filter(o => o.x + o.w > 0);
      g.gap -= g.speed;
      if (g.gap <= 0) this.spawn(g);
      g.score = Math.floor(g.dist / 5);
      if (Math.floor(g.score / 100) > g.mark) { g.mark = Math.floor(g.score / 100); ev.push('point'); }
      const me = this.box(g);
      for (const o of g.obs) {
        const ob = { x: o.x + 1, y: o.y + 1, w: o.w - 2, h: o.h - 1 };
        if (overlap(me, ob)) { g.over = true; ev.push('over'); break; }
      }
      return ev;
    },
    draw(g, s, info = {}) {
      s.clear(0);
      // Clouds drift slowly, pebbles on the ground scroll with the runner
      for (const [cx, cy] of [[30, 30], [104, 46], [150, 24]]) {
        const x = ((cx - g.dist * 0.15) % 190 + 190) % 190 - 20;
        s.rect(x + 3, cy, 12, 3, 1); s.rect(x, cy + 3, 18, 3, 1);
      }
      s.rect(0, R.GROUND, W, 1, 3);
      for (let i = 0; i < 24; i++) {
        const x = ((i * 37 - g.dist) % W + W) % W, y = R.GROUND + 3 + (i * 7) % 12;
        s.rect(x, y, i % 3 ? 1 : 2, 1, i % 2 ? 2 : 1);
      }
      for (const o of g.obs) {
        const rows = o.type === 'bat' ? OBST.bat.rows[Math.floor(g.t / 10) % 2] : OBST[o.type].rows;
        s.sprite(rows, o.x, o.y);
      }
      const x = R.PX, base = R.GROUND - Math.round(g.y);
      if (g.duck) s.sprite(DUCK, x - 1, base - 7);
      else if (!g.ground) s.sprite(JUMPS, x, base - 12);
      else s.sprite(RUN[Math.floor(g.t / 6) % 2], x, base - 12);
      s.text(pad(g.score), W - 2, 2, 3, 'right');
      if (info.best) s.text('HI ' + pad(Math.max(info.best, g.score)), 2, 2, 2);
    },
  };

  /* ---------- Mauerbrecher / Brick Breaker: paddle, ball, three lives, levels ---------- */
  const B = { PW: 24, PH: 4, PY: 134, BALL: 3, PSPEED: 2.6, COLS: 10, BW: 15, BH: 6, TOP: HUD + 8, SPEED: 1.5, MAXSPEED: 2.8 };
  // Layouts: one string per row, one character per column: '.' empty, '1' one hit, '2' two hits
  const LAYOUTS = [
    ['2222222222', '2222222222', '1111111111', '1111111111', '1111111111'],
    ['2.2.2.2.2.', '.1.1.1.1.1', '2.2.2.2.2.', '.1.1.1.1.1', '2.2.2.2.2.', '.1.1.1.1.1'],
    ['....22....', '...2112...', '..211112..', '.21111112.', '..211112..', '...2112...', '....22....'],
    ['2222222222', '1........1', '1.222222.1', '1.2....2.1', '1.222222.1', '1........1', '2222222222'],
  ];
  const bricks = {
    id: 'bricks',
    create(rng) {
      const g = { rng, score: 0, lives: 3, level: 1, px: (W - B.PW) / 2, ball: null, bricks: [], speed: B.SPEED, over: false, t: 0 };
      this.layout(g); this.serve(g);
      return g;
    },
    layout(g) {
      const rows = LAYOUTS[(g.level - 1) % LAYOUTS.length], extra = Math.floor((g.level - 1) / LAYOUTS.length);
      g.bricks = [];
      rows.forEach((row, r) => [...row].forEach((ch, c) => {
        if (ch === '.') return;
        const hp = Math.min(3, Number(ch) + extra);
        g.bricks.push({ x: c * 16, y: B.TOP + r * 8, w: B.BW, h: B.BH, hp, pts: 10 * hp });
      }));
      g.speed = Math.min(B.MAXSPEED, B.SPEED + 0.15 * (g.level - 1));
    },
    serve(g) { g.ball = { x: g.px + B.PW / 2 - 1, y: B.PY - B.BALL, vx: 0, vy: 0, stuck: true }; },
    launch(g) {
      const b = g.ball, a = (g.rng() < 0.5 ? -1 : 1) * (0.35 + g.rng() * 0.25);
      b.stuck = false; b.vx = g.speed * Math.sin(a); b.vy = -g.speed * Math.cos(a);
    },
    // Bounce off the paddle: the further out it hits, the flatter the ball leaves (up to 60°)
    bounce(g) {
      const b = g.ball, rel = clamp((b.x + B.BALL / 2 - g.px) / B.PW, 0, 1), a = (rel - 0.5) * 2 * (Math.PI / 3);
      const sp = Math.hypot(b.vx, b.vy);
      b.vx = sp * Math.sin(a); b.vy = -sp * Math.cos(a); b.y = B.PY - B.BALL;
    },
    hitBrick(g, ev) {
      const b = g.ball, box = { x: b.x, y: b.y, w: B.BALL, h: B.BALL };
      const k = g.bricks.findIndex(br => overlap(box, br));
      if (k < 0) return false;
      const br = g.bricks[k];
      br.hp--;
      if (br.hp <= 0) { g.bricks.splice(k, 1); g.score += br.pts; ev.push('brick'); }
      else ev.push('bump');
      // A little faster with every hit, up to the limit
      const sp = Math.hypot(b.vx, b.vy), ns = Math.min(B.MAXSPEED, sp + 0.01);
      b.vx *= ns / sp; b.vy *= ns / sp;
      return true;
    },
    tick(g, inp) {
      if (g.over) return [];
      const ev = [];
      g.t++;
      if (inp.held.left) g.px -= B.PSPEED;
      if (inp.held.right) g.px += B.PSPEED;
      g.px = clamp(g.px, 0, W - B.PW);
      const b = g.ball;
      if (b.stuck) {
        b.x = g.px + B.PW / 2 - 1; b.y = B.PY - B.BALL;
        if (inp.pressed.a || inp.pressed.up) { this.launch(g); ev.push('launch'); }
        return ev;
      }
      const n = Math.ceil(Math.max(Math.abs(b.vx), Math.abs(b.vy)));
      for (let i = 0; i < n; i++) {
        b.x += b.vx / n;
        if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); ev.push('wall'); }
        if (b.x > W - B.BALL) { b.x = W - B.BALL; b.vx = -Math.abs(b.vx); ev.push('wall'); }
        if (this.hitBrick(g, ev)) { b.x -= b.vx / n; b.vx = -b.vx; }
        b.y += b.vy / n;
        if (b.y < HUD) { b.y = HUD; b.vy = Math.abs(b.vy); ev.push('wall'); }
        if (this.hitBrick(g, ev)) { b.y -= b.vy / n; b.vy = -b.vy; }
        if (b.vy > 0 && overlap({ x: b.x, y: b.y, w: B.BALL, h: B.BALL }, { x: g.px, y: B.PY, w: B.PW, h: B.PH }) && b.y < B.PY) {
          this.bounce(g); ev.push('paddle');
        }
        if (b.y > H) {
          g.lives--;
          if (g.lives <= 0) { g.lives = 0; g.over = true; ev.push('over'); return ev; }
          ev.push('lose'); this.serve(g); return ev;
        }
        if (!g.bricks.length) { g.level++; this.layout(g); this.serve(g); ev.push('level'); return ev; }
      }
      return ev;
    },
    draw(g, s) {
      s.clear(0);
      s.rect(0, HUD - 1, W, 1, 2);
      for (const br of g.bricks) {
        const c = br.hp >= 2 ? 3 : 2;
        s.rect(br.x, br.y, br.w, br.h, c);
        s.rect(br.x + 1, br.y + 1, br.w - 2, 1, br.hp >= 3 ? 2 : 1);
      }
      s.rect(g.px, B.PY, B.PW, B.PH, 3);
      s.rect(g.px + 2, B.PY + 1, B.PW - 4, 1, 1);
      s.rect(g.ball.x, g.ball.y, B.BALL, B.BALL, 3);
      s.text(pad(g.score), 2, 1, 3);
      s.text('L' + g.level, W / 2, 1, 2, 'center');
      hudLives(s, g.lives, W - 2);
    },
  };

  /* ---------- Meteorregen / Meteor Rain: shoot the rocks before they reach the town ---------- */
  const M = { SY: 124, SW: 11, SH: 8, SSPEED: 2.2, SHOT: 4, COOL: 10, MAXSHOTS: 3, GROUND: 136, INV: 90 };
  const SHIP = ['.....3.....', '....333....', '....303....', '...33333...', '.3.33333.3.', '33333333333', '3332...2333', '33.......33'];
  const ROCK_S = ['.333..', '332233', '321223', '322213', '332233', '.3333.'];
  const ROCK_B = ['...3333...', '.33222233.', '.32221223.', '3222222223', '3212222213', '3222222223', '3222212223', '.32222223.', '.33222233.', '...3333...'];
  const meteors = {
    id: 'meteors',
    create(rng) {
      return { rng, t: 0, score: 0, lives: 3, x: (W - M.SW) / 2, shots: [], rocks: [], spawn: 40, cool: 0, inv: 0, over: false, flash: 0 };
    },
    addRock(g) {
      const big = g.rng() < Math.min(0.35, 0.1 + g.t / 6000), s = big ? 10 : 6;
      g.rocks.push({ x: g.rng() * (W - s), y: HUD - s, s, hp: big ? 3 : 1, big,
        vy: big ? 0.3 + g.rng() * 0.25 : 0.45 + g.rng() * 0.45 + Math.min(0.5, g.t / 7200), vx: (g.rng() - 0.5) * 0.4 });
      g.spawn = Math.max(18, 55 - g.t / 120) + g.rng() * 20;
    },
    tick(g, inp) {
      if (g.over) return [];
      const ev = [];
      g.t++;
      if (g.inv > 0) g.inv--;
      if (g.flash > 0) g.flash--;
      if (inp.held.left) g.x -= M.SSPEED;
      if (inp.held.right) g.x += M.SSPEED;
      g.x = clamp(g.x, 0, W - M.SW);
      if (g.cool > 0) g.cool--;
      if ((inp.pressed.a || inp.held.a || inp.pressed.up) && g.cool <= 0 && g.shots.length < M.MAXSHOTS) {
        g.shots.push({ x: g.x + 5, y: M.SY - 3 }); g.cool = M.COOL; ev.push('shot');
      }
      for (const sh of g.shots) sh.y -= M.SHOT;
      g.shots = g.shots.filter(sh => sh.y > HUD - 3);
      if (--g.spawn <= 0) this.addRock(g);
      for (const r of g.rocks) {
        r.x += r.vx; r.y += r.vy;
        if (r.x < 0) { r.x = 0; r.vx = Math.abs(r.vx); }
        if (r.x > W - r.s) { r.x = W - r.s; r.vx = -Math.abs(r.vx); }
      }
      // Shots against rocks; a big rock breaks into two small ones
      const born = [];
      for (const r of g.rocks) {
        for (const sh of g.shots) {
          if (sh.dead || r.dead || !overlap({ x: sh.x, y: sh.y, w: 1, h: 3 }, { x: r.x, y: r.y, w: r.s, h: r.s })) continue;
          sh.dead = true;
          if (--r.hp > 0) { ev.push('bump'); continue; }
          r.dead = true; g.score += r.big ? 30 : 10; ev.push('boom');
          if (r.big) for (const d of [-1, 1]) born.push({ x: r.x + 2 + d * 2, y: r.y + 2, s: 6, hp: 1, big: false, vy: 0.6, vx: d * 0.6 });
        }
      }
      g.shots = g.shots.filter(sh => !sh.dead);
      const ship = { x: g.x + 1, y: M.SY + 1, w: M.SW - 2, h: M.SH - 2 };
      for (const r of g.rocks) {
        if (r.dead) continue;
        if (r.y + r.s >= M.GROUND) { r.dead = true; this.hurt(g, ev, 'ground'); }
        else if (!g.inv && overlap(ship, { x: r.x + 1, y: r.y + 1, w: r.s - 2, h: r.s - 2 })) { r.dead = true; g.inv = M.INV; this.hurt(g, ev, 'crash'); }
      }
      g.rocks = g.rocks.filter(r => !r.dead).concat(born);
      return ev;
    },
    hurt(g, ev, why) {
      if (g.over) return;
      g.lives--; g.flash = 12;
      if (g.lives <= 0) { g.lives = 0; g.over = true; ev.push('over'); } else ev.push('lose', why);
    },
    draw(g, s) {
      s.clear(g.flash % 4 >= 2 ? 1 : 0);
      for (let i = 0; i < 18; i++) s.px((i * 53 + 7) % W, HUD + 4 + (i * 29) % 100, 1);
      // The town at the bottom
      s.rect(0, M.GROUND, W, H - M.GROUND, 2);
      for (let i = 0; i < 10; i++) { const x = i * 16 + 2, h = 3 + (i * 5) % 5; s.rect(x, M.GROUND - h, 10, h, 2); s.px(x + 3, M.GROUND - h + 1, 0); s.px(x + 6, M.GROUND - h + 1, 0); }
      for (const r of g.rocks) s.sprite(r.big ? ROCK_B : ROCK_S, r.x, r.y);
      for (const sh of g.shots) s.rect(sh.x, sh.y, 1, 3, 3);
      if (!(g.inv && Math.floor(g.t / 4) % 2)) s.sprite(SHIP, g.x, M.SY);
      s.rect(0, 0, W, HUD - 1, 0);
      s.text(pad(g.score), 2, 1, 3);
      hudLives(s, g.lives, W - 2);
    },
  };

  /* ---------- Höhlenflug / Cave Flight: hold to climb, let go to sink, don't touch the rock ---------- */
  const C = { PX: 30, PW: 8, PH: 5, UP: 0.18, DOWN: 0.14, VMAX: 2.4, SPEED: 1.2, MAX: 2.6, ACCEL: 1 / 3000, GAP: 96, MINGAP: 42 };
  const POD = ['..3333..', '.322223.', '33200233', '.333333.', '3.3..3.3'];
  const cave = {
    id: 'cave',
    create(rng) {
      const g = { rng, t: 0, score: 0, dist: 0, speed: C.SPEED, off: 0, y: 75, vy: 0, started: false, over: false, lives: null,
        cy: 77, cv: 0, gap: C.GAP, cols: [], obs: [], next: 260, smoke: [] };
      for (let x = 0; x <= W; x++) g.cols.push({ top: Math.round(g.cy - g.gap / 2), bot: Math.round(g.cy + g.gap / 2) });
      return g;
    },
    column(g) {
      g.gap = Math.max(C.MINGAP, C.GAP - g.dist / 60);
      g.cv = clamp(g.cv + (g.rng() - 0.5) * 0.5, -1.4, 1.4);
      g.cy += g.cv;
      const lo = HUD + 2 + g.gap / 2, hi = H - 2 - g.gap / 2;
      if (g.cy < lo) { g.cy = lo; g.cv = Math.abs(g.cv); }
      if (g.cy > hi) { g.cy = hi; g.cv = -Math.abs(g.cv); }
      return { top: Math.round(g.cy - g.gap / 2), bot: Math.round(g.cy + g.gap / 2) };
    },
    tick(g, inp) {
      if (g.over) return [];
      const ev = [], hold = inp.held.a || inp.held.up;
      g.t++;
      if (!g.started) {
        if (inp.pressed.a || inp.pressed.up) { g.started = true; ev.push('start'); } else return ev;
      }
      g.vy = clamp(g.vy + (hold ? -C.UP : C.DOWN), -C.VMAX, C.VMAX);
      g.y += g.vy;
      g.speed = Math.min(C.MAX, C.SPEED + g.dist * C.ACCEL);
      g.off += g.speed;
      while (g.off >= 1) {
        g.off--; g.dist++;
        g.cols.shift(); g.cols.push(this.column(g));
        for (const o of g.obs) o.x--;
        for (const p of g.smoke) p.x--;
        if (--g.next <= 0) {
          const c = g.cols[W], h = Math.round(Math.min(18, g.gap * 0.35));
          g.obs.push({ x: W, y: c.top + 4 + Math.round(g.rng() * Math.max(0, c.bot - c.top - h - 8)), w: 6, h });
          g.next = 110 + g.rng() * 90;
        }
      }
      g.obs = g.obs.filter(o => o.x + o.w > 0);
      if (hold && g.t % 4 === 0) g.smoke.push({ x: C.PX - 2, y: g.y + 3, t: 0 });
      for (const p of g.smoke) p.t++;
      g.smoke = g.smoke.filter(p => p.t < 30 && p.x > 0);
      g.score = Math.floor(g.dist / 4);
      const me = { x: C.PX, y: g.y, w: C.PW, h: C.PH };
      let crash = me.y < HUD || me.y + me.h > H;
      for (let x = C.PX; x < C.PX + C.PW && !crash; x++) { const c = g.cols[x]; if (me.y < c.top || me.y + me.h > c.bot) crash = true; }
      if (!crash) crash = g.obs.some(o => overlap(me, o));
      if (crash) { g.over = true; ev.push('over'); }
      return ev;
    },
    draw(g, s, info = {}) {
      s.clear(0);
      for (let x = 0; x < W; x++) {
        const c = g.cols[x];
        s.rect(x, 0, 1, c.top, 2); s.rect(x, c.bot, 1, H - c.bot, 2);
        s.px(x, c.top - 1, 3); s.px(x, c.bot, 3);
        if ((x + g.dist) % 7 === 0) { s.px(x, c.top - 4, 1); s.px(x, c.bot + 3, 1); }
      }
      for (const o of g.obs) { s.rect(o.x, o.y, o.w, o.h, 3); s.rect(o.x + 1, o.y + 1, 1, o.h - 2, 2); }
      for (const p of g.smoke) s.rect(p.x - p.t / 6, p.y - p.t / 10, p.t < 12 ? 2 : 1, p.t < 12 ? 2 : 1, 1);
      const bob = g.started ? 0 : Math.round(Math.sin(g.t / 10) * 2);
      s.sprite(POD, C.PX, Math.round(g.y) + bob);
      s.rect(0, 0, W, HUD - 1, 0);
      s.text(pad(g.score), W - 2, 1, 3, 'right');
      if (info.best) s.text('HI ' + pad(Math.max(info.best, g.score)), 2, 1, 2);
      if (!g.started && info.hint) { const w = s.textWidth(info.hint) + 8; s.rect(W / 2 - w / 2, 99, w, 13, 3); s.text(info.hint, W / 2, 102, 0, 'center'); }
    },
  };

  const list = [runner, bricks, meteors, cave];
  root.RetroGames = { W, H, HUD, list, byId: Object.fromEntries(list.map(g => [g.id, g])), consts: { R, B, M, C, LAYOUTS } };
})(typeof self !== 'undefined' ? self : this);
