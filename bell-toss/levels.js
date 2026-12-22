/* Glockenwurf – the levels (window.BellLevels), all made for this game. Positions in metres: x = middle, y = lower edge.
   rocks: fixed [x, y, w, h]; blocks: loose [material, x, y, w, h]; bells: loose [x, y] or hanging on a rope [x, y, 'hang'].
   par = balls for three stars. tests/bell-toss.spec.mjs plays a stored solution of every level within par:
   after changing a level, find new ones with  node scripts/bell-solve.mjs  */
(function (root) {
  'use strict';
  const T = 0.36;   // thickness of posts and beams
  // Two posts with a beam on top; the next storey stands at y + h + T
  const gate = (m, x, y, w, h, beam = m) => [[m, x - w / 2 + T / 2, y, T, h], [m, x + w / 2 - T / 2, y, T, h], [beam, x, y + h, w, T]];
  const pile = (m, x, y, n, w = 0.8, h = 0.6) => Array.from({ length: n }, (_, i) => [m, x, y + i * h, w, h]);

  const levels = [
    { balls: ['clay', 'clay', 'clay'], blocks: gate('wood', 12, 0, 2, 1.6), bells: [[12, 1.96]] },
    { balls: ['clay', 'clay', 'clay'], blocks: [...gate('wood', 13, 0, 2.2, 1.4), ...gate('wood', 13, 1.76, 1.8, 1.2)], bells: [[13, 1.76], [13, 3.32]] },
    { balls: ['clay', 'clay', 'clay'], rocks: [[9, 0, 1, 3.6]], blocks: pile('wood', 14, 0, 2, 1.2), bells: [[14, 1.2], [11.5, 0]] },
    { balls: ['clay', 'clay', 'clay'], blocks: [...gate('glass', 11, 0, 1.8, 1.5), ...gate('glass', 15, 0, 1.8, 2.2)], bells: [[11, 0], [15, 0], [15, 2.56]] },
    { balls: ['trio', 'trio', 'clay'], blocks: gate('wood', 16, 0, 2, 1.2), bells: [[11, 3.2, 'hang'], [11.6, 5, 'hang'], [16, 1.56]] },
    { balls: ['iron', 'iron', 'clay'], blocks: [...pile('stone', 11, 0, 4), ...gate('wood', 13.5, 0, 2.4, 1.6)], bells: [[13.5, 0], [13.5, 1.96]] },
    { balls: ['rubber', 'rubber', 'rubber'], rocks: [[15.5, 0, 1, 5], [11.5, 2.6, 2.4, 0.4]], bells: [[11.5, 0], [13.6, 3.6, 'hang']] },
    { balls: ['clay', 'iron', 'clay', 'clay'], rocks: [[10.5, 0, 1.6, 1], [16, 0, 1.6, 2]], blocks: [['wood', 13.4, 2, 4.4, T], ...pile('wood', 11, 1, 1, 0.8, 1), ...pile('wood', 16.2, 2, 2, 0.6)], bells: [[13, 2.36], [13, 0], [16.2, 3.2]] },
    { balls: ['clay', 'trio', 'iron'], rocks: [[13, 0, 3, 2.4]], blocks: [...gate('stone', 13, 2.4, 2.2, 1.2, 'wood'), ...gate('glass', 13, 3.96, 1.6, 1.2)], bells: [[13, 2.4], [13, 3.96]] },
    { balls: ['iron', 'clay', 'clay', 'clay'], blocks: [...gate('wood', 10, 0, 1.8, 2), ...gate('wood', 12.6, 0, 1.8, 2.6), ...gate('wood', 15.2, 0, 1.8, 3.2)], bells: [[10, 2.36], [12.6, 2.96], [15.2, 3.56]] },
    { balls: ['rubber', 'clay', 'trio', 'clay'], rocks: [[8.5, 0, 0.8, 2.6], [17.5, 0, 1, 6]], blocks: gate('glass', 13, 0, 2.2, 1.6), bells: [[13, 0], [10, 0], [16.2, 4.2, 'hang']] },
    { balls: ['iron', 'trio', 'clay', 'clay'], blocks: [...gate('stone', 12, 0, 2.4, 1.4), ...gate('wood', 12, 1.76, 2, 1.3), ...gate('glass', 12, 3.42, 1.6, 1.1), ['wood', 15.5, 0, 0.8, 2.4]], bells: [[12, 1.76], [12, 3.42], [15.5, 2.4]] },
    { balls: ['trio', 'rubber', 'clay', 'clay'], rocks: [[10, 0, 1, 1.6], [13, 0, 1, 2.8], [16, 0, 1, 4]], bells: [[10, 1.6], [13, 2.8], [16, 4], [14.5, 0]] },
    { balls: ['iron', 'iron', 'trio', 'clay'], rocks: [[14, 2.4, 4.4, 0.4]], blocks: [...pile('stone', 11, 0, 3), ...gate('wood', 14.2, 0, 2, 1.4), ...gate('glass', 13, 2.8, 1.8, 1.2), ...gate('wood', 15.2, 2.8, 1.6, 1.2)], bells: [[14.2, 0], [13, 2.8], [15.2, 4.36]] },
    { balls: ['clay', 'iron', 'trio', 'rubber', 'clay'], rocks: [[17.8, 0, 0.8, 4.5]], blocks: [...gate('wood', 10, 0, 1.8, 1.4), ...gate('stone', 13.6, 0, 3, 1.8, 'wood'), ...gate('wood', 13, 2.16, 1.8, 1.2), ...gate('glass', 13, 3.72, 1.4, 1)], bells: [[10, 0], [13.6, 0], [13, 2.16], [13, 5.08], [16.4, 0]] },
  ];
  const PAR = [1, 1, 2, 2, 2, 1, 2, 2, 2, 1, 2, 1, 2, 2, 3];
  levels.forEach((l, i) => { l.par = PAR[i]; });
  root.BellLevels = levels;
})(typeof window !== 'undefined' ? window : self);
