// Bergauf-Rallye: the terrain (flat start, wall behind it, the same every time, steeper further on), the distance and
// normal to the ground; the physics against values computed here (springs carry the weight at rest, the engine's
// speed limit, braking and reversing, fuel running out, the helmet on the ground, coins and cans picked up once,
// bonuses for flips and long jumps); upgrades and prices; a careful driver gets far on every stage without a wheel
// sinking through the ground. In the page: the garage (buying, unlocking a stage, survives a reload), driving with the
// gas pedal and the keys, pause, stopping a run (coins credited, best distance), out of fuel, deleting all, English.
// Vehicles (off-roader, motorbike, monster truck): their own geometry and physics, each drives, brakes and crashes;
// in the page buying one, its own upgrades, driving it.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test, expect, openMenuAt, onDialog, switchLang } from './helpers.mjs';

const E = (() => { const c = {}; vm.runInNewContext(readFileSync('uphill-rally/engine.js', 'utf8'), { self: c, Math, Float64Array }); return c.RallyEngine; })();
const { DT, SEG, MASS, WHEEL_R, REST, ANCHORS, HEAD, HEAD_R, OUT_TIME, FLIP_BONUS, AIR_BONUS } = E;
const LS = 'uphill-rally.settings.v1';
const MAX = { engine: 5, suspension: 5, tires: 5, tank: 5 };
const run = (g, secs, gas = false, brake = false) => { const ev = []; for (let k = 0; k < Math.round(secs / DT); k++) ev.push(...E.step(g, gas, brake)); return ev; };
const slopeDeg = (st, x) => Math.atan2(E.height(st, x + SEG) - E.height(st, x), SEG) * 180 / Math.PI;
// A careful driver: gas, but off the gas (and brake) when the nose rises against the slope; in the air level the car
function drive(g, secs) {
  let minGap = Infinity;
  for (let k = 0; k < secs / DT && g.phase !== 'over'; k++) {
    let gas = true, brake = false;
    if (!g.grounded) { gas = g.a < -0.15; brake = g.a > 0.25; }
    else {
      const rel = g.a - Math.atan2(E.height(g.stage, g.x + 1) - E.height(g.stage, g.x - 1), 2);
      if (rel > 0.75) { gas = false; brake = true; } else if (rel > 0.45) gas = false;
    }
    E.step(g, gas, brake);
    for (const w of g.wheels) minGap = Math.min(minGap, w.y - E.height(g.stage, w.x));
  }
  return minGap;
}

test.describe('engine', () => {
  test('terrain: flat at the start, a steep wall behind it, the same every time, steeper further on', () => {
    for (let st = 0; st < E.STAGES.length; st++) {
      for (let x = -14; x <= 24; x += 0.25) expect(E.height(st, x), `stage ${st} x ${x}`).toBe(0);
      expect(E.height(st, -20)).toBeCloseTo(6 * 1.5, 9);
      expect(E.height(st, -30)).toBeCloseTo(16 * 1.5, 9);
      // Between the samples a straight line
      for (const i of [61, 300, 2001]) expect(E.height(st, (i + 0.5) * SEG)).toBeCloseTo((E.sample(st, i) + E.sample(st, i + 1)) / 2, 9);
      // The same again (also past the cache) and differing between stages
      for (const i of [100, 5000, 100000]) expect(E.sample(st, i)).toBe(E.sample(st, i));
      if (st) expect(E.height(st, 500)).not.toBeCloseTo(E.height(0, 500), 3);
      // Steeper further on: the steepest climb within 30–300 m is gentler than within 1000–3000 m
      const steep = (a, b) => { let m = 0; for (let x = a; x < b; x += SEG) m = Math.max(m, slopeDeg(st, x)); return m; };
      expect(steep(30, 300), `stage ${st}`).toBeLessThan(steep(1000, 3000));
      expect(steep(30, 100), `stage ${st}`).toBeLessThan(30);
    }
  });

  test('probe: distance and normal to the ground, negative below it', () => {
    let p = E.probe(0, 3, 1.5, 1);
    expect(p.d).toBeCloseTo(1.5, 9); expect(p.nx).toBeCloseTo(0, 9); expect(p.ny).toBeCloseTo(1, 9);
    p = E.probe(0, 3, -0.2, 1);
    expect(p.d).toBeCloseTo(-0.2, 9); expect(p.ny).toBeCloseTo(1, 9);
    // The wall behind the start rises by 1.5 per metre to the left: the normal points right and up
    const l = Math.hypot(1.5, 1);
    p = E.probe(0, -20, E.height(0, -20) + 1, 1.5);
    expect(p.d).toBeCloseTo(1 / l, 9);
    expect(p.nx).toBeCloseTo(1.5 / l, 9); expect(p.ny).toBeCloseTo(1 / l, 9);
  });

  test('at rest the springs carry the weight and the car stays put; fuel runs down with the time', () => {
    for (const [st, up] of [[0, {}], [3, MAX]]) {
      const g = E.createGame(st, up), spec = E.carSpec(up), c0 = MASS * E.STAGES[st].g / (2 * spec.k);
      expect(g.wheels.map(w => w.c)).toEqual([c0, c0]);
      expect(g.y).toBeCloseTo(WHEEL_R + REST - c0 - ANCHORS[0][1], 9);
      const y0 = g.y;
      expect(run(g, 2)).toEqual([]);
      expect(Math.abs(g.x)).toBeLessThan(1e-3);
      expect(Math.abs(g.y - y0)).toBeLessThan(1e-3);
      expect(Math.abs(g.a)).toBeLessThan(1e-4);
      expect(g.fuel).toBeCloseTo(1 - 2 / spec.fuel, 6);
      expect(g.phase).toBe('play');
    }
  });

  test('gas drives forward, never faster than the engine allows; a stronger engine is faster; brake stops, then reverses', () => {
    const g = E.createGame(0), spec = E.carSpec({});
    let vmax = 0;
    for (let k = 0; k < 2.5 / DT; k++) { E.step(g, true, false); vmax = Math.max(vmax, g.vx); }
    expect(g.x).toBeGreaterThan(8);
    expect(g.x).toBeLessThan(E.START_FLAT);
    expect(vmax).toBeLessThanOrEqual(spec.vmax);
    expect(Math.abs(g.a)).toBeLessThan(0.3);
    const strong = E.createGame(0, { engine: 5 });
    run(strong, 2.5, true);
    expect(strong.x).toBeGreaterThan(g.x + 1);
    // Brake: stops within a second (grip at most g), then drives backwards, not faster than the reverse limit
    const v0 = g.vx;
    let t = 0;
    while (g.vx > 0.3 && t < 3) { E.step(g, false, true); t += DT; }
    expect(t).toBeGreaterThan(v0 / (E.STAGES[0].g * E.STAGES[0].mu * spec.grip) * 0.8);
    expect(t).toBeLessThan(1.5);
    let vmin = 0;
    for (let k = 0; k < 3 / DT; k++) { E.step(g, false, true); vmin = Math.min(vmin, g.vx); }
    expect(g.vx).toBeLessThan(-1);
    expect(vmin).toBeGreaterThanOrEqual(-6.2);
  });

  test('full gas from the start with a full car lifts the nose but never flips it, on every stage', () => {
    for (let st = 0; st < E.STAGES.length; st++) {
      const g = E.createGame(st, MAX);
      let top = 0;
      for (let k = 0; k < 6 / DT; k++) { E.step(g, true, false); top = Math.max(top, g.a); }
      expect(g.phase, E.STAGES[st].id).toBe('play');
      expect(top, E.STAGES[st].id).toBeLessThan(0.6);
      expect(E.metres(g), E.STAGES[st].id).toBeGreaterThan(40);
    }
  });

  test('out of fuel: the engine stops, the car rolls out and the run ends; a can fills the tank', () => {
    const g = E.createGame(0);
    run(g, 1.5, true);
    g.fuel = 0.002;
    const ev = run(g, 0.2, true);
    expect(ev).toContain('empty');
    expect(g.phase).toBe('empty');
    const v = g.vx;
    run(g, 0.2, true);
    expect(g.vx).toBeLessThan(v);   // no more drive, it only slows down
    let t = 0;
    while (g.phase !== 'over' && t < 20) { E.step(g, true, false); t += DT; }
    expect(g).toMatchObject({ phase: 'over', reason: 'fuel' });
    expect(E.speed(g)).toBeLessThan(0.4);
    expect(E.step(g, true, false)).toEqual([]);
    // Cans: at 140 m, then gaps of 140, 160, 180, 200 m …
    expect(E.fuelCans(0, 0, 1000).map(c => c.x)).toEqual([140, 280, 440, 620, 820]);
    expect(E.fuelCans(0, 0, 20000).at(-1).x - E.fuelCans(0, 0, 20000).at(-2).x).toBe(420);
    const can = E.fuelCans(0, 0, 200)[0], h = E.createGame(0);
    h.fuel = 0.3; h.x = can.x; h.y = can.y + 0.3;
    expect(E.step(h, false, false)).toContain('fuel');
    expect(h.fuel).toBe(1);
    expect(h.taken.has(can.id)).toBe(true);
    h.fuel = 0.3; h.x = can.x; h.y = can.y + 0.3; h.vx = h.vy = h.w = 0;
    expect(E.step(h, false, false)).not.toContain('fuel');
  });

  test('coins: rows along the ground, worth more further on, away from the cans, taken once', () => {
    for (let st = 0; st < E.STAGES.length; st++) {
      const list = E.coins(st, 0, 3000), cans = E.fuelCans(st, 0, 3100);
      expect(new Set(list.map(c => c.id)).size).toBe(list.length);
      expect(list.length).toBeGreaterThan(200);
      const rows = new Map();
      for (const c of list) {
        expect(c.y).toBeCloseTo(E.height(st, c.x) + 1.1, 9);
        expect(c.value).toBe(c.x < 400 ? 5 : c.x < 1000 ? 10 : c.x < 2000 ? 20 : 40);
        expect(cans.every(f => Math.abs(f.x - c.x) > 12)).toBe(true);
        const r = c.id.split('.')[0]; rows.set(r, [...(rows.get(r) || []), c.x]);
      }
      for (const xs of rows.values()) {
        expect(xs.length).toBeGreaterThanOrEqual(5); expect(xs.length).toBeLessThanOrEqual(8);
        xs.forEach((x, k) => k && expect(x - xs[k - 1]).toBeCloseTo(1.3, 9));
      }
      // Asking for a part of the track gives the same coins
      expect(E.coins(st, 500, 900)).toEqual(list.filter(c => c.x >= 500 && c.x <= 900));
    }
    // The car on a coin takes it (and its neighbours within reach), each only once
    const c = E.coins(0, 0, 100)[0], g = E.createGame(0);
    g.x = c.x; g.y = c.y;
    expect(E.step(g, false, false)).toContain('coin');
    expect(g.taken.has(c.id)).toBe(true);
    expect(g.coins).toBe(g.taken.size * c.value);
    const got = g.coins;
    g.x = c.x; g.y = c.y; g.vx = g.vy = g.w = 0;
    expect(E.step(g, false, false)).not.toContain('coin');
    expect(g.coins).toBe(got);
  });

  test('the helmet on the ground: crash, then the run is over', () => {
    const g = E.createGame(0);
    g.a = Math.PI; g.x = 5; g.y = HEAD[1] + HEAD_R * 0.5;   // upside down, the helmet just in the ground
    expect(E.step(g, true, false)).toContain('crash');
    expect(g).toMatchObject({ phase: 'crashed', reason: 'crash' });
    const ev = run(g, OUT_TIME + 0.05, true);
    expect(ev.filter(e => e === 'over')).toHaveLength(1);
    expect(g.phase).toBe('over');
  });

  test('bonuses: a flip and a long jump when landing on the wheels; less for long jumps on the moon', () => {
    const g = E.createGame(0);
    Object.assign(g, { airT: 1.5, airRot: -2 * Math.PI - 0.3 });
    const ev = E.step(g, false, false);
    expect(ev).toEqual(expect.arrayContaining(['flip', 'air', 'land']));
    expect(g.flips).toBe(1);
    expect(g.bonus).toBe(FLIP_BONUS + Math.round(1.5 * AIR_BONUS));
    expect(E.total(g)).toBe(g.bonus);
    // 1.6 turns are no flip, a short hop no air bonus
    const h = E.createGame(0);
    Object.assign(h, { airT: 0.8, airRot: 1.6 * Math.PI });
    expect(E.step(h, false, false)).toEqual(['land']);
    expect(h.bonus).toBe(0);
    const m = E.createGame(3);
    Object.assign(m, { airT: 2, airRot: 0 });
    E.step(m, false, false);
    expect(m.bonus).toBe(Math.round(2 * AIR_BONUS * Math.sqrt(3.4 / 9.8)));
    // A real drop from 3 m: in the air, then landing without a bonus
    const d = E.createGame(0);
    d.y += 3;
    const evd = run(d, 1.5);
    expect(evd).toContain('land');
    expect(d.bonus).toBe(0);
    expect(d.phase).toBe('play');
  });

  test('upgrades: prices, levels 0–5, every level makes its value better', () => {
    expect([0, 1, 2, 3, 4, 5].map(E.price)).toEqual([150, 400, 900, 1800, 3200, null]);
    expect(E.carSpec({ engine: 9, tank: -2 })).toEqual(E.carSpec({ engine: 5 }));
    const better = { engine: ['torque', 'vmax'], suspension: ['k', 'damp', 'travel'], tires: ['grip'], tank: ['fuel'] };
    for (const [k, keys] of Object.entries(better)) for (let l = 0; l < 5; l++) {
      const a = E.carSpec({ [k]: l }), b = E.carSpec({ [k]: l + 1 });
      for (const v of keys) expect(b[v], `${k} ${l} ${v}`).toBeGreaterThan(a[v]);
      for (const v of Object.keys(a).filter(v => !keys.includes(v))) expect(b[v]).toBe(a[v]);
    }
    expect(E.STAGES.map(S => S.cost)).toEqual([0, 1000, 2500, 5000, 8000]);
  });

  test('a careful driver gets past 300 m on every stage with a full car, and on the meadow with the base car; no wheel sinks through', () => {
    const base = E.createGame(0);
    expect(drive(base, 60)).toBeGreaterThan(0);
    expect(E.metres(base)).toBeGreaterThan(300);
    for (let st = 0; st < E.STAGES.length; st++) {
      const g = E.createGame(st, MAX), gap = drive(g, 90);
      expect(E.metres(g), E.STAGES[st].id).toBeGreaterThan(300);
      expect(gap, E.STAGES[st].id).toBeGreaterThan(0);
    }
  });

  test('vehicles: the off-roader keeps its values; the motorbike is short, light and rear-driven, the truck big and heavy', () => {
    expect(E.VEHICLES.map(V => [V.id, V.cost])).toEqual([['jeep', 0], ['moto', 1500], ['truck', 3500]]);
    const [J, M, T] = E.VEHICLES;
    expect([J.mass, J.wheelR, J.rest, J.anchors, J.head, J.headR]).toEqual([MASS, WHEEL_R, REST, ANCHORS, HEAD, HEAD_R]);
    expect(E.carSpec({ engine: 2 })).toEqual(E.carSpec({ engine: 2 }, 0));
    const base = (V, v) => ({ wheelbase: V.anchors[1][0] - V.anchors[0][0], spec: E.carSpec({}, v) });
    const j = base(J, 0), m = base(M, 1), t = base(T, 2);
    expect(m.wheelbase).toBeLessThan(j.wheelbase); expect(t.wheelbase).toBeGreaterThan(j.wheelbase);
    expect(M.wheelR).toBeLessThan(J.wheelR); expect(T.wheelR).toBeGreaterThan(1.5 * J.wheelR);
    expect(M.mass).toBeLessThan(J.mass); expect(T.mass).toBeGreaterThan(2 * J.mass);
    expect(m.spec.vmax).toBeGreaterThan(j.spec.vmax); expect(t.spec.vmax).toBeLessThan(j.spec.vmax);
    expect(m.spec.fuel).toBeGreaterThan(j.spec.fuel); expect(t.spec.fuel).toBeLessThan(j.spec.fuel);
    expect(t.spec.travel).toBeGreaterThan(j.spec.travel); expect(t.spec.grip).toBeGreaterThan(j.spec.grip);
    expect(M.drive).toEqual([1, 0]);
    // Every level makes the values of every vehicle better
    for (let v = 0; v < E.VEHICLES.length; v++) for (const k of E.UPGRADES) {
      const a = E.carSpec({ [k]: 2 }, v), b = E.carSpec({ [k]: 3 }, v);
      expect(Object.keys(a).some(x => b[x] > a[x]), `${v} ${k}`).toBe(true);
      for (const x of Object.keys(a)) expect(b[x]).toBeGreaterThanOrEqual(a[x]);
    }
    // At rest each vehicle stands on its springs; the motorbike turns only the rear wheel
    for (let v = 0; v < E.VEHICLES.length; v++) {
      const g = E.createGame(0, {}, v), V = E.VEHICLES[v], c0 = V.mass * 9.8 / (2 * g.spec.k), y0 = g.y;
      expect(g.car).toBe(V);
      expect(g.y).toBeCloseTo(V.wheelR + V.rest - c0 - V.anchors[0][1], 9);
      expect(run(g, 2)).toEqual([]);
      expect(Math.abs(g.y - y0)).toBeLessThan(1e-3);
      expect(Math.abs(g.a)).toBeLessThan(1e-4);
    }
    // In the air (nothing rolls the wheels along): gas spins only the motorbike's rear wheel, both of the off-roader's
    for (const [v, front] of [[1, false], [0, true]]) {
      const g = E.createGame(0, {}, v);
      g.y += 3;
      run(g, 0.1, true);
      expect(g.wheels[0].spin).toBeLessThan(-1);
      if (front) expect(g.wheels[1].spin).toBeCloseTo(g.wheels[0].spin, 9); else expect(g.wheels[1].spin).toBe(0);
    }
  });

  test('every vehicle: full gas from the start never flips it, brake stops and reverses, upside down is a crash', () => {
    for (let v = 1; v < E.VEHICLES.length; v++) {
      const V = E.VEHICLES[v];
      for (let st = 0; st < E.STAGES.length; st++) {
        const g = E.createGame(st, {}, v);
        let top = 0, vmax = 0;
        for (let k = 0; k < 6 / DT; k++) { E.step(g, true, false); top = Math.max(top, g.a); vmax = Math.max(vmax, g.vx); }
        expect(g.phase, `${V.id} ${E.STAGES[st].id}`).toBe('play');
        expect(top, `${V.id} ${E.STAGES[st].id}`).toBeLessThan(0.6);
        expect(vmax).toBeLessThanOrEqual(g.spec.vmax);
        expect(E.metres(g)).toBeGreaterThan(25);
      }
      const g = E.createGame(0, {}, v);
      run(g, 2.5, true);
      let t = 0;
      while (g.vx > 0.3 && t < 3) { E.step(g, false, true); t += DT; }
      expect(t, V.id).toBeLessThan(1.6);
      let vmin = 0;
      for (let k = 0; k < 3 / DT; k++) { E.step(g, false, true); vmin = Math.min(vmin, g.vx); }
      expect(g.vx, V.id).toBeLessThan(-1);
      expect(vmin).toBeGreaterThanOrEqual(-V.vrev - 0.2);
      // Lying on its back on the flat: the helmet touches the ground
      const u = E.createGame(0, {}, v);
      u.a = Math.PI; u.x = 5; u.y = Math.max(...V.hull.map(p => p[1])) + 0.05;
      expect(run(u, 0.5), V.id).toContain('crash');
    }
  });

  test('a careful driver gets past 300 m on the meadow with every base vehicle and on every stage with a full one', () => {
    for (let v = 1; v < E.VEHICLES.length; v++) {
      const id = E.VEHICLES[v].id, base = E.createGame(0, {}, v);
      expect(drive(base, 60), id).toBeGreaterThan(0);
      expect(E.metres(base), id).toBeGreaterThan(300);
      for (let st = 0; st < E.STAGES.length; st++) {
        const g = E.createGame(st, MAX, v), gap = drive(g, 90);
        expect(E.metres(g), `${id} ${E.STAGES[st].id}`).toBeGreaterThan(300);
        expect(gap, `${id} ${E.STAGES[st].id}`).toBeGreaterThan(0);
      }
    }
  });
});

/* ---------- Page ---------- */
const diag = async page => {
  const txt = await page.evaluate(() => Tools.diag.text());
  const get = k => { const m = txt.match(new RegExp(`^${k}: (.*)$`, 'm')); if (!m) return undefined; try { return JSON.parse(m[1]); } catch { return m[1]; } };
  return Object.fromEntries(['phase', 'game', 'reason', 'stage', 'coins', 'run', 'm', 'fuel', 'pos', 'input', 'source', 'v'].map(k => [k, get(k)]));
};
const press = (page, sel, type) => page.evaluate(([sel, type]) => {
  const el = document.querySelector(sel), r = el.getBoundingClientRect();
  el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true,
    clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0, buttons: type === 'pointerdown' ? 1 : 0 }));
}, [sel, type]);
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), LS);

test.describe('page', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.setViewportSize({ width: 375, height: 740 });
  });
  const seed = (page, s) => page.addInitScript(s => { if (!localStorage.getItem('uphill-rally.settings.v1')) localStorage.setItem('uphill-rally.settings.v1', JSON.stringify(s)); }, s);

  test('phone: garage, pause and results fit without scrolling', async ({ page }) => {
    await page.goto('/uphill-rally/');
    const fits = async () => {
      expect(await page.locator('#panel').evaluate(el =>
        [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])).toEqual([0, 0]);
      await expect(page.locator('#panel')).toBeInViewport({ ratio: 1 });
    };
    for (const [width, height] of [[375, 667], [390, 844], [320, 568], [844, 375], [667, 320]]) {
      await page.setViewportSize({ width, height });
      await fits();
      await page.click('#btnNext');
      await fits();
      await page.click('#btnCarNext');
      await fits();
      await page.click('#btnCarPrev');
      await page.click('#btnPrev');
    }
    await page.click('#btnGo');
    await page.click('#btnPause');
    await fits();
    await page.click('#btnSecond');
    await fits();
  });

  test('garage: buying an upgrade, unlocking a stage; it survives a reload', async ({ page }) => {
    await seed(page, { coins: 1200, sound: false });
    await page.goto('/uphill-rally/');
    await expect(page.locator('#wallet')).toHaveText('1.200');
    await expect(page.locator('#stageName')).toHaveText('Hügelwiese (1/5)');
    await expect(page.locator('#stageBest')).toHaveText('Noch keine Bestweite.');
    await expect(page.locator('#btnPrev')).toBeDisabled();
    const engine = page.locator('#ups button[data-up="engine"]');
    await expect(engine).toHaveText('150');
    await expect(engine).toHaveAttribute('aria-label', 'Motor: Kaufen für 150 Münzen');
    await engine.click();
    await expect(page.locator('#toast')).toHaveText('Motor: Stufe 1');
    await expect(page.locator('#wallet')).toHaveText('1.050');
    await expect(page.locator('#ups li').first()).toContainText('Stufe 1/5');
    await expect(engine).toHaveText('400');
    // The next stage is locked: unlock it with coins (asks first), then nothing is left for upgrades
    await page.click('#btnNext');
    await expect(page.locator('#stageName')).toHaveText('Dünen (2/5)');
    await expect(page.locator('#stageBest')).toHaveText('Gesperrt');
    await expect(page.locator('#btnGo')).toBeDisabled();
    await expect(page.locator('#unlockLabel')).toHaveText('Freischalten für 1.000 Münzen');
    await onDialog(page, d => d.dismiss(), { once: true });
    await page.click('#btnUnlock');
    await expect(page.locator('#wallet')).toHaveText('1.050');
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnUnlock');
    await expect(page.locator('#toast')).toHaveText('„Dünen“ freigeschaltet');
    await expect(page.locator('#wallet')).toHaveText('50');
    await expect(page.locator('#stageLock')).toBeHidden();
    await expect(page.locator('#btnGo')).toBeEnabled();
    await expect(engine).toBeDisabled();
    await expect(page.locator('#ups li').first()).toContainText('Noch 350 Münzen');
    await page.click('#btnNext');
    await expect(page.locator('#unlockLabel')).toHaveText('Freischalten für 2.500 Münzen');
    await expect(page.locator('#btnUnlock')).toBeDisabled();
    await expect(page.locator('#unlockWhy')).toHaveText('Dir fehlen noch 2.450 Münzen.');
    await page.click('#btnPrev');
    expect(await stored(page)).toMatchObject({ coins: 50, stage: 1, unlocked: [0, 1], up: { engine: 1, suspension: 0, tires: 0, tank: 0 } });
    await page.reload();
    await expect(page.locator('#stageName')).toHaveText('Dünen (2/5)');
    await expect(page.locator('#wallet')).toHaveText('50');
    await expect(page.locator('#btnGo')).toBeEnabled();
  });

  test('garage: browsing and buying a vehicle, its own upgrades, driving it; it survives a reload', async ({ page }) => {
    await seed(page, { coins: 2000, sound: false, fullscreen: false, up: { engine: 3 } });
    await page.goto('/uphill-rally/');
    await expect(page.locator('#carName')).toHaveText('Geländewagen (1/3)');
    await expect(page.locator('#btnCarPrev')).toBeDisabled();
    await expect(page.locator('#carLock')).toBeHidden();
    await expect(page.locator('#ups li').first()).toContainText('Stufe 3/5');
    // The motorbike is not bought yet: no upgrades, no driving
    await page.click('#btnCarNext');
    await expect(page.locator('#carName')).toHaveText('Motorrad (2/3)');
    await expect(page.locator('#carPreview')).toHaveAttribute('aria-label', 'Motorrad in der Garage');
    await expect(page.locator('#buyCarLabel')).toHaveText('Kaufen für 1.500 Münzen');
    await expect(page.locator('#btnGo')).toBeDisabled();
    await expect(page.locator('#goWhy')).toHaveText('Dieses Fahrzeug gehört dir noch nicht.');
    await expect(page.locator('#ups')).toHaveText('Verbesserungen gibt es, sobald du das Fahrzeug gekauft hast.');
    await expect(page.locator('#ups button')).toHaveCount(0);
    await page.click('#btnCarNext');
    await expect(page.locator('#carName')).toHaveText('Monstertruck (3/3)');
    await expect(page.locator('#btnBuyCar')).toBeDisabled();
    await expect(page.locator('#buyCarWhy')).toHaveText('Dir fehlen noch 1.500 Münzen.');
    await page.click('#btnCarPrev');
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnBuyCar');
    await expect(page.locator('#toast')).toHaveText('„Motorrad“ gekauft');
    await expect(page.locator('#wallet')).toHaveText('500');
    await expect(page.locator('#carLock')).toBeHidden();
    await expect(page.locator('#btnGo')).toBeEnabled();
    await expect(page.locator('#goWhy')).toHaveText('');
    // Its own upgrades, starting at 0; the off-roader keeps its own
    await expect(page.locator('#ups li').first()).toContainText('Stufe 0/5');
    await page.click('#ups button[data-up="engine"]');
    await expect(page.locator('#ups li').first()).toContainText('Stufe 1/5');
    expect(await stored(page)).toMatchObject({ coins: 350, vehicle: 1, owned: [0, 1], up: { engine: 3 }, ups: { moto: { engine: 1, tank: 0 }, truck: { engine: 0 } } });
    await page.reload();
    await expect(page.locator('#carName')).toHaveText('Motorrad (2/3)');
    await page.click('#btnGo');
    await press(page, '#pedGas', 'pointerdown');
    await page.clock.runFor(3000);
    const txt = await page.evaluate(() => Tools.diag.text());
    expect(txt).toMatch(/^vehicle: moto$/m);
    expect((await diag(page)).m).toBeGreaterThan(10);
    await press(page, '#pedGas', 'pointerup');
  });

  test('driving: the gas pedal moves the car, pause stops the time, stopping credits the coins and the best distance', async ({ page }) => {
    await seed(page, { coins: 10, sound: false, fullscreen: false, best: { 0: 5 } });
    await page.goto('/uphill-rally/');
    await page.clock.pauseAt(60000);   // otherwise the car drives on in real time between reading the state and comparing
    await expect(page.locator('#stageBest')).toHaveText('Bestweite: 5 m');
    await expect(page.locator('#pedals')).toBeHidden();
    await page.click('#btnGo');
    await expect(page.locator('#panel')).toBeHidden();
    await expect(page.locator('body')).toHaveClass(/playing/);
    await expect(page.locator('#pedals')).toBeVisible();
    await expect(page.locator('#status')).toHaveText('Hügelwiese. Gas rechts, Bremse links.');
    await press(page, '#pedGas', 'pointerdown');
    await expect(page.locator('#pedGas')).toHaveAttribute('aria-pressed', 'true');
    await page.clock.runFor(4000);
    let d = await diag(page);
    expect(d).toMatchObject({ phase: 'play', game: 'play', input: [true, false], source: 'pedal' });
    expect(d.m).toBeGreaterThan(15);
    await expect(page.locator('#hudDist')).toHaveText(`${d.m} m`);
    await press(page, '#pedGas', 'pointerup');
    await page.clock.runFor(100);
    expect((await diag(page)).source).toBe('-');
    // Brake: slows down
    const v0 = (await diag(page)).v;
    await press(page, '#pedBrake', 'pointerdown');
    await page.clock.runFor(500);
    expect((await diag(page))).toMatchObject({ input: [false, true] });
    expect((await diag(page)).v).toBeLessThan(v0);
    await press(page, '#pedBrake', 'pointerup');
    // Pause: nothing moves, the header is back
    await page.click('#btnPause');
    await expect(page.locator('#panelTitle')).toHaveText('Pause');
    await expect(page.locator('body')).not.toHaveClass(/playing/);
    d = await diag(page);
    await page.clock.runFor(2000);
    expect((await diag(page)).pos).toEqual(d.pos);
    await expect(page.locator('#mainLabel')).toHaveText('Weiterfahren');
    await expect(page.locator('#secondLabel')).toHaveText('Aufhören');
    // Stop: the run ends, its coins go into the purse
    await page.click('#btnSecond');
    await expect(page.locator('#panelTitle')).toHaveText('Fahrt beendet');
    await expect(page.locator('#runDist')).toHaveText(`${d.m} m`);
    await expect(page.locator('#runRecord')).toHaveText('Neue Bestweite!');
    const total = d.run[0] + d.run[1];
    await expect(page.locator('#runResult')).toContainText(`Zusammen: ${total} Münzen`);
    expect(await stored(page)).toMatchObject({ coins: 10 + total, best: { 0: d.m } });
    await page.click('#btnSecond');
    await expect(page.locator('#wallet')).toHaveText(String(10 + total));
    await expect(page.locator('#stageBest')).toHaveText(`Bestweite: ${d.m} m`);
  });

  test('keys drive too; standing until the tank is empty ends the run; leaving the app mid-run credits the coins', async ({ page }) => {
    await seed(page, { sound: false, fullscreen: false });
    await page.goto('/uphill-rally/');
    await page.click('#btnGo');
    await page.keyboard.down('ArrowRight');
    await page.clock.runFor(1500);
    expect(await diag(page)).toMatchObject({ source: 'keys', input: [true, false] });
    await page.keyboard.up('ArrowRight');
    const v0 = (await diag(page)).v;
    await page.keyboard.down('ArrowLeft');
    await page.clock.runFor(500);
    expect(await diag(page)).toMatchObject({ source: 'keys', input: [false, true] });
    expect((await diag(page)).v).toBeLessThan(v0);
    await page.keyboard.up('ArrowLeft');
    // Standing still: 32 s of fuel, then 1.6 s without moving
    await page.clock.runFor(30000);
    expect((await diag(page)).v).toBeLessThan(0.05);
    await expect(page.locator('#fuelMeter')).toHaveClass(/err/);
    await page.clock.runFor(3000);
    await expect(page.locator('#panelTitle')).toHaveText('Kein Sprit mehr');
    expect(await diag(page)).toMatchObject({ phase: 'over', reason: 'fuel' });
    await expect(page.locator('#status')).toHaveText('Kein Sprit mehr.');
    await expect(page.locator('#mainLabel')).toHaveText('Nochmal');
    // Again, then the page is closed in the middle of the run
    await page.click('#btnMain');
    await page.keyboard.down('KeyD');
    await page.clock.runFor(3000);
    await page.keyboard.up('KeyD');
    const d = await diag(page), before = (await stored(page)).coins;
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
    expect((await stored(page)).coins).toBe(before + d.run[0] + d.run[1]);
  });

  test('deleting everything asks first', async ({ page }) => {
    await seed(page, { coins: 900, sound: false, up: { engine: 3, tank: 2 }, unlocked: [0, 1, 2], best: { 0: 812, 2: 77 }, stage: 2 });
    await page.goto('/uphill-rally/');
    await expect(page.locator('#stageName')).toHaveText('Schneepass (3/5)');
    await expect(page.locator('#stageBest')).toHaveText('Bestweite: 77 m');
    await onDialog(page, d => d.dismiss(), { once: true });
    await openMenuAt(page, '#btnClear');
    await page.click('#btnClear');
    expect((await stored(page)).coins).toBe(900);
    await onDialog(page, d => d.accept(), { once: true });
    await page.click('#btnClear');
    await expect(page.locator('#toast')).toHaveText('Gelöscht');
    await expect(page.locator('#stageName')).toHaveText('Hügelwiese (1/5)');
    await expect(page.locator('#wallet')).toHaveText('0');
    expect(await stored(page)).toMatchObject({ coins: 0, stage: 0, unlocked: [0], best: {}, up: { engine: 0, suspension: 0, tires: 0, tank: 0 } });
  });

  test('English', async ({ page }) => {
    await seed(page, { coins: 1234, sound: false, unlocked: [0, 3], stage: 3, best: { 3: 456 } });
    await page.goto('/uphill-rally/');
    await switchLang(page, 'en');
    await expect(page.locator('#wallet')).toHaveText('1,234');
    await expect(page.locator('#stageName')).toHaveText('Moon Craters (4/5)');
    await expect(page.locator('#stageDesc')).toHaveText('Low gravity – long jumps, flips.');
    await expect(page.locator('#stageBest')).toHaveText('Best distance: 456 m');
    await expect(page.locator('#btnGo')).toHaveText('Drive');
    await expect(page.locator('#ups li').nth(3)).toContainText('Tank');
    await expect(page.locator('#ups li').nth(2)).toContainText('Level 0/5 · More grip');
    await expect(page.locator('#pedGas')).toHaveText('Gas');
    await expect(page.locator('#pedBrake')).toHaveText('Brake');
  });
});
