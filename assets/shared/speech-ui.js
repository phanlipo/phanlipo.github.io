/* Speech output for every app that reads aloud – one setting, one settings block, one way of reading – window.SpeechUI.
   Builds on assets/shared/speech.js (voices, AI engines, reader). Load after it:
     <script src="../assets/shared/speech.js"></script>
     <script src="../assets/shared/speech-ui.js"></script>

   The setting is shared by all apps of the site, like the language (common.js): localStorage "tools.speech.v1" =
   { de, en, rate } – de/en: a voice value of speech.js ('' automatic, '<voiceURI>' a device voice, 'piper:…',
   'kokoro:…', 'supertonic:…'), rate 0.5–1.5 (1 = normal). Outside every app prefix: not part of an app's backup.
   A voice chosen in one app reads in all others, AI models downloaded once (Cache Storage "text-to-speech-models")
   work everywhere.

   API
     SpeechUI.get() → { de, en, rate }        SpeechUI.set({ de?, en?, rate? })
     SpeechUI.onChange(fn)                     after every change, also from another app open at the same time
     SpeechUI.adopt({ de?, en?, rate? })       first start of the shared setting: take over what an app had chosen
                                               before (its own keys stay as they are)
     SpeechUI.settings(host, { ai = true, note, models })  renders the settings block "Sprachausgabe" into host:
                                               voice for German and English (with "Probe"), speed, the AI voices on the
                                               device (models: false leaves them out; ai: false – only a note that the
                                               app always uses a device voice; ai: '<worker>.js' another worker path)
     SpeechUI.models(host, { onDelete })       only the list of AI voices (size, delete); onDelete(engine | null)
     SpeechUI.reader({ worker, log, device, notify })  worker: 'tts-worker.js' in the app folder (AI voices; without
                                               one, or with device: true, always a device voice – quick for short game
                                               calls); notify(msg, isError) shows problems (default: a message)
       .speak(texts, { lang, onPart, rateScale, pitch }) → Promise<'done' | 'stopped' | 'cancelled' | 'failed'>
           texts: strings (split into sentences) or [{ text, pause }] (kept as they are, onPart(i) counts them)
           lang: 'de', 'en' (the chosen voice) or any other tag such as 'fr-FR' (the device voice for it)
           An AI voice that is not downloaded yet: asks first (Tools.confirm, size), shows the progress at the bottom,
           and if it fails the device voice reads. A device voice that fails: a toast with the Android hint.
       .stop() · .busy()
   Nothing here is a WebMCP tool: agents never start a download (only Tools.confirm after a tap does). */
'use strict';
window.SpeechUI = (() => {
  const t = Tools.t;
  Tools.i18n({
    de: {
      'sui.h': 'Sprachausgabe', 'sui.voice.de': 'Stimme für Deutsch', 'sui.voice.en': 'Stimme für Englisch', 'sui.test': 'Probe',
      'sui.testLabel': 'Probe der Stimme für {lang}', 'sui.rate': 'Tempo', 'sui.lang.de': 'Deutsch', 'sui.lang.en': 'Englisch',
      'sui.sample.de': 'Hallo! So klinge ich beim Vorlesen.', 'sui.sample.en': 'Hello! This is how I sound when I read aloud.',
      'sui.note': 'Gilt für alle Apps auf dieser Seite, die vorlesen. KI-Stimmen (z. B. Kerstin, Thorsten) klingen natürlicher: einmal 20–400 MB laden, danach gehen sie offline und in allen Apps.',
      'sui.noteDevice': 'Diese App liest immer mit einer Stimme des Geräts – das geht ohne Wartezeit. Ist oben eine KI-Stimme gewählt, nimmt sie die beste Gerätestimme.',
      'sui.models': 'KI-Stimmen auf diesem Gerät', 'sui.m.none': 'nicht geladen', 'sui.m.size': '{mb} MB',
      'sui.m.voices': '{mb} MB · Stimmen: {n}', 'sui.del': 'Löschen', 'sui.delLabel': '{name} löschen', 'sui.delAll': 'Alle KI-Stimmen löschen',
      'sui.delQ': 'Geladene KI-Stimmen löschen? Sie fehlen dann in allen Apps und müssen neu geladen werden.', 'sui.deleted': 'KI-Stimmen gelöscht',
      'sui.dlQ': 'Die KI-Stimme {name} einmalig laden (etwa {mb} MB)? Danach geht sie offline und in allen Apps. WLAN empfohlen.',
      'sui.dlStart': 'KI-Stimme {name} wird geladen …', 'sui.dl': 'KI-Stimme {name} wird geladen … {a} von {b} MB ({p} %)',
      'sui.aiFail': 'Die KI-Stimme ging nicht – es liest die Stimme des Geräts.',
      'sui.fail': 'Vorlesen klappt gerade nicht – prüf die Sprachausgabe des Geräts (Android: Einstellungen › Text-in-Sprache) oder wähl im Menü eine KI-Stimme.',
      'sui.none': 'Dieser Browser kann nicht vorlesen. Im Menü lässt sich eine KI-Stimme wählen.',
      'sui.blocked': 'Der Browser hat das Vorlesen blockiert – bitte noch einmal tippen.',
    },
    en: {
      'sui.h': 'Speech output', 'sui.voice.de': 'Voice for German', 'sui.voice.en': 'Voice for English', 'sui.test': 'Try',
      'sui.testLabel': 'Try the voice for {lang}', 'sui.rate': 'Speed', 'sui.lang.de': 'German', 'sui.lang.en': 'English',
      'sui.sample.de': 'Hallo! So klinge ich beim Vorlesen.', 'sui.sample.en': 'Hello! This is how I sound when I read aloud.',
      'sui.note': 'Applies to every app on this site that reads aloud. AI voices (e.g. Kerstin, Thorsten) sound more natural: download once (20–400 MB), after that they work offline and in every app.',
      'sui.noteDevice': 'This app always reads with a voice of the device – that needs no waiting. If an AI voice is chosen above, it takes the best device voice.',
      'sui.models': 'AI voices on this device', 'sui.m.none': 'not downloaded', 'sui.m.size': '{mb} MB',
      'sui.m.voices': '{mb} MB · voices: {n}', 'sui.del': 'Delete', 'sui.delLabel': 'Delete {name}', 'sui.delAll': 'Delete all AI voices',
      'sui.delQ': 'Delete downloaded AI voices? They will be missing in every app and need to be downloaded again.', 'sui.deleted': 'AI voices deleted',
      'sui.dlQ': 'Download the AI voice {name} once (about {mb} MB)? After that it works offline and in every app. Wi-Fi recommended.',
      'sui.dlStart': 'Loading the AI voice {name} …', 'sui.dl': 'Loading the AI voice {name} … {a} of {b} MB ({p} %)',
      'sui.aiFail': 'The AI voice did not work – the device voice reads instead.',
      'sui.fail': 'Reading aloud does not work right now – check the device’s speech output (Android: Settings › Text-to-speech) or pick an AI voice in the menu.',
      'sui.none': 'This browser cannot read aloud. An AI voice can be chosen in the menu.',
      'sui.blocked': 'The browser blocked reading aloud – please tap again.',
    },
  });

  /* ---------- The shared setting ---------- */
  const KEY = 'tools.speech.v1', LANGS = ['de', 'en'];
  const clean = v => {
    const o = v && typeof v === 'object' ? v : {};
    const str = x => (typeof x === 'string' ? x.slice(0, 200) : '');
    const rate = Number.isFinite(+o.rate) ? Math.min(1.5, Math.max(0.5, Math.round(+o.rate * 20) / 20)) : 1;
    return { de: str(o.de), en: str(o.en), rate };
  };
  let stored = (() => { try { return localStorage.getItem(KEY); } catch (_) { return null; } })();
  let cur = clean(Tools.load(KEY, null));
  const listeners = [];
  const changed = () => { for (const fn of listeners) { try { fn(get()); } catch (_) {} } };
  const get = () => ({ ...cur });
  function set(patch) {
    cur = clean({ ...cur, ...patch });
    Tools.save(KEY, cur);
    stored = 'set';
    changed();
  }
  function adopt(old) {
    if (stored != null || !old) return;
    const o = {};
    for (const l of LANGS) if (typeof old[l] === 'string' && old[l]) o[l] = old[l];
    if (Number.isFinite(+old.rate)) o.rate = +old.rate;
    if (Object.keys(o).length) { Tools.diag.log('speech setting adopted', { keys: Object.keys(o) }); set(o); }
  }
  // Another app (or tab) of the site changed it
  window.addEventListener('storage', e => { if (e.key === KEY) { cur = clean(Tools.load(KEY, null)); stored = e.newValue; changed(); } });

  /* ---------- Progress of a download: a bar at the bottom (inside an open modal dialog, so it stays visible) ---------- */
  let box = null;
  function progress(name, d) {
    if (!box) {
      box = document.createElement('div');
      box.className = 'speech-dl'; box.setAttribute('role', 'status'); box.hidden = true;
      box.innerHTML = '<p></p><progress max="100"></progress>';
      box.lastChild.setAttribute('aria-label', t('sui.h'));
    }
    if (!name) { box.hidden = true; return; }
    if (!d) {
      let host = document.body;
      try { host = document.querySelector('dialog:modal') || document.body; } catch (_) {}
      if (box.parentNode !== host) host.append(box);
      box.firstChild.textContent = t('sui.dlStart', { name });
      box.lastChild.removeAttribute('value');
      box.hidden = false;
      return;
    }
    // the small config file comes first – only the model itself (tens of MB) gets a percentage
    if (box.hidden || !d.total || d.total < 1e6) return;
    const mb = n => Tools.fmt(n / 1e6, 1), p = Math.min(100, Math.floor(d.loaded / d.total * 100));
    box.firstChild.textContent = t('sui.dl', { name, a: mb(d.loaded), b: mb(d.total), p });
    box.lastChild.value = p;
  }

  /* ---------- Reading ---------- */
  const clients = new Set();
  function reader({ worker = null, log = Tools.diag.log, device = false, notify = (msg, err) => (err ? Tools.failed(msg) : Tools.message(msg)) } = {}) {
    const client = worker && !device ? Speech.client({ onnx: worker, log }) : null;
    if (client) clients.add(client);
    const r = Speech.reader({ client, log });
    let run = 0;
    async function speak(texts, { lang = Tools.lang(), onPart, rateScale = 1, pitch } = {}) {
      r.stop();
      const my = ++run;
      const parts = (Array.isArray(texts) ? texts : [texts]).flatMap(x =>
        (typeof x === 'string' ? Speech.splitText(x, 200) : x && x.text ? [x] : []));
      if (!parts.length) return 'done';
      const base = String(lang || 'de').slice(0, 2).toLowerCase();
      const choice = LANGS.includes(base) ? cur[base] : '';
      let v = Speech.parse(choice);
      const rate = Math.min(2, Math.max(0.4, cur.rate * rateScale));
      if (v.engine !== 'browser' && !client) v = { engine: 'browser', voice: '' };
      if (v.engine !== 'browser') {
        const name = Speech.voiceName(choice);
        Speech.audioContext();   // inside the tap (autoplay rules)
        const have = await Speech.downloaded(v.engine, v.voice);
        if (my !== run) return 'stopped';
        if (!have) {
          if (!await Tools.confirm(t('sui.dlQ', { name, mb: Tools.fmt(Speech.downloadMb(v.engine, v.voice), 0) }), { action: 'download' })) return 'cancelled';
          if (my !== run) return 'stopped';
          progress(name);
          log('ai voice download', { engine: v.engine });
        }
        try {
          const how = await r.speak(parts, { engine: v.engine, voice: v.voice, lang: base, rate, onPart,
            onProgress: d => { if (!have) progress(name, d); }, onLoaded: () => progress(null) });
          progress(null);
          if (!have) refreshModels();
          return how;
        } catch (e) {
          progress(null);
          if (my !== run) return 'stopped';
          log('ai voice failed, device voice reads', { engine: v.engine, stage: e.stage, error: e.message });
          notify(t('sui.aiFail'), false);
        }
      }
      if (!Speech.hasBrowser()) { notify(t('sui.none'), true); return 'failed'; }
      try {
        return await r.speak(parts, { engine: 'browser', voice: v.engine === 'browser' ? v.voice : '', lang, rate, pitch, onPart });
      } catch (e) {
        if (my !== run) return 'stopped';
        log('device voice failed', { error: e.code || e.message });
        notify(t(e.code === 'not-allowed' ? 'sui.blocked' : 'sui.fail'), true);
        return 'failed';
      }
    }
    const stop = () => { run++; progress(null); r.stop(); };
    return { speak, stop, busy: () => r.busy() };
  }

  /* ---------- Downloaded AI voices ---------- */
  // every engine with its size in the model cache (Speech.ENGINES[e].cacheMatch), "not downloaded" if missing
  const ENGINE_IDS = ['supertonic', 'piper', 'kokoro'];
  const matches = (url, m) => (typeof m === 'string' ? url.includes(m) : m.test(url));
  async function cacheSizes() {
    const out = [];
    try {
      if (!(await caches.has(Speech.CACHE))) return out;
      const cache = await caches.open(Speech.CACHE);
      for (const req of await cache.keys()) {
        const res = await cache.match(req);
        let n = Number(res && res.headers.get('Content-Length'));
        if (!n && res) n = (await res.blob()).size;
        out.push({ url: req.url, bytes: n || 0 });
      }
    } catch (_) {}
    return out;
  }
  const modelHosts = new Map();   // host → onChange
  async function renderModels(host) {
    const files = await cacheSizes();
    const mbStr = b => Tools.fmt(b / 1e6, b < 1e7 ? 1 : 0);
    host.textContent = '';
    const h = document.createElement('h4'); h.textContent = t('sui.models'); host.append(h);
    const ul = document.createElement('ul'); ul.className = 'list-rows';
    for (const engine of ENGINE_IDS) {
      const mine = files.filter(f => matches(f.url, Speech.ENGINES[engine].cacheMatch));
      const bytes = mine.reduce((sum, f) => sum + f.bytes, 0), name = Speech.engineName(engine);
      const n = engine === 'piper' ? mine.filter(f => f.url.endsWith('.onnx')).length : 0;
      const li = document.createElement('li');
      li.dataset.engine = engine;
      li.innerHTML = '<span class="sui-m"><strong></strong> · <span></span></span>';
      li.querySelector('strong').textContent = name;
      li.querySelector('.sui-m>span').textContent = !mine.length ? t('sui.m.none') : n ? t('sui.m.voices', { n, mb: mbStr(bytes) }) : t('sui.m.size', { mb: mbStr(bytes) });
      if (mine.length) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn'; b.textContent = t('sui.del');
        b.setAttribute('aria-label', t('sui.delLabel', { name }));
        b.addEventListener('click', () => deleteModels(engine));
        li.append(b);
      }
      ul.append(li);
    }
    host.append(ul);
    if (!files.length) return;
    const all = document.createElement('div'); all.className = 'row';
    all.innerHTML = '<button type="button" class="btn danger"></button>';
    all.firstChild.innerHTML = Tools.icon('trash') + '<span></span>'; all.firstChild.lastChild.textContent = t('sui.delAll');
    all.firstChild.addEventListener('click', () => deleteModels(null));
    host.append(all);
  }
  async function deleteModels(engine) {
    if (!await Tools.confirm(t('sui.delQ'), { action: 'delete' })) return;
    try {
      const cache = await caches.open(Speech.CACHE);
      for (const req of await cache.keys()) if (!engine || matches(req.url, Speech.ENGINES[engine].cacheMatch)) await cache.delete(req);
    } catch (_) {}
    for (const c of clients) c.reset();   // loaded models live in the workers: start fresh
    Tools.diag.log('ai voices deleted', { engine: engine || 'all' });
    Tools.toast(t('sui.deleted'));
    refreshModels();
    for (const fn of modelHosts.values()) if (fn) { try { fn(engine); } catch (_) {} }
  }
  function refreshModels() { for (const h of modelHosts.keys()) if (h.isConnected) renderModels(h); }
  function models(host, { onDelete = null } = {}) {
    host.classList.add('speech-models');
    modelHosts.set(host, onDelete);
    renderModels(host);
  }

  /* ---------- The settings block ---------- */
  let uid = 0;
  function settings(host, { ai = true, note = null, models: list = !!ai } = {}) {
    const id = 'sui' + (++uid);
    host.classList.add('speech-set');
    host.innerHTML = '<h3></h3>' + LANGS.map(l => `<div class="form-field"><label for="${id}-${l}"></label><div class="row voice-row">` +
      `<select id="${id}-${l}" data-lang="${l}"></select><button type="button" class="btn" data-test="${l}"></button></div></div>`).join('') +
      `<div class="form-field range"><label for="${id}-rate"><span></span> <output for="${id}-rate"></output></label>` +
      `<input type="range" id="${id}-rate" min="0.5" max="1.5" step="0.05"></div><p class="muted sui-note"></p><p class="muted sui-own" hidden></p><div class="sui-models"></div>`;
    const testReader = reader({ worker: ai ? (typeof ai === 'string' ? ai : 'tts-worker.js') : null, device: !ai });
    const render = () => {
      const s = get();
      host.querySelector('h3').textContent = t('sui.h');
      for (const l of LANGS) {
        host.querySelector(`label[for="${id}-${l}"]`).textContent = t('sui.voice.' + l);
        const sel = host.querySelector(`select[data-lang="${l}"]`);
        if (document.activeElement !== sel) Speech.fillSelect(sel, l, s[l]);
        const b = host.querySelector(`button[data-test="${l}"]`);
        b.textContent = t('sui.test'); b.setAttribute('aria-label', t('sui.testLabel', { lang: t('sui.lang.' + l) }));
      }
      host.querySelector(`label[for="${id}-rate"]>span`).textContent = t('sui.rate');
      host.querySelector('input[type=range]').value = String(s.rate);
      host.querySelector('output').textContent = Tools.fmt(s.rate * 100, 0) + ' %';
      host.querySelector('.sui-note').textContent = t(ai ? 'sui.note' : 'sui.noteDevice');
      const own = host.querySelector('.sui-own'); own.hidden = !note; if (note) own.textContent = typeof note === 'function' ? note() : note;
    };
    render();
    host.addEventListener('change', e => {
      const sel = e.target.closest('select[data-lang]'); if (!sel) return;
      set({ [sel.dataset.lang]: sel.value });
      Tools.diag.log('voice chosen', { lang: sel.dataset.lang, engine: Speech.parse(sel.value).engine });
    });
    host.querySelector('input[type=range]').addEventListener('input', e => set({ rate: +e.target.value }));
    host.addEventListener('click', async e => {
      const b = e.target.closest('button[data-test]'); if (!b) return;
      if (testReader.busy()) { testReader.stop(); return; }
      await testReader.speak(t('sui.sample.' + b.dataset.test), { lang: b.dataset.test });
      refreshModels();
    });
    onChange(render);
    Tools.onLang(() => { render(); refreshModels(); });
    if (Speech.hasBrowser() && speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', render);
    if (ai && list) models(host.querySelector('.sui-models'));
    else host.querySelector('.sui-models').remove();
  }

  function onChange(fn) { listeners.push(fn); }
  return { KEY, get, set, adopt, onChange, reader, settings, models, refreshModels };
})();
