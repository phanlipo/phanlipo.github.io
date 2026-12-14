// Musik-Generator – page script. worker.js downloads and runs the model; the page splits the description into
// tokens (tokenizer of transformers.js, nothing else of it), shows the progress, plays and keeps the pieces.
// The description is never logged – diagnostics hold only lengths, steps, devices and times.
(function () {
'use strict';
const { $, load, save, toast, fmt } = Tools;
Tools.i18n({
  de: {
    stop: 'Stopp', 'ex.1': 'Klavier', 'ex.2': 'Lo-Fi-Beat', 'ex.3': 'Gitarre', 'ex.4': 'Orchester', 'ex.5': 'Synthwave', 'ex.6': 'Schlagzeug',
    sec: '{n} s', needPrompt: 'Erst eine Beschreibung eingeben.',
    toDownload: 'Beim ersten Stück wird das Modell heruntergeladen (ca. {size}) – am besten im WLAN.',
    partly: 'Das Modell ist teilweise heruntergeladen – beim nächsten Stück geht es weiter (insgesamt ca. {size}).',
    downloaded: 'Heruntergeladen (ca. {size}) – macht auch ohne Internet Musik.', noModel: 'Noch nicht heruntergeladen (ca. {size}).',
    usage: ' Speicher der Seite insgesamt: {u}.',
    confirmRest: 'Für das nächste Stück fehlen noch Teile des KI-Modells (ca. {size}), die die App von Hugging Face lädt. Die Beschreibung bleibt auf dem Gerät. Jetzt laden?',
    confirmDownload: 'Für das erste Stück lädt die App einmalig das KI-Modell Stable Audio 3 von Hugging Face (ca. {size}). Die Beschreibung bleibt auf dem Gerät. Jetzt laden? Am besten im WLAN.',
    noSpace: 'Nicht genug freier Speicher auf dem Gerät für das Modell (ca. {size}). Bitte Platz schaffen.',
    downloading: 'Modell wird geladen … {a} von {b}', fileOf: ' (Datei {i} von {n})', preparing: 'Modell wird gestartet …',
    reading: 'Liest die Beschreibung …', composing: 'Komponiert … Schritt {i} von {n}', decoding: 'Macht daraus den Klang …',
    done: 'Fertig in {s} s.', stopped: 'Abgebrochen.',
    loadFail: 'Das Modell konnte nicht geladen werden. Für den ersten Download ist eine Internetverbindung nötig. ({m})',
    runFail: 'Fehler beim Komponieren: {m}', noStart: 'Das Modell konnte nicht gestartet werden.',
    memory: ' Vielleicht reicht der Arbeitsspeicher nicht – andere Apps schließen oder eine kürzere Länge wählen.',
    'crash.download': 'Beim letzten Mal wurde der Download nicht beendet – die Seite wurde geschlossen oder ist abgestürzt. Bereits geladene Dateien bleiben gespeichert; beim nächsten Stück geht es weiter.',
    'crash.run': 'Beim letzten Mal ist die Seite beim Komponieren beendet worden – vermutlich reichte der Arbeitsspeicher nicht. Andere Apps schließen (oder das Gerät neu starten), eine kürzere Länge wählen und noch einmal versuchen.',
    meta: '{p} · {n} s · in {s} s berechnet', fileName: 'musik',
    saved: 'Musik gespeichert', shareFail: 'Teilen nicht möglich', reused: 'Beschreibung übernommen',
    noHist: 'Noch keine Musik.', delEntry: 'Stück löschen', deleted: 'Stück gelöscht', confirmClear: 'Alle {n} Stücke im Verlauf löschen?',
    confirmModel: 'Das heruntergeladene Modell löschen (ca. {size})? Beim nächsten Stück wird es neu geladen.', modelDeleted: 'Modell gelöscht',
    busy: 'Bitte warten, bis das Stück fertig ist.', fromHistory: 'Aus dem Verlauf', histMeta: '{n} s · {d}',
    'mcp.generate': 'Musik gemacht',
  },
  en: {
    title: 'Music Generator', sub: 'Music from a description – composed on this device, no cloud.',
    'h.prompt': 'Description', promptLabel: 'What should the music sound like?', promptPh: 'e.g. calm solo piano, 90 BPM',
    hint: 'Describe it in English: instruments, style, mood, tempo (e.g. “lo-fi hip hop beat, mellow, 80 BPM”).',
    examples: 'Examples', length: 'Length', go: 'Make music', 'h.result': 'Music', empty: 'No music yet. Enter a description and tap “Make music”.',
    noGpu: 'This browser has no WebGPU – then only the processor computes, and a piece takes several minutes. It is faster e.g. with Chrome on Android (version 121 or later), Chrome or Edge on a computer, Safari from iOS/macOS 26.',
    player: 'Generated music', save: 'Save', saveLong: 'Save music as WAV', share: 'Share', shareLong: 'Share music', reuse: 'Edit', reuseLong: 'Use the description and length again',
    history: 'History', clearHist: 'Clear history', settings: 'Settings', quality: 'Compute steps', fast: 'Fast (4)', good: 'Good (8)',
    qualityNote: '4 steps are almost twice as fast but sound a little rougher. Recommended: 8.',
    model: 'AI model', deleteModel: 'Delete model',
    stop: 'Stop', 'ex.1': 'Piano', 'ex.2': 'Lo-fi beat', 'ex.3': 'Guitar', 'ex.4': 'Orchestra', 'ex.5': 'Synthwave', 'ex.6': 'Drums',
    sec: '{n} s', needPrompt: 'Enter a description first.',
    toDownload: 'The model is downloaded with the first piece (approx. {size}) – preferably over Wi-Fi.',
    partly: 'The model is partly downloaded – it continues with the next piece (approx. {size} in total).',
    downloaded: 'Downloaded (approx. {size}) – also makes music without internet.', noModel: 'Not downloaded yet (approx. {size}).',
    usage: ' Storage used by the page in total: {u}.',
    confirmRest: 'The next piece still needs parts of the AI model (approx. {size}), which the app downloads from Hugging Face. The description stays on the device. Download now?',
    confirmDownload: 'For the first piece the app downloads the AI model Stable Audio 3 from Hugging Face once (approx. {size}). The description stays on the device. Download now? Wi-Fi recommended.',
    noSpace: 'Not enough free storage on the device for the model (approx. {size}). Please free up space.',
    downloading: 'Downloading model … {a} of {b}', fileOf: ' (file {i} of {n})', preparing: 'Starting model …',
    reading: 'Reading the description …', composing: 'Composing … step {i} of {n}', decoding: 'Turning it into sound …',
    done: 'Done in {s} s.', stopped: 'Cancelled.',
    loadFail: 'The model could not be loaded. The first download needs an internet connection. ({m})',
    runFail: 'Error while composing: {m}', noStart: 'The model could not be started.',
    memory: ' Maybe there is not enough memory – close other apps or choose a shorter length.',
    'crash.download': 'Last time the download did not finish – the page was closed or crashed. Files already downloaded are kept; it continues with the next piece.',
    'crash.run': 'Last time the page was closed while composing – probably there was not enough memory. Close other apps (or restart the device), choose a shorter length and try again.',
    meta: '{p} · {n} s · computed in {s} s', fileName: 'music',
    saved: 'Music saved', shareFail: 'Sharing not possible', reused: 'Description taken over',
    noHist: 'No music yet.', delEntry: 'Delete piece', deleted: 'Piece deleted', confirmClear: 'Delete all {n} pieces in the history?',
    confirmModel: 'Delete the downloaded model (approx. {size})? It is downloaded again with the next piece.', modelDeleted: 'Model deleted',
    busy: 'Please wait until the piece is finished.', fromHistory: 'From the history', histMeta: '{n} s · {d}',
    'mcp.generate': 'Music made',
  },
});
const t = Tools.t;

/* ---------- Model: Stable Audio 3 Small Music (4-bit ONNX by lsb) in a fixed version – files in worker.js ---------- */
const MODEL_CACHE = 'music-generator-models';
const OLD_CACHE = 'audio-ai-bench-models';   // hidden test page that came first; the worker takes its files over
const BASE = 'https://huggingface.co/lsb/stable-audio-3-small-music-onnx/resolve/d523962dc41a9c632a4928ff9e02538bb11f1806/';
const MODEL_FILES = 14, MODEL_BYTES = 682554572;
const EXAMPLES = [
  'calm solo piano melody, gentle and warm, 80 BPM',
  'lo-fi hip hop beat, mellow electric piano, vinyl crackle, 85 BPM',
  'acoustic guitar fingerpicking, folk, sunny, 100 BPM',
  'epic orchestral music, strings and brass, cinematic, 110 BPM',
  'synthwave, retro analog synthesizers, driving bass, 118 BPM',
  'energetic drum loop, funk groove, 100 BPM',
];
const MIN_SEC = 2, MAX_SEC = 30;

const LS_SET = 'music-generator.settings.v1';
const LS_HIST = 'music-generator.history.v1';
const LS_RUN = 'music-generator.running.v1';   // set while downloading or composing – still there after a crash
const HIST_MAX = 12;
const settings = Object.assign({ prompt: '', seconds: 10, steps: 8 }, load(LS_SET, {}));
settings.seconds = Tools.clamp(Math.round(Number(settings.seconds) || 10), MIN_SEC, MAX_SEC);
if (![4, 8].includes(settings.steps)) settings.steps = 8;
let hist = load(LS_HIST, []);
if (!Array.isArray(hist)) hist = [];

let gpu = null;            // null = not checked yet, true / false
let cacheState = 'none';   // 'none' | 'partial' | 'full'
let missingBytes = MODEL_BYTES;
let worker = null, runId = 0, busy = false, pending = null, tokenizer = null;
let current = null;        // history entry of the piece shown
let currentFile = null;    // its WAV (kept apart from the entry: the description never flows into the file)
let audioUrl = null;
const sizeText = b => b >= 1e9 ? fmt(b / 1e9, 1) + ' GB' : fmt(Math.max(1, Math.round(b / 1e6)), 0) + ' MB';
const modelSize = () => sizeText(MODEL_BYTES);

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
  EXAMPLES.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = t('ex.' + (i + 1));
    b.addEventListener('click', () => { $('prompt').value = p; onPrompt(); $('prompt').focus(); });
    box.appendChild(b);
  });
}
function renderGo() {
  $('goIcon').setAttribute('href', '../assets/icons.svg#' + (busy ? 'player-stop' : 'sparkles'));
  $('goText').textContent = t(busy ? 'stop' : 'go');
  const empty = !$('prompt').value.trim();
  const blocked = !busy && empty;
  $('btnGo').disabled = blocked;
  $('needs').hidden = !blocked;
  $('needs').textContent = empty ? t('needPrompt') : '';
  $('noGpu').hidden = gpu !== false;
  const hint = gpu !== null && cacheState !== 'full' && !busy;
  $('firstHint').hidden = !hint;
  if (hint) $('firstHint').textContent = t(cacheState === 'partial' ? 'partly' : 'toDownload', { size: modelSize() });
  if (!$('crashNote').hidden) $('crashText').textContent = t($('crashNote').dataset.stage === 'download' ? 'crash.download' : 'crash.run');
  $('length').disabled = busy;
}
function renderSettings() {
  $('length').value = settings.seconds;
  $('lengthOut').textContent = t('sec', { n: fmt(settings.seconds, 0) });
  for (const b of document.querySelectorAll('#segSteps button')) b.setAttribute('aria-pressed', String(Number(b.dataset.v) === settings.steps));
}
async function renderModelInfo() {
  let usage = '';
  try { const est = await navigator.storage.estimate(); if (est.usage) usage = t('usage', { u: sizeText(est.usage) }); } catch (_) { /* not available */ }
  $('modelInfo').textContent = t(cacheState === 'full' ? 'downloaded' : cacheState === 'partial' ? 'partly' : 'noModel', { size: modelSize() }) + usage;
  $('btnDeleteModel').disabled = cacheState === 'none' || busy;
}
const status = (text, cls = '') => { $('status').textContent = text; $('status').className = 'status' + (cls ? ' ' + cls : ''); };
const progress = (v, max = 100) => { const p = $('progress'); if (v === null) { p.hidden = true; p.removeAttribute('value'); return; } p.hidden = false; p.max = max; p.value = v; };

/* ---------- Device and download state ---------- */
async function checkGpu() {
  try { gpu = !!(navigator.gpu && await navigator.gpu.requestAdapter()); }
  catch (e) { gpu = false; Tools.diag.log('webgpu check failed', { error: String(e && e.message || e).slice(0, 120) }); }
  Tools.diag.log('webgpu', { gpu, memoryGB: navigator.deviceMemory || 'unknown' });
}
async function checkCache() {
  let have = 0;
  try {
    for (const name of [MODEL_CACHE, OLD_CACHE]) {
      if (!await caches.has(name)) continue;
      have = Math.max(have, (await (await caches.open(name)).keys()).filter(r => r.url.startsWith(BASE)).length);
    }
  } catch (_) { /* no Cache Storage */ }
  cacheState = have >= MODEL_FILES ? 'full' : have ? 'partial' : 'none';
  missingBytes = cacheState === 'full' ? 0 : MODEL_BYTES;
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
    else if (m.status === 'compose') { progress(1, pending.steps + 2); status(t('composing', { i: 1, n: pending.steps })); }
    else if (m.status === 'decode') { progress(pending.steps + 1, pending.steps + 2); status(t('decoding')); }
  } else if (m.type === 'step') {
    progress(1 + m.count, m.total + 2);
    if (m.count < m.total) status(t('composing', { i: m.count + 1, n: m.total }));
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
      error: m.code === 'space' ? t('noSpace', { size: modelSize() }) : t(m.code === 'download' ? 'loadFail' : 'runFail', { m: msg.slice(0, 200) }) + (mem ? t('memory') : ''),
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
    Tools.diag.log('piece done', { seconds: entry.seconds, steps: entry.steps, took: Math.round(c.seconds), device: c.device, timings: c.timings });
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
const fileName = e => `${t('fileName')}-${new Date(e.t).toISOString().slice(0, 19).replace(/[T:]/g, '-')}.wav`;
function showCurrent(entry, file) {
  current = Object.assign({}, entry);
  currentFile = file;
  $('empty').hidden = true;
  $('resultBox').hidden = false;
  if (audioUrl) URL.revokeObjectURL(audioUrl);
  audioUrl = URL.createObjectURL(file);
  $('audio').src = audioUrl;
  renderMeta();
}
function renderMeta() {
  if (!current) return;
  $('resultMeta').textContent = t('meta', { p: current.prompt, n: fmt(current.seconds, 0), s: fmt(current.took, 1) });
}
// Splits the description into tokens; the worker sends the tokenizer files (and downloads the model first if needed)
async function tokenize(text) {
  if (!tokenizer) {
    const m = await new Promise(resolve => {
      pending.onTokenizer = resolve;
      getWorker().postMessage({ type: 'tokenizer', id: runId });
    });
    const { GemmaTokenizer } = await import('../assets/vendor/transformers/transformers.min.js');
    tokenizer = new GemmaTokenizer(JSON.parse(m.json), JSON.parse(m.config));
  }
  return Array.from(tokenizer.encode(MusicGen.prompt(text), { add_special_tokens: false })).map(Number).slice(0, MusicGen.TOKENS);
}
// Starts a piece. fromAgent: never asks for (or starts) a download
async function generate(prompt, seconds, { fromAgent = false } = {}) {
  if (busy) throw new Error('busy');
  if (gpu === null) await checkGpu();
  await checkCache();
  if (cacheState !== 'full') {
    if (fromAgent) throw new Error('not-downloaded');
    const all = cacheState === 'none';
    if (!await Tools.confirm(t(all ? 'confirmDownload' : 'confirmRest', { size: sizeText(missingBytes) }), { action: 'download' })) return { cancelled: true };
  }
  busy = true;
  runId++;
  const id = runId;
  status(''); renderGo(); renderModelInfo();
  await Tools.wakeLock.hold('work');   // the screen stays on while the model loads and composes
  const device = gpu ? 'webgpu' : 'wasm', steps = settings.steps, seed = Math.floor(Math.random() * 2 ** 31);
  Tools.diag.log('compose start', { seconds, steps, device, chars: prompt.length, cached: cacheState });
  return new Promise(resolve => {
    pending = { prompt, seconds, steps, resolve };
    tokenize(prompt).then(ids => {
      if (!busy || runId !== id) return;
      pending.posted = true;
      getWorker().postMessage({ type: 'generate', id, ids, seconds, steps, seed, device });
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
  await generate(prompt, settings.seconds);
});
function onPrompt() { settings.prompt = $('prompt').value; save(LS_SET, settings); renderGo(); }
$('prompt').addEventListener('input', onPrompt);
$('length').addEventListener('input', () => {
  settings.seconds = Tools.clamp(Math.round(Tools.parseNum($('length').value) || 10), MIN_SEC, MAX_SEC);
  save(LS_SET, settings); renderSettings();
});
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
  if (!current) return;
  $('prompt').value = current.prompt; onPrompt();
  settings.seconds = Tools.clamp(current.seconds, MIN_SEC, MAX_SEC); save(LS_SET, settings); renderSettings();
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
    meta.textContent = t('histMeta', { n: fmt(e.seconds, 0), d: new Date(e.t).toLocaleString(Tools.locale(), { dateStyle: 'short', timeStyle: 'short' }) });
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
  if (!await Tools.confirm(t('confirmModel', { size: modelSize() }), { action: 'delete' })) return;
  if (worker) { worker.terminate(); worker = null; tokenizer = null; }
  try { await caches.delete(MODEL_CACHE); await caches.delete(OLD_CACHE); } catch (_) { /* no Cache Storage */ }
  Tools.diag.log('model deleted');
  toast(t('modelDeleted'));
  refreshState();
});

/* ---------- Start ---------- */
$('prompt').value = settings.prompt || '';
renderExamples(); renderSettings(); renderGo(); renderHist();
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
Tools.onLang(() => { renderExamples(); renderGo(); renderSettings(); renderModelInfo(); renderHist(); renderMeta(); });
Tools.diag.info(() => ({ webgpu: gpu, model: cacheState, busy, seconds: settings.seconds, steps: settings.steps, pieces: hist.length }));

/* ---------- WebMCP ---------- */
Tools.mcp.register({
  name: 'generate_music', title: 'Make music', label: 'mcp.generate',
  description: 'Composes a piece of instrumental music (stereo WAV) from a text description with the on-device model Stable Audio 3 Small Music, as if the user typed the description, chose the length and tapped "Make music". English descriptions with instruments, style, mood and tempo work best; the model cannot sing. Only works once the user has downloaded the model in the app; it never starts a download. Takes from about half a minute to a few minutes. The piece is shown in the app and added to its history. Returns the time it took.',
  inputSchema: { type: 'object', properties: {
    prompt: { type: 'string', minLength: 1, maxLength: 500, description: 'What the music should sound like, e.g. "calm solo piano, gentle, 80 BPM".' },
    seconds: { type: 'integer', minimum: MIN_SEC, maximum: MAX_SEC, description: 'Length of the piece in seconds. Default: the length set in the app.' },
  }, required: ['prompt'], additionalProperties: false },
  execute: async ({ prompt, seconds }) => {
    const text = String(prompt || '').trim().slice(0, 500);
    if (!text) throw new Error('The prompt is empty.');
    if (busy) throw new Error('A piece is being composed already. Wait until it is finished.');
    $('prompt').value = text; onPrompt();
    if (seconds !== undefined) { settings.seconds = Tools.clamp(Math.round(seconds), MIN_SEC, MAX_SEC); save(LS_SET, settings); renderSettings(); }
    let r;
    try { r = await generate(text, settings.seconds, { fromAgent: true }); } catch (e) {
      if (e.message === 'not-downloaded') throw new Error('The model has not been downloaded yet. The user has to make the first piece in the app, which asks before downloading.');
      throw e;
    }
    if (r.error) throw new Error(r.agent || r.error);
    if (r.stopped) return { stopped: true };
    return { made: true, seconds: current ? current.seconds : null, took_seconds: current ? current.took : null, historyCount: hist.length };
  },
});
Tools.mcp.register({
  name: 'get_state', title: 'Read state', readOnly: true,
  description: 'Reads the state of the app: the description in the input field, the length and compute steps set, whether a piece is being composed, whether the model is downloaded, whether the device has WebGPU (without it composing takes several minutes), the description of the piece shown and how many pieces are in the history.',
  execute: () => ({
    prompt: $('prompt').value, seconds: settings.seconds, steps: settings.steps, busy,
    webgpu: gpu === null ? 'unknown' : gpu,
    model: cacheState === 'full' ? 'downloaded' : cacheState === 'partial' ? 'partly downloaded' : 'not downloaded',
    shown: current ? current.prompt : null, historyCount: hist.length,
  }),
});
})();
