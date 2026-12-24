/* Speech engines shared by the apps that read aloud: one list of voices, one way to split text, one client for the
   voice workers and one reader that plays sentence by sentence. Apps use it through assets/shared/speech-ui.js
   (SpeechUI: the one setting of voice and speed for all apps, settings block, downloads, fallbacks).
   Load after ../assets/common.js:  <script src="../assets/shared/speech.js"></script>

   Engines
     browser     voices of the device (Web Speech API) – no download
     piper       Piper voices (German, English), 20–115 MB each        – worker with ../assets/shared/onnx-tts.js
     supertonic  Supertonic 3 (31 languages), about 400 MB              – same worker
     kokoro      Kokoro: the German voice "de:kerstin" runs in that worker too; the English voices need the
                 module worker of Text zu Sprache (text-to-speech/kokoro-worker.js) and are offered only where an
                 app passes one to Speech.client.
   AI models are downloaded from Hugging Face on first use (each app asks first) and kept in the Cache Storage
   "text-to-speech-models", which every app of the site shares: a voice downloaded in one app works in all others.

   One value for one voice (SpeechUI keeps one per language):
     ''                     automatic (best device voice)
     '<voiceURI>'           a device voice
     'piper:<path>' · 'supertonic:<F1…M5>' · 'kokoro:<id>'   an AI voice
   Speech.parse(value) → { engine, voice }.

   API (all functions catch their own errors)
     Speech.hasBrowser()                            Web Speech API available
     Speech.browserVoices(lang)                     device voices of a language ('de', 'en', 'fr', 'fr-FR' …), as the browser lists them
     Speech.rankedVoices(lang)                      the same, best sounding first (neural/online voices before eSpeak …)
     Speech.defaultVoice(lang)                      the device voice used for "automatic" (works offline if possible)
     Speech.voiceOptions(engine, lang, { kokoroEn }) → [{ value, label, group? }] voices of one engine
     Speech.choices(lang, { kokoroEn })             → [{ group, options: [{ value, label }] }] device and AI voices for one <select>
     Speech.fillSelect(select, lang, value, { auto, kokoroEn })  fills a <select> with Speech.choices (+ "automatic")
     Speech.voiceName(value)                        short name of a voice value ("Kerstin", "Supertonic 3 · Frau 1" …)
     Speech.engineName(engine)
     Speech.downloadMb(engine, voice, device)       one-time download size of an AI voice
     await Speech.cachedFiles()                     URLs in the model cache
     Speech.isDownloaded(files, engine, voice, device)   is that voice in the cache already (files from cachedFiles)
     await Speech.downloaded(engine, voice, device) the same in one call
     Speech.sentences(text) · Speech.splitText(text, maxLen) → [{ text, pause }] (pause in seconds)
     Speech.client({ onnx: 'tts-worker.js', kokoro?: 'kokoro-worker.js', log })   workers in the app folder
       .ask(kind, msg, { onProgress, onStatus }) → Promise   kind 'onnx' | 'kokoro'
       .kindFor(engine, voice) · .supports(engine, voice) · .reset()  (end the workers, e.g. after deleting models)
     Speech.reader({ client, log })
       .speak(parts, opts) → Promise<'done' | 'stopped'>  parts: [{ text, pause }] or strings
           opts: { engine, voice, lang, rate (1 = normal), pitch (device voices), steps, device,
                   onPart(i) when part i starts, onProgress({ loaded, total }) while a model downloads,
                   onLoaded() when the model is ready }
           rejects with an Error (e.stage 'load' | 'speak', for device voices e.code = SpeechSynthesis error)
       .stop() · .busy()
     Speech.audioContext()                          the shared AudioContext (create inside a tap: autoplay rules) */
'use strict';
window.Speech = (() => {
  const t = Tools.t;
  Tools.i18n({
    de: {
      'speech.female': 'Frau {n}', 'speech.male': 'Mann {n}', 'speech.q.low': 'niedrig', 'speech.q.x_low': 'sehr niedrig', 'speech.q.medium': 'mittel', 'speech.q.high': 'hoch',
      'speech.emo.neutral': 'neutral', 'speech.emo.amused': 'amüsiert', 'speech.emo.angry': 'wütend', 'speech.emo.sleepy': 'müde', 'speech.emo.whisper': 'flüsternd',
      'speech.emo.surprised': 'überrascht', 'speech.emo.disgusted': 'angewidert', 'speech.emo.drunk': 'betrunken',
      'speech.g.us': 'US-Englisch', 'speech.g.gb': 'Britisch', 'speech.g.de': 'Deutsch', 'speech.g.en': 'Englisch', 'speech.g.emo': 'Thorsten emotional',
      'speech.g.device': 'Stimmen des Geräts', 'speech.g.piper': 'KI-Stimmen Piper (einmaliger Download)', 'speech.g.supertonic': 'KI-Stimmen Supertonic 3 (ca. 400 MB)',
      'speech.g.kokoro': 'KI-Stimmen Kokoro (einmaliger Download)', 'speech.auto': 'Automatisch (beste Stimme)', 'speech.online': 'online', 'speech.browser': 'Browser',
    },
    en: {
      'speech.female': 'Female {n}', 'speech.male': 'Male {n}', 'speech.q.low': 'low', 'speech.q.x_low': 'very low', 'speech.q.medium': 'medium', 'speech.q.high': 'high',
      'speech.emo.neutral': 'neutral', 'speech.emo.amused': 'amused', 'speech.emo.angry': 'angry', 'speech.emo.sleepy': 'sleepy', 'speech.emo.whisper': 'whispering',
      'speech.emo.surprised': 'surprised', 'speech.emo.disgusted': 'disgusted', 'speech.emo.drunk': 'drunk',
      'speech.g.us': 'US English', 'speech.g.gb': 'British', 'speech.g.de': 'German', 'speech.g.en': 'English', 'speech.g.emo': 'Thorsten emotional',
      'speech.g.device': 'Voices of the device', 'speech.g.piper': 'AI voices Piper (one-time download)', 'speech.g.supertonic': 'AI voices Supertonic 3 (about 400 MB)',
      'speech.g.kokoro': 'AI voices Kokoro (one-time download)', 'speech.auto': 'Automatic (best voice)', 'speech.online': 'online', 'speech.browser': 'Browser',
    },
  });

  /* ---------- Engines and voices ---------- */
  const CACHE = 'text-to-speech-models';
  // [path on Hugging Face, name, quality, MB]
  const PIPER = {
    de: [
      ['de/de_DE/thorsten/high/de_DE-thorsten-high', 'Thorsten', 'high', 114],
      ['de/de_DE/thorsten/medium/de_DE-thorsten-medium', 'Thorsten', 'medium', 63],
      ['de/de_DE/kerstin/low/de_DE-kerstin-low', 'Kerstin', 'low', 63],
      ['de/de_DE/ramona/low/de_DE-ramona-low', 'Ramona', 'low', 63],
      ['de/de_DE/eva_k/x_low/de_DE-eva_k-x_low', 'Eva', 'x_low', 21],
      ['de/de_DE/karlsson/low/de_DE-karlsson-low', 'Karlsson', 'low', 63],
      ['de/de_DE/pavoque/low/de_DE-pavoque-low', 'Pavoque', 'low', 63],
      ...['neutral', 'amused', 'angry', 'sleepy', 'whisper', 'surprised', 'disgusted', 'drunk']
        .map(e => ['de/de_DE/thorsten_emotional/medium/de_DE-thorsten_emotional-medium#' + e, 'emo:' + e, 'medium', 77]),
    ],
    en: [
      ['en/en_US/lessac/medium/en_US-lessac-medium', 'Lessac (US)', 'medium', 63],
      ['en/en_US/amy/medium/en_US-amy-medium', 'Amy (US)', 'medium', 63],
      ['en/en_US/ryan/high/en_US-ryan-high', 'Ryan (US)', 'high', 116],
      ['en/en_US/hfc_female/medium/en_US-hfc_female-medium', 'HFC Female (US)', 'medium', 63],
      ['en/en_US/joe/medium/en_US-joe-medium', 'Joe (US)', 'medium', 63],
      ['en/en_GB/alba/medium/en_GB-alba-medium', 'Alba (GB)', 'medium', 63],
      ['en/en_GB/alan/medium/en_GB-alan-medium', 'Alan (GB)', 'medium', 63],
    ],
  };
  // German Kokoro fine-tune (kikiri-tts), runs in the ONNX worker with the eSpeak NG phonemizer
  const KOKORO_DE = [['de:kerstin', 'Kerstin', 337]];
  // Best-rated Kokoro voices (grades from the model card): American and British English – module worker only
  const KOKORO_EN = [
    ['af_heart', 'Heart', 'us'], ['af_bella', 'Bella', 'us'], ['af_nicole', 'Nicole', 'us'], ['af_aoede', 'Aoede', 'us'], ['af_kore', 'Kore', 'us'],
    ['af_sarah', 'Sarah', 'us'], ['am_fenrir', 'Fenrir', 'us'], ['am_michael', 'Michael', 'us'], ['am_puck', 'Puck', 'us'],
    ['bf_emma', 'Emma', 'gb'], ['bf_isabella', 'Isabella', 'gb'], ['bm_george', 'George', 'gb'], ['bm_fable', 'Fable', 'gb'],
  ];
  const SUPERTONIC = ['F1', 'F2', 'F3', 'F4', 'F5', 'M1', 'M2', 'M3', 'M4', 'M5'];
  const ENGINES = {
    browser: { name: () => t('speech.browser'), maxLen: 220 },
    supertonic: { name: () => 'Supertonic 3', maxLen: 300, worker: 'onnx', mb: 398, cacheMatch: 'supertonic-3' },
    piper: { name: () => 'Piper', maxLen: 400, worker: 'onnx', cacheMatch: 'piper-voices' },
    kokoro: { name: () => 'Kokoro', maxLen: 300, worker: 'kokoro', mb: 90, cacheMatch: /kokoro/i },
  };
  const isKokoroDe = v => /^de:/.test(v || '');
  const langOf = l => (l === 'en' ? 'en' : 'de');
  // Device voices exist for many languages: 'fr', 'fr-FR' … → 'fr' (AI voices only know 'de' and 'en', langOf)
  const baseOf = l => (String(l || 'de').slice(0, 2).toLowerCase() || 'de');

  const hasBrowser = () => { try { return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window; } catch (_) { return false; } };
  const allBrowserVoices = () => { try { return hasBrowser() ? speechSynthesis.getVoices() : []; } catch (_) { return []; } };
  const browserVoices = lang => allBrowserVoices().filter(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith(baseOf(lang)));
  // Best sounding first: neural/online/premium voices sound far less robotic than the default (often eSpeak or "compact")
  function rankedVoices(lang) {
    const loc = Tools.locale().toLowerCase();
    const score = v => (/natural|neural|wavenet|studio|premium|enhanced|erweitert|online/i.test(v.name) ? 20 : 0)
      + (/google|siri|microsoft/i.test(v.name) ? 6 : 0) + ((v.lang || '').toLowerCase().replace('_', '-') === loc ? 4 : 0)
      + (v.default ? 1 : 0) - (/espeak|compact|robot|novelty|whisper|bad news|bells|zarvox|trinoids|cellos|bubbles/i.test(v.name) ? 30 : 0);
    return browserVoices(lang).map(v => [v, score(v)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  }
  // "Automatic": a voice that works on the device (offline), then the browser's default
  function defaultVoice(lang) {
    const vs = browserVoices(lang);
    return vs.find(x => x.localService && x.default) || vs.find(x => x.localService) || vs.find(x => x.default) || vs[0] || null;
  }

  // [{ value, label, group? }] – the voice ids of one engine (value without engine prefix)
  function voiceOptions(engine, lang, { kokoroEn = true } = {}) {
    lang = langOf(lang);
    if (engine === 'browser') {
      return browserVoices(lang).map(v => ({ value: v.voiceURI, label: `${v.name} (${v.lang})${v.localService === false ? ' · ' + t('speech.online') : ''}` }));
    }
    if (engine === 'supertonic') return SUPERTONIC.map(v => ({ value: v, label: t(v[0] === 'F' ? 'speech.female' : 'speech.male', { n: v[1] }) }));
    if (engine === 'piper') {
      return PIPER[lang].map(([value, name, q, mb]) => ({
        value, group: name.startsWith('emo:') ? t('speech.g.emo') : t('speech.g.' + lang),
        label: `${name.startsWith('emo:') ? t('speech.emo.' + name.slice(4)) : name} · ${t('speech.q.' + q)} · ${mb} MB`,
      }));
    }
    if (engine === 'kokoro') {
      const de = KOKORO_DE.map(([value, name, mb]) => ({ value, label: `${name} · ${mb} MB`, group: t('speech.g.de') }));
      if (!kokoroEn) return lang === 'de' ? de : [];
      const en = KOKORO_EN.map(([value, name, g]) => ({ value, label: name, group: t('speech.g.' + g) }));
      return lang === 'de' ? de.concat(en) : en.concat(de);
    }
    return [];
  }

  const parse = value => {
    const m = /^(piper|supertonic|kokoro):(.+)$/.exec(value || '');
    return m ? { engine: m[1], voice: m[2] } : { engine: 'browser', voice: value || '' };
  };
  // Device and AI voices of one language, grouped for one <select>. Piper and Kokoro list only voices of the
  // language (an English voice reads German text with English pronunciation); Supertonic speaks both.
  function choices(lang, { kokoroEn = false } = {}) {
    lang = langOf(lang);
    const out = [];
    const dev = voiceOptions('browser', lang);
    if (dev.length) out.push({ group: t('speech.g.device'), options: dev });
    out.push({ group: t('speech.g.piper'), options: PIPER[lang].map(([p, name, q, mb]) => ({
      value: 'piper:' + p, label: `${name.startsWith('emo:') ? 'Thorsten ' + t('speech.emo.' + name.slice(4)) : name} · ${t('speech.q.' + q)} · ${mb} MB` })) });
    const kok = lang === 'de' ? KOKORO_DE.map(([v, name, mb]) => ({ value: 'kokoro:' + v, label: `${name} · ${mb} MB` }))
      : kokoroEn ? KOKORO_EN.map(([v, name, g]) => ({ value: 'kokoro:' + v, label: `${name} (${g.toUpperCase()}) · ${ENGINES.kokoro.mb} MB` })) : [];
    if (kok.length) out.push({ group: t('speech.g.kokoro'), options: kok });
    out.push({ group: t('speech.g.supertonic'), options: SUPERTONIC.map(v => ({ value: 'supertonic:' + v, label: t(v[0] === 'F' ? 'speech.female' : 'speech.male', { n: v[1] }) })) });
    return out;
  }
  function fillSelect(sel, lang, value, { auto = true, kokoroEn = false } = {}) {
    sel.innerHTML = '';
    if (auto) sel.append(new Option(t('speech.auto'), ''));
    let found = !value && auto;
    for (const g of choices(lang, { kokoroEn })) {
      const og = document.createElement('optgroup');
      og.label = g.group;
      for (const o of g.options) { og.append(new Option(o.label, o.value)); if (o.value === value) found = true; }
      sel.append(og);
    }
    sel.value = found ? value : (auto ? '' : sel.options[0]?.value || '');
    return sel.value;
  }
  function voiceName(value) {
    const { engine, voice } = parse(value);
    if (engine === 'browser') { const v = allBrowserVoices().find(x => x.voiceURI === voice); return v ? v.name : voice; }
    if (engine === 'piper') {
      const v = PIPER.de.concat(PIPER.en).find(x => x[0] === voice);
      return !v ? voice : v[1].startsWith('emo:') ? 'Thorsten ' + t('speech.emo.' + v[1].slice(4)) : v[1].replace(/ \((US|GB)\)$/, '');
    }
    if (engine === 'supertonic') return 'Supertonic 3 · ' + t(voice[0] === 'F' ? 'speech.female' : 'speech.male', { n: voice[1] });
    const k = KOKORO_DE.concat(KOKORO_EN).find(x => x[0] === voice);
    return k ? k[1] : voice;
  }
  const engineName = e => (ENGINES[e] ? ENGINES[e].name() : e);

  /* ---------- Downloads (shared model cache) ---------- */
  function downloadMb(engine, voice, device) {
    if (engine === 'piper') { const v = PIPER.de.concat(PIPER.en).find(x => x[0] === voice); return v ? v[3] : 63; }
    if (engine === 'kokoro') { const d = KOKORO_DE.find(x => x[0] === voice); return d ? d[2] : device === 'webgpu' ? 330 : ENGINES.kokoro.mb; }
    return (ENGINES[engine] && ENGINES[engine].mb) || 0;
  }
  async function cachedFiles() {
    try {
      if (!(await caches.has(CACHE))) return [];
      return (await (await caches.open(CACHE)).keys()).map(r => r.url);
    } catch (_) { return []; }
  }
  function isDownloaded(files, engine, voice, device) {
    const has = s => files.some(u => u.includes(s));
    if (engine === 'supertonic') return has('supertonic-3') && has('vector_estimator.onnx') && has('vocoder.onnx');
    if (engine === 'piper') { const f = '/' + String(voice).split('#')[0].split('/').pop() + '.onnx'; return files.some(u => u.endsWith(f)); }
    if (engine === 'kokoro') {
      if (isKokoroDe(voice)) return has('Kokoro-82M-v1.0-German-ONNX') && has('/model.onnx');
      return has('Kokoro-82M-v1.0-ONNX/') && has(device === 'webgpu' ? '/model.onnx' : 'model_quantized.onnx');
    }
    return true;
  }
  const downloaded = async (engine, voice, device) => engine === 'browser' || isDownloaded(await cachedFiles(), engine, voice, device);

  /* ---------- Splitting text into sentences ---------- */
  // A period after an ordinal number, a single letter or a common abbreviation does not end the sentence
  const NO_END = /(?:^|[\s(„"'])(?:\d{1,3}|[A-Za-zÄÖÜäöü]|Dr|Prof|Nr|Mr|Mrs|Ms|St|Str|ca|bzw|usw|vgl|ggf|evtl|inkl|etc|vs|Hr|Fr|Jh|Mio|Mrd|Tel|Abs|Abb|Kap|bspw)\.$/i;
  function sentences(flat) {
    const out = [];
    const re = /[.!?…]+["'“”»«)\]]*(?=\s|$)/g;
    let start = 0, m;
    while ((m = re.exec(flat))) {
      const end = m.index + m[0].length;
      const next = flat.slice(end).trimStart()[0];
      if (next && /[a-zäöüß]/.test(next)) continue;                      // "… z. B. so" – continues in lower case
      if (m[0] === '.' && NO_END.test(flat.slice(start, end))) continue;
      out.push(flat.slice(start, end).trim());
      start = end;
    }
    if (start < flat.length) out.push(flat.slice(start).trim());
    return out.filter(Boolean);
  }
  // Sentences (short ones merged), each at most maxLen characters; a paragraph break gets a longer pause
  function splitText(text, maxLen = 220) {
    const out = [];
    for (const para of String(text).split(/\n\s*\n/)) {
      const flat = para.replace(/\s+/g, ' ').trim();
      if (!flat) continue;
      const pieces = [];
      for (let s of sentences(flat)) {
        while (s.length > maxLen) {
          // Too long: cut at the last comma/semicolon, otherwise at the last space before the limit
          let cut = Math.max(s.lastIndexOf(', ', maxLen - 1), s.lastIndexOf('; ', maxLen - 1));
          if (cut < maxLen / 3) cut = s.lastIndexOf(' ', maxLen);
          if (cut < 1) cut = maxLen - 1;
          pieces.push(s.slice(0, cut + 1).trim());
          s = s.slice(cut + 1).trim();
        }
        if (s) pieces.push(s);
      }
      // Merge very short pieces with the next one (better intonation, fewer pauses)
      const merged = [];
      for (const p of pieces) {
        const last = merged[merged.length - 1];
        if (last && last.length < 40 && last.length + p.length + 1 <= maxLen) merged[merged.length - 1] = last + ' ' + p;
        else merged.push(p);
      }
      merged.forEach((p, i) => out.push({ text: p, pause: i === merged.length - 1 ? 0.45 : 0.15 }));
    }
    return out;
  }

  /* ---------- Workers (one per kind, files in the app folder) ---------- */
  function client({ onnx = 'tts-worker.js', kokoro = null, log = Tools.diag.log } = {}) {
    const files = { onnx, kokoro };
    const workers = {};
    const pending = new Map();
    let reqId = 0;
    const kindFor = (engine, voice) => (engine === 'kokoro' && isKokoroDe(voice) ? 'onnx' : ENGINES[engine] && ENGINES[engine].worker);
    const supports = (engine, voice) => engine === 'browser' || !!files[kindFor(engine, voice)];
    function get(kind) {
      if (workers[kind]) return workers[kind];
      if (!files[kind]) throw new Error('no worker for ' + kind);
      const w = kind === 'kokoro' ? new Worker(files.kokoro, { type: 'module' }) : new Worker(files.onnx);
      w.onmessage = ({ data }) => {
        if (data.type === 'log') { log(data.msg, data.data); return; }
        const p = pending.get(data.id);
        if (!p) return;
        if (data.type === 'progress') p.onProgress && p.onProgress(data);
        else if (data.type === 'status') p.onStatus && p.onStatus(data);
        else if (data.type === 'audio' || data.type === 'loaded') { pending.delete(data.id); p.resolve(data); }
        else if (data.type === 'error') { pending.delete(data.id); const e = new Error(data.message); e.stage = data.stage; p.reject(e); }
      };
      w.onerror = e => {
        log('worker error', { kind, message: e.message || '' });
        for (const [id, p] of pending) { const err = new Error(e.message || 'worker'); err.stage = 'load'; p.reject(err); pending.delete(id); }
        delete workers[kind];
      };
      workers[kind] = w;
      return w;
    }
    function ask(kind, msg, handlers = {}) {
      const id = ++reqId;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject, ...handlers });
        try { get(kind).postMessage({ ...msg, id }); } catch (e) { pending.delete(id); reject(e); }
      });
    }
    const reset = () => { for (const k of Object.keys(workers)) { try { workers[k].terminate(); } catch (_) {} delete workers[k]; } };
    return { ask, kindFor, supports, reset };
  }

  /* ---------- Audio output ---------- */
  let ctx = null;
  function audioContext() {
    // Play through the media channel on iPhone (not muted by the silent switch)
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {}
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  /* ---------- Reader: parts one after another, device voice or AI voice ---------- */
  const AHEAD = 40;
  function reader({ client: cl = null, log = Tools.diag.log } = {}) {
    let run = 0, active = null;
    const stop = () => {
      run++;
      // Cancel only what speaks: on Android, cancel() right before speak() can make the next utterance fail
      let busy = !!active;
      try { busy = busy || (hasBrowser() && (speechSynthesis.speaking || speechSynthesis.pending)); } catch (_) {}
      if (active) {
        for (const s of active.sources) { try { s.stop(); } catch (_) {} }
        for (const tm of active.timers) clearTimeout(tm);
        const done = active.resolve;
        active = null;
        done('stopped');
      }
      try { if (busy && hasBrowser()) speechSynthesis.cancel(); } catch (_) {}
    };
    function speak(input, opts = {}) {
      stop();
      const parts = input.map(p => (typeof p === 'string' ? { text: p, pause: 0 } : p)).filter(p => p.text && p.text.trim());
      const my = ++run;
      return new Promise((resolve, reject) => {
        const st = active = { sources: [], timers: [], resolve };
        const live = () => my === run;
        const end = (how, err) => { if (!live()) return; active = null; run++; if (err) reject(err); else resolve(how); };
        if (!parts.length) { end('done'); return; }
        if ((opts.engine || 'browser') === 'browser') speakBrowser(parts, opts, st, live, end);
        else speakModel(parts, opts, st, live, end);
      });
    }
    function speakBrowser(parts, opts, st, live, end) {
      if (!hasBrowser()) { const e = new Error('no speech synthesis'); e.stage = 'speak'; e.code = 'unsupported'; end(null, e); return; }
      const lang = baseOf(opts.lang);
      const voice = allBrowserVoices().find(v => v.voiceURI === opts.voice) || defaultVoice(lang);
      // the language tag of the system voice: the app's tag for other languages ('fr-FR'), else German / British English
      const tag = lang === 'de' ? 'de-DE' : lang === 'en' ? 'en-GB' : String(opts.lang);
      log('device voice', { parts: parts.length, voice: voice ? voice.name : null, local: voice ? voice.localService : null, rate: opts.rate });
      // Chrome sometimes stays paused after cancel()
      try { if (speechSynthesis.paused) speechSynthesis.resume(); } catch (_) {}
      // Android lists voices whose data is missing, and its engine may still be starting: such an utterance fails at
      // once with "synthesis-failed". Then the part is tried once more with the system's voice for the language.
      let useVoice = !!voice;
      const step = (i, retry = false) => {
        if (!live()) return;
        if (i >= parts.length) { end('done'); return; }
        const u = new SpeechSynthesisUtterance(parts[i].text);
        st.u = u;   // keep a reference: Safari drops events of collected utterances
        let settled = false;
        if (useVoice) u.voice = voice;
        u.lang = useVoice ? voice.lang : tag;
        u.rate = opts.rate || 1;
        if (opts.pitch) u.pitch = opts.pitch;
        u.onend = () => {
          if (settled) return;
          settled = true;
          if (!live()) return;
          if (i === parts.length - 1) { end('done'); return; }   // no pause after the last part
          st.timers.push(setTimeout(() => step(i + 1), (parts[i].pause || 0) * 1000));
        };
        u.onerror = e => {
          if (settled || !live() || e.error === 'interrupted' || e.error === 'canceled') return;
          settled = true;
          log('device voice error', { error: e.error, part: i, retry });
          if (e.error === 'synthesis-failed' && !retry) {
            useVoice = false;
            try { speechSynthesis.cancel(); } catch (_) {}
            st.timers.push(setTimeout(() => step(i, true), 300));
            return;
          }
          const err = new Error(e.error || 'speech'); err.stage = 'speak'; err.code = e.error;
          end(null, err);
        };
        if (opts.onPart) opts.onPart(i);
        speechSynthesis.speak(u);
      };
      step(0);
    }
    async function speakModel(parts, opts, st, live, end) {
      const { engine, voice } = opts;
      if (!cl || !cl.supports(engine, voice)) { const e = new Error('engine not available'); e.stage = 'load'; end(null, e); return; }
      const kind = cl.kindFor(engine, voice);
      const base = { engine, lang: langOf(opts.lang), voice, speed: opts.rate || 1, steps: opts.steps || 8, device: opts.device || 'auto' };
      const c = audioContext();
      try {
        await cl.ask(kind, { type: 'load', ...base }, { onProgress: d => { if (live() && opts.onProgress) opts.onProgress(d); } });
      } catch (e) { if (!e.stage) e.stage = 'load'; log('voice load failed', { engine, error: e.message }); end(null, e); return; }
      if (!live()) return;
      if (opts.onLoaded) opts.onLoaded();
      log('ai voice', { engine, parts: parts.length, rate: base.speed });
      // Sentence by sentence: the next one is computed while the previous one plays – at most AHEAD seconds ahead, so a
      // whole chapter does not pile up in memory
      let next = 0, last = null;
      for (let i = 0; i < parts.length; i++) {
        while (next - c.currentTime > AHEAD) {
          await new Promise(r => setTimeout(r, 500));
          if (!live()) return;
        }
        let out;
        try { out = await cl.ask(kind, { type: 'speak', ...base, text: parts[i].text }); }
        catch (e) { if (!e.stage) e.stage = 'speak'; log('ai voice failed', { engine, part: i, error: e.message }); for (const s of st.sources) { try { s.stop(); } catch (_) {} } end(null, e); return; }
        if (!live()) return;
        const buf = c.createBuffer(1, out.samples.length, out.sampleRate);
        buf.copyToChannel(out.samples, 0);
        const src = c.createBufferSource();
        src.buffer = buf; src.connect(c.destination);
        const at = Math.max(c.currentTime + 0.05, next);
        src.start(at);
        next = at + buf.duration + (parts[i].pause || 0);
        st.sources.push(src);
        src.addEventListener('ended', () => { const k = st.sources.indexOf(src); if (k >= 0) st.sources.splice(k, 1); });
        if (opts.onPart) st.timers.push(setTimeout(() => { if (live()) opts.onPart(i); }, Math.max(0, (at - c.currentTime) * 1000)));
        last = src;
      }
      last.addEventListener('ended', () => end('done'));
    }
    return { speak, stop, busy: () => !!active };
  }

  return {
    CACHE, ENGINES, PIPER, KOKORO_DE, KOKORO_EN, SUPERTONIC,
    hasBrowser, browserVoices, rankedVoices, defaultVoice, voiceOptions, choices, fillSelect, parse, voiceName, engineName, isKokoroDe,
    downloadMb, cachedFiles, isDownloaded, downloaded, sentences, splitText, client, reader, audioContext,
  };
})();
