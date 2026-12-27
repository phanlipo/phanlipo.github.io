/* Affentour – the three bosses, without DOM. See README.md. A boss waits asleep until the monkey is well inside the
   arena. While it is "open" (dizzy, tired, out of its hole) it is harmless and can be jumped on; otherwise it hurts.
   Everything follows from the clock and the monkey's place, so the search in the tests can beat it. */
(function (root) {
  'use strict';
  const G = 12;
  const KINDS = {
    king: { hp: 3, r: 0.9, y: 0.9 },     // giant hedgehog: rolls through the arena, is dizzy at the wall
    queen: { hp: 3, r: 0.85, y: 5.2 },   // bee queen: drops honey, dives, is tired on the ground
    mole: { hp: 4, r: 0.8, y: -1.2 }     // mole: comes out of one of three mounds and throws stones
  };
  const HOLES = [0.2, 0.5, 0.8];
  const create = a => ({ type: a.type, hp: KINDS[a.type].hp, max: KINDS[a.type].hp, x: a.type === 'mole' ? a.x0 + (a.x1 - a.x0) * 0.8 : a.x1 - 3, y: KINDS[a.type].y, dir: -1, mode: 'sleep', t: 0, n: 0 });
  const isOpen = b => b.mode === 'open';
  const danger = b => !['open', 'hide', 'warn', 'sleep', 'down'].includes(b.mode);
  const set = (b, mode) => { b.mode = mode; b.t = 0; };

  function move(b, a, g, dt, ev) {
    const k = KINDS[b.type], rage = b.max - b.hp;
    b.t += dt;
    if (b.mode === 'down') return;
    if (b.mode === 'sleep') { if (g.x > a.x0 + 3.5) { set(b, b.type === 'mole' ? 'hide' : b.type === 'queen' ? 'fly' : 'aim'); ev.push({ type: 'boss' }); } return; }
    if (b.type === 'king') {
      if (b.mode === 'aim') { b.dir = g.x < b.x ? -1 : 1; if (b.t > 0.9) set(b, 'roll'); }
      else if (b.mode === 'roll') {
        b.x += b.dir * (7 + rage * 1.2) * dt;
        const end = b.dir < 0 ? a.x0 + k.r : a.x1 - k.r;
        if ((b.x - end) * b.dir >= 0) { b.x = end; set(b, 'open'); ev.push({ type: 'thud' }); }
      } else if (b.t > 2.4) set(b, 'aim');
    } else if (b.type === 'queen') {
      if (b.mode === 'fly') {
        const d = g.x - b.x, v = (3.4 + rage * 0.6) * dt;
        b.x = Math.max(a.x0 + 1, Math.min(a.x1 - 1, b.x + Math.max(-v, Math.min(v, d)))); b.dir = d < 0 ? -1 : 1;
        b.y += (k.y - b.y) * Math.min(1, dt * 4);
        if (Math.floor(b.t / 0.9) > b.n) { b.n++; g.shots.push({ kind: 'honey', x: b.x, y: b.y - 0.7, vx: 0, vy: 0 }); ev.push({ type: 'throw' }); }
        if (b.t > 3.4) { b.n = 0; set(b, 'aim'); }
      } else if (b.mode === 'aim') { if (b.t > 0.55) set(b, 'dive'); }
      else if (b.mode === 'dive') { b.y -= 11 * dt; if (b.y <= k.r) { b.y = k.r; set(b, 'open'); ev.push({ type: 'thud' }); } }
      else if (b.t > 2.4) set(b, 'fly');
    } else {
      if (b.mode === 'hide') {
        b.y = Math.max(k.y, b.y - 6 * dt);
        if (b.t > 0.7) { b.n++; const at = (b.n * 2 + (b.n >> 2)) % 3; b.x = a.x0 + (a.x1 - a.x0) * HOLES[at]; set(b, 'warn'); }
      } else if (b.mode === 'warn') { if (b.t > 0.8) set(b, 'open'); }
      else {
        const before = b.t - dt; b.y = Math.min(0.7, b.y + 8 * dt); b.dir = g.x < b.x ? -1 : 1;
        for (const at of [0.55, 1.35]) if (before < at && b.t >= at) {
          for (const s of b.hp <= 2 ? [b.dir, -b.dir] : [b.dir]) g.shots.push({ kind: 'stone', x: b.x + s * 0.7, y: b.y + 0.5, vx: s * (at < 1 ? 5 : 3.5), vy: 6 });
          ev.push({ type: 'throw' });
        }
        if (b.t > 2.6) set(b, 'hide');
      }
    }
  }
  function shots(g, dt) {
    const left = [];
    for (const s of g.shots) { const q = { ...s, vy: s.vy - (s.kind === 'honey' ? 9 : G) * dt }; q.x += q.vx * dt; q.y += q.vy * dt; if (q.y > 0.1) left.push(q); }
    g.shots = left;
  }
  // The monkey jumped on it: true when that was the last time
  function hit(b) { b.hp--; if (b.hp <= 0) { set(b, 'down'); return true; } b.n = b.type === 'mole' ? b.n : 0; set(b, b.type === 'mole' ? 'hide' : b.type === 'queen' ? 'fly' : 'aim'); return false; }
  root.MonkeyBosses = { KINDS, HOLES, create, move, shots, hit, isOpen, danger };
})(typeof self !== 'undefined' ? self : globalThis);
