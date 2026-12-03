/* Stimme klonen – page script. Engine: tts-worker.js (Pocket TTS, onnxruntime-web), tokenizer.js.
   Voices: list in localStorage (voice-clone.voices.v1), the recordings as 24-kHz WAV in Tools.keep ("voice-<id>").
   Architecture and decisions: README.md in this folder. */
(function () {
'use strict';
Tools.i18n({
  de: {
    recStop: 'Aufnahme beenden', listenStop: 'Anhalten',
    takeInfo: '{s} s Sprache', defaultName: 'Meine Stimme', defaultNameN: 'Stimme {n}',
    errMicApi: 'Dieser Browser kann nicht aufnehmen. Du kannst stattdessen eine Audiodatei wählen.',
    errMicDenied: 'Kein Zugriff aufs Mikrofon. Bitte in den Browser-Einstellungen erlauben – oder eine Audiodatei wählen.',
    errMicNone: 'Kein Mikrofon gefunden.', errMic: 'Mikrofon-Fehler: {m}',
    errShort: 'Zu kurz – bitte mindestens 3 Sekunden sprechen.', errSilent: 'Kaum etwas zu hören. Bitte näher ans Mikrofon und noch einmal.',
    errDecode: 'Diese Datei lässt sich nicht als Audio lesen.', errKeep: 'Die Aufnahme ließ sich nicht speichern (Speicher voll oder privater Modus?).',
    errConsent: 'Bitte bestätigen, dass du die Stimme verwenden darfst.',
    recording: 'Aufnahme läuft – lies den Text vor.', processing: 'Aufnahme wird vorbereitet …', taken: 'Aufnahme bereit – anhören, benennen, speichern.',
    saved: 'Stimme „{name}“ gespeichert', noText: 'Bitte zuerst einen Text eingeben.', noVoice: 'Bitte zuerst eine Stimme aufnehmen.',
    voiceMissing: 'Die Aufnahme dieser Stimme fehlt in diesem Browser – bitte neu aufnehmen oder als Audiodatei hinzufügen.',
    confirmDl: 'KI-Modell Pocket TTS ({lang}) einmalig herunterladen (ca. {mb} MB)? Am besten im WLAN.',
    downloading: 'Modell wird geladen … {p}', preparing: 'Stimme wird vorbereitet …', loadFailed: 'Das Modell ließ sich nicht laden ({m}). Internetverbindung prüfen und noch einmal versuchen.',
    speaking: 'Satz {i} von {n} wird erzeugt …', speakingRt: 'Satz {i} von {n} wird erzeugt … · {rt}× Echtzeit', done: 'Fertig · {s} s Audio in {c} s erzeugt', stopped: 'Abgebrochen.',
    speakFailed: 'Beim Erzeugen ging etwas schief ({m}).', replay: 'Anhören', replayStop: 'Stopp', replayL: 'Audio noch einmal anhören', replayStopL: 'Wiedergabe stoppen', voiceShort: 'Die Aufnahme ist zu kurz.',
    missing: 'Aufnahme fehlt', meta: '{s} s · {d}', select: '{name} wählen', playL: '{name} anhören', renameL: '{name} umbenennen', exportL: '{name} als WAV speichern', deleteL: '{name} löschen',
    renameQ: 'Neuer Name der Stimme', deleted: '„{name}“ gelöscht', noVoices: 'Noch keine Stimme gespeichert.',
    confirmDel: 'Heruntergeladene Pocket-TTS-Modelle löschen? Beim nächsten Generieren werden sie neu geladen.', modelsDeleted: 'Modelle gelöscht',
    chars: '{n} Zeichen', 'lang.de.name': 'Deutsch', 'lang.en.name': 'Englisch',
    sampleText: 'Guten Morgen! Heute ist ein schöner Tag, um etwas Neues auszuprobieren. Diese Stimme wurde aus einer kurzen Aufnahme gelernt und läuft ganz ohne Server, direkt hier im Browser.',
    sampleTextEn: 'Good morning! Today is a fine day to try something new. This voice was learned from a short recording and runs without any server, right here in the browser.',
    'mcp.text': 'Text eingetragen', 'mcp.voice': 'Stimme gewählt',
  },
  en: {
    title: 'Voice Clone', sub: 'Record your own voice – and turn any text into audio with it.',
    'h.setup': 'Record a new voice', recHint: 'Read the text calmly and clearly – about 10 seconds are enough. Best in a quiet room, with the phone a hand\'s width from your mouth.',
    otherText: 'Other text', recStart: 'Start recording', recStop: 'Stop recording', or: 'or', drop: 'Choose audio file',
    dropHint: 'a recording of your voice, e.g. a saved voice of this app', listen: 'Listen', listenStop: 'Pause', voiceName: 'Name of the voice',
    consent: 'This is my own voice – or the person agreed.', saveVoice: 'Save voice', cancel: 'Cancel',
    'h.text': 'Text', textLabel: 'Text for the audio', textPh: 'Type or paste text …', sample: 'Sample text', clear: 'Clear',
    'h.speak': 'Create audio', voice: 'Voice', lang: 'Language of the text', 'lang.de': 'German', 'lang.en': 'English',
    generate: 'Generate', replay: 'Listen', replayStop: 'Stop', replayL: 'Listen to the audio again', replayStopL: 'Stop playback',
    save: 'Download', saveL: 'Download the audio as WAV', share: 'Share', shareL: 'Share the audio as WAV', 'h.voices': 'My voices', addVoice: 'Record another voice', 'h.settings': 'Settings',
    temp: 'Liveliness', tempHint: 'Low sounds more even, high more lively – but also more likely to stumble.', deleteModels: 'Delete downloaded AI models',
    takeInfo: '{s} s of speech', defaultName: 'My voice', defaultNameN: 'Voice {n}',
    errMicApi: 'This browser cannot record. You can choose an audio file instead.',
    errMicDenied: 'No access to the microphone. Please allow it in the browser settings – or choose an audio file.',
    errMicNone: 'No microphone found.', errMic: 'Microphone error: {m}',
    errShort: 'Too short – please speak for at least 3 seconds.', errSilent: 'Hardly anything to hear. Please move closer to the microphone and try again.',
    errDecode: 'This file cannot be read as audio.', errKeep: 'The recording could not be stored (storage full or private mode?).',
    errConsent: 'Please confirm that you may use this voice.',
    recording: 'Recording – read the text aloud.', processing: 'Preparing the recording …', taken: 'Recording ready – listen, name it, save it.',
    saved: 'Voice “{name}” saved', noText: 'Please enter some text first.', noVoice: 'Please record a voice first.',
    voiceMissing: 'The recording of this voice is missing in this browser – please record it again or add it as an audio file.',
    confirmDl: 'Download the AI model Pocket TTS ({lang}) once (about {mb} MB)? Wi-Fi recommended.',
    downloading: 'Loading the model … {p}', preparing: 'Preparing the voice …', loadFailed: 'The model could not be loaded ({m}). Check the internet connection and try again.',
    speaking: 'Creating sentence {i} of {n} …', speakingRt: 'Creating sentence {i} of {n} … · {rt}× real time', done: 'Done · {s} s of audio created in {c} s', stopped: 'Cancelled.',
    speakFailed: 'Something went wrong while creating the audio ({m}).', voiceShort: 'The recording is too short.',
    missing: 'Recording missing', meta: '{s} s · {d}', select: 'Choose {name}', playL: 'Listen to {name}', renameL: 'Rename {name}', exportL: 'Save {name} as WAV', deleteL: 'Delete {name}',
    renameQ: 'New name of the voice', deleted: '“{name}” deleted', noVoices: 'No voice saved yet.',
    confirmDel: 'Delete the downloaded Pocket TTS models? They are downloaded again the next time you generate.', modelsDeleted: 'Models deleted',
    chars: '{n} characters', 'lang.de.name': 'German', 'lang.en.name': 'English',
    sampleText: 'Guten Morgen! Heute ist ein schöner Tag, um etwas Neues auszuprobieren. Diese Stimme wurde aus einer kurzen Aufnahme gelernt und läuft ganz ohne Server, direkt hier im Browser.',
    sampleTextEn: 'Good morning! Today is a fine day to try something new. This voice was learned from a short recording and runs without any server, right here in the browser.',
    'mcp.text': 'Text entered', 'mcp.voice': 'Voice chosen',
  },
});
const t = Tools.t, $ = Tools.$, fmt = Tools.fmt;

/* ---------- Constants ---------- */
const SR = 24000;                 // Pocket TTS works at 24 kHz
const MAX_REC = 15;               // seconds of recording
const MAX_VOICE = 12;             // seconds used for the voice
const MIN_VOICE = 3;
const MODEL_MB = 146;             // int8 bundle of one language (5 ONNX files + tokenizer)
const MODEL_FILES = ['bundle.json', 'tokenizer.model', 'mimi_encoder_int8.onnx', 'text_conditioner_int8.onnx', 'flow_lm_main_int8.onnx', 'flow_lm_flow_int8.onnx', 'mimi_decoder_int8.onnx'];
const BUNDLE = { de: '/german/', en: '/english_2026-04/' };
// Texts to read for the recording: about 10 seconds each, many different sounds
const READ = {
  de: [
    'Der frische Wind weht über die Felder, und am Himmel ziehen helle Wolken vorbei. Ich freue mich auf einen ruhigen Abend mit Freunden und einer Tasse Tee.',
    'Zwölf Boxkämpfer jagen Viktor quer über den großen Sylter Deich. Danach essen alle gemeinsam Kuchen, lachen viel und erzählen sich Geschichten.',
    'Am Wochenende fahre ich mit dem Fahrrad an den See. Dort ist das Wasser klar, die Vögel singen, und manchmal sieht man sogar einen Fuchs am Ufer.',
    'Könnten Sie mir bitte sagen, wie spät es ist? Ich habe meine Uhr zu Hause vergessen und möchte den Zug um halb acht auf keinen Fall verpassen.',
  ],
  en: [
    'The quick brown fox jumps over the lazy dog, while the morning sun rises slowly behind the hills. I am looking forward to a quiet evening with friends.',
    'Could you please tell me what time it is? I left my watch at home, and I really do not want to miss the train at half past seven this morning.',
    'On weekends I like to ride my bike to the lake. The water is clear, the birds are singing, and sometimes you can even see a fox near the shore.',
  ],
};

/* ---------- State ---------- */
const LS_VOICES = 'voice-clone.voices.v1';
const LS_SETTINGS = 'voice-clone.settings.v1';
let voices = Tools.load(LS_VOICES, []);
if (!Array.isArray(voices)) voices = [];
voices = voices.filter(v => v && typeof v.id === 'string' && /^[a-z0-9]+$/.test(v.id));
const settings = Object.assign({ voice: '', lang: Tools.lang() === 'en' ? 'en' : 'de', temperature: 0.7, text: '', readIdx: 0 }, Tools.load(LS_SETTINGS, {}));
const saveVoices = () => Tools.save(LS_VOICES, voices.map(({ id, name, seconds, created }) => ({ id, name, seconds, created })));
const saveSettings = () => Tools.save(LS_SETTINGS, settings);
const missing = new Set();        // voices whose recording is not in this browser (e.g. after loading a backup)
const keepName = id => 'voice-' + id;

/* ---------- Audio helpers ---------- */
function wav(samples, sampleRate) {
  const v = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
// Any audio (file or recording) → mono Float32Array at 24 kHz
async function toMono24k(buffer) {
  const len = Math.max(1, Math.ceil(buffer.duration * SR));
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const off = new Off(1, len, SR);
  const src = off.createBufferSource();
  src.buffer = buffer; src.connect(off.destination); src.start();
  const out = await off.startRendering();
  return new Float32Array(out.getChannelData(0));
}
async function decodeFile(file) {
  const c = Speech.audioContext();
  const data = await file.arrayBuffer();
  return new Promise((resolve, reject) => {
    // Safari still knows only the callback form
    const p = c.decodeAudioData(data, resolve, reject);
    if (p && p.then) p.then(resolve, reject);
  });
}
// Cut silence at both ends, keep at most MAX_VOICE seconds, bring the level to about -20 dBFS (peaks ≤ 0.95)
function prepareVoice(samples) {
  const win = SR / 50;                       // 20 ms
  const rms = [];
  for (let i = 0; i < samples.length; i += win) {
    let q = 0; const end = Math.min(samples.length, i + win);
    for (let j = i; j < end; j++) q += samples[j] * samples[j];
    rms.push(Math.sqrt(q / Math.max(1, end - i)));
  }
  const loud = Math.max(0, ...rms);
  if (loud < 0.003) return { error: 'errSilent' };
  const thr = Math.max(0.002, loud * 0.06);
  let a = rms.findIndex(r => r > thr), b = rms.length - 1 - [...rms].reverse().findIndex(r => r > thr);
  a = Math.max(0, a - 10); b = Math.min(rms.length, b + 15);   // keep 0.2 s before, 0.3 s after
  let out = samples.slice(a * win, Math.min(samples.length, b * win));
  if (out.length > MAX_VOICE * SR) out = out.slice(0, MAX_VOICE * SR);
  if (out.length < MIN_VOICE * SR) return { error: 'errShort' };
  let q = 0, peak = 0;
  for (const x of out) { q += x * x; peak = Math.max(peak, Math.abs(x)); }
  const gain = Math.min(0.1 / Math.max(1e-6, Math.sqrt(q / out.length)), 0.95 / Math.max(1e-6, peak), 20);
  for (let i = 0; i < out.length; i++) out[i] *= gain;
  return { samples: out };
}

/* ---------- Playback ---------- */
let player = null;                // { src, tag } – one playback at a time (takes, voices, result)
function stopPlayer() {
  if (!player) return;
  const tag = player.tag;
  try { player.src.onended = null; player.src.stop(); } catch (_) {}
  player = null;
  if (tag === 'result') renderReplay();
}
function play(samples, sampleRate, onEnd, tag) {
  stopPlayer();
  const c = Speech.audioContext();
  const buf = c.createBuffer(1, samples.length, sampleRate);
  buf.copyToChannel(samples, 0);
  const src = c.createBufferSource();
  src.buffer = buf; src.connect(c.destination);
  src.onended = () => { if (player && player.src === src) player = null; if (onEnd) onEnd(); };
  src.start();
  player = { src, tag };
}
const resultPlaying = () => !!(player && player.tag === 'result');
function playResult() {
  if (!result) return;
  play(result.samples, result.sampleRate, renderReplay, 'result');
  renderReplay();
}
function renderReplay() {
  const b = $('btnReplay'), on = resultPlaying();
  b.querySelector('use').setAttribute('href', '../assets/icons.svg#' + (on ? 'player-stop' : 'player-play'));
  b.querySelector('.tb-label').textContent = t(on ? 'replayStop' : 'replay');
  b.setAttribute('aria-label', t(on ? 'replayStopL' : 'replayL'));
  b.title = t(on ? 'replayStopL' : 'replayL');
}

/* ---------- Recording (ScriptProcessor: raw samples everywhere, also on older iPhones) ---------- */
let rec = null;                   // { stream, src, proc, mute, chunks, len, rate, started, timer }
let take = null;                  // { samples (24 kHz, prepared), seconds, source: 'mic' | 'file' }

function setRecStatus(text, err) { const el = $('recStatus'); el.textContent = text || ''; el.classList.toggle('err', !!err); }
function setMeter(level) {
  const pct = Math.min(100, Math.round(Math.sqrt(level) * 220));
  const m = $('meter');
  m.firstElementChild.style.width = pct + '%';
  m.classList.toggle('warn', level > 0.5);
}
async function startRec() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { setRecStatus(t('errMicApi'), true); return; }
  stopPlayer();
  const c = Speech.audioContext();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
  } catch (e) {
    Tools.diag.log('microphone failed', { name: e.name });
    setRecStatus(e.name === 'NotAllowedError' ? t('errMicDenied') : e.name === 'NotFoundError' ? t('errMicNone') : t('errMic', { m: e.message || e.name }), true);
    return;
  }
  const src = c.createMediaStreamSource(stream), proc = c.createScriptProcessor(4096, 1, 1), mute = c.createGain();
  mute.gain.value = 0;
  src.connect(proc); proc.connect(mute); mute.connect(c.destination);
  rec = { stream, src, proc, mute, chunks: [], len: 0, rate: c.sampleRate, started: performance.now() };
  proc.onaudioprocess = e => {
    if (!rec) return;
    const d = new Float32Array(e.inputBuffer.getChannelData(0));
    rec.chunks.push(d); rec.len += d.length;
    let q = 0; for (const x of d) q += x * x;
    setMeter(Math.sqrt(q / d.length));
    if (rec.len >= MAX_REC * rec.rate) stopRec();
  };
  rec.timer = setInterval(() => { if (rec) $('recTime').textContent = fmt(rec.len / rec.rate, 1) + ' s'; }, 100);
  Tools.diag.log('recording started', { rate: c.sampleRate });
  take = null;
  render();
  setRecStatus(t('recording'));
}
async function stopRec() {
  if (!rec) return;
  const r = rec;
  rec = null;
  clearInterval(r.timer);
  r.proc.onaudioprocess = null;
  try { r.src.disconnect(); r.proc.disconnect(); r.mute.disconnect(); } catch (_) {}
  r.stream.getTracks().forEach(tr => tr.stop());
  setMeter(0);
  render();
  const all = new Float32Array(r.len);
  let o = 0;
  for (const ch of r.chunks) { all.set(ch, o); o += ch.length; }
  Tools.diag.log('recording stopped', { seconds: Math.round(r.len / r.rate * 10) / 10 });
  setRecStatus(t('processing'));
  try {
    const c = Speech.audioContext();
    const buf = c.createBuffer(1, Math.max(1, all.length), r.rate);
    buf.copyToChannel(all, 0);
    useTake(await toMono24k(buf), 'mic');
  } catch (e) { Tools.diag.log('recording failed', { error: String(e && e.message || e) }); setRecStatus(t('errDecode'), true); }
}
function useTake(samples24, source) {
  const p = prepareVoice(samples24);
  if (p.error) { take = null; setRecStatus(t(p.error), true); render(); return; }
  take = { samples: p.samples, seconds: p.samples.length / SR, source };
  Tools.diag.log('take ready', { source, seconds: Math.round(take.seconds * 10) / 10 });
  const n = voices.length;
  $('voiceName').value = n ? t('defaultNameN', { n: n + 1 }) : t('defaultName');
  $('consent').checked = false;
  $('saveError').textContent = '';
  setRecStatus(t('taken'));
  render();
}
async function openFile(file) {
  if (!file) return;
  if (rec) await stopRec();
  setRecStatus(t('processing'));
  try {
    const buf = await decodeFile(file);
    useTake(await toMono24k(buf), 'file');
  } catch (e) {
    Tools.diag.log('file decode failed', { type: file.type || '', size: file.size });
    take = null; setRecStatus(t('errDecode'), true); render();
  }
}

async function saveTake() {
  if (!take) return;
  if (!$('consent').checked) { $('saveError').textContent = t('errConsent'); return; }
  const name = ($('voiceName').value.trim() || t('defaultName')).slice(0, 40);
  const id = Tools.uid ? String(Tools.uid()).replace(/[^a-z0-9]/gi, '').toLowerCase() || Date.now().toString(36) : Date.now().toString(36);
  const file = new File([wav(take.samples, SR)], name + '.wav', { type: 'audio/wav' });
  if (!await Tools.keep.put(keepName(id), file)) { $('saveError').textContent = t('errKeep'); return; }
  voices.push({ id, name, seconds: Math.round(take.seconds * 10) / 10, created: Date.now() });
  saveVoices();
  settings.voice = id; saveSettings();
  take = null; adding = false;
  setRecStatus('');
  Tools.toast(t('saved', { name }));
  Tools.diag.log('voice saved', { seconds: voices[voices.length - 1].seconds, voices: voices.length });
  render();
  // The long recording form is gone: back to the top, the text field ready for typing
  window.scrollTo(0, 0);
  $('text').focus({ preventScroll: true });
}

/* ---------- Voices ---------- */
async function voiceSamples(id) {
  const f = await Tools.keep.get(keepName(id));
  if (!f) return null;
  try { return await toMono24k(await decodeFile(f)); } catch (_) { return null; }
}
const currentVoice = () => voices.find(v => v.id === settings.voice && !missing.has(v.id)) || voices.find(v => !missing.has(v.id)) || null;

function renderVoiceSelect() {
  const sel = $('voice');
  sel.innerHTML = '';
  for (const v of voices) {
    if (missing.has(v.id)) continue;
    sel.append(new Option(v.name, v.id));
  }
  const cur = currentVoice();
  if (cur) sel.value = cur.id;
}
function renderVoiceList() {
  const ul = $('voiceList');
  ul.innerHTML = '';
  if (!voices.length) {
    const li = document.createElement('li');
    li.className = 'muted'; li.textContent = t('noVoices');
    ul.append(li);
    return;
  }
  const cur = currentVoice();
  for (const v of voices) {
    const li = document.createElement('li');
    const miss = missing.has(v.id);
    if (cur && v.id === cur.id) li.classList.add('current');
    if (miss) li.classList.add('missing');
    const open = document.createElement('button');
    open.type = 'button'; open.className = 'open';
    open.setAttribute('aria-label', t('select', { name: v.name }));
    const nm = document.createElement('span'); nm.className = 'name'; nm.textContent = v.name;
    const meta = document.createElement('span'); meta.className = 'meta';
    meta.textContent = miss ? t('missing') : t('meta', { s: fmt(v.seconds, 1), d: new Date(v.created).toLocaleDateString(Tools.locale()) });
    open.append(nm, meta);
    open.disabled = miss;
    open.addEventListener('click', () => { settings.voice = v.id; saveSettings(); render(); Tools.menu.close(); });
    li.append(open);
    const btn = (svg, label, fn, hidden) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn icon';
      b.setAttribute('aria-label', label); b.title = label;
      b.innerHTML = svg;
      b.hidden = !!hidden;
      b.addEventListener('click', fn);
      li.append(b);
      return b;
    };
    btn(Tools.icon('player-play'), t('playL', { name: v.name }), async () => { const s = await voiceSamples(v.id); if (s) play(s, SR); }, miss);
    btn(Tools.icon('pencil'), t('renameL', { name: v.name }), async () => {
      const n = await Tools.prompt(t('renameQ'), { value: v.name });
      if (n == null || !n.trim()) return;
      v.name = n.trim().slice(0, 40); saveVoices(); render();
    });
    btn(Tools.icon('download'), t('exportL', { name: v.name }), async () => {
      const f = await Tools.keep.get(keepName(v.id));
      if (f) Tools.download(f, safeName(v.name) + '.wav');
    }, miss);
    btn(Tools.icon('trash'), t('deleteL', { name: v.name }), () => deleteVoice(v));
    ul.append(li);
  }
}
const safeName = s => s.replace(/[^\wÀ-ɏ-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'voice';

async function deleteVoice(v) {
  const idx = voices.indexOf(v);
  if (idx < 0) return;
  const file = await Tools.keep.get(keepName(v.id));
  voices.splice(idx, 1);
  saveVoices();
  await Tools.keep.remove(keepName(v.id));
  client.ask('onnx', { type: 'forget', voice: v.id }).catch(() => {});
  render();
  Tools.undo(t('deleted', { name: v.name }), async () => {
    if (file) await Tools.keep.put(keepName(v.id), file);
    voices.splice(Math.min(idx, voices.length), 0, v);
    saveVoices(); render();
  });
}

/* ---------- Models (shared cache "text-to-speech-models") ---------- */
async function modelCached(lang) {
  const files = await Speech.cachedFiles();
  return MODEL_FILES.every(f => files.some(u => u.includes('pocket-tts-onnx') && u.endsWith(BUNDLE[lang] + f)));
}
async function deleteModels() {
  if (!await Tools.confirm(t('confirmDel'), { action: 'delete' })) return;
  stopSpeaking();
  client.reset();
  try {
    const c = await caches.open(Speech.CACHE);
    for (const r of await c.keys()) if (r.url.includes('pocket-tts-onnx')) await c.delete(r);
  } catch (_) {}
  Tools.diag.log('models deleted');
  Tools.toast(t('modelsDeleted'));
  Tools.menu.close();
}

/* ---------- Generating: all sentences first, then one piece that plays automatically ---------- */
const client = Speech.client({ onnx: 'tts-worker.js' });
let run = 0, result = null, speaking = false;

function setStatus(text, err) { const el = $('status'); el.textContent = text || ''; el.classList.toggle('err', !!err); }
function stopSpeaking() {
  run++;
  if (speaking) { setStatus(t('stopped')); Tools.diag.log('generate cancelled'); }
  speaking = false;
  $('progress').hidden = true;
  render();
}
async function generate() {
  const text = $('text').value.trim();
  if (!text) { setStatus(t('noText'), true); return; }
  const v = currentVoice();
  if (!v) { setStatus(t('noVoice'), true); return; }
  const lang = settings.lang;
  stopPlayer();
  Speech.audioContext();               // create/resume inside the tap (autoplay rules), plays the result later
  if (!await modelCached(lang) && !await Tools.confirm(t('confirmDl', { lang: t('lang.' + lang + '.name'), mb: MODEL_MB }), { action: 'download' })) return;
  const my = ++run;
  const live = () => my === run;
  speaking = true; result = null;
  render();
  const prog = $('progress');
  setStatus(t('preparing'));
  const samples = await voiceSamples(v.id);
  if (!live()) return;
  if (!samples) { missing.add(v.id); speaking = false; setStatus(t('voiceMissing'), true); render(); return; }
  try {
    await client.ask('onnx', { type: 'load', lang, voice: v.id, audio: samples }, {
      onProgress: d => {
        if (!live() || !d.total) return;
        prog.hidden = false; prog.value = Math.round(d.loaded / d.total * 100);
        setStatus(t('downloading', { p: fmt(d.loaded / 1048576, 0) + ' / ' + fmt(d.total / 1048576, 0) + ' MB' }));
      },
    });
  } catch (e) {
    if (!live()) return;
    Tools.diag.log('model load failed', { error: e.message });
    speaking = false; prog.hidden = true;
    setStatus(e.message === 'voice-short' ? t('voiceShort') : t('loadFailed', { m: e.message }), true);
    render();
    return;
  }
  if (!live()) return;
  const parts = Speech.splitText(text, 200);
  const outs = [];
  let computed = 0, audioSec = 0;
  const t0 = performance.now();
  Tools.diag.log('generate', { parts: parts.length, lang, temperature: settings.temperature });
  prog.hidden = false;
  for (let i = 0; i < parts.length; i++) {
    prog.value = Math.round(i / parts.length * 100);
    setStatus(i && computed ? t('speakingRt', { i: i + 1, n: parts.length, rt: fmt(audioSec / computed, 1) }) : t('speaking', { i: i + 1, n: parts.length }));
    let out;
    try { out = await client.ask('onnx', { type: 'speak', lang, voice: v.id, text: parts[i].text, temperature: settings.temperature }); }
    catch (e) {
      if (!live()) return;
      Tools.diag.log('generate failed', { part: i, error: e.message });
      speaking = false; prog.hidden = true; setStatus(t('speakFailed', { m: e.message }), true); render();
      return;
    }
    if (!live()) return;
    computed += out.seconds; audioSec += out.samples.length / out.sampleRate;
    outs.push({ samples: out.samples, sampleRate: out.sampleRate, pause: parts[i].pause });
  }
  prog.hidden = true;
  // One piece for playing, WAV and sharing: the sentences with their pauses
  const sr = outs.length ? outs[0].sampleRate : SR;
  const total = outs.reduce((n, o, i) => n + o.samples.length + (i < outs.length - 1 ? Math.round(o.pause * sr) : 0), 0);
  const all = new Float32Array(total);
  let o = 0;
  outs.forEach((x, i) => { all.set(x.samples, o); o += x.samples.length + (i < outs.length - 1 ? Math.round(x.pause * sr) : 0); });
  result = { samples: all, sampleRate: sr, voice: v.name };
  speaking = false;
  setStatus(t('done', { s: fmt(total / sr, 1), c: fmt((performance.now() - t0) / 1000, 1) }));
  Tools.diag.log('generated', { seconds: Math.round(total / sr * 10) / 10 });
  render();
  if (total) playResult();
}
const resultFile = () => new File([wav(result.samples, result.sampleRate)], safeName(result.voice) + '.wav', { type: 'audio/wav' });

/* ---------- Render ---------- */
let adding = false;               // recording another voice while some exist
function render() {
  const hasVoices = voices.length > 0;
  const setup = !hasVoices || adding;
  $('setup').hidden = !setup;
  $('cancelRow').hidden = !hasVoices;
  $('textCard').hidden = setup;
  $('speakCard').hidden = setup;
  const list = READ[Tools.lang() === 'en' ? 'en' : 'de'];
  $('readText').textContent = list[settings.readIdx % list.length];
  const btn = $('btnRec');
  btn.classList.toggle('recording', !!rec);
  btn.querySelector('use').setAttribute('href', '../assets/icons.svg#' + (rec ? 'player-stop' : 'player-record'));
  btn.querySelector('span').textContent = t(rec ? 'recStop' : 'recStart');
  if (!rec) $('recTime').textContent = take ? fmt(take.seconds, 1) + ' s' : fmt(0, 1) + ' s';
  $('take').hidden = !take || !!rec;
  if (take) $('takeInfo').textContent = t('takeInfo', { s: fmt(take.seconds, 1) });
  $('btnSaveVoice').disabled = !take || !$('consent').checked;
  renderVoiceSelect();
  renderVoiceList();
  for (const b of document.querySelectorAll('#lang button')) b.setAttribute('aria-pressed', String(b.dataset.langOpt === settings.lang));
  $('btnGenerate').disabled = speaking || !currentVoice();
  $('btnCancelGen').hidden = !speaking;
  $('resultBar').hidden = !result || speaking;
  renderReplay();
  $('btnShare').hidden = !Tools.canShareFile('voice.wav', 'audio/wav');
  $('temp').value = settings.temperature;
  $('tempVal').textContent = fmt(settings.temperature, 1);
  $('count').textContent = t('chars', { n: fmt($('text').value.length, 0) });
}

/* ---------- Events ---------- */
$('btnRec').addEventListener('click', () => (rec ? stopRec() : startRec()));
$('btnOtherText').addEventListener('click', () => { settings.readIdx = (settings.readIdx + 1) % 12; saveSettings(); render(); });
$('file').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; openFile(f); });
const drop = $('drop');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); openFile(e.dataTransfer.files && e.dataTransfer.files[0]); });
$('btnPlayTake').addEventListener('click', () => { if (take) play(take.samples, SR); });
$('consent').addEventListener('change', () => { $('saveError').textContent = ''; render(); });
$('btnSaveVoice').addEventListener('click', saveTake);
$('btnCancelSetup').addEventListener('click', async () => { if (rec) await stopRec(); take = null; adding = false; setRecStatus(''); render(); });
$('btnAddVoice').addEventListener('click', () => { adding = true; take = null; setRecStatus(''); render(); Tools.menu.close(); $('btnRec').focus(); });
$('voice').addEventListener('change', e => { settings.voice = e.target.value; saveSettings(); render(); });
for (const b of document.querySelectorAll('#lang button')) b.addEventListener('click', () => { settings.lang = b.dataset.langOpt; saveSettings(); render(); });
const textEl = $('text');
textEl.value = settings.text || '';
let textTimer = 0;
textEl.addEventListener('input', () => { render(); clearTimeout(textTimer); textTimer = setTimeout(() => { settings.text = textEl.value; saveSettings(); }, 400); });
$('btnSample').addEventListener('click', () => { textEl.value = t(settings.lang === 'en' ? 'sampleTextEn' : 'sampleText'); settings.text = textEl.value; saveSettings(); render(); });
$('btnClear').addEventListener('click', () => { textEl.value = ''; settings.text = ''; saveSettings(); render(); textEl.focus(); });
$('btnGenerate').addEventListener('click', generate);
$('btnCancelGen').addEventListener('click', stopSpeaking);
$('btnReplay').addEventListener('click', () => (resultPlaying() ? stopPlayer() : playResult()));
$('btnSaveWav').addEventListener('click', () => { if (result) Tools.download(resultFile(), resultFile().name); });
$('btnShare').addEventListener('click', async () => {
  if (!result) return;
  try { await navigator.share({ files: [resultFile()] }); } catch (e) { if (e.name !== 'AbortError') Tools.diag.log('share failed', { name: e.name }); }
});
$('temp').addEventListener('input', e => { settings.temperature = Math.round(Tools.parseNum(e.target.value) * 10) / 10; saveSettings(); $('tempVal').textContent = fmt(settings.temperature, 1); });
$('btnDeleteModels').addEventListener('click', deleteModels);

render();
// Which recordings are in this browser (a backup brings only the list)
Tools.keep.names().then(names => {
  for (const v of voices) if (!names.includes(keepName(v.id))) missing.add(v.id);
  if (missing.size) Tools.diag.log('recordings missing', { count: missing.size });
  render();
});
Tools.onLang(render);
Tools.diag.info(() => ({
  voices: voices.length, missing: missing.size, lang: settings.lang, temperature: settings.temperature,
  recording: !!rec, take: take ? Math.round(take.seconds * 10) / 10 : null, speaking,
  mic: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia), crossOriginIsolated: self.crossOriginIsolated === true,
  cores: navigator.hardwareConcurrency || null, textLength: textEl.value.length,
}));

/* ---------- WebMCP ---------- */
Tools.mcp.register({
  name: 'set_text', title: 'Set the text', label: 'mcp.text',
  description: 'Writes text into the text field of the app (replacing what is there). The user starts generating the audio with a saved voice themselves. Returns the number of characters.',
  inputSchema: { type: 'object', properties: { text: { type: 'string', minLength: 1, maxLength: 5000, description: 'Text to turn into speech (German or English).' } }, required: ['text'], additionalProperties: false },
  execute: ({ text }) => { textEl.value = String(text).slice(0, 5000); settings.text = textEl.value; saveSettings(); render(); return { characters: textEl.value.length }; },
});
Tools.mcp.register({
  name: 'list_voices', title: 'List saved voices', readOnly: true, untrusted: true,
  description: 'Lists the voices the user recorded in this app (names chosen by the user), the selected one and the language of the text.',
  execute: () => ({
    voices: voices.map(v => ({ id: v.id, name: v.name, seconds: v.seconds, available: !missing.has(v.id) })),
    selected: currentVoice() ? currentVoice().id : null, language: settings.lang,
  }),
});
Tools.mcp.register({
  name: 'select_voice', title: 'Choose a voice', label: 'mcp.voice',
  description: 'Chooses one of the saved voices (id from list_voices) and/or the language of the text (de or en). Does not record, download or generate anything.',
  inputSchema: { type: 'object', properties: {
    id: { type: 'string', maxLength: 40, description: 'Voice id from list_voices.' },
    language: { type: 'string', enum: ['de', 'en'], description: 'Language of the text.' },
  }, additionalProperties: false },
  execute: ({ id, language }) => {
    if (id != null) {
      const v = voices.find(x => x.id === id);
      if (!v) throw new Error('Unknown voice id. Use list_voices.');
      if (missing.has(id)) throw new Error('The recording of this voice is missing in this browser.');
      settings.voice = id;
    }
    if (language) settings.lang = language;
    saveSettings(); render();
    return { selected: currentVoice() ? currentVoice().id : null, language: settings.lang };
  },
});
})();
