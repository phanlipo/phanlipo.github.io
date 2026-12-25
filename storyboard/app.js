/* Storyboard – page: loading the JSON, playing with speech, export, WebMCP. Model in model.js, drawing in
   render.js, files in export.js (see README.md). */
(function () {
'use strict';
Tools.i18n({
  de: {
    'err.empty': 'Bitte JSON einfügen oder eine Datei öffnen.', 'err.json': 'Kein gültiges JSON: {detail}',
    'err.designShape': 'Das Design muss ein JSON-Objekt sein.', 'err.boardShape': 'Das Storyboard muss ein JSON-Objekt mit „slides“ sein.',
    'err.noSlides': 'Das Storyboard braucht eine Liste „slides“ mit mindestens einer Folie.', 'err.tooMany': 'Höchstens {max} Folien.',
    'err.color': 'Farbe „{field}“ muss als #rrggbb angegeben sein.', 'err.image': 'Bild „{field}“{on} ist keine Data-URL bzw. kein Base64-Bild.',
    'err.imageUrl': 'Bild „{field}“{on}: Adressen im Internet lädt die App nicht – bitte als Base64 einbetten.',
    'err.imageSize': 'Bild „{field}“{on} ist zu groß (höchstens etwa 3 MB).', 'err.list': '„{field}“{on} muss eine Liste sein.',
    'err.slideShape': 'Folie {n} ist kein Objekt.', 'err.layout': 'Folie {n}: unbekanntes Layout „{value}“.',
    'err.onSlide': ' auf Folie {n}', 'err.file': 'Die Datei ließ sich nicht lesen.',
    'err.imgDecode': 'Ein Bild ließ sich nicht anzeigen und fehlt auf den Folien.',
    pause: 'Pause', play: 'Abspielen', again: 'Von vorn', counter: '{i} / {n}', noNarration: 'Kein Sprechertext auf dieser Folie.',
    canvasLabel: 'Folie {i} von {n}: {title}',
    'note.ai': 'Ton im Video mit der KI-Stimme {name}.', 'note.device': 'Für Ton im Video unter Einstellungen → Sprachausgabe eine KI-Stimme wählen – die Stimmen des Geräts lassen sich nicht aufnehmen.',
    'note.lang': 'KI-Stimmen gibt es nur für Deutsch und Englisch – das Video bleibt ohne Ton.',
    'note.unsupported': 'Die KI-Stimme {name} kann hier nicht aufnehmen – für Ton im Video Piper, Kerstin oder Supertonic wählen.',
    'note.noVideo': 'Dieser Browser kann keine Videos erzeugen (WebCodecs fehlt). Chrome, Edge oder Safari ab Version 17 gehen.',
    silentQ: 'Das Video wird ohne Ton erstellt (Gerätestimmen lassen sich nicht aufnehmen). Trotzdem erstellen?',
    'st.voice': 'Stimme wird vorbereitet …', 'st.speech': 'Sprechertext wird gesprochen … Folie {i} von {n}', 'st.video': 'Video wird erstellt … {p} %',
    'st.pdf': 'PDF wird erstellt … {p} %', 'st.done': '{name} gespeichert ({mb} MB).', 'st.cancelled': 'Abgebrochen.',
    'st.noCodec': 'Dieser Browser kann kein Video kodieren.', 'st.pdfLib': 'Der PDF-Baustein ließ sich nicht laden – einmal online öffnen.',
    'st.fail': 'Das ging schief: {msg}', 'st.voiceFail': 'Die KI-Stimme ging nicht ({msg}).', 'st.declined': 'Ohne Download der Stimme kein Ton im Video.',
    'pdf.slide': 'Folie', 'pdf.none': '(kein Sprechertext)', file: 'Storyboard',
    tooBig: 'Zu groß für den Browser-Speicher – die Folien gelten nur bis zum Neuladen. Kleinere Bilder verwenden.',
    applied: 'Übernommen', closed: 'Storyboard geschlossen', copied: 'Anleitung kopiert – jetzt in einen Chatbot einfügen.',
    replacedByAgent: 'Ein KI-Agent hat das Storyboard ersetzt', designByAgent: 'Ein KI-Agent hat das Design geändert',
    'info.board': '{title}: {n} Folien, etwa {min} Min.', 'info.design': 'Design: {name}', 'info.noDesign': 'Ohne eigenes Design (neutrale Farben).',
    'info.logo': 'Logo', 'mcp.show': 'Folie gezeigt',
    prompt_text: PROMPT_DE(),
  },
  en: {
    title: 'Storyboard', sub: 'Slides from JSON – animated, read aloud, as PDF or video',
    'setup.h': 'Load storyboard', 'setup.intro': 'Two JSON files: the corporate design (colours, font, logo as Base64) and the storyboard (slides with speaker text). The help explains the format.',
    'design.h': 'Corporate design', optional: '(optional)', 'design.label': 'Design as JSON', openFile: 'Open file',
    'board.h': 'Storyboard', 'board.label': 'Storyboard as JSON', example: 'Insert example', start: 'Show slides',
    promptHint: 'Tip: with “Copy instructions for AI” a chatbot gets the format and writes a storyboard for you.', prompt: 'Copy instructions for AI',
    prev: 'Previous slide', next: 'Next slide',
    'export.h': 'Save', 'pdf.h': 'PDF', 'pdf.slides': 'Slides only', 'pdf.notes': 'With speaker text', 'pdf.save': 'Save PDF',
    'video.h': 'Video (MP4)', captions: 'Show the speaker text as subtitles', 'video.save': 'Save video', cancel: 'Cancel',
    'manage.h': 'Storyboard & design', apply: 'Apply', settings: 'Settings', close: 'Close storyboard',
    'err.empty': 'Please paste JSON or open a file.', 'err.json': 'Not valid JSON: {detail}',
    'err.designShape': 'The design must be a JSON object.', 'err.boardShape': 'The storyboard must be a JSON object with “slides”.',
    'err.noSlides': 'The storyboard needs a list “slides” with at least one slide.', 'err.tooMany': 'At most {max} slides.',
    'err.color': 'Colour “{field}” must be given as #rrggbb.', 'err.image': 'Image “{field}”{on} is not a data URL or Base64 image.',
    'err.imageUrl': 'Image “{field}”{on}: the app does not load addresses on the internet – please embed it as Base64.',
    'err.imageSize': 'Image “{field}”{on} is too large (about 3 MB at most).', 'err.list': '“{field}”{on} must be a list.',
    'err.slideShape': 'Slide {n} is not an object.', 'err.layout': 'Slide {n}: unknown layout “{value}”.',
    'err.onSlide': ' on slide {n}', 'err.file': 'The file could not be read.',
    'err.imgDecode': 'An image could not be shown and is missing on the slides.',
    pause: 'Pause', play: 'Play', again: 'From the start', counter: '{i} / {n}', noNarration: 'No speaker text on this slide.',
    canvasLabel: 'Slide {i} of {n}: {title}',
    'note.ai': 'Sound in the video with the AI voice {name}.', 'note.device': 'For sound in the video, choose an AI voice under Settings → Speech output – device voices cannot be recorded.',
    'note.lang': 'AI voices exist only for German and English – the video stays silent.',
    'note.unsupported': 'The AI voice {name} cannot record here – for sound in the video choose Piper, Kerstin or Supertonic.',
    'note.noVideo': 'This browser cannot make videos (WebCodecs is missing). Chrome, Edge or Safari 17 and later work.',
    silentQ: 'The video will be made without sound (device voices cannot be recorded). Make it anyway?',
    'st.voice': 'Preparing the voice …', 'st.speech': 'Speaking the speaker text … slide {i} of {n}', 'st.video': 'Making the video … {p} %',
    'st.pdf': 'Making the PDF … {p} %', 'st.done': '{name} saved ({mb} MB).', 'st.cancelled': 'Cancelled.',
    'st.noCodec': 'This browser cannot encode video.', 'st.pdfLib': 'The PDF module could not be loaded – open the app online once.',
    'st.fail': 'That went wrong: {msg}', 'st.voiceFail': 'The AI voice did not work ({msg}).', 'st.declined': 'Without downloading the voice there is no sound in the video.',
    'pdf.slide': 'Slide', 'pdf.none': '(no speaker text)', file: 'Storyboard',
    tooBig: 'Too large for browser storage – the slides only last until the page is reloaded. Use smaller images.',
    applied: 'Applied', closed: 'Storyboard closed', copied: 'Instructions copied – now paste them into a chatbot.',
    replacedByAgent: 'An AI agent replaced the storyboard', designByAgent: 'An AI agent changed the design',
    'info.board': '{title}: {n} slides, about {min} min.', 'info.design': 'Design: {name}', 'info.noDesign': 'No own design (neutral colours).',
    'info.logo': 'Logo', 'mcp.show': 'Slide shown',
    prompt_text: PROMPT_EN(),
  },
});
const t = Tools.t, $ = Tools.$, log = Tools.diag.log;

/* ---------- Instructions for a chatbot (the format in short) ---------- */
function PROMPT_DE() {
  return 'Schreibe ein Storyboard für eine kurze animierte Präsentation als JSON (nur das JSON, ohne Erklärungen).\n'
    + 'Format: { "title": "…", "lang": "de", "format": "16:9", "transition": "fade", "slides": [ … ] }\n'
    + 'Jede Folie: { "layout": "…", …Felder…, "narration": "Sprechertext, 1–4 Sätze, natürlich gesprochen" }\n'
    + 'Layouts und Felder:\n'
    + '- "title" / "end": "title", "subtitle"\n- "bullets": "title", "bullets" (2–5 kurze Punkte)\n- "text": "title", "text"\n'
    + '- "quote": "quote", "author"\n- "stat": "value" (z. B. "35 %"), "label"\n'
    + '- "two-columns": "title", "left": { "title", "bullets" }, "right": { "title", "bullets" }\n'
    + 'Optional je Folie: "duration" (Mindestsekunden), "transition" ("fade", "slide", "zoom", "none").\n'
    + 'Beginne mit einer "title"-Folie und ende mit einer "end"-Folie. Folientexte kurz, Details in "narration".\n'
    + 'Thema: ';
}
function PROMPT_EN() {
  return 'Write a storyboard for a short animated presentation as JSON (only the JSON, no explanations).\n'
    + 'Format: { "title": "…", "lang": "en", "format": "16:9", "transition": "fade", "slides": [ … ] }\n'
    + 'Each slide: { "layout": "…", …fields…, "narration": "speaker text, 1–4 sentences, natural spoken language" }\n'
    + 'Layouts and fields:\n'
    + '- "title" / "end": "title", "subtitle"\n- "bullets": "title", "bullets" (2–5 short points)\n- "text": "title", "text"\n'
    + '- "quote": "quote", "author"\n- "stat": "value" (e.g. "35 %"), "label"\n'
    + '- "two-columns": "title", "left": { "title", "bullets" }, "right": { "title", "bullets" }\n'
    + 'Optional per slide: "duration" (minimum seconds), "transition" ("fade", "slide", "zoom", "none").\n'
    + 'Start with a "title" slide and end with an "end" slide. Keep slide texts short, details go into "narration".\n'
    + 'Topic: ';
}

/* ---------- State ----------
   storyboard.design.v1 / storyboard.board.v1: the JSON texts as the user wrote them (strings)
   storyboard.settings.v1: { pdf: 'slides'|'notes', res: 720|1080, captions, slide } */
const K = { design: 'storyboard.design.v1', board: 'storyboard.board.v1', settings: 'storyboard.settings.v1' };
const settings = Object.assign({ pdf: 'slides', res: 720, captions: false, slide: 0 }, Tools.load(K.settings, {}));
if (![720, 1080].includes(settings.res)) settings.res = 720;
const saveSettings = () => Tools.save(K.settings, settings);
let designText = Tools.load(K.design, '') || '', boardText = Tools.load(K.board, '') || '';
let design = null, board = null, images = new Map(), idx = 0;
let playing = false, run = 0, exporting = false, cancelled = false;

function errText(e) {
  if (!e || !e.code) return t('st.fail', { msg: String(e && e.message || e) });
  const on = e.n ? t('err.onSlide', { n: e.n }) : '';
  return t('err.' + e.code, { detail: e.detail || '', max: e.max, field: e.field || '', n: e.n, on, value: e.value || '' });
}
// Both texts → design and board, or the errors per field
function parseBoth(dText, bText) {
  const out = { errors: {} };
  try { out.board = SB.parseBoard(bText); } catch (e) { out.errors.board = e; }
  if (String(dText || '').trim()) { try { out.design = SB.parseDesign(dText); } catch (e) { out.errors.design = e; } }
  else out.design = out.board && out.board.design ? out.board.design : null;
  return out;
}
async function decodeImages() {
  const urls = new Set([design && design.logo, ...board.slides.map(s => s.image)].filter(Boolean));
  const next = new Map();
  for (const url of urls) {
    if (images.has(url)) { next.set(url, images.get(url)); continue; }
    const img = new Image();
    img.src = url;
    try { await img.decode(); next.set(url, img); }
    catch (e) { log('image not decodable', { type: url.slice(5, url.indexOf(';')) }); Tools.toast(t('err.imgDecode')); }
  }
  images = next;
}
// Use parsed texts: store, decode the pictures, show
async function use(dText, bText, parsed, { keepSlide = false } = {}) {
  stopPlay();
  designText = dText; boardText = bText;
  design = parsed.design; board = parsed.board;
  const okD = Tools.save(K.design, designText), okB = Tools.save(K.board, boardText);
  if (!okD || !okB) { Tools.notSaved(t('tooBig')); log('storage full', { design: designText.length, board: boardText.length }); }
  idx = keepSlide ? Math.min(idx, board.slides.length - 1) : 0;
  settings.slide = idx; saveSettings();
  await decodeImages();
  log('storyboard used', { slides: board.slides.length, format: board.format, design: !!design, logo: !!(design && design.logo) });
  render();
}

/* ---------- Showing ---------- */
const ctx = $('canvas').getContext('2d');
let durs = [];   // estimated length of every slide (preview)
const rate = () => SpeechUI.get().rate;
const estDurs = () => board.slides.map(s => SB.slideDuration(s, SB.estimate(s.narration, rate())));
function sizeCanvas() {
  const c = $('canvas'), r = c.getBoundingClientRect();
  const k = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(2, Math.min(1920, Math.round(r.width * k))), h = Math.max(2, Math.min(1920, Math.round(r.height * k)));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
}
function draw(t = 0, still = true) {
  if (!board) return;
  sizeCanvas();
  const c = $('canvas');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  SBRender.frame(ctx, { W: c.width, H: c.height, board, design, images, index: idx, t, dur: durs[idx] || 6, prevDur: idx ? durs[idx - 1] : 0, still });
}
let partsNow = [], partNow = -1;
function renderNarration() {
  const s = board.slides[idx], p = $('narration');
  p.classList.toggle('empty', !s.narration);
  if (!s.narration) { p.textContent = t('noNarration'); return; }
  p.replaceChildren(...partsNow.map((x, i) => {
    const span = document.createElement('span');
    span.className = 'part' + (i === partNow ? ' now' : '');
    span.textContent = x.text;
    return span;
  }).flatMap((s2, i) => (i ? [document.createTextNode(' '), s2] : [s2])));
}
function renderSlideInfo() {
  const s = board.slides[idx], n = board.slides.length;
  $('counter').textContent = t('counter', { i: Tools.fmt(idx + 1, 0), n: Tools.fmt(n, 0) });
  $('canvas').setAttribute('aria-label', t('canvasLabel', { i: idx + 1, n, title: s.title || s.quote || s.value || board.title || '' }));
  $('btnPrev').disabled = idx === 0;
  $('btnNext').disabled = idx >= n - 1;
  partsNow = Speech.splitText(s.narration || '', 200);
  if (!playing) partNow = -1;
  renderNarration();
}
function renderPlay() {
  const atEnd = !playing && idx === board.slides.length - 1 && board.slides.length > 1 && lastEnded;
  $('playLabel').textContent = t(playing ? 'pause' : atEnd ? 'again' : 'play');
  $('btnPlay').querySelector('use').setAttribute('href', '../assets/icons.svg#' + (playing ? 'player-pause' : 'player-play'));
}
function renderVoiceNote() {
  const v = voiceForVideo();
  const txt = videoOk === false ? t('note.noVideo') : v.ok ? t('note.ai', { name: v.name }) : t('note.' + v.why, { name: v.name || '' });
  $('voiceNoteText').textContent = txt;
  $('btnVideo').disabled = exporting || videoOk === false;
  $('btnPdf').disabled = exporting;
}
function renderInfo() {
  const box = $('designInfo');
  box.replaceChildren();
  if (board) {
    const total = estDurs().reduce((a, b) => a + b, 0);
    const p = document.createElement('span');
    p.textContent = t('info.board', { title: board.title || t('file'), n: board.slides.length, min: Tools.fmt(Math.max(0.1, total / 60), 1) });
    box.append(p, document.createElement('br'));
  }
  if (design) {
    if (design.logo && images.get(design.logo)) { const img = document.createElement('img'); img.src = design.logo; img.alt = t('info.logo'); box.append(img); }
    const sw = document.createElement('span'); sw.className = 'swatches';
    for (const c of ['primary', 'secondary', 'accent', 'background', 'text']) { const s = document.createElement('span'); s.style.background = design.colors[c]; s.title = c; sw.append(s); }
    const n = document.createElement('span'); n.textContent = t('info.design', { name: design.name || '–' });
    box.append(sw, n);
  } else { const n = document.createElement('span'); n.textContent = t('info.noDesign'); box.append(n); }
}
function render() {
  const has = !!board;
  $('setup').hidden = has;
  $('player').hidden = $('export').hidden = !has;
  $('manage').hidden = !has;
  $('btnClose').hidden = !has;
  $('designEdit').value = designText; $('boardEdit').value = boardText;
  $('designEditErr').textContent = $('boardEditErr').textContent = '';
  for (const b of document.querySelectorAll('#pdfMode button')) b.setAttribute('aria-pressed', String(b.dataset.mode === settings.pdf));
  for (const b of document.querySelectorAll('#res button')) b.setAttribute('aria-pressed', String(+b.dataset.res === settings.res));
  $('optCaptions').checked = settings.captions;
  setPresenting();
  if (!has) { $('designText').value = designText; $('boardText').value = boardText; return; }
  const [fw, fh] = SB.FORMATS[board.format];
  $('screen').style.setProperty('--ar', String(fw / fh));
  $('screenWrap').style.setProperty('--ar', String(fw / fh));
  $('boardTitle').textContent = board.title || t('file');
  durs = estDurs();
  renderSlideInfo(); renderPlay(); renderVoiceNote(); renderInfo();
  requestAnimationFrame(() => draw());
}

/* ---------- Playing: slide by slide, the speaker text read aloud ---------- */
const speech = SpeechUI.reader({ worker: 'tts-worker.js', log });
SpeechUI.settings($('speechSet'), { ai: 'tts-worker.js' });
let raf = 0, lastEnded = false;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function stopPlay() {
  if (!playing) return;
  playing = false; run++;
  speech.stop();
  cancelAnimationFrame(raf);
  Tools.wakeLock.release('play');
  partNow = -1;
  if (board) { renderPlay(); renderNarration(); draw(); }
}
async function play() {
  if (!board || playing) return;
  if (lastEnded && idx === board.slides.length - 1) idx = 0;
  lastEnded = false;
  playing = true;
  const my = ++run;
  Tools.wakeLock.hold('play');
  renderPlay();
  log('play', { from: idx + 1 });
  durs = estDurs();
  while (my === run && idx < board.slides.length) {
    const slide = board.slides[idx];
    renderSlideInfo();
    const t0 = performance.now();
    const loop = () => { if (my !== run) return; draw((performance.now() - t0) / 1000, false); raf = requestAnimationFrame(loop); };
    loop();
    if (slide.narration) {
      await sleep(SB.LEAD_S * 1000);
      if (my !== run) return;
      const how = await speech.speak(partsNow, { lang: board.lang || Tools.lang(), onPart: i => { if (my === run) { partNow = i; renderNarration(); } } });
      if (my !== run) return;
      if (how === 'cancelled' || how === 'failed') { log('play stopped', { how }); stopPlay(); return; }
      partNow = -1; renderNarration();
    }
    // stay until the builds are done and the minimum time is over
    const el = (performance.now() - t0) / 1000;
    const need = Math.max(slide.narration ? el + SB.TAIL_S : durs[idx], slide.duration || 0, SB.buildEnd(slide, durs[idx]) + 0.8);
    await sleep(Math.max(0, need - el) * 1000);
    if (my !== run) return;
    cancelAnimationFrame(raf);
    if (idx >= board.slides.length - 1) break;
    idx++; settings.slide = idx; saveSettings();
  }
  if (my !== run) return;
  lastEnded = true;
  playing = false;
  Tools.wakeLock.release('play');
  renderSlideInfo(); renderPlay(); draw();
  log('play ended');
}
function go(i) {
  if (!board) return;
  i = Math.max(0, Math.min(board.slides.length - 1, i));
  const was = playing;
  stopPlay();
  lastEnded = false;
  idx = i; settings.slide = idx; saveSettings();
  renderSlideInfo(); renderPlay(); draw();
  if (was) play();
}
$('btnPlay').addEventListener('click', () => { if (playing) stopPlay(); else { Speech.audioContext(); play(); } });
$('btnPrev').addEventListener('click', () => go(idx - 1));
$('btnNext').addEventListener('click', () => go(idx + 1));
// a tap on the slide turns the page – in the presentation with hidden bars it only brings the bars back
$('canvas').addEventListener('click', () => { if (tapShows) { tapShows = false; return; } if (!playing) go(idx + 1); });
document.addEventListener('keydown', e => {
  if (!board || $('player').hidden || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.closest('input, textarea, select, [contenteditable], dialog, .menu, nav')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(idx + 1); }
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(idx - 1); }
  else if (e.key === ' ' && e.target === document.body) { e.preventDefault(); $('btnPlay').click(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopPlay(); });
new ResizeObserver(() => { if (board && !playing) draw(); }).observe($('screen'));

/* ---------- Presentation mode: the page in full screen (header button of common.js) with a storyboard ----------
   Only the slide on black; header and bar slide away after 3 s and come back with a tap or a mouse move.
   Not in the installed app's own full screen (display mode): there the page stays as it is. */
const pageFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const presenting = () => document.body.classList.contains('presenting');
const barsHidden = () => document.body.classList.contains('bars-hidden');
let hideTimer = 0;
function armHide() {
  clearTimeout(hideTimer);
  if (!presenting()) return;
  hideTimer = setTimeout(() => {
    const m = Tools.menu.element(), a = document.activeElement;
    // keep the bars while the menu is open or a keyboard user is in them
    if ((m && m.open) || (a && a.closest('body>header, .player-bar') && a.matches(':focus-visible'))) { armHide(); return; }
    document.body.classList.add('bars-hidden');
    if (a && a.closest('body>header, .player-bar')) a.blur();
  }, 3000);
}
function showBars() { document.body.classList.remove('bars-hidden'); armHide(); }
function setPresenting() {
  const on = pageFull() && !!board;
  if (on === presenting()) return;
  document.body.classList.toggle('presenting', on);
  if (on) armHide(); else { clearTimeout(hideTimer); document.body.classList.remove('bars-hidden'); }
  log('presentation mode', { on });
  requestAnimationFrame(() => { if (!playing) draw(); });
}
Tools.fullscreen.onChange(setPresenting);
let tapShows = false;
$('canvas').addEventListener('pointerdown', () => { tapShows = barsHidden(); });
document.addEventListener('pointerdown', () => { if (presenting()) showBars(); });
document.addEventListener('pointermove', e => { if (presenting() && e.pointerType === 'mouse') showBars(); });
document.addEventListener('keydown', e => { if (presenting() && !/^(Arrow(Left|Right)|Page(Up|Down)| )$/.test(e.key)) showBars(); });

/* ---------- Loading: setup form and the editor in the menu ---------- */
let openTarget = null;
for (const b of document.querySelectorAll('[data-open]')) b.addEventListener('click', () => { openTarget = b.dataset.open; $('file').value = ''; $('file').click(); });
$('file').addEventListener('change', async () => {
  const f = $('file').files[0];
  if (!f || !openTarget) return;
  const field = { design: 'designText', board: 'boardText', designEdit: 'designEdit', boardEdit: 'boardEdit' }[openTarget];
  try {
    const text = await f.text();
    $(field).value = text;
    log('file opened', { target: openTarget, bytes: f.size });
    $({ designText: 'designErr', boardText: 'boardErr', designEdit: 'designEditErr', boardEdit: 'boardEditErr' }[field]).textContent = '';
  } catch (e) { log('file not readable', e); Tools.toast(t('err.file')); }
});
$('btnExample').addEventListener('click', () => {
  $('designText').value = JSON.stringify(SB.exampleDesign(), null, 2);
  $('boardText').value = JSON.stringify(SB.exampleBoard(Tools.lang()), null, 2);
  $('designErr').textContent = $('boardErr').textContent = '';
  log('example inserted');
});
$('btnStart').addEventListener('click', async () => {
  const d = $('designText').value, b = $('boardText').value;
  const p = parseBoth(d, b);
  $('designErr').textContent = p.errors.design ? errText(p.errors.design) : '';
  $('boardErr').textContent = p.errors.board ? errText(p.errors.board) : '';
  if (p.errors.design || p.errors.board) { log('json rejected', { design: p.errors.design && p.errors.design.code, board: p.errors.board && p.errors.board.code }); return; }
  await use(d, b, p);
  $('player').scrollIntoView({ block: 'start' });
});
async function applyEdit(which) {
  const d = which === 'design' ? $('designEdit').value : designText;
  const b = which === 'board' ? $('boardEdit').value : boardText;
  const p = parseBoth(d, b);
  const e = p.errors[which] || (which === 'design' ? null : p.errors.design);
  $(which + 'EditErr').textContent = e ? errText(e) : '';
  if (e || p.errors.board) return;
  const before = { d: designText, b: boardText };
  await use(d, b, p, { keepSlide: which === 'design' });
  Tools.menu.close();
  Tools.undo(t('applied'), async () => { await use(before.d, before.b, parseBoth(before.d, before.b), { keepSlide: which === 'design' }); });
}
$('btnDesignApply').addEventListener('click', () => applyEdit('design'));
$('btnBoardApply').addEventListener('click', () => applyEdit('board'));
$('btnClose').addEventListener('click', () => {
  const before = { d: designText, b: boardText };
  stopPlay();
  board = null;
  Tools.remove(K.board);
  boardText = '';
  Tools.menu.close();
  render();
  log('storyboard closed');
  Tools.undo(t('closed'), async () => { await use(before.d, before.b, parseBoth(before.d, before.b)); });
});
const copyPrompt = async () => { await Tools.copyText(t('prompt_text')); Tools.toast(t('copied')); log('prompt copied'); };
$('btnPrompt').addEventListener('click', copyPrompt);
$('btnPromptMenu').addEventListener('click', () => { copyPrompt(); Tools.menu.close(); });

/* ---------- Export ---------- */
for (const b of document.querySelectorAll('#pdfMode button')) b.addEventListener('click', () => { settings.pdf = b.dataset.mode; saveSettings(); render(); });
for (const b of document.querySelectorAll('#res button')) b.addEventListener('click', () => { settings.res = +b.dataset.res; saveSettings(); render(); });
$('optCaptions').addEventListener('change', e => { settings.captions = e.target.checked; saveSettings(); });
let videoOk = null;
SBExport.canVideo().then(ok => { videoOk = ok; log('video support', { ok }); if (board) renderVoiceNote(); });
SpeechUI.onChange(() => { if (board) { durs = estDurs(); renderVoiceNote(); renderInfo(); } });

// The voice for the sound of the video: only AI voices give samples
function voiceForVideo() {
  const base = String(board && board.lang || Tools.lang()).slice(0, 2).toLowerCase();
  if (base !== 'de' && base !== 'en') return { ok: false, why: 'lang' };
  const choice = SpeechUI.get()[base];
  const v = Speech.parse(choice);
  if (v.engine === 'browser') return { ok: false, why: 'device' };
  const name = Speech.voiceName(choice);
  if (!videoClient().supports(v.engine, v.voice)) return { ok: false, why: 'unsupported', name };
  return { ok: true, engine: v.engine, voice: v.voice, lang: base, name, choice };
}
let client = null;
const videoClient = () => client || (client = Speech.client({ onnx: 'tts-worker.js', log }));
const status = (msg, err) => { $('status').textContent = msg; $('status').className = err ? 'muted err' : 'muted'; };
function progress(p) { const pr = $('prog'); if (p == null) { pr.removeAttribute('value'); return; } pr.value = Math.round(p * 100); }
async function runExport(fn) {
  if (exporting || !board) return;
  stopPlay();
  exporting = true; cancelled = false;
  $('btnCancel').hidden = false; $('prog').hidden = false; progress(null);
  renderVoiceNote();
  Tools.wakeLock.hold('export');
  try {
    const file = await fn();
    if (file) {
      Tools.download(file);
      status(t('st.done', { name: file.name, mb: Tools.fmt(file.size / 1e6, 1) }));
    }
  } catch (e) {
    log('export failed', { code: e.code || null }, e);
    if (e.code === 'cancelled') status(t('st.cancelled'));
    else if (e.code === 'noCodec') status(t('st.noCodec'), true);
    else if (e.code === 'pdfLib') status(t('st.pdfLib'), true);
    else if (e.code === 'declined') status(t('st.declined'), true);
    else if (e.code === 'voice') status(t('st.voiceFail', { msg: e.message }), true);
    else status(t('st.fail', { msg: e.message || String(e) }), true);
  } finally {
    exporting = false;
    $('btnCancel').hidden = true; $('prog').hidden = true;
    Tools.wakeLock.release('export');
    renderVoiceNote();
  }
}
const fileName = () => (board.title || t('file')).replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Storyboard';
$('btnCancel').addEventListener('click', () => { cancelled = true; });
$('btnPdf').addEventListener('click', () => runExport(async () => {
  const t0 = performance.now();
  status(t('st.pdf', { p: 0 }));
  const file = await SBExport.pdf({ board, design, images, notes: settings.pdf === 'notes', name: fileName(),
    labels: { slide: t('pdf.slide'), none: t('pdf.none') }, cancelled: () => cancelled,
    onProgress: p => { progress(p); status(t('st.pdf', { p: Math.round(p * 100) })); } });
  log('pdf built', { mode: settings.pdf, slides: board.slides.length, bytes: file.size, ms: Math.round(performance.now() - t0) });
  return file;
}));
// Speaker text of every slide with the samples of the AI voice
async function synthesize(v) {
  const cl = videoClient();
  const kind = cl.kindFor(v.engine, v.voice);
  const base = { engine: v.engine, lang: v.lang, voice: v.voice, speed: rate(), steps: 8, device: 'auto' };
  const have = await Speech.downloaded(v.engine, v.voice);
  if (!have) {
    const ok = await Tools.confirm(t('sui.dlQ', { name: v.name, mb: Tools.fmt(Speech.downloadMb(v.engine, v.voice), 0) }), { action: 'download' });
    if (!ok) throw Object.assign(new Error('declined'), { code: 'declined' });
    log('ai voice download', { engine: v.engine });
  }
  status(t('st.voice'));
  try {
    await cl.ask(kind, { type: 'load', ...base }, { onProgress: d => { if (d.total > 1e6) progress(d.loaded / d.total); } });
  } catch (e) { throw Object.assign(new Error(e.message || 'load'), { code: 'voice' }); }
  const n = board.slides.length, out = [];
  for (let i = 0; i < n; i++) {
    if (cancelled) throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
    status(t('st.speech', { i: i + 1, n })); progress(i / n);
    const parts = Speech.splitText(board.slides[i].narration || '', 200);
    for (const p of parts) {
      try { const a = await cl.ask(kind, { type: 'speak', ...base, text: p.text }); p.samples = a.samples; p.sampleRate = a.sampleRate; }
      catch (e) { throw Object.assign(new Error(e.message || 'speak'), { code: 'voice' }); }
    }
    out.push(parts);
  }
  return out;
}
$('btnVideo').addEventListener('click', () => runExport(async () => {
  const t0 = performance.now();
  const v = voiceForVideo();
  let parts;
  if (v.ok) parts = await synthesize(v);
  else {
    if (!await Tools.confirm(t('silentQ'), { action: 'ok' })) { status(''); return null; }
    parts = board.slides.map(s => Speech.splitText(s.narration || '', 200));
  }
  const timeline = SBExport.timeline(board, parts, rate());
  status(t('st.video', { p: 0 })); progress(0);
  const file = await SBExport.video({ board, design, images, timeline, short: settings.res, captions: settings.captions, name: fileName(),
    cancelled: () => cancelled, onProgress: p => { progress(p); status(t('st.video', { p: Math.round(p * 100) })); } });
  log('video saved', { sound: !!v.ok, res: settings.res, captions: settings.captions, bytes: file.size, ms: Math.round(performance.now() - t0) });
  return file;
}));

/* ---------- Start ---------- */
(async () => {
  if (boardText) {
    const p = parseBoth(designText, boardText);
    if (!p.errors.board && !p.errors.design) {
      design = p.design; board = p.board;
      idx = Math.max(0, Math.min(board.slides.length - 1, settings.slide | 0));
      await decodeImages();
    } else log('stored storyboard not readable', { board: p.errors.board && p.errors.board.code, design: p.errors.design && p.errors.design.code });
  }
  render();
})();
Tools.onLang(() => { render(); });
Tools.theme.onChange(() => renderInfo());
Tools.diag.info(() => ({
  slides: board ? board.slides.length : 0, format: board ? board.format : null, slide: idx + 1,
  layouts: board ? [...new Set(board.slides.map(s => s.layout))].join(',') : '', design: !!design, logo: !!(design && design.logo),
  images: images.size, playing, exporting, video: videoOk, pdf: settings.pdf, res: settings.res, captions: settings.captions,
}));

/* ---------- WebMCP ---------- */
const summary = () => ({
  title: board.title, lang: board.lang || null, format: board.format, transition: board.transition,
  current: idx + 1,
  design: design ? { name: design.name, colors: design.colors, font: design.fontName, hasLogo: !!design.logo, logoPosition: design.logoPosition, footer: design.footer } : null,
  slides: board.slides.map((s, i) => {
    const o = { number: i + 1, layout: s.layout };
    for (const k of ['title', 'subtitle', 'text', 'quote', 'author', 'caption', 'value', 'label']) if (s[k]) o[k] = s[k];
    if (s.bullets.length) o.bullets = s.bullets;
    if (s.layout === 'two-columns') { o.left = s.left; o.right = s.right; }
    if (s.image) o.hasImage = true;
    if (s.narration) o.narration = s.narration;
    if (s.duration) o.duration = s.duration;
    return o;
  }),
});
// Errors for agents in English, whatever the language of the page
const mcpErr = e => {
  if (!e || !e.code) throw new Error(String(e && e.message || e));
  throw new Error(`Invalid JSON (${e.code})` + (e.field ? `, field "${e.field}"` : '') + (e.n ? `, slide ${e.n}` : '')
    + (e.value ? `, value "${e.value}"` : '') + (e.max ? `, at most ${e.max}` : '') + (e.detail ? `: ${e.detail}` : ''));
};
Tools.mcp.register({
  name: 'get_storyboard', title: 'Read the storyboard', readOnly: true, untrusted: true,
  description: 'Reads the storyboard shown in the app: title, language, format, the corporate design (colours, font, whether there is a logo) and every slide with its layout, texts and speaker text (narration), plus the slide shown now.',
  execute: () => (board ? summary() : { loaded: false }),
});
Tools.mcp.register({
  name: 'set_storyboard', title: 'Put in a storyboard',   // no label: the undo toast says what happened
  description: 'Replaces the storyboard with a new one, as if the user pasted it, and shows its first slide. The user can undo it. Format: { "title", "lang" ("de", "en", …), "format" ("16:9", "9:16", "1:1", "4:3"), "transition" ("fade", "slide", "zoom", "none"), "slides": [ { "layout": "title" | "end" (title, subtitle) | "bullets" (title, bullets: up to 8 strings) | "text" (title, text) | "quote" (quote, author) | "stat" (value such as "35 %", label) | "two-columns" (title, left/right: { title, bullets }) | "image" (title, image as data URL, caption), "narration": "speaker text", "duration": minimum seconds } ] } – at most 100 slides. The corporate design stays as it is. Returns the number of slides and the estimated length.',
  inputSchema: { type: 'object', properties: {
    storyboard: { type: 'object', description: 'The storyboard as described.' },
  }, required: ['storyboard'], additionalProperties: false },
  execute: async ({ storyboard }) => {
    if (exporting) throw new Error('An export is running – try again when it is done.');
    let parsed;
    try { parsed = SB.parseBoard(storyboard); } catch (e) { mcpErr(e); }
    const before = { d: designText, b: boardText };
    const text = JSON.stringify(storyboard, null, 2);
    await use(designText, text, { design: String(designText).trim() ? design : parsed.design, board: parsed });
    Tools.undo(t('replacedByAgent'), async () => { if (before.b) await use(before.d, before.b, parseBoth(before.d, before.b)); else $('btnClose').click(); });
    return { slides: board.slides.length, estimatedSeconds: Math.round(estDurs().reduce((a, b) => a + b, 0)) };
  },
});
Tools.mcp.register({
  name: 'set_design', title: 'Change the corporate design',
  description: 'Changes the corporate design of the slides: only the given fields change, the rest stays. Colours as #rrggbb; logo as a data URL or Base64 image (PNG, JPEG, WebP, GIF, SVG), an empty string removes it. The user can undo it. Needs a storyboard to be loaded. Returns the design now used.',
  inputSchema: { type: 'object', properties: {
    name: { type: 'string', maxLength: 80 },
    colors: { type: 'object', properties: {
      primary: { type: 'string', pattern: '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$' }, secondary: { type: 'string', pattern: '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$' },
      background: { type: 'string', pattern: '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$' }, text: { type: 'string', pattern: '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$' },
      accent: { type: 'string', pattern: '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$' },
    }, additionalProperties: false },
    font: { type: 'string', maxLength: 60, description: '"sans", "serif", "rounded", "mono" or a font family name of the device.' },
    logo: { type: 'string', maxLength: 4000000 },
    logoPosition: { type: 'string', enum: SB.POSITIONS },
    footer: { type: 'string', maxLength: 120 },
  }, additionalProperties: false },
  execute: async args => {
    if (!board) throw new Error('No storyboard is loaded.');
    if (exporting) throw new Error('An export is running – try again when it is done.');
    let old = {};
    try { old = String(designText).trim() ? SB.parseJson(designText) : board.design ? JSON.parse(JSON.stringify(SB.parseJson(boardText).design)) : {}; } catch (_) { old = {}; }
    const next = { ...old, ...args, colors: { ...(old.colors || {}), ...(args.colors || {}) } };
    let parsed;
    try { parsed = SB.parseDesign(next); } catch (e) { mcpErr(e); }
    const before = { d: designText, b: boardText };
    await use(JSON.stringify(next, null, 2), boardText, { design: parsed, board }, { keepSlide: true });
    Tools.undo(t('designByAgent'), async () => { await use(before.d, before.b, parseBoth(before.d, before.b), { keepSlide: true }); });
    return { name: parsed.name, colors: parsed.colors, font: parsed.fontName, hasLogo: !!parsed.logo, logoPosition: parsed.logoPosition, footer: parsed.footer };
  },
});
Tools.mcp.register({
  name: 'show_slide', title: 'Show a slide', label: 'mcp.show',
  description: 'Shows one slide of the storyboard in the app (stops playing). Returns its texts.',
  inputSchema: { type: 'object', properties: {
    number: { type: 'integer', minimum: 1, maximum: SB.LIMITS.slides, description: 'Slide number, starting at 1.' },
  }, required: ['number'], additionalProperties: false },
  execute: ({ number }) => {
    if (!board) throw new Error('No storyboard is loaded.');
    if (number > board.slides.length) throw new Error(`There are only ${board.slides.length} slides.`);
    stopPlay(); go(number - 1);
    return summary().slides[idx];
  },
});
})();
