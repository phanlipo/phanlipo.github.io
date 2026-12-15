/* Führerschein-Theorie: logic without DOM (catalog format, checking answers, exam, learning state).
   Loaded by index.html as window.DrivingCatalog; the architecture is described in README.md.

   Catalog file – the app ships no official questions, the user loads a file: JSON, or a ZIP with the JSON
   (fragenkatalog.json or the first .json at the top) and the images and films it names (read in zip.js):
     { "title": "…", "version": "…",
       "questions": [
         { "id": "1.1.01-001",            unique, text (official question number)
           "topic": "Gefahrenlehre",      optional, text or { "de": …, "en": … }
           "basic": true,                 optional: true = Grundstoff, false = Zusatzstoff
           "points": 4,                   error points 1–5 (default 2)
           "classes": ["B", "A"],         optional: driving licence classes the question belongs to
           "text": "…",                   question, text or { "de": …, "en": … }
           "image": "bilder/x_start.png", optional picture: a file in the ZIP or a data:image URL (nothing from outside)
           "imageEnd": "bilder/x_end.png",  optional second picture (end of the situation)
           "imageAlt", "imageEndAlt": "…",  optional descriptions of the pictures (shown, read out by screen readers)
           "video": "videos/x.mp4",       optional film (MP4/WebM) in the ZIP
           "validFrom": "2025-04-01",     optional: in the test from this day (before: learning only, not in exams)
           "removedOn": "2027-04-01",     optional: removed from the test on this day (from then: not asked at all)
           "replacedBy": "1.1.07-176-M",  optional: the question that replaces it
           "answers": [ { "text": "…", "correct": true }, … ]    multiple choice: 2–6 answers, ≥ 1 correct
           "number": 12.5, "unit": "m"    or: number answer instead of "answers" (unit optional)
         } ] }
     A bare array of questions is accepted too. Invalid questions are skipped and counted; unknown fields are
     ignored. The private fetcher for the Bundesanzeiger writes exactly this format. */
(function () {
  'use strict';
  const MAX_QUESTIONS = 5000;
  const MAX_ANSWERS = 6;
  // Exam as for a first licence of class B: 20 basic + 10 additional questions, 45 minutes,
  // passed with at most 10 error points – but not with two wrong 5-point questions
  const EXAM = { basic: 20, additional: 10, minutes: 45, maxErrors: 10 };
  const LEARNED = 2;     // correct answers in a row until a question counts as learned

  const isText = v => typeof v === 'string' && v.trim() !== '';
  const isTextMap = v => v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).some(isText);
  const textOk = v => isText(v) || isTextMap(v);
  const cleanText = v => {
    if (isText(v)) return v.trim().slice(0, 4000);
    const o = {};
    for (const [k, s] of Object.entries(v)) if (/^[a-z]{2}$/.test(k) && isText(s)) o[k] = s.trim().slice(0, 4000);
    return o;
  };
  // Pictures and films: files inside the ZIP (plain relative paths) or, for pictures, data: URLs
  const FILE_PICTURE = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_.-]+)*\.(png|jpe?g|gif|webp)$/i;
  const FILE_VIDEO = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_.-]+)*\.(mp4|webm)$/i;
  const DATA_PICTURE = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/;
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const isPicture = v => typeof v === 'string' && (DATA_PICTURE.test(v) || (FILE_PICTURE.test(v) && !v.includes('..')));
  /** Files of the ZIP a question needs: [{ path, kind }] */
  const files = q => [...['image', 'imageEnd'].filter(k => q[k] && !q[k].startsWith('data:')).map(k => ({ path: q[k], kind: 'image' })),
    ...(q.video ? [{ path: q.video, kind: 'video' }] : [])];

  /** Text in the language of the interface; falls back to German, then to any language */
  function pick(v, lang) {
    if (v == null) return '';
    if (typeof v === 'string') return v;
    return v[lang] || v.de || Object.values(v)[0] || '';
  }

  function cleanQuestion(q, seen) {
    if (!q || typeof q !== 'object') return null;
    const id = typeof q.id === 'number' ? String(q.id) : q.id;
    if (!isText(id) || id.length > 60 || seen.has(id.trim())) return null;
    if (!textOk(q.text)) return null;
    const points = q.points == null ? 2 : q.points;
    if (!Number.isInteger(points) || points < 1 || points > 5) return null;
    const out = { id: id.trim(), text: cleanText(q.text), points };
    if (q.topic != null) { if (!textOk(q.topic)) return null; out.topic = cleanText(q.topic); }
    if (typeof q.basic === 'boolean') out.basic = q.basic;
    if (Array.isArray(q.classes)) {
      const cls = q.classes.filter(c => typeof c === 'string' && /^[A-Za-z0-9]{1,4}$/.test(c.trim())).map(c => c.trim().toUpperCase());
      if (cls.length) out.classes = [...new Set(cls)];
    }
    for (const k of ['image', 'imageEnd']) if (isPicture(q[k])) out[k] = q[k];
    for (const k of ['imageAlt', 'imageEndAlt']) if (out[k.replace('Alt', '')] && isText(q[k])) out[k] = q[k].trim().slice(0, 400);
    if (typeof q.video === 'string' && FILE_VIDEO.test(q.video)) out.video = q.video;
    for (const k of ['validFrom', 'removedOn']) if (typeof q[k] === 'string' && DAY.test(q[k])) out[k] = q[k];
    if (out.removedOn && isText(q.replacedBy) && q.replacedBy.length <= 60) out.replacedBy = q.replacedBy.trim();
    if (Array.isArray(q.answers)) {
      if (q.answers.length < 2 || q.answers.length > MAX_ANSWERS) return null;
      const answers = [];
      for (const a of q.answers) {
        if (!a || !textOk(a.text)) return null;
        answers.push({ text: cleanText(a.text), correct: a.correct === true });
      }
      if (!answers.some(a => a.correct)) return null;
      out.answers = answers;
    } else if (typeof q.number === 'number' && Number.isFinite(q.number)) {
      out.number = q.number;
      if (q.unit != null) { if (!textOk(q.unit)) return null; out.unit = cleanText(q.unit); }
    } else return null;
    seen.add(out.id);
    return out;
  }

  /** Checks a parsed JSON value → { title, version, questions, skipped }; throws Error with a code */
  function parse(data) {
    const list = Array.isArray(data) ? data : data && Array.isArray(data.questions) ? data.questions : null;
    if (!list) throw new Error('format');
    if (list.length > MAX_QUESTIONS) throw new Error('tooMany');
    const seen = new Set();
    const questions = [];
    let skipped = 0;
    for (const q of list) { const c = cleanQuestion(q, seen); if (c) questions.push(c); else skipped++; }
    if (!questions.length) throw new Error('empty');
    const meta = Array.isArray(data) ? {} : data;
    return {
      title: textOk(meta.title) ? cleanText(meta.title) : '',
      version: isText(meta.version) ? meta.version.trim().slice(0, 40) : '',
      questions, skipped,
    };
  }

  /** given: array of answer indices (multiple choice) or a number. True only if exactly the right answers are chosen. */
  function check(q, given) {
    if (q.answers) {
      if (!Array.isArray(given)) return false;
      const set = new Set(given);
      return q.answers.every((a, i) => a.correct === set.has(i)) && [...set].every(i => Number.isInteger(i) && i >= 0 && i < q.answers.length);
    }
    return typeof given === 'number' && Math.abs(given - q.number) < 1e-9;
  }

  /** Today as YYYY-MM-DD in local time */
  const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  /** Where a question stands on a day: 'active', 'leaving' (removal announced), 'upcoming' (not yet in the test), 'removed' */
  function availability(q, day = today()) {
    if (q.removedOn && q.removedOn <= day) return 'removed';
    if (q.validFrom && q.validFrom > day) return 'upcoming';
    return q.removedOn ? 'leaving' : 'active';
  }
  /** Questions for one licence class ('' = all) and topics (empty = all); removed ones never, upcoming ones not for exams */
  function filter(questions, { cls = '', topics = [], exam = false, day = today() } = {}) {
    return questions.filter(q => (!cls || !q.classes || q.classes.includes(cls))
      && (!topics.length || topics.includes(pick(q.topic, 'de') || ''))
      && availability(q, day) !== 'removed' && !(exam && availability(q, day) === 'upcoming'));
  }
  /** Topics in catalog order: [{ key (German name, stable), label }] */
  function topics(questions, lang) {
    const map = new Map();
    for (const q of questions) {
      const key = pick(q.topic, 'de') || '';
      if (!map.has(key)) map.set(key, pick(q.topic, lang) || '');
    }
    return [...map].map(([key, label]) => ({ key, label }));
  }
  function classes(questions) {
    const set = new Set();
    for (const q of questions) for (const c of q.classes || []) set.add(c);
    return [...set].sort();
  }

  function shuffle(arr, rand = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /** Learning state of one question: { n: answered, w: wrong, s: correct in a row } */
  const stateOf = (progress, id) => progress[id] || { n: 0, w: 0, s: 0 };
  const status = st => st.s >= LEARNED ? 'learned' : st.n && st.s === 0 ? 'wrong' : st.n ? 'started' : 'new';
  function record(progress, id, ok) {
    const st = Object.assign({ n: 0, w: 0, s: 0 }, progress[id]);
    st.n++;
    if (ok) st.s++; else { st.w++; st.s = 0; }
    progress[id] = st;
    return st;
  }
  function stats(questions, progress) {
    const out = { total: questions.length, learned: 0, wrong: 0, started: 0, new: 0 };
    for (const q of questions) out[status(stateOf(progress, q.id))]++;
    return out;
  }

  /** Questions for a learning round: wrong ones first, then new ones, then started ones; learned ones only if nothing else is left */
  function learnQueue(questions, progress, size = 20, rand = Math.random) {
    const groups = { wrong: [], new: [], started: [], learned: [] };
    for (const q of questions) groups[status(stateOf(progress, q.id))].push(q);
    const order = [...shuffle(groups.wrong, rand), ...shuffle(groups.new, rand), ...shuffle(groups.started, rand)];
    return (order.length ? order : shuffle(groups.learned, rand)).slice(0, size);
  }
  const mistakes = (questions, progress) => questions.filter(q => status(stateOf(progress, q.id)) === 'wrong');

  /** Exam questions: 20 basic + 10 additional (fewer if the catalog has fewer); without basic/additional marks 30 of all */
  function composeExam(questions, rand = Math.random) {
    const marked = questions.some(q => typeof q.basic === 'boolean');
    if (!marked) return shuffle(questions, rand).slice(0, EXAM.basic + EXAM.additional);
    const basic = shuffle(questions.filter(q => q.basic !== false), rand).slice(0, EXAM.basic);
    const additional = shuffle(questions.filter(q => q.basic === false), rand).slice(0, EXAM.additional);
    return [...basic, ...additional];
  }
  /** answers: array parallel to questions (undefined = not answered) → result */
  function scoreExam(questions, answers) {
    let errors = 0, max = 0, wrongFives = 0;
    const wrong = [];
    questions.forEach((q, i) => {
      max += q.points;
      if (!check(q, answers[i])) { errors += q.points; wrong.push(i); if (q.points === 5) wrongFives++; }
    });
    return { errors, max, wrong, wrongFives, passed: errors <= EXAM.maxErrors && wrongFives < 2 };
  }

  /* Example questions, written for this app (not from the official catalog): they show how the app works
     and how a catalog file is built. Facts after StVO/StVG and the usual rules of thumb of driving schools. */
  const T = (de, en) => ({ de, en });
  const TOP = {
    rules: T('Verhalten im Straßenverkehr', 'Behaviour in traffic'),
    right: T('Vorfahrt', 'Right of way'),
    dist: T('Geschwindigkeit und Abstand', 'Speed and distance'),
    tech: T('Technik', 'Vehicle technology'),
  };
  const DEMO = {
    title: T('Beispielfragen', 'Example questions'),
    version: 'demo',
    questions: [
      { id: 'demo-01', topic: TOP.dist, basic: true, points: 4, classes: ['B'],
        text: T('Wie schnell darf ein Pkw innerhalb geschlossener Ortschaften höchstens fahren, wenn kein Schild etwas anderes erlaubt oder verlangt?', 'What is the speed limit for a car in built-up areas if no sign says otherwise?'),
        number: 50, unit: 'km/h' },
      { id: 'demo-02', topic: TOP.dist, basic: false, points: 4, classes: ['B'],
        text: T('Wie schnell darf ein Pkw außerhalb geschlossener Ortschaften (nicht auf Autobahnen und Kraftfahrstraßen) höchstens fahren, wenn kein Schild etwas anderes erlaubt oder verlangt?', 'What is the speed limit for a car outside built-up areas (not on motorways or expressways) if no sign says otherwise?'),
        number: 100, unit: 'km/h' },
      { id: 'demo-03', topic: TOP.right, basic: true, points: 5,
        text: T('Sie kommen an eine Kreuzung ohne Verkehrszeichen und ohne Ampel. Wer hat Vorfahrt?', 'You reach a junction without signs or traffic lights. Who has the right of way?'),
        answers: [
          { text: T('Wer von rechts kommt', 'Whoever comes from the right'), correct: true },
          { text: T('Wer auf der breiteren Straße fährt', 'Whoever is on the wider road'), correct: false },
          { text: T('Wer zuerst an der Kreuzung ist', 'Whoever reaches the junction first'), correct: false },
        ] },
      { id: 'demo-04', topic: TOP.dist, basic: true, points: 3,
        text: T('Wie lang ist nach der Faustformel der Reaktionsweg bei 50 km/h?', 'By the rule of thumb, how long is the reaction distance at 50 km/h?'),
        number: 15, unit: 'm' },
      { id: 'demo-05', topic: TOP.dist, basic: true, points: 3,
        text: T('Wie lang ist nach der Faustformel der Bremsweg bei einer normalen Bremsung aus 50 km/h?', 'By the rule of thumb, how long is the braking distance with normal braking from 50 km/h?'),
        number: 25, unit: 'm' },
      { id: 'demo-06', topic: TOP.dist, basic: true, points: 4,
        text: T('Wie lang ist nach den Faustformeln der Anhalteweg bei einer normalen Bremsung aus 100 km/h?', 'By the rules of thumb, how long is the stopping distance with normal braking from 100 km/h?'),
        number: 130, unit: 'm' },
      { id: 'demo-07', topic: TOP.dist, basic: false, points: 4, classes: ['B'],
        text: T('Wie lang ist nach der Faustformel der Bremsweg bei einer Gefahrbremsung aus 100 km/h?', 'By the rule of thumb, how long is the braking distance with emergency braking from 100 km/h?'),
        number: 50, unit: 'm' },
      { id: 'demo-08', topic: TOP.tech, basic: false, points: 3, classes: ['B'],
        text: T('Wie tief muss das Profil der Reifen eines Pkw gesetzlich mindestens sein?', 'What is the legal minimum tread depth of car tyres?'),
        number: 1.6, unit: 'mm' },
      { id: 'demo-09', topic: TOP.rules, basic: true, points: 5,
        text: T('Was gilt für Fahranfänger in der Probezeit beim Alkohol?', 'What applies to new drivers in their probation period regarding alcohol?'),
        answers: [
          { text: T('Sie dürfen keine alkoholischen Getränke trinken, bevor oder während sie fahren', 'They must not drink alcohol before or while driving'), correct: true },
          { text: T('Bis 0,5 Promille dürfen sie fahren', 'They may drive up to 0.5 per mille'), correct: false },
          { text: T('Bis 0,3 Promille dürfen sie fahren, wenn sie sich fahrtüchtig fühlen', 'They may drive up to 0.3 per mille if they feel fit to drive'), correct: false },
        ] },
      { id: 'demo-10', topic: TOP.rules, basic: true, points: 4,
        text: T('Was müssen Sie beim Überholen eines Radfahrers innerorts beachten?', 'What must you observe when overtaking a cyclist in a built-up area?'),
        answers: [
          { text: T('Mindestens 1,5 m seitlichen Abstand halten', 'Keep at least 1.5 m to the side'), correct: true },
          { text: T('Nur überholen, wenn der Gegenverkehr nicht behindert wird', 'Only overtake if oncoming traffic is not obstructed'), correct: true },
          { text: T('Hupen, damit der Radfahrer ganz rechts fährt', 'Honk so the cyclist keeps to the far right'), correct: false },
        ] },
      { id: 'demo-11', topic: TOP.rules, basic: true, points: 4,
        text: T('Auf einer dreistreifigen Autobahn stockt der Verkehr. Sie fahren auf dem mittleren Fahrstreifen. Wohin weichen Sie für die Rettungsgasse aus?', 'Traffic is backing up on a three-lane motorway. You are in the middle lane. Which way do you move for the emergency corridor?'),
        answers: [
          { text: T('Nach rechts', 'To the right'), correct: true },
          { text: T('Nach links', 'To the left'), correct: false },
          { text: T('Auf den Seitenstreifen', 'Onto the hard shoulder'), correct: false },
        ] },
      { id: 'demo-12', topic: TOP.rules, basic: false, points: 3, classes: ['B'],
        text: T('Wann dürfen Sie als Fahrer ein Handy benutzen?', 'When may you use a mobile phone as a driver?'),
        answers: [
          { text: T('Über eine Freisprecheinrichtung, ohne das Gerät in die Hand zu nehmen', 'With a hands-free kit, without picking up the phone'), correct: true },
          { text: T('Wenn das Fahrzeug steht und der Motor vollständig aus ist', 'When the vehicle is stationary and the engine is fully switched off'), correct: true },
          { text: T('An einer roten Ampel bei laufendem Motor kurz in der Hand', 'Briefly in your hand at a red light with the engine running'), correct: false },
        ] },
    ],
  };

  window.DrivingCatalog = { EXAM, LEARNED, DEMO, parse, pick, check, filter, files, today, availability, topics, classes, shuffle, stateOf, status, record, stats, learnQueue, mistakes, composeExam, scoreExam };
})();
