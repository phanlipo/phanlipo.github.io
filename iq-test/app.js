/* IQ-Test: the page (choice, one task at a time, result, solutions, history, WebMCP). Tasks and evaluation: engine.js. */
(() => {
  'use strict';
  const $ = Tools.$, t = Tools.t, num = n => Tools.fmt(n, 0);
  Tools.i18n({
    de: {
      'f.tasks': '{n} Aufgaben, von leicht bis schwer', 'f.time': '{n} Minuten Zeit', 'f.noTime': 'Ohne Uhr, in Ruhe',
      'f.standard': 'Schätzt deinen IQ, genauer im mittleren Bereich', 'f.mensa': 'Schwerer; zeigt, ob du die Mensa-Grenze (IQ 130, obere 2 %) erreichst',
      'f.kids': 'Bunte Muster, was nicht passt und Punkte – mit Vorlesen', 'f.kids2': 'Muster, Zahlen, Drehen und kleine Rätsel – mit Vorlesen',
      'f.kidsEnd': 'Rückmeldung nach jeder Aufgabe, am Ende Sterne',
      'd.adult': 'Nicht geeicht: Das Ergebnis ist eine Schätzung und ersetzt keinen anerkannten Test.', 'd.kids': 'Zum Spielen und Üben. Für Kinder gibt es keinen IQ-Wert.',
      count: 'Aufgabe {i} von {n}', next: 'Weiter', skip: 'Überspringen', finish: 'Test beenden', finishKids: 'Zum Ergebnis',
      openQ: 'Noch ohne Antwort: {n}. Trotzdem beenden?', quitQ: 'Test abbrechen? Die Antworten gehen verloren.', quitDo: 'Abbrechen',
      right: 'Richtig!', wrong: 'Nicht ganz.', solution: 'Richtig ist {x}.', none: 'Keine Antwort.', timeUpH: 'Die Zeit ist um', timeUp: 'Gewertet ist, was du bis dahin beantwortet hast.',
      rightOf: '{r} von {n} richtig', iqL: 'geschätzter IQ', range: 'Wahrscheinlicher Bereich: {lo} bis {hi}', better: 'Besser als etwa {p} % der Bevölkerung', betterMax: 'Besser als mehr als 99 % der Bevölkerung', betterMin: 'Mehr als 99 % der Bevölkerung liegen darüber',
      'v.few': 'Weniger als die Hälfte beantwortet – das reicht nicht für eine Schätzung.', 'v.yes': 'Die Mensa-Grenze (IQ 130) ist nach dieser Schätzung erreicht. Ob es wirklich reicht, zeigt nur der echte Test.',
      'v.near': 'Die Mensa-Grenze (IQ 130) liegt im möglichen Bereich, die Schätzung aber darunter.', 'v.no': 'Die Mensa-Grenze (IQ 130) liegt über dem geschätzten Bereich.',
      'v.untimed': 'Ohne Zeitlimit gelöst – der Wert fällt dadurch eher zu hoch aus.', 'v.est': 'Schätzung mit angenommenen Schwierigkeiten, nicht geeicht. Kein Ersatz für einen anerkannten Test.',
      'k.3': 'Spitze! Du bist ein richtiger Rätselprofi.', 'k.2': 'Toll gemacht! Du hast viel herausgefunden.', 'k.1': 'Gut durchgehalten! Noch eine Runde?', stars: '{n} von 3 Sternen',
      'a.figure': 'Bilder & Muster', 'a.number': 'Zahlen', 'a.word': 'Wörter', 'a.space': 'Räumliches Denken', 'a.logic': 'Logik', mensaLine: 'Mensa 130',
      curve: 'Verteilung der IQ-Werte: dein Wert {iq}, Bereich {lo} bis {hi}, Mensa-Grenze 130', copied: 'Ergebnis kopiert',
      histEmpty: 'Noch keine Ergebnisse.', clearQ: 'Alle Ergebnisse im Verlauf löschen?', del: 'Löschen: {x}', gone: 'Ergebnis gelöscht',
      'n.standard': 'Standard', 'n.mensa': 'Mensa-Art', 'n.kids': 'Kinder 4–6', 'n.kids2': 'Kinder 7–10', noTime: 'ohne Zeitlimit', noIq: 'ohne Schätzung',
      'mcp.start': 'Test gestartet', 'mcp.answer': 'Antwort gewählt',
    },
    en: {
      title: 'IQ Test', sub: 'Pictures, numbers, words, space, logic', startH: 'Which test?', 'm.standard': 'Standard', 'm.mensa': 'Mensa style', 'm.kids': 'Children',
      ageL: 'Age', 'age.kids': '4–6 years', 'age.kids2': '7–10 years', untimed: 'No time limit', start: 'Start test', clockL: 'Time left', speak: 'Read aloud', optsL: 'Answers',
      back: 'Back', toResult: 'Close solutions', resultH: 'Your result', areasH: 'By area', review: 'Solutions', reviewL: 'View solutions', copy: 'Copy', copyL: 'Copy result', again: 'New test',
      quit: 'Cancel test', settings: 'Settings', optRead: 'Read every question aloud in children’s mode', history: 'History', clear: 'Delete history',
      'f.tasks': '{n} tasks, from easy to hard', 'f.time': '{n} minutes', 'f.noTime': 'No clock, take your time',
      'f.standard': 'Estimates your IQ, more precise in the middle range', 'f.mensa': 'Harder; shows whether you reach the Mensa threshold (IQ 130, top 2 %)',
      'f.kids': 'Colourful patterns, odd one out and dots – with reading aloud', 'f.kids2': 'Patterns, numbers, turning and little riddles – with reading aloud',
      'f.kidsEnd': 'Feedback after every task, stars at the end',
      'd.adult': 'Not calibrated: the result is an estimate and does not replace a recognised test.', 'd.kids': 'For fun and practice. There is no IQ value for children.',
      count: 'Task {i} of {n}', next: 'Next', skip: 'Skip', finish: 'Finish test', finishKids: 'See result',
      openQ: 'Still without an answer: {n}. Finish anyway?', quitQ: 'Cancel the test? The answers will be lost.', quitDo: 'Cancel test',
      right: 'Right!', wrong: 'Not quite.', solution: 'The right answer is {x}.', none: 'No answer.', timeUpH: 'Time is up', timeUp: 'What you answered until then counts.',
      rightOf: '{r} of {n} right', iqL: 'estimated IQ', range: 'Probable range: {lo} to {hi}', better: 'Better than about {p} % of the population', betterMax: 'Better than more than 99 % of the population', betterMin: 'More than 99 % of the population score higher',
      'v.few': 'Fewer than half answered – that is not enough for an estimate.', 'v.yes': 'By this estimate the Mensa threshold (IQ 130) is reached. Only the real test shows whether it is really enough.',
      'v.near': 'The Mensa threshold (IQ 130) is within the possible range, but the estimate is below it.', 'v.no': 'The Mensa threshold (IQ 130) is above the estimated range.',
      'v.untimed': 'Solved without a time limit – that makes the value rather too high.', 'v.est': 'An estimate with assumed difficulties, not calibrated. No substitute for a recognised test.',
      'k.3': 'Brilliant! You are a real puzzle pro.', 'k.2': 'Well done! You worked out a lot.', 'k.1': 'You kept going to the end! Another round?', stars: '{n} of 3 stars',
      'a.figure': 'Pictures & patterns', 'a.number': 'Numbers', 'a.word': 'Words', 'a.space': 'Spatial thinking', 'a.logic': 'Logic', mensaLine: 'Mensa 130',
      curve: 'Distribution of IQ values: your value {iq}, range {lo} to {hi}, Mensa threshold 130', copied: 'Result copied',
      histEmpty: 'No results yet.', clearQ: 'Delete all results in the history?', del: 'Delete: {x}', gone: 'Result deleted',
      'n.standard': 'Standard', 'n.mensa': 'Mensa style', 'n.kids': 'Children 4–6', 'n.kids2': 'Children 7–10', noTime: 'no time limit', noIq: 'no estimate',
      'mcp.start': 'test started', 'mcp.answer': 'answer chosen',
    },
  });

  /* ---------- Stored: settings, the running (or last) test, results ---------- */
  const LS_SET = 'iq-test.settings.v1', LS_RUN = 'iq-test.run.v1', LS_RES = 'iq-test.results.v1', MAX_RESULTS = 100;
  const MODE = IQ.MODES, isKids = m => m === 'kids' || m === 'kids2';
  const settings = Object.assign({ mode: 'standard', age: 'kids', untimed: false, read: false }, Tools.load(LS_SET, {}));
  if (!MODE[settings.mode]) settings.mode = 'standard';
  if (!isKids(settings.age)) settings.age = 'kids';
  // run: { v, mode, seed, i, answers (-1 = none), end (ms, 0 = no limit), done }
  let run = Tools.load(LS_RUN, null), tasks = [], view = 'start', result = null, results = Tools.load(LS_RES, []);
  if (!Array.isArray(results)) results = [];
  const store = (k, v) => { if (!Tools.save(k, v)) Tools.notSaved(); };
  const saveRun = () => { if (run) store(LS_RUN, run); else Tools.remove(LS_RUN); };
  const chosenMode = () => settings.mode === 'kids' ? settings.age : settings.mode;

  /* ---------- Reading aloud (children) ---------- */
  let speakWarned = false;
  const voice = SpeechUI.reader({ device: true, notify: (msg, err) => { if (err && !speakWarned) { speakWarned = true; Tools.failed(msg); } } });
  SpeechUI.settings($('speechSet'), { ai: false });
  const say = list => { voice.stop(); voice.speak(list, { lang: Tools.lang() }).catch(() => {}); };
  const spoken = q => {
    const l = Tools.lang(), s = q.stem;
    return [...(s && s.text ? s.text[l] : []), q.q[l]];
  };

  /* ---------- Course of a test ---------- */
  function start(mode, untimed) {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0], min = untimed ? 0 : MODE[mode].min;
    run = { v: IQ.VERSION, mode, seed, i: 0, answers: Array(MODE[mode].count).fill(-1), end: min ? Date.now() + min * 60000 : 0, done: false };
    tasks = IQ.create(mode, seed); view = 'task';
    Tools.diag.log('test started', { mode, seed, untimed: !min });
    saveRun(); render(true);
  }
  function choose(i) {
    if (view !== 'task' || !run || (isKids(run.mode) && run.answers[run.i] >= 0)) return;
    // children: the first answer counts, then the solution shows; others may change it, a second tap takes it back
    run.answers[run.i] = !isKids(run.mode) && run.answers[run.i] === i ? -1 : i;
    saveRun(); paintAnswer();
    if (isKids(run.mode) && settings.read) say([$('feedback').textContent]);
  }
  async function next() {
    if (run.i < tasks.length - 1) { run.i++; saveRun(); return render(true); }
    if (view === 'review') return close();
    const open = run.answers.filter(a => a < 0).length;
    if (open && !await Tools.confirm(t('openQ', { n: num(open) }), { action: t('finish') })) {
      if (view === 'task') { run.i = run.answers.findIndex(a => a < 0); saveRun(); render(true); }
      return;
    }
    if (view === 'task') finish();
  }
  function finish(late) {
    voice.stop();
    run.done = true; run.i = 0; view = 'result';
    const { right, total, iq, lo, hi, stars } = IQ.evaluate(run.mode, tasks, run.answers);
    results.unshift({ at: new Date().toISOString(), mode: run.mode, right, total, ...(stars ? { stars } : { iq, lo, hi, untimed: !run.end }) });
    results.length = Math.min(results.length, MAX_RESULTS);
    Tools.diag.log('test finished', { mode: run.mode, late: !!late });
    saveRun(); store(LS_RES, results); render(true);
    if (late) Tools.message({ kind: 'info', title: t('timeUpH'), text: t('timeUp') });
  }
  function close() { run.i = 0; view = 'result'; saveRun(); render(true); }
  function home() { voice.stop(); run = null; tasks = []; view = 'start'; saveRun(); render(); }

  /* ---------- Drawing a task ---------- */
  const lang = () => Tools.lang();
  const letter = i => 'ABCDEFG'[i];
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const cellHtml = c => c === null ? `<div class="cell gap" role="img" aria-label="${IQ.describe(null, lang())}">?</div>` : `<div class="cell" role="img" aria-label="${esc(IQ.describe(c, lang()))}">${Figures.svg(c)}</div>`;
  function stemHtml(s) {
    if (!s) return '';
    if (s.grid) return `<div class="grid${s.cols === 2 ? ' two' : ''}">${s.grid.map(cellHtml).join('')}</div>`;
    if (s.row) return `<div class="row-pic">${s.row.map(cellHtml).join('')}</div>`;
    if (s.nums) return `<div class="nums">${s.nums.map(n => n === null ? '<span class="gap">?</span>' : `<span>${IQ.describe(n)}</span>`).join('')}</div>`;
    if (s.words) { const [a, b, c] = s.words[lang()].map(esc); return `<p class="words"><b>${a}</b> : <b>${b}</b><br>=<br><b>${c}</b> : <b>?</b></p>`; }
    if (s.text) return `<ul class="hints">${s.text[lang()].map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    return `<div class="cell one" role="img" aria-label="${esc(IQ.describe(s.fig, lang()))}">${Figures.svg(s.fig)}</div>`;
  }
  function renderTask(focus) {
    const q = tasks[run.i], kids = isKids(run.mode), review = view === 'review';
    $('count').textContent = t('count', { i: num(run.i + 1), n: num(tasks.length) });
    $('bar').style.width = (run.i + 1) / tasks.length * 100 + '%';
    $('clock').hidden = review || !run.end;
    $('question').textContent = q.q[lang()];
    $('btnSpeak').hidden = !kids;
    $('stem').hidden = !q.stem;
    $('stem').innerHTML = stemHtml(q.stem);
    const kind = typeof q.options[0] === 'number' ? 'num' : q.options[0].text ? 'txt' : 'pic';
    $('opts').className = 'opts' + (kind === 'txt' ? ' text' : q.options.length === 4 ? ' four' : '');
    $('opts').innerHTML = q.options.map((o, i) => {
      const words = IQ.describe(o, lang());
      return `<button type="button" class="opt ${kind}" data-i="${i}"${kind === 'pic' ? ` aria-label="${letter(i)}: ${esc(words)}"` : ''}><i>${letter(i)}</i>${kind === 'pic' ? Figures.svg(o) : `<span>${esc(words)}</span>`}</button>`;
    }).join('');
    $('btnToResult').hidden = !review;
    paintAnswer(); tick();
    if (focus) { $('question').focus({ preventScroll: true }); window.scrollTo(0, 0); if (kids && settings.read && !review) say(spoken(q)); }
  }
  function paintAnswer() {
    const q = tasks[run.i], a = run.answers[run.i], kids = isKids(run.mode), review = view === 'review', open = review || (kids && a >= 0), last = run.i === tasks.length - 1;
    for (const b of $('opts').children) {
      const i = +b.dataset.i, right = open && i === q.answer, wrong = open && i === a && a !== q.answer;
      b.setAttribute('aria-pressed', String(i === a));
      b.disabled = open;
      b.classList.toggle('right', right); b.classList.toggle('wrong', wrong);
      b.querySelector('.mark')?.remove();
      if (right || wrong) { b.insertAdjacentHTML('beforeend', right ? Tools.icon('circle-check') : Tools.icon('x')); b.lastElementChild.classList.add('mark'); }
    }
    const f = $('feedback'); f.hidden = !open;
    f.className = 'notice ' + (open && a === q.answer ? 'ok' : 'info');
    f.textContent = !open ? '' : `${a === q.answer ? t('right') : `${a < 0 ? t('none') : t('wrong')} ${t('solution', { x: letter(q.answer) })}`} ${q.why[lang()]}`;
    // forward: skip while there is no answer; children answer first
    $('btnBack').hidden = (kids && !review) || !run.i;
    $('nav').classList.toggle('solo', $('btnBack').hidden);
    const b = $('btnNext'); b.disabled = kids && !open; b.hidden = review && last;
    b.className = `btn${!review && a < 0 ? '' : ' primary'}`;
    if (kids && !review) b.classList.add('primary');
    b.textContent = review ? t('next') : last ? t(kids ? 'finishKids' : 'finish') : a < 0 && !kids ? t('skip') : t('next');
  }
  function tick() {
    if (view !== 'task' || !run.end) return;
    const left = Math.max(0, Math.ceil((run.end - Date.now()) / 1000));
    if (!left) { finish(true); return; }
    $('clock').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    $('clock').classList.toggle('late', left <= 60);
  }
  setInterval(tick, 500);

  /* ---------- Start and result ---------- */
  const row = (icon, text) => `<li>${icon}<span>${esc(text)}</span></li>`;
  function renderStart() {
    const mode = chosenMode(), kids = isKids(mode), m = MODE[mode], timed = m.min && !settings.untimed;
    for (const b of $('modes').children) b.setAttribute('aria-pressed', String(b.dataset.mode === settings.mode));
    for (const b of $('ages').children) b.setAttribute('aria-pressed', String(b.dataset.age === settings.age));
    $('ages').hidden = !kids; $('untimedRow').hidden = kids;
    $('optUntimed').checked = settings.untimed;
    $('facts').innerHTML = row(Tools.icon('brain'), t('f.' + mode)) + row(Tools.icon('list-numbers'), t('f.tasks', { n: num(m.count) }))
      + row(Tools.icon('clock'), timed ? t('f.time', { n: num(m.min) }) : t('f.noTime')) + (kids ? row(Tools.icon('star'), t('f.kidsEnd')) : '');
    $('disclaimer').lastElementChild.textContent = t(kids ? 'd.kids' : 'd.adult');
  }
  const CAP = [60, 145]; // beyond, the scale says little even in calibrated tests
  const iqText = iq => iq > CAP[1] ? '> ' + num(CAP[1]) : iq < CAP[0] ? '< ' + num(CAP[0]) : num(iq);
  const clamp = iq => Math.min(CAP[1], Math.max(CAP[0], iq));
  const betterText = iq => { const p = Math.round(IQ.percentile(iq) * 100); return p > 99 || iq > 135 ? t('betterMax') : p < 1 ? t('betterMin') : t('better', { p: num(p) }); };
  function curve({ iq, lo, hi }) {
    const x = v => 10 + (v - 50) * 4, y = v => 110 - 90 * Math.exp(-((v - 100) ** 2) / 450);
    const line = (a, b) => { let s = ''; for (let v = a; v <= b; v++) s += `${s ? 'L' : 'M'}${x(v)},${y(v).toFixed(1)}`; return s; };
    const a = Math.max(50, Math.min(lo, 149)), b = Math.min(150, Math.max(hi, 51)), at = clamp(iq);
    return `<svg class="curve" viewBox="0 0 420 134" role="img" aria-label="${esc(t('curve', { iq: iqText(iq), lo: num(clamp(lo)), hi: num(clamp(hi)) }))}">
      <path d="${line(a, b)}L${x(b)},110L${x(a)},110Z" fill="var(--accent)" fill-opacity=".25"/><path d="${line(50, 150)}" fill="none" stroke="var(--muted)" stroke-width="2"/>
      <line x1="10" y1="110" x2="410" y2="110" stroke="var(--border)"/><line x1="${x(130)}" y1="34" x2="${x(130)}" y2="110" stroke="var(--warn)" stroke-width="2" stroke-dasharray="5 4"/><text x="${x(130)}" y="28">${t('mensaLine')}</text>
      <line x1="${x(at)}" y1="${y(at).toFixed(1) - 8}" x2="${x(at)}" y2="110" stroke="var(--accent)" stroke-width="4"/>${[55, 70, 85, 100, 115, 130, 145].map(v => `<text x="${x(v)}" y="127">${v}</text>`).join('')}</svg>`;
  }
  const notice = (kind, icon, text) => `<p class="notice ${kind}">${icon}<span>${esc(text)}</span></p>`;
  function renderResult() {
    result = IQ.evaluate(run.mode, tasks, run.answers);
    const r = result, rightOf = t('rightOf', { r: num(r.right), n: num(r.total) });
    if (r.stars) {
      $('score').innerHTML = `<div class="stars" role="img" aria-label="${t('stars', { n: r.stars })}">${[1, 2, 3].map(() => Tools.icon('star')).join('')}</div><p class="big">${esc(t('k.' + r.stars))}<br>${rightOf}</p>`;
      [...$('score').querySelectorAll('.stars .ic')].forEach((s, i) => s.classList.toggle('on', i < r.stars));
      $('verdict').innerHTML = '';
    } else {
      const info = Tools.icon('info-circle'), few = r.iq === null;
      $('score').innerHTML = few ? `<p class="big">${rightOf}</p>`
        : `<p class="big"><strong id="iq">${esc(iqText(r.iq))}</strong>${t('iqL')}<br>${t('range', { lo: num(clamp(r.lo)), hi: num(clamp(r.hi)) })}<br>${betterText(r.iq)}<br>${rightOf}</p>${curve(r)}`;
      $('verdict').innerHTML = few ? notice('warn', Tools.icon('alert-triangle'), t('v.few'))
        : (r.iq >= IQ.MENSA ? notice('ok', Tools.icon('circle-check'), t('v.yes')) : notice('info', info, t(r.hi >= IQ.MENSA ? 'v.near' : 'v.no')))
          + (run.end ? '' : notice('info', info, t('v.untimed'))) + notice('info', info, t('v.est'));
    }
    $('verdict').hidden = !!r.stars;
    $('areas').innerHTML = Object.entries(r.areas).map(([a, [n, all]]) => `<div><span><span>${esc(t('a.' + a))}</span><b>${t('rightOf', { r: num(n), n: num(all) })}</b></span><span class="meter" aria-hidden="true"><i style="width:${n / all * 100}%"></i></span></div>`).join('');
  }
  const summary = r => r.stars ? `${t('stars', { n: num(r.stars) })} · ${t('rightOf', { r: num(r.right), n: num(r.total) })}`
    : `${typeof r.iq === 'number' ? `IQ ${iqText(r.iq)} (${num(clamp(r.lo))}–${num(clamp(r.hi))})` : t('noIq')} · ${t('rightOf', { r: num(r.right), n: num(r.total) })}${r.untimed ? ` · ${t('noTime')}` : ''}`;
  function renderHistory() {
    const list = $('hist'); list.textContent = '';
    $('btnClear').hidden = !results.length;
    if (!results.length) { const li = document.createElement('li'); li.className = 'muted'; li.textContent = t('histEmpty'); list.append(li); return; }
    for (const r of results) {
      const when = new Date(r.at).toLocaleString(Tools.locale(), { dateStyle: 'medium', timeStyle: 'short' }), li = document.createElement('li');
      li.innerHTML = `<span class="open"><span class="name"></span><span class="meta"></span></span><button type="button" class="btn icon">${Tools.icon('trash')}</button>`;
      li.querySelector('.name').textContent = summary(r);
      li.querySelector('.meta').textContent = `${MODE[r.mode] ? t('n.' + r.mode) : ''} · ${when}`;
      const b = li.querySelector('button'); b.title = t('del', { x: when }); b.setAttribute('aria-label', b.title);
      b.addEventListener('click', () => {
        const before = [...results];
        results = results.filter(x => x !== r); store(LS_RES, results); renderHistory();
        Tools.undo(t('gone'), () => { results = before; store(LS_RES, results); renderHistory(); });
      });
      list.append(li);
    }
  }
  function render(focus) {
    $('start').hidden = view !== 'start'; $('task').hidden = view !== 'task' && view !== 'review'; $('result').hidden = view !== 'result';
    $('runMenu').hidden = view !== 'task';
    $('optRead').checked = settings.read;
    if (view === 'start') renderStart(); else if (view === 'result') { renderResult(); if (focus) { $('h-result').focus({ preventScroll: true }); window.scrollTo(0, 0); } } else renderTask(focus);
    renderHistory();
  }

  /* ---------- Controls ---------- */
  const set = patch => { Object.assign(settings, patch); store(LS_SET, settings); if (view === 'start') renderStart(); };
  $('modes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) set({ mode: b.dataset.mode }); });
  $('ages').addEventListener('click', e => { const b = e.target.closest('button'); if (b) set({ age: b.dataset.age }); });
  $('optUntimed').addEventListener('change', e => set({ untimed: e.target.checked }));
  $('optRead').addEventListener('change', e => set({ read: e.target.checked }));
  $('btnStart').addEventListener('click', () => start(chosenMode(), settings.untimed));
  $('opts').addEventListener('click', e => { const b = e.target.closest('.opt'); if (b) choose(+b.dataset.i); });
  $('btnNext').addEventListener('click', next);
  $('btnBack').addEventListener('click', () => { if (run.i) { run.i--; saveRun(); render(true); } });
  $('btnSpeak').addEventListener('click', () => { const q = tasks[run.i]; say($('feedback').hidden ? spoken(q) : [$('feedback').textContent]); });
  $('btnReview').addEventListener('click', () => { run.i = 0; view = 'review'; render(true); });
  $('btnToResult').addEventListener('click', close);
  $('btnAgain').addEventListener('click', home);
  $('btnCopy').addEventListener('click', async () => Tools.copied(await Tools.copyText(`${t('title')} (${t('n.' + run.mode)}): ${summary({ ...result, untimed: !result.stars && !run.end })}${result.stars ? '' : `\n${t('v.est')}`}`), t('copied')));
  $('btnQuit').addEventListener('click', async () => {
    if (!await Tools.confirm(t('quitQ'), { action: t('quitDo') })) return;
    if (view === 'task') home();
    Tools.menu.close();
  });
  $('btnClear').addEventListener('click', async () => { if (await Tools.confirm(t('clearQ'), { action: 'delete' })) { results = []; store(LS_RES, results); renderHistory(); } });

  /* ---------- Start: go on with the running test or show the last result ---------- */
  if (run && run.v === IQ.VERSION && MODE[run.mode] && Array.isArray(run.answers) && run.answers.length === MODE[run.mode].count) {
    tasks = IQ.create(run.mode, run.seed);
    if (!(run.i >= 0 && run.i < tasks.length)) run.i = 0;
    view = run.done ? 'result' : 'task';
  } else run = null;
  render();
  Tools.onLang(() => { if (view !== 'start') voice.stop(); render(); });
  Tools.diag.info(() => ({ view, mode: run && run.mode, seed: run && run.seed, task: run && run.i + 1, answered: run && run.answers.filter(a => a >= 0).length, timed: !!(run && run.end), results: results.length }));

  /* ---------- WebMCP ---------- */
  const MCP_MODE = { standard: 'standard', mensa: 'mensa_style', kids: 'children_4_6', kids2: 'children_7_10' }, fromMcp = Object.fromEntries(Object.entries(MCP_MODE).map(([a, b]) => [b, a]));
  function state() {
    if (view === 'start') return { phase: 'choosing', test: MCP_MODE[chosenMode()] };
    const base = { test: MCP_MODE[run.mode], tasks: tasks.length };
    if (run.done) {
      const { right, total, areas, stars, iq, lo, hi } = IQ.evaluate(run.mode, tasks, run.answers);
      return { phase: 'finished', ...base, right, total, by_area: Object.fromEntries(Object.entries(areas).map(([k, [r, n]]) => [k, { right: r, total: n }])),
        ...(stars ? { stars } : { estimated_iq: iq, range_90: iq === null ? null : [lo, hi], mensa_threshold: IQ.MENSA, time_limit: !!run.end, note: 'Estimate with assumed task difficulties, not a calibrated test.' }) };
    }
    const q = tasks[run.i], s = q.stem, d = c => IQ.describe(c, 'en'), a = run.answers[run.i];
    return { phase: 'running', ...base, task: run.i + 1, answered: run.answers.filter(x => x >= 0).length, seconds_left: run.end ? Math.max(0, Math.ceil((run.end - Date.now()) / 1000)) : null,
      question: q.q.en, shown: !s ? null : s.grid ? { columns: s.cols, cells: s.grid.map(d) } : s.row ? { row: s.row.map(d) } : s.nums ? { numbers: s.nums } : s.words ? { analogy: `${s.words.en[0]} : ${s.words.en[1]} = ${s.words.en[2]} : ?` } : s.text ? { hints: s.text.en } : { figure: d(s.fig) },
      options: q.options.map((o, i) => ({ letter: letter(i), text: d(o) })), chosen: a < 0 ? null : letter(a) };
  }
  Tools.mcp.register({
    name: 'get_state', title: 'Read test', readOnly: true,
    description: 'Reads the state of the app: choosing a test, the current task of a running test as text (question, what is shown, answer options, time left) or the result of the finished test. Solutions of a running test are not included.',
    execute: () => state(),
  });
  Tools.mcp.register({
    name: 'start_test', title: 'Start a test', label: 'mcp.start',
    description: 'Starts a new test with fresh tasks and shows its first task. Fails while a test is running; only the user can cancel it. standard: 24 tasks, 20 minutes. mensa_style: 36 harder tasks, 30 minutes. children_4_6 and children_7_10: short, no time limit, feedback after every task, no IQ value.',
    inputSchema: { type: 'object', properties: {
      test: { type: 'string', enum: Object.values(MCP_MODE), description: 'Which test.' },
      time_limit: { type: 'boolean', description: 'false: standard and mensa_style without a time limit. Default true.' },
    }, required: ['test'], additionalProperties: false },
    execute: ({ test, time_limit = true }) => {
      if (view === 'task') throw new Error('A test is running. Only the user can cancel it in the menu.');
      start(fromMcp[test], !time_limit); return state();
    },
  });
  Tools.mcp.register({
    name: 'choose_answer', title: 'Answer the task', label: 'mcp.answer',
    description: 'Chooses an answer for the current task of the running test and goes on to the next task. After the last task the test ends when every task has an answer; otherwise the first task without an answer is shown. In the children tests the reply says whether the answer was right.',
    inputSchema: { type: 'object', properties: { letter: { type: 'string', enum: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], description: 'Letter of the option, see get_state.' } }, required: ['letter'], additionalProperties: false },
    execute: ({ letter: l }) => {
      if (view !== 'task') throw new Error('No test is running. Start one with start_test.');
      const i = 'ABCDEFG'.indexOf(l), q = tasks[run.i], kids = isKids(run.mode);
      if (i >= q.options.length) throw new Error(`This task has only ${q.options.length} options.`);
      if (!kids || run.answers[run.i] < 0) run.answers[run.i] = i;
      const right = run.answers[run.i] === q.answer, open = run.answers.findIndex(a => a < 0);
      if (run.i < tasks.length - 1) { run.i++; saveRun(); render(true); } else if (open >= 0) { run.i = open; saveRun(); render(true); } else finish();
      return { ...(kids ? { right, explanation: q.why.en } : {}), ...state() };
    },
  });
})();
