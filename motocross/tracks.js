/* Motocross – the tracks, window.MotoTracks. Each is a list of pieces laid end to end by engine.js (buildTrack):
     f len          flat
     s len dh       smooth slope, dh metres up or down
     k len h        kicker: gets steeper towards its lip (take-off)
     l len h        landing: from the crest h metres down, steep first, then levelling out
     w n len h      n whoops (humps) of len metres and h metres each
     m len          mud, flat: slows down, less grip
     c              checkpoint (needs flat ground around it)
   theme: colours and scenery, mu: grip. medals: seconds for gold, silver, bronze – gold was driven by the bot in
   scripts/moto-solve.mjs plus about 8 % (tests/motocross.spec.mjs rides every track with it).
   Never change a published track: best times and ghosts belong to exactly this ground. New tracks go at the end. */
(function (root) {
  'use strict';
  root.MotoTracks = [
    { id: 'meadow', theme: 'forest', mu: 1, medals: [13.2, 16.5, 24],
      parts: 'f 14|s 10 1.2|s 10 -1.2|f 10|k 8 1.6|f 6|l 9 1.6|f 14|c|f 6|s 14 3|f 6|s 16 -3|f 10|k 8 1.8|f 8|l 10 1.8|f 14' },
    { id: 'whoops', theme: 'forest', mu: 1, medals: [19.1, 23.9, 34],
      parts: 'f 16|w 5 7 0.7|f 10|k 8 2|s 3 -1.4|f 3|s 3 1.4|l 10 2|f 12|c|f 6|w 6 6 0.6|f 8|s 16 4|f 8|k 6 1.2|l 16 5.2|f 16' },
    { id: 'mud', theme: 'forest', mu: 0.9, medals: [19.8, 24.8, 36],
      parts: 'f 14|s 12 2|m 12|k 7 1.5|f 7|l 9 1.5|f 10|c|f 6|m 16|s 12 3.5|f 6|s 12 -2|w 4 6 0.7|f 8|c|f 6|k 9 2.4|f 10|l 12 5.9|m 10|f 14' },
    { id: 'canyon', theme: 'desert', mu: 0.95, medals: [22.2, 27.8, 40],
      parts: 'f 16|k 9 2.4|s 3 -1.4|f 6|s 3 1.4|l 12 2.4|f 10|s 16 6|f 8|c|f 8|k 5 1|s 4 -5|f 4|l 8 2|f 12|w 5 8 1|f 10|c|f 6|s 14 5|f 5|k 6 1.4|l 20 6.4|f 18' },
    { id: 'dunes', theme: 'desert', mu: 0.8, medals: [25, 31.2, 45],
      parts: 'f 14|s 18 5|s 18 -5|s 14 4|s 14 -4|f 8|c|f 6|w 7 7 0.9|f 8|k 10 3|f 9|l 14 3|f 12|c|f 6|s 27 7|k 7 1.8|l 22 8.8|m 8|f 16' },
    { id: 'mesa', theme: 'desert', mu: 0.95, medals: [22.1, 27.6, 40],
      parts: 'f 18|k 9 3|s 2 -1|f 14|k 9 3|s 2 -1|f 14|c|f 8|s 8 -4|f 6|k 8 2.2|s 3 -1.5|f 8|s 3 1.5|l 10 2.2|f 10|c|f 8|s 14 6|f 4|s 14 -4|s 14 4|f 6|k 6 1.5|l 22 7.5|f 18' },
    { id: 'stadium', theme: 'night', mu: 1.05, medals: [22.3, 27.9, 40],
      parts: 'f 18|k 7 2|s 2.5 -1.2|f 4|s 2.5 1.2|l 7 2|f 6|k 7 2|s 2.5 -1.2|f 5|s 2.5 1.2|l 7 2|f 12|c|f 8|w 9 5 0.7|f 10|k 8 2.6|f 12|l 10 2.6|f 12|c|f 8|k 5 1.4|l 5 1.4|k 5 1.4|l 5 1.4|k 5 1.4|l 7 1.4|f 18' },
    { id: 'supercross', theme: 'night', mu: 1.05, medals: [30, 37.5, 54],
      parts: 'f 18|w 4 5 0.8|f 6|k 8 2.4|s 3 -1.5|f 8|s 3 1.5|l 9 2.4|f 12|c|f 6|k 6 1.6|f 5|k 6 1.6|f 6|l 13 3.2|m 8|f 6|w 8 6 0.9|f 10|c|f 8|k 9 3.2|s 3 -1.6|f 10|s 3 1.6|l 14 3.2|f 18' },
    { id: 'mountain', theme: 'snow', mu: 0.8, medals: [28.3, 35.4, 51],
      parts: 'f 16|s 30 8|f 8|s 12 -2|f 8|c|f 6|k 7 1.6|f 7|l 10 1.6|s 30 8|f 8|w 5 7 0.8|f 8|c|f 6|k 8 2|l 26 10|f 6|k 8 2|f 6|l 16 6|f 10|c|f 6|s 22 5|f 5|l 18 5|f 18' },
    { id: 'finale', theme: 'night', mu: 1, medals: [40.5, 50.6, 73],
      parts: 'f 18|k 9 2.8|s 3 -1.6|f 8|s 3 1.6|l 11 2.8|f 8|w 6 6 0.9|f 8|c|f 6|s 21 6|f 6|k 6 1.4|s 3 -5|f 6|l 9 2.4|m 12|f 6|c|f 6|k 9 3|f 6|k 7 2|f 10|l 18 5|f 10|w 7 5 0.75|f 10|c|f 8|k 10 3.6|s 3 -1.6|f 12|s 3 1.6|l 16 3.6|f 20' },
  ];
})(typeof self !== 'undefined' ? self : this);
