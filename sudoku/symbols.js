// Pictures for the children's grids (no DOM): own drawings, 48 × 48. Each set has six symbols; symbol n stands
// for digit n in the stored puzzle. Within a set every picture differs in shape AND colour, so it also works
// for colour-blind children; dark outlines keep them readable on light and dark squares.
(function (root) {
  'use strict';
  const INK = '#2b2540';
  const eyes = (y, dx = 7, r = 2.2) => `<circle cx="${24 - dx}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${24 + dx}" cy="${y}" r="${r}" fill="${INK}"/>`;
  const smile = (y, w = 4) => `<path d="M${24 - w} ${y}q${w} ${w} ${w * 2} 0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`;
  // Outlined group in one colour
  const g = (fill, stroke, body) => `<g fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${body}</g>`;

  const SETS = {
    animals: [
      ['cat', g('#f59a3c', '#9c5410', '<path d="M8 6l9 7q7-2 14 0l9-7v20q0 16-16 16T8 26z"/><path d="M4 27l8 1M4 34l8-2M44 27l-8 1M44 34l-8-2" fill="none"/>') + eyes(24) + '<path d="M21.5 29h5l-2.5 3z" fill="#8a2f3f"/>' + smile(33)],
      ['frog', g('#5fbf4a', '#2c6e1f', '<circle cx="14" cy="13" r="8"/><circle cx="34" cy="13" r="8"/><ellipse cx="24" cy="28" rx="20" ry="15"/>') + '<circle cx="14" cy="13" r="4.5" fill="#fff"/><circle cx="34" cy="13" r="4.5" fill="#fff"/>' + eyes(13, 10, 2.4) + smile(29, 10)],
      ['pig', g('#f7a8c0', '#a8486a', '<path d="M8 6l11 5-8 9zM40 6l-11 5 8 9z"/><circle cx="24" cy="26" r="17"/>') + eyes(21, 8) + g('#ee7fa3', '#a8486a', '<ellipse cx="24" cy="30" rx="8" ry="6"/>') + '<circle cx="21" cy="30" r="1.7" fill="#7a2646"/><circle cx="27" cy="30" r="1.7" fill="#7a2646"/>'],
      ['elephant', g('#8fb0d6', '#3d5f88', '<ellipse cx="10" cy="20" rx="8" ry="12"/><ellipse cx="38" cy="20" rx="8" ry="12"/><path d="M12 19a12 13 0 0 1 24 0q0 8-7 11v7q0 3 4 2v5q-13 2-13-8v-6q-8-3-8-11z"/>') + eyes(18, 6)],
      ['chick', g('#ffd93b', '#96700a', '<path d="M24 10q-5-7 0-8 5 1 0 8zM5 25q-4 6 3 10zM43 25q4 6-3 10z"/><circle cx="24" cy="26" r="17"/>') + eyes(22) + g('#f07b1d', '#9a4708', '<path d="M18 28h12l-6 7z"/>')],
      ['dog', g('#c99566', '#5f3a1b', '<path d="M12 12q12-9 24 0 4 8 2 17-3 13-14 13T10 29q-2-9 2-17z"/>') + g('#6d4422', '#3f260f', '<path d="M13 11Q4 8 3 18t5 13q5-6 5-20zM35 11q9-3 10 7t-5 13q-5-6-5-20z"/>') + eyes(21, 6) + `<ellipse cx="24" cy="28" rx="4" ry="3" fill="${INK}"/>` + g('#ef6f86', '#8f2a40', '<path d="M21 34h6v4q-3 4-6 0z"/>')]
    ],
    fruit: [
      ['apple', g('#e23b3b', '#7f1717', '<path d="M24 15q6-5 12-2 8 5 4 17-4 13-11 13-3 0-5-1-2 1-5 1Q12 43 8 30 4 18 12 13q6-3 12 2z"/>') + g('#5fbf4a', '#2c6e1f', '<path d="M25 9q3-7 11-5-2 7-11 5z"/>') + '<path d="M24 15V8" stroke="#6d4422" stroke-width="3" stroke-linecap="round"/>'],
      ['banana', g('#ffd93b', '#8a6508', '<path d="M34 4l5 2q0 4-1 6 5 14-6 24-10 9-25 5l-2-5q12-1 19-9 7-8 9-16 1-3 1-7z"/>') + '<path d="M9 38q14 0 22-9 5-7 4-16" fill="none" stroke="#b98a12" stroke-width="1.5" stroke-linecap="round"/>'],
      ['grapes', g('#9a5bd0', '#4d2378', '<circle cx="12" cy="18" r="6"/><circle cx="24" cy="18" r="6"/><circle cx="36" cy="18" r="6"/><circle cx="18" cy="28" r="6"/><circle cx="30" cy="28" r="6"/><circle cx="24" cy="38" r="6"/>') + g('#5fbf4a', '#2c6e1f', '<path d="M24 11q2-9 13-8-2 9-13 8z"/>')],
      ['pear', g('#a9cf3f', '#54700f', '<path d="M24 9q7 0 8 9 1 5 5 9 4 5 2 10-3 8-15 8T9 37q-2-5 2-10 4-4 5-9 1-9 8-9z"/>') + '<path d="M24 9q0-4 3-6" fill="none" stroke="#6d4422" stroke-width="3" stroke-linecap="round"/>'],
      ['orange', g('#fb8f1d', '#944a05', '<circle cx="24" cy="26" r="18"/>') + '<g stroke="#ffe0b0" stroke-width="2" stroke-linecap="round"><path d="M24 13v26M12.7 19.500l22.6 13M35.3 19.500l-22.6 13"/></g>' + '<circle cx="24" cy="26" r="13.5" fill="none" stroke="#ffe0b0" stroke-width="2"/>'],
      ['blueberry', g('#4a72d8', '#1d3680', '<circle cx="24" cy="25" r="18"/>') + g('#2b4aa3', '#142862', '<path d="M24 10l3 5 6-1-2 6 4 4-6 2-1 6-4-4-4 4-1-6-6-2 4-4-2-6 6 1z"/>')]
    ],
    shapes: [
      ['star', g('#ffd02b', '#8a6508', '<path d="M24 4l6 13 14 2-10 10 2 15-12-7-12 7 2-15L4 19l14-2z"/>')],
      ['heart', g('#e23b3b', '#7f1717', '<path d="M24 43Q4 29 4 17 4 6 14 6q7 0 10 7 3-7 10-7 10 0 10 11 0 12-20 26z"/>')],
      ['circle', g('#3f86e8', '#173f80', '<circle cx="24" cy="24" r="19"/>')],
      ['square', g('#4fb84a', '#1f661c', '<rect x="6" y="6" width="36" height="36" rx="4"/>')],
      ['triangle', g('#fb8f1d', '#944a05', '<path d="M24 5l20 37H4z"/>')],
      ['moon', g('#a56be0', '#4d2378', '<path d="M30 4A20 20 0 1 0 44 32 17 17 0 0 1 30 4z"/>')]
    ]
  };
  const NAMES = Object.keys(SETS);
  const name = (set, n) => SETS[set][n - 1][0];
  const svg = (set, n) => `<svg class="val sym" viewBox="0 0 48 48" aria-hidden="true">${SETS[set][n - 1][1]}</svg>`;
  root.SudokuSymbols = { NAMES, name, svg };
})(typeof window !== 'undefined' ? window : globalThis);
