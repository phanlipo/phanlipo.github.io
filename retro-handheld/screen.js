/* Retro-Handheld – the LCD: a 160 × 144 buffer of four shades (0 = lightest … 3 = darkest) with drawing
   helpers and an own 5 × 7 pixel font. No DOM: the page copies the buffer into a canvas with the chosen
   palette, the tests read it directly. window.RetroScreen. See README.md. */
(function (root) {
  'use strict';
  const W = 160, H = 144;

  // 5 × 7 glyphs, rows top to bottom, '#' = set. Own design; lower case is drawn as upper case.
  const G = {
    A: '.###. #...# #...# ##### #...# #...# #...#', B: '####. #...# #...# ####. #...# #...# ####.',
    C: '.###. #...# #.... #.... #.... #...# .###.', D: '####. #...# #...# #...# #...# #...# ####.',
    E: '##### #.... #.... ####. #.... #.... #####', F: '##### #.... #.... ####. #.... #.... #....',
    G: '.###. #...# #.... #.### #...# #...# .####', H: '#...# #...# #...# ##### #...# #...# #...#',
    I: '.###. ..#.. ..#.. ..#.. ..#.. ..#.. .###.', J: '..### ...#. ...#. ...#. ...#. #..#. .##..',
    K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#', L: '#.... #.... #.... #.... #.... #.... #####',
    M: '#...# ##.## #.#.# #.#.# #...# #...# #...#', N: '#...# #...# ##..# #.#.# #..## #...# #...#',
    O: '.###. #...# #...# #...# #...# #...# .###.', P: '####. #...# #...# ####. #.... #.... #....',
    Q: '.###. #...# #...# #...# #.#.# #..#. .##.#', R: '####. #...# #...# ####. #.#.. #..#. #...#',
    S: '.#### #.... #.... .###. ....# ....# ####.', T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
    U: '#...# #...# #...# #...# #...# #...# .###.', V: '#...# #...# #...# #...# #...# .#.#. ..#..',
    W: '#...# #...# #...# #.#.# #.#.# #.#.# .#.#.', X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
    Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..', Z: '##### ....# ...#. ..#.. .#... #.... #####',
    'Ä': '.#.#. ..... .###. #...# ##### #...# #...#', 'Ö': '.#.#. ..... .###. #...# #...# #...# .###.',
    'Ü': '.#.#. ..... #...# #...# #...# #...# .###.',
    0: '.###. #...# #..## #.#.# ##..# #...# .###.', 1: '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.',
    2: '.###. #...# ....# ...#. ..#.. .#... #####', 3: '##### ...#. ..#.. ...#. ....# #...# .###.',
    4: '...#. ..##. .#.#. #..#. ##### ...#. ...#.', 5: '##### #.... ####. ....# ....# #...# .###.',
    6: '..##. .#... #.... ####. #...# #...# .###.', 7: '##### ....# ...#. ..#.. .#... .#... .#...',
    8: '.###. #...# #...# .###. #...# #...# .###.', 9: '.###. #...# #...# .#### ....# ...#. .##..',
    ' ': '..... ..... ..... ..... ..... ..... .....', '!': '..#.. ..#.. ..#.. ..#.. ..#.. ..... ..#..',
    '?': '.###. #...# ....# ...#. ..#.. ..... ..#..', '.': '..... ..... ..... ..... ..... .##.. .##..',
    ',': '..... ..... ..... ..... .##.. ..#.. .#...', ':': '..... .##.. .##.. ..... .##.. .##.. .....',
    '-': '..... ..... ..... ##### ..... ..... .....', '+': '..... ..#.. ..#.. ##### ..#.. ..#.. .....',
    '/': '....# ....# ...#. ..#.. .#... #.... #....', '(': '...#. ..#.. .#... .#... .#... ..#.. ...#.',
    ')': '.#... ..#.. ...#. ...#. ...#. ..#.. .#...', "'": '..#.. ..#.. .#... ..... ..... ..... .....',
    '>': '.#... ..#.. ...#. ....# ...#. ..#.. .#...', '<': '...#. ..#.. .#... #.... .#... ..#.. ...#.',
    '=': '..... ..... ##### ..... ##### ..... .....',
    '↑': '..#.. .###. #.#.# ..#.. ..#.. ..#.. .....', '↓': '..... ..#.. ..#.. ..#.. #.#.# .###. ..#..',
    '←': '..... ..#.. .#... ##### .#... ..#.. .....', '→': '..... ..#.. ...#. ##### ...#. ..#.. .....',
  };
  const ALIAS = { '’': "'", '‘': "'", '–': '-', '—': '-', '×': 'X' };
  const FONT = {};
  for (const [ch, rows] of Object.entries(G)) FONT[ch] = rows.split(' ').map(r => [...r].map(c => c === '#'));
  const ADV = 6, LINE = 8;
  const norm = s => [...String(s).toUpperCase()].map(c => ALIAS[c] || c).map(c => (FONT[c] ? c : '?'));
  const textWidth = s => { const n = norm(s).length; return n ? n * ADV - 1 : 0; };

  function create() {
    const buf = new Uint8Array(W * H);
    const px = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = c; };
    const rect = (x, y, w, h, c) => {
      const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y));
      const x1 = Math.min(W, Math.round(x) + Math.round(w)), y1 = Math.min(H, Math.round(y) + Math.round(h));
      for (let yy = y0; yy < y1; yy++) buf.fill(c, yy * W + x0, yy * W + Math.max(x0, x1));
    };
    const frame = (x, y, w, h, c) => { rect(x, y, w, 1, c); rect(x, y + h - 1, w, 1, c); rect(x, y, 1, h, c); rect(x + w - 1, y, 1, h, c); };
    // Sprite: rows of '0'–'3' (shade) and '.' (transparent); flip mirrors it left–right
    const sprite = (rows, x, y, flip = false) => {
      x = Math.round(x); y = Math.round(y);
      for (let r = 0; r < rows.length; r++) {
        const row = rows[r], n = row.length;
        for (let i = 0; i < n; i++) {
          const ch = row[flip ? n - 1 - i : i];
          if (ch !== '.') px(x + i, y + r, ch.charCodeAt(0) - 48);
        }
      }
    };
    // Text in upper case; align 'left' | 'center' | 'right' (x is the left edge, the middle or the right edge);
    // scale 2 draws every font pixel as 2 × 2
    const text = (s, x, y, c = 3, align = 'left', scale = 1) => {
      const chars = norm(s), w = textWidth(s) * scale;
      let cx = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
      for (const ch of chars) {
        const g = FONT[ch];
        for (let r = 0; r < 7; r++) for (let i = 0; i < 5; i++) if (g[r][i]) rect(cx + i * scale, y + r * scale, scale, scale, c);
        cx += ADV * scale;
      }
    };
    const clear = (c = 0) => buf.fill(c);
    const get = (x, y) => buf[y * W + x];
    return { W, H, buf, px, rect, frame, sprite, text, clear, get, textWidth, LINE };
  }

  root.RetroScreen = { W, H, create, textWidth, FONT, LINE };
})(typeof self !== 'undefined' ? self : this);
