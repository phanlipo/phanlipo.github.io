/* Fünf Buchstaben – rules without DOM: marking a guess, the word of a day, statistics. See README.md. */
(function (root) {
  'use strict';
  const LEN = 5, TRIES = 6, DAY = 86400000, FIRST = Date.UTC(2026, 11, 1);   // number 1 = 1 December 2026
  const words = root.DailyWords;
  const solutionCount = lang => words.SOLUTIONS[lang].length / LEN;
  const solutionAt = (lang, i) => words.SOLUTIONS[lang].substr(i * LEN, LEN);

  const normalize = s => String(s).normalize('NFC').toUpperCase();
  // The list is one sorted string: binary search in steps of five letters
  function allowed(lang, word) {
    const all = words.ALLOWED[lang];
    let lo = 0, hi = all.length / LEN - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, w = all.substr(mid * LEN, LEN);
      if (w === word) return true;
      if (w < word) lo = mid + 1; else hi = mid - 1;
    }
    return false;
  }

  // The day where the user is: calendar date, not 24-hour steps (summer time)
  const dayNumber = d => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - FIRST) / DAY) + 1;
  function wordOfDay(lang, day) {
    const n = solutionCount(lang);
    return solutionAt(lang, (((day - 1) % n) + n) % n);
  }

  // hit = right place, near = elsewhere in the word, miss. A letter is never marked more often than the word has it.
  function mark(guess, solution) {
    const out = Array(LEN).fill('miss'), left = {};
    for (let i = 0; i < LEN; i++) if (guess[i] === solution[i]) out[i] = 'hit'; else left[solution[i]] = (left[solution[i]] || 0) + 1;
    for (let i = 0; i < LEN; i++) if (out[i] !== 'hit' && left[guess[i]] > 0) { out[i] = 'near'; left[guess[i]]--; }
    return out;
  }
  // Best knowledge per letter for the keys
  function letters(guesses, solution) {
    const rank = { miss: 1, near: 2, hit: 3 }, out = {};
    for (const g of guesses) mark(g, solution).forEach((m, i) => { if (!out[g[i]] || rank[m] > rank[out[g[i]]]) out[g[i]] = m; });
    return out;
  }
  const result = (guesses, solution) => guesses.includes(solution) ? 'won' : guesses.length >= TRIES ? 'lost' : 'playing';

  const emptyStats = () => ({ played: 0, won: 0, streak: 0, best: 0, last: null, dist: Array(TRIES).fill(0) });
  // A finished word of the day; the same day never counts twice, a missed day ends the streak
  function record(stats, day, won, tries) {
    if (stats.last !== null && day <= stats.last) return stats;
    const s = { ...stats, dist: [...stats.dist], played: stats.played + 1, last: day };
    if (won) {
      s.won++; s.dist[tries - 1]++;
      s.streak = stats.last === day - 1 ? stats.streak + 1 : 1;
      s.best = Math.max(s.best, s.streak);
    } else s.streak = 0;
    return s;
  }
  // The streak shown today: broken once a whole day was left out
  const streakOn = (stats, day) => stats.last !== null && stats.last >= day - 1 ? stats.streak : 0;

  root.DailyEngine = { LEN, TRIES, normalize, allowed, solutionCount, solutionAt, dayNumber, wordOfDay, mark, letters, result, emptyStats, record, streakOn };
})(typeof self !== 'undefined' ? self : globalThis);
