// Audio-KI-Test – page script. The worker (worker.js) downloads and runs the models; the page tokenizes the
// description (transformers.js tokenizer, nothing else of it), shows the measurements and plays the result.
// The description is never logged or copied – the measurements hold only sizes, devices and times.
(function () {
'use strict';
Tools.i18n({
  de: {
    yes: 'ja', no: 'nein', unknown: 'unbekannt',
    fWebgpu: 'WebGPU', fCores: 'Prozessorkerne', fMem: 'Arbeitsspeicher', fThreads: 'Rechen-Threads', fBrowser: 'Browser',
    memGb: 'etwa {n} GB', threads1: '1 (Seite nicht isoliert)',
    sDownload: 'Lade Modell … {a} von {b} MB', sPrepare: 'Bereite vor …', sTe: 'Text wird gelesen …',
    sDit: 'Schritt {i} von {n} …', sDitLoad: 'Lade Hauptmodell in den Speicher …', sDec: 'Klang wird erzeugt …',
    sDone: 'Fertig: {s} s Klang in {t} s.',
    dlQ: 'Etwa {mb} MB von Hugging Face laden? Die Dateien bleiben danach im Browser.',
    eDownload: 'Download fehlgeschlagen. Verbindung prüfen und nochmal versuchen.',
    eSpace: 'Nicht genug Speicherplatz im Browser für das Modell.',
    eMemory: 'Zu wenig Arbeitsspeicher. Andere Apps oder Tabs schließen oder eine kürzere Länge wählen.',
    eEngine: 'Die Rechen-Engine ließ sich nicht starten.',
    eRun: 'Beim Rechnen ist ein Fehler aufgetreten.',
    eEmpty: 'Bitte eine Beschreibung eingeben.',
    tLoad: '{g} laden: {ms} s ({d})', tTe: 'Text-Encoder: {ms} s ({d})', tStep: 'Schritt {i}: {ms} s ({d})', tDec: 'Decoder: {ms} s ({d})',
    gTe: 'Text-Encoder', gDit: 'Hauptmodell', gDec: 'Decoder', gNc: 'Längen-Einbettung',
    dWebgpu: 'Grafikchip', dWasm: 'Prozessor',
    copied: 'Messwerte kopiert', forgetQ: 'Modell (etwa 680 MB) vom Gerät löschen?', forgotten: 'Modell gelöscht', none: 'Kein Modell gespeichert',
    wavName: 'audio-ki-test', noGpu: 'nicht verfügbar',
  },
  en: {
    title: 'Audio AI Test', sub: 'How fast does this device make music from text?', device: 'Device', run: 'Measure',
    prompt: 'Description (English)', length: 'Length', steps: 'Steps', engine: 'Engine', gpu: 'Graphics chip', cpu: 'Processor',
    hintDl: 'The first time, about 680 MB are downloaded from Hugging Face (Wi-Fi recommended); after that they stay in the browser.',
    go: 'Generate & measure', result: 'Result', sTotal: 'total', sStep: 'per step', sRtf: '× real time',
    copy: 'Copy', save: 'Save', copyAll: 'Copy all measurements', saveWav: 'Save sound as WAV', forget: 'Delete model from device',
    yes: 'yes', no: 'no', unknown: 'unknown',
    fWebgpu: 'WebGPU', fCores: 'Processor cores', fMem: 'Memory', fThreads: 'Compute threads', fBrowser: 'Browser',
    memGb: 'about {n} GB', threads1: '1 (page not isolated)',
    sDownload: 'Downloading model … {a} of {b} MB', sPrepare: 'Preparing …', sTe: 'Reading the text …',
    sDit: 'Step {i} of {n} …', sDitLoad: 'Loading the main model into memory …', sDec: 'Making the sound …',
    sDone: 'Done: {s} s of sound in {t} s.',
    dlQ: 'Download about {mb} MB from Hugging Face? The files then stay in the browser.',
    eDownload: 'Download failed. Check the connection and try again.',
    eSpace: 'Not enough storage in the browser for the model.',
    eMemory: 'Not enough memory. Close other apps or tabs or choose a shorter length.',
    eEngine: 'The compute engine could not be started.',
    eRun: 'An error occurred while computing.',
    eEmpty: 'Please enter a description.',
    tLoad: 'Load {g}: {ms} s ({d})', tTe: 'Text encoder: {ms} s ({d})', tStep: 'Step {i}: {ms} s ({d})', tDec: 'Decoder: {ms} s ({d})',
    gTe: 'text encoder', gDit: 'main model', gDec: 'decoder', gNc: 'length embedding',
    dWebgpu: 'graphics chip', dWasm: 'processor',
    copied: 'Measurements copied', forgetQ: 'Delete the model (about 680 MB) from this device?', forgotten: 'Model deleted', none: 'No model stored',
    wavName: 'audio-ai-test', noGpu: 'not available',
  },
});
const t = Tools.t, $ = Tools.$;
const CACHE = 'audio-ai-bench-models';
const opts = { seconds: 5, steps: 8, device: 'webgpu' };
const env = { webgpu: null, adapter: '' };
const runs = [];          // measurements of this visit (no description)
let last = null;          // { left, right, sampleRate, url }
let worker = null, tokenizer = null, seq = 0, busy = false;

/* ---------- Device facts ---------- */
async function detect() {
  try {
    const a = 'gpu' in navigator ? await navigator.gpu.requestAdapter() : null;
    env.webgpu = !!a;
    if (a && a.info) env.adapter = [a.info.vendor, a.info.architecture, a.info.description].filter(Boolean).join(' ');
  } catch (_) { env.webgpu = false; }
  if (!env.webgpu) opts.device = 'wasm';
  Tools.diag.log('device', { webgpu: env.webgpu, adapter: env.adapter, cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory, isolated: self.crossOriginIsolated === true });
  render();
}
function facts() {
  const mem = navigator.deviceMemory;
  return [
    [t('fWebgpu'), env.webgpu === null ? '…' : env.webgpu ? t('yes') + (env.adapter ? ' – ' + env.adapter : '') : t('noGpu')],
    [t('fCores'), navigator.hardwareConcurrency ? Tools.fmt(navigator.hardwareConcurrency, 0) : t('unknown')],
    [t('fMem'), mem ? t('memGb', { n: Tools.fmt(mem, 0) }) : t('unknown')],
    [t('fThreads'), self.crossOriginIsolated ? Tools.fmt(Math.min(4, navigator.hardwareConcurrency || 1), 0) : t('threads1')],
    [t('fBrowser'), navigator.userAgent],
  ];
}
function render() {
  $('facts').innerHTML = facts().map(([k, v]) => `<dt>${Tools.esc(k)}</dt><dd>${Tools.esc(v)}</dd>`).join('');
  for (const [id, key] of [['segSec', 'seconds'], ['segSteps', 'steps'], ['segDev', 'device']])
    for (const b of document.querySelectorAll(`#${id} button`)) b.setAttribute('aria-pressed', String(String(opts[key]) === b.dataset.v));
  renderResult();
}
for (const [id, key, num] of [['segSec', 'seconds', true], ['segSteps', 'steps', true], ['segDev', 'device', false]])
  for (const b of document.querySelectorAll(`#${id} button`)) b.addEventListener('click', () => { opts[key] = num ? Number(b.dataset.v) : b.dataset.v; render(); });

/* ---------- Worker ---------- */
const pending = new Map();
function getWorker() {
  if (worker) return worker;
  worker = new Worker('worker.js');
  worker.onmessage = e => {
    const m = e.data;
    if (m.type === 'log') { Tools.diag.log('worker: ' + m.msg, m.data); return; }
    const p = pending.get(m.id);
    if (p) p(m);
  };
  worker.onerror = e => { Tools.diag.log('worker error', { message: e.message }); for (const p of pending.values()) p({ type: 'error', code: 'engine', detail: e.message }); };
  return worker;
}
// Sends a message, calls onMsg for every answer; resolves with the final one (done/tokenizer) or rejects on error
function ask(msg, final, onMsg) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, m => {
      if (m.type === 'error') { pending.delete(id); reject(Object.assign(new Error(m.detail), { code: m.code })); return; }
      if (m.type === final) { pending.delete(id); resolve(m); return; }
      if (onMsg) onMsg(m);
    });
    getWorker().postMessage({ ...msg, id });
  });
}
const mb = n => Tools.fmt(n / 1e6, 0);
function showProgress(m) {
  if (m.type !== 'progress') return;
  const p = $('progress');
  p.hidden = false; p.max = m.total; p.value = m.loaded;
  $('status').textContent = t('sDownload', { a: mb(m.loaded), b: mb(m.total) });
}
async function needsDownload() {
  try {
    const c = await caches.open(CACHE);
    return (await c.keys()).length < 14;
  } catch (_) { return true; }
}
async function loadTokenizer() {
  if (tokenizer) return tokenizer;
  const m = await ask({ type: 'prepare' }, 'tokenizer', showProgress);
  $('status').textContent = t('sPrepare');
  const { GemmaTokenizer } = await import('../assets/vendor/transformers/transformers.min.js');
  tokenizer = new GemmaTokenizer(JSON.parse(m.json), JSON.parse(m.config));
  return tokenizer;
}

/* ---------- Measure ---------- */
const sec = ms => Tools.fmt(ms / 1000, ms < 10000 ? 2 : 1);
const devName = d => d === 'webgpu' ? t('dWebgpu') : t('dWasm');
const GRAPH = { 'load-te': 'gTe', 'load-dit': 'gDit', 'load-dec': 'gDec', 'load-nc': 'gNc' };
async function measure() {
  if (busy) return;
  const text = $('prompt').value.trim();
  const err = $('error');
  err.hidden = true;
  if (!text) { err.textContent = t('eEmpty'); err.hidden = false; return; }
  if (await needsDownload() && !await Tools.confirm(t('dlQ', { mb: 680 }), { action: 'download' })) return;
  busy = true; $('btnRun').disabled = true;
  const p = $('progress');
  try {
    const tok = await loadTokenizer();
    const ids = Array.from(tok.encode(text, { add_special_tokens: false })).map(Number).slice(0, 256);
    const seed = Math.floor(Math.random() * 2 ** 31);
    const want = opts.device;
    Tools.diag.log('run', { seconds: opts.seconds, steps: opts.steps, device: want, tokens: ids.length });
    p.hidden = false; p.max = opts.steps + 2; p.value = 0;
    const m = await ask({ type: 'run', ids, seconds: opts.seconds, steps: opts.steps, seed, device: want }, 'done', m => {
      if (m.type === 'progress') { showProgress(m); return; }
      if (m.type === 'status') {
        p.max = opts.steps + 2;
        p.value = m.status === 'te' ? 0 : m.status === 'dit' ? 1 : opts.steps + 1;
        $('status').textContent = m.status === 'te' ? t('sTe') : m.status === 'dit' ? t('sDitLoad') : t('sDec');
      } else if (m.type === 'step') {
        p.value = 1 + m.index;
        $('status').textContent = m.index < m.total ? t('sDit', { i: m.index + 1, n: m.total }) : t('sDec');
      }
    });
    const steps = m.timings.filter(e => e.stage === 'step');
    const compute = m.timings.filter(e => !e.stage.startsWith('load-')).reduce((n, e) => n + e.ms, 0);
    const run = {
      n: runs.length + 1, seconds: opts.seconds, steps: opts.steps, want, latents: m.latents,
      total: m.total, compute, step: steps.reduce((n, e) => n + e.ms, 0) / Math.max(1, steps.length),
      timings: m.timings, ditDevice: steps.length ? steps[0].device : want,
    };
    runs.push(run);
    if (last && last.url) URL.revokeObjectURL(last.url);
    last = { left: m.left, right: m.right, sampleRate: m.sampleRate, url: URL.createObjectURL(wav(m.left, m.right, m.sampleRate)) };
    $('audio').src = last.url;
    $('status').textContent = t('sDone', { s: Tools.fmt(opts.seconds, 0), t: sec(m.total) });
    Tools.diag.log('done', { total: Math.round(m.total), compute: Math.round(compute), step: Math.round(run.step), device: run.ditDevice });
    renderResult();
    $('result').hidden = false;
  } catch (e) {
    const code = e.code || 'run';
    Tools.diag.log('failed', { code, detail: String(e.message).slice(0, 300) });
    err.textContent = t({ download: 'eDownload', space: 'eSpace', memory: 'eMemory', engine: 'eEngine' }[code] || 'eRun') + (e.message ? ' (' + e.message.slice(0, 200) + ')' : '');
    err.hidden = false; $('status').textContent = '';
  } finally {
    busy = false; $('btnRun').disabled = false; p.hidden = true;
  }
}
$('btnRun').addEventListener('click', measure);

function renderResult() {
  const r = runs[runs.length - 1];
  if (!r) return;
  $('sTotal').textContent = sec(r.total) + '\u00a0s';
  $('sStep').textContent = sec(r.step) + '\u00a0s';
  $('sRtf').textContent = Tools.fmt(r.seconds * 1000 / r.compute, 2);
  $('timings').innerHTML = r.timings.map(e => {
    const v = { ms: sec(e.ms), d: devName(e.device) };
    const line = e.stage.startsWith('load-') ? t('tLoad', { ...v, g: t(GRAPH[e.stage]) }) : e.stage === 'te' ? t('tTe', v) : e.stage === 'dec' ? t('tDec', v) : null;
    return line;
  }).filter(Boolean).concat(r.timings.filter(e => e.stage === 'step').map((e, i) => t('tStep', { i: i + 1, ms: sec(e.ms), d: devName(e.device) })))
    .map(s => `<li>${Tools.esc(s)}</li>`).join('');
}

// Report for copying: plain English (to pass on), no description
function report() {
  const lines = ['Audio AI Test – Stable Audio 3 Small Music (q4 ONNX)', 'UA: ' + navigator.userAgent,
    `WebGPU: ${env.webgpu ? 'yes' + (env.adapter ? ' (' + env.adapter + ')' : '') : 'no'} · cores ${navigator.hardwareConcurrency || '?'} · memory ${navigator.deviceMemory || '?'} GB · isolated ${self.crossOriginIsolated === true}`];
  for (const r of runs) {
    lines.push('', `#${r.n}: ${r.seconds} s, ${r.steps} steps, wanted ${r.want}, DiT on ${r.ditDevice}, latents ${r.latents}`);
    lines.push(`  total ${(r.total / 1000).toFixed(2)} s, compute ${(r.compute / 1000).toFixed(2)} s, per step ${(r.step / 1000).toFixed(2)} s, real-time factor ${(r.seconds * 1000 / r.compute).toFixed(2)}`);
    lines.push('  ' + r.timings.map(e => `${e.stage} ${(e.ms / 1000).toFixed(2)}s ${e.device}${e.note ? ' [' + e.note + ']' : ''}`).join(' · '));
  }
  return lines.join('\n');
}
$('btnCopy').addEventListener('click', async () => { if (await Tools.copyText(report())) Tools.toast(t('copied')); });
$('btnSave').addEventListener('click', () => {
  if (!last) return;
  Tools.download(wav(last.left, last.right, last.sampleRate), `${t('wavName')}-${runs.length}.wav`);
});

// 16-bit stereo WAV
function wav(l, r, rate) {
  const n = l.length, buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0, o = 44; i < n; i++, o += 4) {
    v.setInt16(o, Math.round(Math.max(-1, Math.min(1, l[i])) * 32767), true);
    v.setInt16(o + 2, Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

$('btnForget').addEventListener('click', async () => {
  Tools.menu.close();
  let has = false;
  try { has = (await caches.keys()).includes(CACHE); } catch (_) {}
  if (!has) { Tools.toast(t('none')); return; }
  if (!await Tools.confirm(t('forgetQ'), { action: 'delete' })) return;
  if (worker) { worker.terminate(); worker = null; pending.clear(); }
  tokenizer = null;
  try { await caches.delete(CACHE); } catch (_) {}
  Tools.diag.log('model deleted');
  Tools.toast(t('forgotten'));
});

Tools.diag.info(() => ({ runs: runs.length, webgpu: env.webgpu, device: opts.device, seconds: opts.seconds, steps: opts.steps }));
Tools.onLang(render);
render();
detect();
})();
