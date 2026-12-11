// Retro-Handheld: the LCD buffer and its font; the four games without DOM, checked against values worked out here
// (runner: jumping, holding for a higher jump, ducking, crashing, speed; brick breaker: serving, paddle angle, two-hit
// bricks, lives, next level; meteor rain: fire rate, splitting rocks, the town, lives; cave flight: waiting for A,
// climbing and sinking, crashing, the narrowing cave). In the page: boot, game list with D-pad and keys, playing,
// pause and back to the list, game over with the best score, D-pad sliding, palettes, English.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, closeMenu } from './helpers.mjs';

const ctx = { Math };
ctx.self = ctx;
vm.runInNewContext(readFileSync('retro-handheld/screen.js', 'utf8'), ctx);
vm.runInNewContext(readFileSync('retro-handheld/games.js', 'utf8'), ctx);
const S = ctx.RetroScreen, G = ctx.RetroGames;
const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const KEYS = ['up', 'down', 'left', 'right', 'a', 'b'];
const inp = (held = [], pressed = []) => ({ held: Object.fromEntries(KEYS.map(k => [k, held.includes(k)])), pressed: Object.fromEntries(pressed.map(k => [k, true])) });
const run = (game, g, n, held = [], pressed = []) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...game.tick(g, inp(held, i === 0 ? pressed : []))); return ev; };

test.describe('screen', () => {
  test('text: 6 px per character, upper case, aligned; pixels outside the LCD are dropped', () => {
    const s = S.create();
    expect(s.textWidth('abc')).toBe(17);
    expect(s.textWidth('')).toBe(0);
    s.text('i', 0, 0, 3);   // I: .###. on the first row
    expect([0, 1, 2, 3, 4].map(x => s.get(x, 0))).toEqual([0, 3, 3, 3, 0]);
    s.clear(1);
    s.text('1', 160, 0, 2, 'right');   // right edge at 160: the glyph covers x 155–159
    expect(s.get(154, 0)).toBe(1);
    expect(s.get(157, 0)).toBe(2);     // 1: ..#.. → x 157
    s.text('.', 80, 0, 3, 'center', 2);
    expect(s.get(78, 10)).toBe(3);     // 2×: the dot at rows 5–6 → y 10–13, cols 1–2 → x 77.5+2..
    s.rect(-5, -5, 10, 10, 2); s.rect(155, 140, 20, 20, 3);
    expect(s.get(0, 0)).toBe(2); expect(s.get(159, 143)).toBe(3);
    expect(() => s.px(500, -3, 1)).not.toThrow();
  });

  test('sprites: digits are shades, dots are transparent, flip mirrors', () => {
    const s = S.create();
    s.clear(1);
    s.sprite(['3.2'], 0, 0);
    expect([s.get(0, 0), s.get(1, 0), s.get(2, 0)]).toEqual([3, 1, 2]);
    s.sprite(['30.'], 0, 1, true);
    expect([s.get(0, 1), s.get(1, 1), s.get(2, 1)]).toEqual([1, 0, 3]);
  });

  test('every character the app writes is in the font', () => {
    const app = readFileSync('retro-handheld/app.js', 'utf8');
    const lcd = [...app.matchAll(/\b(?:g|c1|c2|lcd\w+)_?\w*: '([^']*)'/g)].map(m => m[1]).join('') + 'RETROHANDHELD0123456789HI L';
    const missing = [...new Set([...lcd.toUpperCase()])].filter(c => !S.FONT[c] && !'’–'.includes(c));
    expect(missing).toEqual([]);
  });
});

test.describe('runner', () => {
  const R = G.byId.runner, { GROUND } = G.consts.R;
  const fresh = () => { const g = R.create(lcg(1)); g.gap = 1e9; return g; };
  const peak = (held) => { const g = fresh(); let top = 0; R.tick(g, inp(held, ['a'])); for (let i = 0; i < 200 && !g.ground; i++) { top = Math.max(top, g.y); R.tick(g, inp(held)); } return top; };

  test('A jumps from the ground; holding it jumps higher; not again in the air', () => {
    // Per tick the height grows by the speed, then gravity takes its share: the peak is the sum of 3.6 − k·g while > 0
    // (tap: g = 0.32 → 12 steps, 12·3.6 − 0.32·66 = 22.08; hold: g = 0.14 → 26 steps, 26·3.6 − 0.14·325 = 48.1)
    expect(peak([])).toBeCloseTo(22.08, 6);
    expect(peak(['a'])).toBeCloseTo(48.1, 6);
    const g = fresh();
    expect(R.tick(g, inp([], ['a']))).toEqual(['jump']);
    expect(R.tick(g, inp([], ['up']))).toEqual([]);
  });

  test('↓ ducks on the ground (a lower box) and pulls down fast in the air', () => {
    const g = fresh();
    R.tick(g, inp(['down']));
    expect(g.duck).toBe(true);
    expect(R.box(g).h).toBe(6);
    R.tick(g, inp());
    expect(R.box(g).h).toBe(11);
    const a = fresh(), b = fresh();
    R.tick(a, inp([], ['a'])); R.tick(b, inp([], ['a']));
    let ta = 0, tb = 0;
    while (!a.ground) { R.tick(a, inp()); ta++; }
    while (!b.ground) { R.tick(b, inp(['down'])); tb++; }
    expect(tb).toBeLessThan(ta);
  });

  test('a rock in the way ends the game; jumping over it does not', () => {
    let g = fresh();
    g.obs.push({ type: 'rock', w: 8, h: 8, bottom: 0, x: 40, y: GROUND - 8 });
    const ev = run(R, g, 30);
    expect(ev).toContain('over');
    expect(g.over).toBe(true);
    expect(R.tick(g, inp([], ['a']))).toEqual([]);
    g = fresh();
    g.obs.push({ type: 'rock', w: 8, h: 8, bottom: 0, x: 40, y: GROUND - 8 });
    run(R, g, 3);
    run(R, g, 60, ['a'], ['a']);
    expect(g.over).toBe(false);
  });

  test('a low bat: standing hits it, ducking passes under', () => {
    const bat = () => ({ type: 'bat', w: 11, h: 6, bottom: 8, x: 40, y: GROUND - 8 - 6 });
    let g = fresh(); g.obs.push(bat());
    run(R, g, 30);
    expect(g.over).toBe(true);
    g = fresh(); g.obs.push(bat());
    run(R, g, 30, ['down']);
    expect(g.over).toBe(false);
  });

  test('score = distance / 5; speed grows with distance up to the limit; a point sound every 100', () => {
    const g = fresh(), { SPEED, MAX, ACCEL } = G.consts.R;
    R.tick(g, inp());
    expect(g.speed).toBe(SPEED);
    g.dist = 499; g.mark = 0;
    const ev = R.tick(g, inp());
    expect(g.speed).toBeCloseTo(SPEED + 499 * ACCEL, 10);
    expect(g.score).toBe(Math.floor((499 + g.speed) / 5));
    expect(ev).toContain('point');
    g.dist = 1e6; R.tick(g, inp());
    expect(g.speed).toBe(MAX);
  });

  test('obstacles come in with gaps that leave room to land', () => {
    const g = R.create(lcg(7));
    const xs = [];
    for (let i = 0; i < 6000 && !g.over; i++) { const n = g.obs.length; R.tick(g, inp()); g.over = false; if (g.obs.length > n) xs.push({ t: i, speed: g.speed, gap: g.gap }); }
    expect(xs.length).toBeGreaterThan(20);
    for (const { speed, gap } of xs) expect(gap).toBeGreaterThanOrEqual(70 + speed * 36 - 1e-9);
  });
});

test.describe('brick breaker', () => {
  const B = G.byId.bricks, C = G.consts.B;
  test('the ball sits on the paddle and follows it until A serves it upwards', () => {
    const g = B.create(lcg(2));
    expect(g.bricks).toHaveLength(50);
    expect(g.bricks.filter(b => b.hp === 2)).toHaveLength(20);
    run(B, g, 10, ['left']);
    expect(g.px).toBeCloseTo((160 - C.PW) / 2 - 10 * C.PSPEED, 10);
    expect(g.ball.x).toBeCloseTo(g.px + C.PW / 2 - 1, 10);
    expect(B.tick(g, inp([], ['a']))).toEqual(['launch']);
    expect(g.ball.stuck).toBe(false);
    expect(g.ball.vy).toBeLessThan(0);
    expect(Math.hypot(g.ball.vx, g.ball.vy)).toBeCloseTo(C.SPEED, 10);
  });

  test('the paddle sends the ball off at an angle by where it hits: middle straight up, edge 60°', () => {
    const g = B.create(lcg(2));
    g.ball = { x: g.px + C.PW / 2 - C.BALL / 2, y: C.PY - 2, vx: 0, vy: 2, stuck: false };
    B.bounce(g);
    expect(g.ball.vx).toBeCloseTo(0, 10); expect(g.ball.vy).toBeCloseTo(-2, 10);
    g.ball = { x: g.px + C.PW - C.BALL / 2, y: C.PY - 2, vx: 0, vy: 2, stuck: false };
    B.bounce(g);
    expect(g.ball.vx).toBeCloseTo(2 * Math.sin(Math.PI / 3), 10);
    expect(g.ball.vy).toBeCloseTo(-2 * Math.cos(Math.PI / 3), 10);
  });

  test('a dark brick needs two hits; points by hits; the ball turns back', () => {
    const g = B.create(lcg(2));
    g.bricks = [{ x: 64, y: 40, w: 15, h: 6, hp: 2, pts: 20 }, { x: 0, y: 12, w: 15, h: 6, hp: 1, pts: 10 }];
    g.ball = { x: 70, y: 48, vx: 0, vy: -1, stuck: false };
    const ev = run(B, g, 3);
    expect(ev).toContain('bump');
    expect(g.bricks[0].hp).toBe(1);
    expect(g.ball.vy).toBeGreaterThan(0);
    g.ball = { x: 70, y: 48, vx: 0, vy: -1, stuck: false };
    expect(run(B, g, 3)).toContain('brick');
    expect(g.bricks).toHaveLength(1);
    expect(g.score).toBe(20);
  });

  test('a ball lost costs a life and is served again; the third ends the game', () => {
    const g = B.create(lcg(2));
    for (const lives of [2, 1]) {
      g.ball = { x: 2, y: 140, vx: 0, vy: 2, stuck: false };
      expect(run(B, g, 3)).toContain('lose');
      expect(g.lives).toBe(lives);
      expect(g.ball.stuck).toBe(true);
    }
    g.ball = { x: 2, y: 140, vx: 0, vy: 2, stuck: false };
    expect(run(B, g, 3)).toContain('over');
    expect(g.over).toBe(true);
    expect(g.lives).toBe(0);
  });

  test('the last brick: next level with a new wall and a faster ball', () => {
    const g = B.create(lcg(2));
    g.bricks = [{ x: 64, y: 40, w: 15, h: 6, hp: 1, pts: 10 }];
    g.ball = { x: 70, y: 48, vx: 0, vy: -1, stuck: false };
    expect(run(B, g, 3)).toContain('level');
    expect(g.level).toBe(2);
    expect(g.bricks.length).toBe([...G.consts.LAYOUTS[1].join('')].filter(c => c !== '.').length);
    expect(g.speed).toBeCloseTo(C.SPEED + 0.15, 10);
    expect(g.ball.stuck).toBe(true);
  });

  test('a long rally never leaves the field or gets stuck in a brick', () => {
    const g = B.create(lcg(3));
    B.tick(g, inp([], ['a']));
    let out = 0;
    for (let i = 0; i < 20000 && !g.over; i++) {
      // A perfect player: the paddle under the ball, hitting it at different spots
      g.px = Math.max(0, Math.min(160 - C.PW, g.ball.x - C.PW / 2 + 1 + ((i >> 9) % 5 - 2) * 4));
      B.tick(g, inp([], g.ball.stuck ? ['a'] : []));
      if (g.ball.x < 0 || g.ball.x > 160 - C.BALL || g.ball.y < G.HUD) out++;
    }
    expect(out).toBe(0);
    expect(g.level).toBeGreaterThan(1);
  });
});

test.describe('meteor rain', () => {
  const M = G.byId.meteors, C = G.consts.M;
  const fresh = () => { const g = M.create(lcg(4)); g.spawn = 1e9; return g; };
  test('A fires; holding it fires every 10 ticks; never more than three shots at once', () => {
    const g = fresh();
    expect(M.tick(g, inp(['a'], ['a']))).toEqual(['shot']);
    let shots = 1;
    for (let i = 1; i <= 40; i++) if (M.tick(g, inp(['a'])).includes('shot')) shots++;
    expect(shots).toBe(5);   // ticks 0, 10, 20, 30, 40
    g.shots = [{ x: 0, y: 100 }, { x: 0, y: 110 }, { x: 0, y: 120 }];
    g.cool = 0;
    expect(M.tick(g, inp(['a'], ['a']))).toEqual([]);
    expect(g.shots).toHaveLength(C.MAXSHOTS);
  });

  test('a big rock takes three hits and breaks into two small ones', () => {
    const g = fresh();
    g.rocks = [{ x: 70, y: 40, s: 10, hp: 3, big: true, vx: 0, vy: 0 }];
    const ev = [];
    for (let k = 0; k < 3; k++) { g.shots.push({ x: 74, y: 52 }); ev.push(...M.tick(g, inp())); }
    expect(ev.filter(e => e === 'bump')).toHaveLength(2);
    expect(ev).toContain('boom');
    expect(g.score).toBe(30);
    expect(g.rocks).toHaveLength(2);
    expect(g.rocks.every(r => r.s === 6 && r.hp === 1)).toBe(true);
    expect(g.rocks[0].vx).toBeLessThan(0); expect(g.rocks[1].vx).toBeGreaterThan(0);
  });

  test('a rock on the town or the ship costs a life; the ship blinks safe for a moment; no lives – over', () => {
    const g = fresh();
    g.rocks = [{ x: 5, y: C.GROUND - 6, s: 6, hp: 1, big: false, vx: 0, vy: 1 }];
    expect(M.tick(g, inp())).toEqual(['lose', 'ground']);
    expect(g.lives).toBe(2);
    g.rocks = [{ x: g.x + 2, y: C.SY, s: 6, hp: 1, big: false, vx: 0, vy: 0 }];
    expect(M.tick(g, inp())).toEqual(['lose', 'crash']);
    expect(g.inv).toBe(C.INV);
    g.rocks = [{ x: g.x + 2, y: C.SY, s: 6, hp: 1, big: false, vx: 0, vy: 0 }];
    expect(M.tick(g, inp())).toEqual([]);   // still safe
    g.rocks = [{ x: 5, y: C.GROUND - 6, s: 6, hp: 1, big: false, vx: 0, vy: 1 }];
    expect(M.tick(g, inp())).toEqual(['over']);
    expect(g.over).toBe(true);
  });

  test('rocks keep coming, faster over time; they stay inside the field', () => {
    const g = M.create(lcg(5));
    let n = 0, out = 0;
    for (let i = 0; i < 3600; i++) {
      const k = g.rocks.length;
      M.tick(g, inp()); g.lives = 3; g.over = false;
      if (g.rocks.length > k) n++;
      out += g.rocks.filter(r => r.x < 0 || r.x + r.s > 160).length;
    }
    expect(n).toBeGreaterThan(40);
    expect(out).toBe(0);
  });
});

test.describe('cave flight', () => {
  const C = G.byId.cave, K = G.consts.C;
  test('nothing moves until A; holding climbs, letting go sinks', () => {
    const g = C.create(lcg(6));
    run(C, g, 30);
    expect(g.started).toBe(false); expect(g.dist).toBe(0); expect(g.y).toBe(75);
    expect(C.tick(g, inp(['a'], ['a']))).toEqual(['start']);
    run(C, g, 10, ['a']);
    expect(g.y).toBeLessThan(75);
    const top = g.y;
    run(C, g, 30);
    expect(g.y).toBeGreaterThan(top);
    expect(g.dist).toBeGreaterThan(40 * K.SPEED - 2);
  });

  test('touching the ceiling ends the flight', () => {
    const g = C.create(lcg(6));
    const ev = run(C, g, 200, ['a'], ['a']);
    expect(ev).toContain('over');
    expect(g.over).toBe(true);
    expect(g.y).toBeLessThan(g.cols[K.PX].top + 1);
  });

  test('the cave stays on screen and narrows to the minimum gap', () => {
    const g = C.create(lcg(8));
    g.started = true;
    for (let i = 0; i < 9000 && !g.over; i++) {
      g.y = (g.cols[K.PX].top + g.cols[K.PX].bot) / 2 - 2; g.vy = 0; g.obs = [];   // keep the pod in the middle
      C.tick(g, inp());
    }
    expect(g.over).toBe(false);
    for (const c of g.cols) { expect(c.top).toBeGreaterThanOrEqual(G.HUD); expect(c.bot).toBeLessThanOrEqual(144); }
    expect(g.gap).toBe(K.MINGAP);
    expect(g.speed).toBe(K.MAX);
  });
});

/* ---------- Page ---------- */
const diag = async page => {
  const txt = await page.evaluate(() => Tools.diag.text());
  const get = k => { const m = txt.match(new RegExp(`^${k}: (.*)$`, 'm')); if (!m) return null; try { return JSON.parse(m[1]); } catch { return m[1]; } };
  return { phase: get('phase'), game: get('game'), score: get('score'), cursor: get('cursor'), held: get('held'), palette: get('palette') };
};
const lcdPixel = (page, x, y) => page.evaluate(([x, y]) => [...document.getElementById('lcd').getContext('2d').getImageData(x, y, 1, 1).data.slice(0, 3)], [x, y]);
async function pointer(page, sel, type, dx = 0, dy = 0) {
  await page.evaluate(([sel, type, dx, dy]) => {
    const el = document.querySelector(sel), r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true,
      clientX: r.left + r.width / 2 + dx, clientY: r.top + r.height / 2 + dy, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  }, [sel, type, dx, dy]);
}

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.addInitScript(() => { let s = 5; Math.random = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; });
    await page.setViewportSize({ width: 375, height: 667 });
  });

  test('boots into the game list; D-pad and keys choose, the choice is kept', async ({ page }) => {
    await page.goto('/retro-handheld/');
    await expect(page.locator('#lcd')).toHaveAttribute('data-phase', 'boot');
    await page.clock.runFor(3000);
    await expect(page.locator('#lcd')).toHaveAttribute('data-phase', 'menu');
    await expect(page.locator('#status')).toHaveText('Spieleauswahl: Läufer. A springen, ↓ ducken. Mit ↑ und ↓ wählen, A startet.');
    await pointer(page, '#kDown', 'pointerdown');
    await pointer(page, '#kDown', 'pointerup');
    await expect(page.locator('#status')).toContainText('Mauerbrecher');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('s');
    await expect(page.locator('#status')).toContainText('Höhlenflug');
    await page.keyboard.press('ArrowDown');   // wraps round
    await expect(page.locator('#status')).toContainText('Läufer');
    await page.keyboard.press('ArrowUp');
    expect((await diag(page)).cursor).toBe(3);
    await page.reload();
    await page.keyboard.press('x');   // skips the boot
    await expect(page.locator('#lcd')).toHaveAttribute('data-phase', 'menu');
    await expect(page.locator('#status')).toContainText('Höhlenflug');
  });

  test('A starts the game; Start pauses and resumes; Select in the pause goes back to the list', async ({ page }) => {
    await page.goto('/retro-handheld/');
    await page.keyboard.press('x');
    await page.locator('#kA').dispatchEvent('pointerdown', { pointerId: 3, pointerType: 'touch', button: 0 });
    await page.locator('#kA').dispatchEvent('pointerup', { pointerId: 3, pointerType: 'touch', button: 0 });
    await expect(page.locator('#lcd')).toHaveAttribute('data-phase', 'play');
    await expect(page.locator('#status')).toHaveText('Läufer läuft.');
    await page.clock.runFor(1000);
    expect((await diag(page)).score).toBeGreaterThan(15);
    await page.click('#kStart');
    await expect(page.locator('#lcd')).toHaveAttribute('data-phase', 'paused');
    const s1 = (await diag(page)).score;
    await page.clock.runFor(2000);
    expect((await diag(page)).score).toBe(s1);
    await page.keyboard.press('Enter');
    await page.clock.runFor(200);
    expect((await diag(page)).score).toBeGreaterThan(s1);
    await page.keyboard.press('Escape');
    await expect(page.locator('#lcd')).toHaveAttribute('data-phase', 'paused');
    await page.click('#kSelect');
    await expect(page.locator('#lcd')).toHaveAttribute('data-phase', 'menu');
    expect((await diag(page)).game).toBe(null);
  });

  test('game over keeps the best score; A plays again, B goes to the list with the score', async ({ page }) => {
    await page.goto('/retro-handheld/');
    await openMenuAt(page, '#optSound');
    await page.locator('#optSound').uncheck();
    await page.locator('#optVibrate').uncheck();
    await closeMenu(page);
    await page.keyboard.press('x');
    await page.keyboard.press('x');
    await page.clock.runFor(30000);   // nobody jumps: the first rock ends it
    await expect(page.locator('#lcd')).toHaveAttribute('data-phase', 'over');
    const { score } = await diag(page);
    expect(score).toBeGreaterThan(0);
    await expect(page.locator('#status')).toHaveText(`Spiel vorbei: ${score} Punkte – neuer Rekord!`);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('retro-handheld.settings.v1')));
    expect(saved).toMatchObject({ sound: false, vibrate: false, best: { runner: score } });
    await page.keyboard.press('x');
    await page.clock.runFor(100);
    await expect(page.locator('#lcd')).toHaveAttribute('data-phase', 'play');
    await page.clock.runFor(30000);
    await expect(page.locator('#lcd')).toHaveAttribute('data-phase', 'over');
    await page.clock.runFor(600);
    await page.keyboard.press('z');
    await expect(page.locator('#lcd')).toHaveAttribute('data-phase', 'menu');
  });

  test('the D-pad follows the thumb from one arrow to the next', async ({ page }) => {
    await page.goto('/retro-handheld/');
    await page.keyboard.press('x');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('x');   // brick breaker
    await pointer(page, '#dpad', 'pointerdown', -40, 0);
    expect((await diag(page)).held).toBe('left');
    await expect(page.locator('#kLeft')).toHaveClass(/\bon\b/);
    await pointer(page, '#dpad', 'pointermove', 40, 4);
    expect((await diag(page)).held).toBe('right');
    await pointer(page, '#dpad', 'pointermove', 3, 2);   // dead zone in the middle: keeps the direction
    expect((await diag(page)).held).toBe('right');
    await pointer(page, '#dpad', 'pointerup', 3, 2);
    expect((await diag(page)).held).toBe('');
    await expect(page.locator('#dpad .on')).toHaveCount(0);
  });

  test('the screen colour changes the LCD pixels and is kept', async ({ page }) => {
    await page.goto('/retro-handheld/');
    await page.keyboard.press('x');
    expect(await lcdPixel(page, 0, 0)).toEqual([0xc8, 0xd4, 0x9a]);
    await openMenuAt(page, '#palettes');
    await page.click('#palettes [data-pal="amber"]');
    await expect(page.locator('#palettes [data-pal="amber"]')).toHaveAttribute('aria-pressed', 'true');
    await closeMenu(page);
    expect(await lcdPixel(page, 0, 0)).toEqual([0xff, 0xd7, 0x81]);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('retro-handheld.settings.v1')).palette)).toBe('amber');
  });

  test('the LCD is drawn in whole pixels and fits a small phone', async ({ page }) => {
    await page.goto('/retro-handheld/');
    const box = await page.locator('#lcd').boundingBox();
    expect(box.width).toBe(320);
    expect(box.height).toBe(288);
    const a = await page.locator('#kA').boundingBox(), start = await page.locator('#kStart').boundingBox();
    expect(a.y + a.height).toBeLessThanOrEqual(667);
    expect(start.y + start.height).toBeLessThanOrEqual(667);
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('texts in English', async ({ page }) => {
      await page.goto('/retro-handheld/');
      await page.keyboard.press('x');
      await expect(page.locator('#status')).toHaveText('Game list: Runner. A jump, ↓ duck. Choose with ↑ and ↓, A starts.');
      await expect(page.locator('#kUp')).toHaveAttribute('aria-label', 'Up');
      await expect(page.locator('#lcd')).toHaveAttribute('aria-label', 'Screen');
    });
  });
});
