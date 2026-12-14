// Musik-Generator – page script. worker.js downloads and runs the models (music or sound effects, kind 'music' |
// 'sfx'); the page splits the description into tokens (tokenizer of transformers.js, nothing else of it), shows
// the progress, plays and keeps the pieces.
// The description is never logged – diagnostics hold only lengths, steps, devices and times.
(function () {
'use strict';
const { $, load, save, toast, fmt } = Tools;
Tools.i18n({
  de: {
    kind: 'Art', 'kind.music': 'Musik', 'kind.sfx': 'Geräusche',
    promptLabel: 'Wie soll die Musik klingen?', promptPh: 'z. B. calm solo piano, 90 BPM',
    hint: 'Auf Englisch beschreiben: Instrumente, Stil, Stimmung, Tempo (z. B. „lo-fi hip hop beat, mellow, 80 BPM“).',
    'promptLabel.sfx': 'Welches Geräusch?', 'promptPh.sfx': 'z. B. dog barking in the distance',
    'hint.sfx': 'Auf Englisch beschreiben: was klingt, wie und wo (z. B. „heavy wooden door slamming shut in an empty hall“).',
    go: 'Musik machen', 'go.sfx': 'Geräusch machen', 'h.result': 'Musik', 'h.result.sfx': 'Geräusch',
    empty: 'Noch keine Musik. Beschreibung eingeben und „Musik machen“ tippen.', 'empty.sfx': 'Noch kein Geräusch. Beschreibung eingeben und „Geräusch machen“ tippen.',
    stop: 'Stopp', 'ex.1': 'Klavier', 'ex.2': 'Lo-Fi-Beat', 'ex.3': 'Gitarre', 'ex.4': 'Orchester', 'ex.5': 'Synthwave', 'ex.6': 'Schlagzeug',
    'sx.1': 'Hund', 'sx.2': 'Gewitter', 'sx.3': 'Tür', 'sx.4': 'Schritte', 'sx.5': 'Laser', 'sx.6': 'Applaus',
    sec: '{n} s', needPrompt: 'Erst eine Beschreibung eingeben.',
    toDownload: 'Beim ersten Stück wird das Modell heruntergeladen (ca. {size}) – am besten im WLAN.',
    'toDownload.sfx': 'Beim ersten Geräusch wird das Geräusch-Modell heruntergeladen (ca. {size}) – am besten im WLAN.',
    partly: 'Das Modell ist teilweise heruntergeladen – beim nächsten Mal geht es weiter (es fehlen ca. {size}).',
    downloaded: 'Heruntergeladen', noModel: 'Noch nicht heruntergeladen', partlyShort: 'teilweise heruntergeladen',
    modelLine: '{m}: {state} (ca. {size}).', 'm.music': 'Musik', 'm.sfx': 'Geräusche',
    sharedNote: ' Beide teilen sich ca. {size}; zusammen offline nutzbar, sobald heruntergeladen.',
    usage: ' Speicher der Seite insgesamt: {u}.',
    confirmRest: 'Für das nächste Stück fehlen noch Teile des KI-Modells (ca. {size}), die die App von Hugging Face lädt. Die Beschreibung bleibt auf dem Gerät. Jetzt laden?',
    confirmDownload: 'Für das erste Stück lädt die App einmalig das KI-Modell Stable Audio 3 von Hugging Face (ca. {size}). Die Beschreibung bleibt auf dem Gerät. Jetzt laden? Am besten im WLAN.',
    'confirmRest.sfx': 'Für Geräusche fehlen noch Teile des KI-Modells Stable Audio 3 SFX (ca. {size}), die die App von Hugging Face lädt. Die Beschreibung bleibt auf dem Gerät. Jetzt laden? Am besten im WLAN.',
    'confirmDownload.sfx': 'Für das erste Geräusch lädt die App einmalig das KI-Modell Stable Audio 3 SFX von Hugging Face (ca. {size}). Die Beschreibung bleibt auf dem Gerät. Jetzt laden? Am besten im WLAN.',
    noSpace: 'Nicht genug freier Speicher auf dem Gerät für das Modell (ca. {size}). Bitte Platz schaffen.',
    downloading: 'Modell wird geladen … {a} von {b}', fileOf: ' (Datei {i} von {n})', preparing: 'Modell wird gestartet …',
    reading: 'Liest die Beschreibung …', composing: 'Komponiert … Schritt {i} von {n}', 'composing.sfx': 'Erzeugt das Geräusch … Schritt {i} von {n}', decoding: 'Macht daraus den Klang …',
    done: 'Fertig in {s} s.', stopped: 'Abgebrochen.',
    loadFail: 'Das Modell konnte nicht geladen werden. Für den ersten Download ist eine Internetverbindung nötig. ({m})',
    runFail: 'Fehler beim Komponieren: {m}', noStart: 'Das Modell konnte nicht gestartet werden.',
    memory: ' Vielleicht reicht der Arbeitsspeicher nicht – andere Apps schließen oder eine kürzere Länge wählen.',
    'crash.download': 'Beim letzten Mal wurde der Download nicht beendet – die Seite wurde geschlossen oder ist abgestürzt. Bereits geladene Dateien bleiben gespeichert; beim nächsten Stück geht es weiter.',
    'crash.run': 'Beim letzten Mal ist die Seite beim Komponieren beendet worden – vermutlich reichte der Arbeitsspeicher nicht. Andere Apps schließen (oder das Gerät neu starten), eine kürzere Länge wählen und noch einmal versuchen.',
    meta: '{p} · {n} s · in {s} s berechnet', fileName: 'musik', 'fileName.sfx': 'geraeusch',
    saved: 'Gespeichert', shareFail: 'Teilen nicht möglich', reused: 'Beschreibung übernommen',
    noHist: 'Noch nichts erzeugt.', delEntry: 'Eintrag löschen', deleted: 'Eintrag gelöscht', confirmClear: 'Alle {n} Einträge im Verlauf löschen?',
    confirmModel: 'Die heruntergeladenen Modelle löschen (ca. {size})? Beim nächsten Mal werden sie neu geladen.', modelDeleted: 'Modelle gelöscht',
    busy: 'Bitte warten, bis das Stück fertig ist.', fromHistory: 'Aus dem Verlauf', histMeta: '{n} s · {d}', 'histMeta.sfx': 'Geräusch · {n} s · {d}',
    'mcp.generate': 'Musik gemacht', 'mcp.sfx': 'Geräusch gemacht',
  },
  en: {
    title: 'Music Generator', sub: 'Music and sounds from a description – made on this device, no cloud.',
    'h.prompt': 'Description', promptLabel: 'What should the music sound like?', promptPh: 'e.g. calm solo piano, 90 BPM',
    hint: 'Describe it in English: instruments, style, mood, tempo (e.g. “lo-fi hip hop beat, mellow, 80 BPM”).',
    kind: 'Kind', 'kind.music': 'Music', 'kind.sfx': 'Sounds',
    'promptLabel.sfx': 'Which sound?', 'promptPh.sfx': 'e.g. dog barking in the distance',
    'hint.sfx': 'Describe it in English: what makes the sound, how and where (e.g. “heavy wooden door slamming shut in an empty hall”).',
    'go.sfx': 'Make sound', 'h.result.sfx': 'Sound', 'empty.sfx': 'No sound yet. Enter a description and tap “Make sound”.',
    examples: 'Examples', length: 'Length', go: 'Make music', 'h.result': 'Music', empty: 'No music yet. Enter a description and tap “Make music”.',
    noGpu: 'This browser has no WebGPU – then only the processor computes, and a piece takes several minutes. It is faster e.g. with Chrome on Android (version 121 or later), Chrome or Edge on a computer, Safari from iOS/macOS 26.',
    player: 'Generated sound', save: 'Save', saveLong: 'Save as WAV file', share: 'Share', shareLong: 'Share WAV file', reuse: 'Edit', reuseLong: 'Use kind, description and length again',
    history: 'History', clearHist: 'Clear history', settings: 'Settings', quality: 'Compute steps', fast: 'Fast (4)', good: 'Good (8)',
    qualityNote: '4 steps are almost twice as fast but sound a little rougher. Recommended: 8.',
    model: 'AI models', deleteModel: 'Delete models',
    stop: 'Stop', 'ex.1': 'Piano', 'ex.2': 'Lo-fi beat', 'ex.3': 'Guitar', 'ex.4': 'Orchestra', 'ex.5': 'Synthwave', 'ex.6': 'Drums',
    'sx.1': 'Dog', 'sx.2': 'Thunderstorm', 'sx.3': 'Door', 'sx.4': 'Footsteps', 'sx.5': 'Laser', 'sx.6': 'Applause',
    sec: '{n} s', needPrompt: 'Enter a description first.',
    toDownload: 'The model is downloaded with the first piece (approx. {size}) – preferably over Wi-Fi.',
    'toDownload.sfx': 'The sound model is downloaded with the first sound (approx. {size}) – preferably over Wi-Fi.',
    partly: 'The model is partly downloaded – it continues next time (approx. {size} missing).',
    downloaded: 'Downloaded', noModel: 'Not downloaded yet', partlyShort: 'partly downloaded',
    modelLine: '{m}: {state} (approx. {size}).', 'm.music': 'Music', 'm.sfx': 'Sounds',
    sharedNote: ' Both share approx. {size}; usable offline once downloaded.',
    usage: ' Storage used by the page in total: {u}.',
    confirmRest: 'The next piece still needs parts of the AI model (approx. {size}), which the app downloads from Hugging Face. The description stays on the device. Download now?',
    confirmDownload: 'For the first piece the app downloads the AI model Stable Audio 3 from Hugging Face once (approx. {size}). The description stays on the device. Download now? Wi-Fi recommended.',
    'confirmRest.sfx': 'Sounds still need parts of the AI model Stable Audio 3 SFX (approx. {size}), which the app downloads from Hugging Face. The description stays on the device. Download now? Wi-Fi recommended.',
    'confirmDownload.sfx': 'For the first sound the app downloads the AI model Stable Audio 3 SFX from Hugging Face once (approx. {size}). The description stays on the device. Download now? Wi-Fi recommended.',
    noSpace: 'Not enough free storage on the device for the model (approx. {size}). Please free up space.',
    downloading: 'Downloading model … {a} of {b}', fileOf: ' (file {i} of {n})', preparing: 'Starting model …',
    reading: 'Reading the description …', composing: 'Composing … step {i} of {n}', 'composing.sfx': 'Making the sound … step {i} of {n}', decoding: 'Turning it into sound …',
    done: 'Done in {s} s.', stopped: 'Cancelled.',
    loadFail: 'The model could not be loaded. The first download needs an internet connection. ({m})',
    runFail: 'Error while composing: {m}', noStart: 'The model could not be started.',
    memory: ' Maybe there is not enough memory – close other apps or choose a shorter length.',
    'crash.download': 'Last time the download did not finish – the page was closed or crashed. Files already downloaded are kept; it continues with the next piece.',
    'crash.run': 'Last time the page was closed while composing – probably there was not enough memory. Close other apps (or restart the device), choose a shorter length and try again.',
    meta: '{p} · {n} s · computed in {s} s', fileName: 'music', 'fileName.sfx': 'sound',
    saved: 'Saved', shareFail: 'Sharing not possible', reused: 'Description taken over',
    noHist: 'Nothing made yet.', delEntry: 'Delete entry', deleted: 'Entry deleted', confirmClear: 'Delete all {n} entries in the history?',
    confirmModel: 'Delete the downloaded models (approx. {size})? They are downloaded again next time.', modelDeleted: 'Models deleted',
    busy: 'Please wait until the piece is finished.', fromHistory: 'From the history', histMeta: '{n} s · {d}', 'histMeta.sfx': 'Sound · {n} s · {d}',
    'mcp.generate': 'Music made', 'mcp.sfx': 'Sound made',
  },
});
const t = Tools.t;

/* ---------- Models: Stable Audio 3 Small Music and Small SFX (4-bit ONNX) – files in music.js ---------- */
const MODEL_CACHE = 'music-generator-models';
const OLD_CACHE = 'audio-ai-bench-models';   // hidden test page that came first; the worker takes its files over
const KINDS = MusicGen.KINDS;
const FILES = Object.fromEntries(KINDS.map(k => [k, MusicGen.files(k)]));
const bytesOf = list => list.reduce((n, f) => n + f.size, 0);
const ALL_URLS = new Set(KINDS.flatMap(k => FILES[k].map(f => f.url)));
const SHARED_BYTES = bytesOf(FILES.music.filter(f => FILES.sfx.some(g => g.url === f.url)));
const EXAMPLES = {};
EXAMPLES.music = [
  'calm solo piano melody, gentle and warm, 80 BPM',
  'lo-fi hip hop beat, mellow electric piano, vinyl crackle, 85 BPM',
  'acoustic guitar fingerpicking, folk, sunny, 100 BPM',
  'epic orchestral music, strings and brass, cinematic, 110 BPM',
  'synthwave, retro analog synthesizers, driving bass, 118 BPM',
  'energetic drum loop, funk groove, 100 BPM',
];
EXAMPLES.sfx = [
  'dog barking in the distance, outdoor, a few barks',
  'thunderstorm with heavy rain and rolling thunder',
  'heavy wooden door slamming shut in an empty hall',
  'footsteps walking on gravel, steady pace',
  'futuristic laser blast, sharp energy pulse, arcade style',
  'audience applause in a concert hall, enthusiastic',
];
// Length per kind: [min, max, default] in seconds
const RANGE = { music: [2, 30, 10], sfx: [1, 30, 5] };
const k$ = (key, kind) => kind === 'sfx' && Tools.t(key + '.sfx') !== key + '.sfx' ? key + '.sfx' : key;

const LS_SET = 'music-generator.settings.v1';
const LS_HIST = 'music-generator.history.v1';
const LS_RUN = 'music-generator.running.v1';   // set while downloading or composing – still there after a crash
const HIST_MAX = 12;
// prompt and seconds at the top are the music ones (as before sound effects came); sfx holds those of sounds
const settings = Object.assign({ prompt: '', seconds: 10, steps: 8, kind: 'music' }, load(LS_SET, {}));
if (!KINDS.includes(settings.kind)) settings.kind = 'music';
settings.sfx = Object.assign({ prompt: '', seconds: RANGE.sfx[2] }, settings.sfx);
const cur = (kind = settings.kind) => kind === 'sfx' ? settings.sfx : settings;
const clampSec = (v, kind) => Tools.clamp(Math.round(Number(v) || RANGE[kind][2]), RANGE[kind][0], RANGE[kind][1]);
for (const k of KINDS) cur(k).seconds = clampSec(cur(k).seconds, k);
if (![4, 8].includes(settings.steps)) settings.steps = 8;
let hist = load(LS_HIST, []);
if (!Array.isArray(hist)) hist = [];

let gpu = null;            // null = not checked yet, true / false
// per kind: 'none' | 'partial' | 'full' and the bytes still missing
const model = Object.fromEntries(KINDS.map(k => [k, { state: 'none', missing: bytesOf(FILES[k]) }]));
let worker = null, runId = 0, busy = false, pending = null, tokenizer = null;
let current = null;        // history entry of the piece shown
let currentFile = null;    // its WAV (kept apart from the entry: the description never flows into the file)
let audioUrl = null;
const sizeText = b => b >= 1e9 ? fmt(b / 1e9, 1) + ' GB' : fmt(Math.max(1, Math.round(b / 1e6)), 0) + ' MB';
const modelSize = kind => sizeText(bytesOf(FILES[kind]));
const allModelsSize = () => sizeText(bytesOf([...new Map(KINDS.flatMap(k => FILES[k].map(f => [f.url, f]))).values()]));

/* ---------- Crash notice: the page was closed while downloading or composing ---------- */
const crashed = load(LS_RUN, null);
if (crashed && crashed.stage) {
  Tools.diag.log('ended while running', { stage: crashed.stage });
  $('crashNote').hidden = false;
  $('crashNote').dataset.stage = crashed.stage;
  save(LS_RUN, null);
}
const setRun = stage => save(LS_RUN, stage ? { stage, t: Date.now() } : null);

/* ---------- Texts that depend on the state ---------- */
function renderExamples() {
  const box = $('examples');
  box.textContent = '';
  const kind = settings.kind;
  EXAMPLES[kind].forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = t((kind === 'sfx' ? 'sx.' : 'ex.') + (i + 1));
    b.addEventListener('click', () => { $('prompt').value = p; onPrompt(); $('prompt').focus(); });
    box.appendChild(b);
  });
}
// Texts that depend on music / sound effects
function renderKind() {
  const kind = settings.kind;
  for (const b of document.querySelectorAll('#segKind button')) {
    b.setAttribute('aria-pressed', String(b.dataset.k === kind));
    b.disabled = busy && b.dataset.k !== kind;
  }
  $('promptLabel').textContent = t(k$('promptLabel', kind));
  $('prompt').placeholder = t(k$('promptPh', kind));
  $('hint').textContent = t(k$('hint', kind));
  $('resultTitle').textContent = t(k$('h.result', current ? current.kind || 'music' : kind));
  $('emptyText').textContent = t(k$('empty', kind));
  $('emptyIcon').setAttribute('href', '../assets/icons.svg#' + (kind === 'sfx' ? 'waveform' : 'music'));
  $('length').min = RANGE[kind][0]; $('length').max = RANGE[kind][1];
}
function setKind(kind) {
  if (busy || kind === settings.kind || !KINDS.includes(kind)) return;
  settings.kind = kind;
  $('prompt').value = cur().prompt || '';
  save(LS_SET, settings);
  Tools.diag.log('kind', { kind });
  renderKind(); renderExamples(); renderSettings(); renderGo();
}
function renderGo() {
  $('goIcon').setAttribute('href', '../assets/icons.svg#' + (busy ? 'player-stop' : 'sparkles'));
  $('goText').textContent = t(busy ? 'stop' : k$('go', settings.kind));
  const empty = !$('prompt').value.trim();
  const blocked = !busy && empty;
  $('btnGo').disabled = blocked;
  $('needs').hidden = !blocked;
  $('needs').textContent = empty ? t('needPrompt') : '';
  $('noGpu').hidden = gpu !== false;
  const m = model[settings.kind], hint = gpu !== null && m.state !== 'full' && !busy;
  $('firstHint').hidden = !hint;
  if (hint) $('firstHint').textContent = t(m.state === 'partial' ? 'partly' : k$('toDownload', settings.kind), { size: sizeText(m.missing) });
  if (!$('crashNote').hidden) $('crashText').textContent = t($('crashNote').dataset.stage === 'download' ? 'crash.download' : 'crash.run');
  $('length').disabled = busy;
}
function renderSettings() {
  $('length').value = cur().seconds;
  $('lengthOut').textContent = t('sec', { n: fmt(cur().seconds, 0) });
  for (const b of document.querySelectorAll('#segSteps button')) b.setAttribute('aria-pressed', String(Number(b.dataset.v) === settings.steps));
}
async function renderModelInfo() {
  let usage = '';
  try { const est = await navigator.storage.estimate(); if (est.usage) usage = t('usage', { u: sizeText(est.usage) }); } catch (_) { /* not available */ }
  const line = k => t('modelLine', { m: t('m.' + k), size: modelSize(k), state: t(model[k].state === 'full' ? 'downloaded' : model[k].state === 'partial' ? 'partlyShort' : 'noModel') });
  $('modelInfo').textContent = KINDS.map(line).join(' ') + t('sharedNote', { size: sizeText(SHARED_BYTES) }) + usage;
  $('btnDeleteModel').disabled = KINDS.every(k => model[k].state === 'none') || busy;
}
const status = (text, cls = '') => { $('status').textContent = text; $('status').className = 'status' + (cls ? ' ' + cls : ''); };
const progress = (v, max = 100) => { const p = $('progress'); if (v === null) { p.hidden = true; p.removeAttribute('value'); return; } p.hidden = false; p.max = max; p.value = v; };

/* ---------- Device and download state ---------- */
async function checkGpu() {
  try { gpu = !!(navigator.gpu && await navigator.gpu.requestAdapter()); }
  catch (e) { gpu = false; Tools.diag.log('webgpu check failed', { error: String(e && e.message || e).slice(0, 120) }); }
  Tools.diag.log('webgpu', { gpu, memoryGB: navigator.deviceMemory || 'unknown' });
}
// Which model files are there (also those of the old test page, which the worker takes over)
async function checkCache() {
  const have = new Set();
  try {
    for (const name of [MODEL_CACHE, OLD_CACHE]) {
      if (!await caches.has(name)) continue;
      for (const r of await (await caches.open(name)).keys()) if (ALL_URLS.has(r.url)) have.add(r.url);
    }
  } catch (_) { /* no Cache Storage */ }
  for (const k of KINDS) {
    const missing = FILES[k].filter(f => !have.has(f.url));
    model[k].missing = bytesOf(missing);
    model[k].state = !missing.length ? 'full' : missing.length === FILES[k].length ? 'none' : 'partial';
  }
}
async function refreshState() { await checkCache(); renderGo(); renderModelInfo(); }

/* ---------- Composing (worker.js) ---------- */
function getWorker() {
  if (worker) return worker;
  worker = new Worker('worker.js');
  worker.onmessage = ({ data }) => {
    if (data.type === 'log') { Tools.diag.log('worker: ' + data.msg, data.data); return; }
    if (data.id === runId) handle(data);
  };
  worker.onerror = e => {
    Tools.diag.log('worker error', { error: String(e.message || '?').slice(0, 160) });
    e.preventDefault?.();
    try { worker.terminate(); } catch (_) { /* gone already */ }
    worker = null; tokenizer = null;
    finish({ error: t('noStart') + (e.message ? ' ' + e.message : ''), agent: 'The model could not be started.' });
  };
  Tools.diag.log('worker started');
  return worker;
}
function handle(m) {
  if (m.type === 'stage' && m.stage === 'download') {
    setRun('download');
    $('status').dataset.file = m.count > 1 ? t('fileOf', { i: m.index, n: m.count }) : '';
  } else if (m.type === 'progress') {
    progress(m.loaded, m.total);
    status(t('downloading', { a: sizeText(m.loaded), b: sizeText(m.total) }) + ($('status').dataset.file || ''));
  } else if (m.type === 'tokenizer') {
    if (pending && pending.onTokenizer) pending.onTokenizer(m);
  } else if (m.type === 'status') {
    if (m.status === 'prepare') { setRun('prepare'); progress(null); status(t('preparing')); }
    else if (m.status === 'text') { setRun('compose'); progress(0, pending.steps + 2); status(t('reading')); }
    else if (m.status === 'compose') { progress(1, pending.steps + 2); status(t(k$('composing', pending.kind), { i: 1, n: pending.steps })); }
    else if (m.status === 'decode') { progress(pending.steps + 1, pending.steps + 2); status(t('decoding')); }
  } else if (m.type === 'step') {
    progress(1 + m.count, m.total + 2);
    if (m.count < m.total) status(t(k$('composing', pending ? pending.kind : 'music'), { i: m.count + 1, n: m.total }));
  } else if (m.type === 'done') {
    finish({ clip: m });
  } else if (m.type === 'stopped') {
    Tools.diag.log('piece stopped');
    finish({ stopped: true });
  } else if (m.type === 'error') {
    const msg = String(m.message || '');
    Tools.diag.log('compose failed', { code: m.code, error: msg.slice(0, 200), online: navigator.onLine });
    const mem = m.code === 'memory' || /memory|alloc|OOM|out of|device.*lost/i.test(msg);
    // agent: the same in English for WebMCP results
    finish({
      error: m.code === 'space' ? t('noSpace', { size: sizeText(pending && pending.missing || bytesOf(FILES[pending ? pending.kind : 'music'])) }) : t(m.code === 'download' ? 'loadFail' : 'runFail', { m: msg.slice(0, 200) }) + (mem ? t('memory') : ''),
      agent: m.code === 'space' ? 'Not enough free storage on the device for the model.' : (m.code === 'download' ? 'The model could not be loaded: ' : 'Composing failed: ') + msg.slice(0, 200),
    });
  }
}
async function finish(r) {
  busy = false;
  setRun(null);
  Tools.wakeLock.release('work');
  progress(null);
  const p = pending; pending = null;
  if (r.clip) {
    const c = r.clip;
    const entry = { id: Date.now(), prompt: p ? p.prompt : '', seconds: p ? p.seconds : Math.round(c.left.length / c.sampleRate), steps: p ? p.steps : settings.steps, took: Math.round(c.seconds * 10) / 10, t: Date.now() };
    if (p && p.kind === 'sfx') entry.kind = 'sfx';   // music entries stay as before (no kind)
    Tools.diag.log('piece done', { kind: p ? p.kind : '?', seconds: entry.seconds, steps: entry.steps, took: Math.round(c.seconds), device: c.device, timings: c.timings });
    const file = new File([MusicGen.wav(new Float32Array(c.left), new Float32Array(c.right), c.sampleRate)], fileName(entry), { type: 'audio/wav' });
    showCurrent(entry, file);
    status(t('done', { s: fmt(entry.took, 1) }), 'ok');
    await addHist(entry, file);
    $('crashNote').hidden = true;
  } else if (r.stopped) status(t('stopped'));
  else if (r.error) status(r.error, 'err');
  await refreshState();
  if (p) p.resolve(r);
}
const fileName = e => `${t(k$('fileName', e.kind))}-${new Date(e.t).toISOString().slice(0, 19).replace(/[T:]/g, '-')}.wav`;
function showCurrent(entry, file) {
  current = Object.assign({}, entry);
  currentFile = file;
  $('empty').hidden = true;
  $('resultBox').hidden = false;
  if (audioUrl) URL.revokeObjectURL(audioUrl);
  audioUrl = URL.createObjectURL(file);
  $('audio').src = audioUrl;
  renderMeta(); renderKind();
}
function renderMeta() {
  if (!current) return;
  $('resultMeta').textContent = t('meta', { p: current.prompt, n: fmt(current.seconds, 0), s: fmt(current.took, 1) });
}
// Splits the description into tokens; the worker sends the tokenizer files (and downloads the model first if needed)
// (both models use the same tokenizer). The worker is asked whenever files of the kind are missing, so the
// download runs before composing starts and Stopp can end it.
async function tokenize(text, kind) {
  if (!tokenizer || model[kind].state !== 'full') {
    const m = await new Promise(resolve => {
      pending.onTokenizer = resolve;
      getWorker().postMessage({ type: 'tokenizer', id: runId, kind });
    });
    if (!tokenizer) {
      const { GemmaTokenizer } = await import('../assets/vendor/transformers/transformers.min.js');
      tokenizer = new GemmaTokenizer(JSON.parse(m.json), JSON.parse(m.config));
    }
  }
  return Array.from(tokenizer.encode(MusicGen.prompt(text, kind), { add_special_tokens: false })).map(Number).slice(0, MusicGen.TOKENS);
}
// Starts a piece. fromAgent: never asks for (or starts) a download
async function generate(prompt, seconds, { fromAgent = false, kind = settings.kind } = {}) {
  if (busy) throw new Error('busy');
  if (gpu === null) await checkGpu();
  await checkCache();
  const m = model[kind];
  if (m.state !== 'full') {
    if (fromAgent) throw new Error('not-downloaded');
    // Sound effects after music: only the parts that differ are missing – "the rest", not "the first time"
    const first = m.state === 'none' && (kind === 'music' || model.music.state === 'none');
    if (!await Tools.confirm(t(k$(first ? 'confirmDownload' : 'confirmRest', kind), { size: sizeText(m.missing) }), { action: 'download' })) return { cancelled: true };
  }
  busy = true;
  runId++;
  const id = runId;
  status(''); renderGo(); renderKind(); renderModelInfo();
  await Tools.wakeLock.hold('work');   // the screen stays on while the model loads and composes
  const device = gpu ? 'webgpu' : 'wasm', steps = settings.steps, seed = Math.floor(Math.random() * 2 ** 31);
  Tools.diag.log('compose start', { kind, seconds, steps, device, chars: prompt.length, cached: m.state });
  return new Promise(resolve => {
    pending = { prompt, seconds, steps, kind, missing: m.missing, resolve };
    tokenize(prompt, kind).then(ids => {
      if (!busy || runId !== id) return;
      pending.posted = true;
      getWorker().postMessage({ type: 'generate', id, kind, ids, seconds, steps, seed, device });
    }, e => {
      Tools.diag.log('tokenizer failed', { error: String(e && e.message || e).slice(0, 160) });
      finish({ error: t('noStart'), agent: 'The model could not be started.' });
    });
  });
}
$('btnGo').addEventListener('click', async () => {
  if (busy) {
    // While composing the worker stops after the running step; while downloading or starting it is ended
    // (files already downloaded stay in the cache)
    if (pending && pending.posted) { if (worker) worker.postMessage({ type: 'stop' }); return; }
    if (worker) { worker.terminate(); worker = null; tokenizer = null; }
    Tools.diag.log('stopped before composing');
    finish({ stopped: true });
    return;
  }
  const prompt = $('prompt').value.trim();
  if (!prompt) return;
  await generate(prompt, cur().seconds);
});
function onPrompt() { cur().prompt = $('prompt').value; save(LS_SET, settings); renderGo(); }
$('prompt').addEventListener('input', onPrompt);
$('length').addEventListener('input', () => {
  cur().seconds = clampSec(Tools.parseNum($('length').value), settings.kind);
  save(LS_SET, settings); renderSettings();
});
for (const b of document.querySelectorAll('#segKind button')) b.addEventListener('click', () => setKind(b.dataset.k));
for (const b of document.querySelectorAll('#segSteps button')) b.addEventListener('click', () => {
  settings.steps = Number(b.dataset.v); save(LS_SET, settings); renderSettings();
});

/* ---------- Result actions ---------- */
$('btnSave').addEventListener('click', () => {
  if (!currentFile) return;
  Tools.download(currentFile);
  toast(t('saved'));
});
const canShareFiles = () => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'x.wav', { type: 'audio/wav' })] })); } catch (_) { return false; } };
$('btnShare').hidden = !canShareFiles();
$('btnShare').addEventListener('click', async () => {
  if (!currentFile) return;
  try { await navigator.share({ files: [currentFile] }); } catch (e) { if (e.name !== 'AbortError') { Tools.diag.log('share failed', { error: e.name }); toast(t('shareFail')); } }
});
$('btnReuse').addEventListener('click', () => {
  if (!current || busy) return;
  setKind(current.kind || 'music');
  $('prompt').value = current.prompt; onPrompt();
  cur().seconds = clampSec(current.seconds, settings.kind); save(LS_SET, settings); renderSettings();
  $('prompt').focus();
  toast(t('reused'));
});

/* ---------- History: descriptions in localStorage, pieces with Tools.keep ---------- */
const clipName = id => `clip-${id}.wav`;
async function addHist(entry, file) {
  await Tools.keep.put(clipName(entry.id), file);
  hist.unshift(entry);
  for (const old of hist.splice(HIST_MAX)) await Tools.keep.remove(clipName(old.id));
  save(LS_HIST, hist);
  renderHist();
}
function renderHist() {
  const ul = $('hist');
  ul.textContent = '';
  $('histCount').textContent = fmt(hist.length, 0);
  $('btnClearHist').disabled = !hist.length;
  if (!hist.length) { const li = document.createElement('li'); li.className = 'muted'; li.textContent = t('noHist'); ul.appendChild(li); return; }
  for (const e of hist) {
    const li = document.createElement('li');
    if (current && current.id === e.id) li.className = 'current';
    const open = document.createElement('button');
    open.type = 'button'; open.className = 'open';
    open.innerHTML = Tools.icon('player-play');
    const txt = document.createElement('span'); txt.className = 'txt';
    const name = document.createElement('span'); name.className = 'name'; name.textContent = e.prompt;
    const meta = document.createElement('span'); meta.className = 'meta';
    meta.textContent = t(k$('histMeta', e.kind), { n: fmt(e.seconds, 0), d: new Date(e.t).toLocaleString(Tools.locale(), { dateStyle: 'short', timeStyle: 'short' }) });
    txt.append(name, meta); open.append(txt);
    open.addEventListener('click', () => showHist(e, true));
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'btn icon';
    del.setAttribute('aria-label', t('delEntry')); del.title = t('delEntry');
    del.innerHTML = Tools.icon('trash');
    del.addEventListener('click', () => removeHist(e));
    li.append(open, del);
    ul.appendChild(li);
  }
}
async function showHist(e, play) {
  const f = await Tools.keep.get(clipName(e.id));
  if (!f) return false;
  showCurrent(e, new File([f], fileName(e), { type: 'audio/wav' }));
  status(t('fromHistory'));
  renderHist();
  if (play) { Tools.menu.close(); $('audio').play().catch(() => { /* needs a tap on some browsers */ }); }
  return true;
}
async function removeHist(e) {
  const i = hist.indexOf(e);
  if (i < 0) return;
  const file = await Tools.keep.get(clipName(e.id));
  hist.splice(i, 1); save(LS_HIST, hist);
  await Tools.keep.remove(clipName(e.id));
  renderHist();
  Tools.undo(t('deleted'), async () => {
    if (file) await Tools.keep.put(clipName(e.id), file);
    hist.splice(Math.min(i, hist.length), 0, e); save(LS_HIST, hist);
    renderHist();
  });
}
$('btnClearHist').addEventListener('click', async () => {
  if (!hist.length || !await Tools.confirm(t('confirmClear', { n: fmt(hist.length, 0) }), { action: 'delete' })) return;
  for (const e of hist) await Tools.keep.remove(clipName(e.id));
  hist = []; save(LS_HIST, hist);
  renderHist();
});
$('btnDeleteModel').addEventListener('click', async () => {
  if (busy) { toast(t('busy')); return; }
  if (!await Tools.confirm(t('confirmModel', { size: allModelsSize() }), { action: 'delete' })) return;
  if (worker) { worker.terminate(); worker = null; tokenizer = null; }
  try { await caches.delete(MODEL_CACHE); await caches.delete(OLD_CACHE); } catch (_) { /* no Cache Storage */ }
  Tools.diag.log('model deleted');
  toast(t('modelDeleted'));
  refreshState();
});

/* ---------- Start ---------- */
$('prompt').value = cur().prompt || '';
renderKind(); renderExamples(); renderSettings(); renderGo(); renderHist();
(async () => {
  await checkGpu();
  await refreshState();
  // The last piece of the history is shown again after a reload; a damaged entry is dropped
  if (hist.length && !current && !await showHist(hist[0], false)) { hist.shift(); save(LS_HIST, hist); renderHist(); }
  else if (current) status('');
})();
// The loaded model takes about 1 GB. In the background Android ends tabs that hold that much, so the model is
// let go as soon as the page is hidden (it starts again from the browser storage with the next piece).
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden' || busy || !worker) return;
  worker.terminate(); worker = null; tokenizer = null;
  Tools.diag.log('model released (page hidden)');
});
Tools.onLang(() => { renderKind(); renderExamples(); renderGo(); renderSettings(); renderModelInfo(); renderHist(); renderMeta(); });
Tools.diag.info(() => ({ webgpu: gpu, kind: settings.kind, music: model.music.state, sfx: model.sfx.state, busy, seconds: cur().seconds, steps: settings.steps, pieces: hist.length }));

/* ---------- WebMCP ---------- */
// The same as typing: switches to the kind, fills in description and length, starts – never a download
async function agentMake(kind, { prompt, seconds }) {
  const text = String(prompt || '').trim().slice(0, 500);
  if (!text) throw new Error('The prompt is empty.');
  if (busy) throw new Error('Something is being made already. Wait until it is finished.');
  setKind(kind);
  $('prompt').value = text; onPrompt();
  if (seconds !== undefined) { cur().seconds = clampSec(seconds, kind); save(LS_SET, settings); renderSettings(); }
  let r;
  try { r = await generate(text, cur().seconds, { fromAgent: true, kind }); } catch (e) {
    if (e.message === 'not-downloaded') throw new Error(`The ${kind === 'sfx' ? 'sound effects' : 'music'} model has not been downloaded yet. The user has to make the first ${kind === 'sfx' ? 'sound' : 'piece'} in the app, which asks before downloading.`);
    throw e;
  }
  if (r.error) throw new Error(r.agent || r.error);
  if (r.stopped) return { stopped: true };
  return { made: true, seconds: current ? current.seconds : null, took_seconds: current ? current.took : null, historyCount: hist.length };
}
const modelText = k => model[k].state === 'full' ? 'downloaded' : model[k].state === 'partial' ? 'partly downloaded' : 'not downloaded';
Tools.mcp.register({
  name: 'generate_music', title: 'Make music', label: 'mcp.generate',
  description: 'Composes a piece of instrumental music (stereo WAV) from a text description with the on-device model Stable Audio 3 Small Music, as if the user chose "Music", typed the description, chose the length and tapped "Make music". English descriptions with instruments, style, mood and tempo work best; the model cannot sing. Only works once the user has downloaded the music model in the app; it never starts a download. Takes from about half a minute to a few minutes. The piece is shown in the app and added to its history. Returns the time it took.',
  inputSchema: { type: 'object', properties: {
    prompt: { type: 'string', minLength: 1, maxLength: 500, description: 'What the music should sound like, e.g. "calm solo piano, gentle, 80 BPM".' },
    seconds: { type: 'integer', minimum: RANGE.music[0], maximum: RANGE.music[1], description: 'Length of the piece in seconds. Default: the length set in the app for music.' },
  }, required: ['prompt'], additionalProperties: false },
  execute: input => agentMake('music', input),
});
Tools.mcp.register({
  name: 'generate_sound_effect', title: 'Make a sound effect', label: 'mcp.sfx',
  description: 'Makes a sound effect (stereo WAV) from a text description with the on-device model Stable Audio 3 Small SFX, as if the user chose "Sounds", typed the description, chose the length and tapped "Make sound". English descriptions of what makes the sound, how and where work best (e.g. "heavy wooden door slamming shut in an empty hall"); short lengths suit most sounds. Only works once the user has downloaded the sound effects model in the app; it never starts a download. The sound is shown in the app and added to its history. Returns the time it took.',
  inputSchema: { type: 'object', properties: {
    prompt: { type: 'string', minLength: 1, maxLength: 500, description: 'What should be heard, e.g. "dog barking in the distance, outdoor".' },
    seconds: { type: 'integer', minimum: RANGE.sfx[0], maximum: RANGE.sfx[1], description: 'Length of the sound in seconds. Default: the length set in the app for sounds.' },
  }, required: ['prompt'], additionalProperties: false },
  execute: input => agentMake('sfx', input),
});
Tools.mcp.register({
  name: 'get_state', title: 'Read state', readOnly: true,
  description: 'Reads the state of the app: whether music or sound effects are chosen ("music" | "sound_effect"), the description in the input field, the length and compute steps set, whether something is being made, which models are downloaded, whether the device has WebGPU (without it making takes several minutes), the description and kind of what is shown and how many entries are in the history.',
  execute: () => ({
    kind: settings.kind === 'sfx' ? 'sound_effect' : 'music',
    prompt: $('prompt').value, seconds: cur().seconds, steps: settings.steps, busy,
    webgpu: gpu === null ? 'unknown' : gpu,
    models: { music: modelText('music'), sound_effects: modelText('sfx') },
    shown: current ? current.prompt : null, shown_kind: current ? (current.kind === 'sfx' ? 'sound_effect' : 'music') : null,
    historyCount: hist.length,
  }),
});
})();
