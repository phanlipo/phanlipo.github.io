/* Website-Baukasten – Seite: YAML lesen, Vorschau in einem Shadow Root, Export als HTML-Datei.
   Das Erzeugen der Website steckt in site-render.js (ohne DOM); Aufbau in README.md. */
(function () {
  'use strict';

  Tools.i18n({
    de: {
      'w.notMapping': 'Die Datei braucht oben Schlüssel wie site: und sections:.',
      'w.noName': 'Unter site: fehlt name (Name der Website).',
      'w.noSections': 'Noch keine Bereiche unter sections:.',
      'w.sectionsNotList': 'sections: muss eine Liste sein (Einträge mit „- “).',
      'w.badType': 'Bereich {index}: unbekannte Art „{value}“ (erlaubt: {types}).',
      'w.badIcon': 'Unbekanntes Symbol „{value}“ – die Liste steht in der Anleitung.',
      'w.badLink': 'Knopf „{value}“: Link fehlt oder ist nicht erlaubt (https://, tel:, mailto:, #…).',
      'w.badDate': 'Datum „{value}“ nicht erkannt (JJJJ-MM-TT oder TT.MM.JJJJ).',
      'w.expired': 'Meldung „{value}“ ist seit {date} abgelaufen und wird nicht angezeigt.',
      'w.badPreset': 'Design-Vorlage „{value}“ unbekannt (fresh, warm, classic, calm, bold).',
      'w.badColor': 'design → {key}: „{value}“ ist keine Farbe wie "#0f766e".',
      'w.badValue': 'design → {key}: „{value}“ unbekannt.',
      yamlError: 'YAML-Fehler in Zeile {line}: {msg}',
      yamlErrorNoLine: 'YAML-Fehler: {msg}',
      stale: 'Die Vorschau zeigt den letzten fehlerfreien Stand.',
      fileError: 'Die Datei ließ sich nicht lesen.',
      tooBig: 'Die Datei ist zu groß (höchstens 1 MB).',
      notYaml: 'Das sieht nicht nach einer YAML-Datei aus: {msg}',
      loaded: 'Geladen: {name}', exampleLoaded: 'Beispiel geladen', blankLoaded: 'Leere Vorlage geladen',
      replaceQ: 'Den jetzigen YAML-Text ersetzen? Speichere ihn vorher, wenn du ihn noch brauchst.',
      resetQ: 'Den YAML-Text löschen und neu beginnen?',
      copied: 'YAML kopieren: erledigt', copyFail: 'Kopieren hat nicht geklappt',
      exported: 'Website gespeichert: {name}', applied: 'Design ins YAML übernommen',
      exampleError: 'Das Beispiel ließ sich nicht laden. Bist du offline und die App war noch nie online?',
      scale: 'Breite {w} px, verkleinert auf {p} %', scaleFull: 'Breite {w} px',
      presetFile: 'Aus der Datei', fresh: 'Frisch', warm: 'Warm', classic: 'Klassisch', calm: 'Ruhig', bold: 'Kräftig',
      'mcp.yaml': 'YAML ersetzt', 'mcp.design': 'Design gewählt',
      'w.badImage': 'Bild „{value}“: Angabe nicht erkannt – Name eines hochgeladenen Bildes (z. B. praxis.jpg) oder Adresse mit https://.',
      'w.missingImage': 'Bild „{value}“ ist noch nicht hochgeladen (unter „Bilder“ hinzufügen).',
      phRemote: 'Bild aus dem Netz – erscheint nach „Bilder laden“', phFailed: 'Bild ließ sich nicht laden',
      remoteNote: 'Die Datei nutzt {n} Bild(er) aus dem Netz. Die Vorschau lädt sie erst nach Tippen – der fremde Server erfährt dabei deine IP-Adresse.',
      remoteFailed: '{n} Bild(er) aus dem Netz ließen sich nicht laden: Der Server ist nicht erreichbar oder erlaubt das Laden in anderen Seiten nicht. Auf der fertigen Website erscheinen sie trotzdem, wenn die Adresse stimmt. Sicherer: Bild herunterladen und hier hochladen.',
      imgNone: 'Noch keine Bilder hochgeladen.', imgMeta: '{w} × {h} px · {size}', imgInsert: '{name} ins YAML einfügen',
      imgDel: 'Löschen: {name}', imgDeleted: 'Bild gelöscht: {name}', imgAdded: 'Hochgeladen: {names}',
      imgTooBig: '{name}: zu groß (höchstens 25 MB, GIF/SVG 3 MB).', imgBad: '{name}: kein lesbares Bild.',
      imgNoKeep: 'Bilder bleiben nur bis zum Neuladen – dieser Browser kann sie nicht dauerhaft speichern.',
      inserted: 'Eingefügt: {name}',
    },
    en: {
      title: 'Website Builder', sub: 'A website from a YAML file – see at once how it looks.',
      setupH: 'Website from YAML',
      setupIntro: 'Content (name, opening hours, services, team, contact …) and design live in a YAML file. The app shows the finished website from it at once – on phone, tablet and computer – and saves it as an HTML file.',
      pick: 'Choose YAML file', dropHint: 'or drop it here', example: 'Load example: GP practice', blank: 'Start with an empty template',
      blankShort: 'Empty template', reset: 'Start over', viewLabel: 'View', tabPreview: 'Preview', tabEdit: 'YAML', editH: 'YAML',
      yamlLabel: 'Content of the YAML file', open: 'Open', openLong: 'Open YAML file', save: 'Save', saveYamlLong: 'Save YAML file',
      copy: 'Copy', copyLong: 'Copy YAML', previewH: 'Preview', deviceLabel: 'Width of the preview', mobile: 'Phone', tablet: 'Tablet',
      desktop: 'Computer', designLabel: 'Design',
      presetNote: 'The preset applies to preview and export. Apply writes it into the design: section of the file.',
      applyPreset: 'Apply to YAML', export: 'HTML', exportLong: 'Save website as HTML file', share: 'Share',
      shareLong: 'Share website as HTML file', full: 'Full screen', fullLong: 'Preview in full screen',
      'w.notMapping': 'The file needs keys like site: and sections: at the top.',
      'w.noName': 'name (the website’s name) is missing under site:.',
      'w.noSections': 'No sections under sections: yet.',
      'w.sectionsNotList': 'sections: must be a list (entries starting with “- ”).',
      'w.badType': 'Section {index}: unknown type “{value}” (allowed: {types}).',
      'w.badIcon': 'Unknown icon “{value}” – the list is in the help.',
      'w.badLink': 'Button “{value}”: link missing or not allowed (https://, tel:, mailto:, #…).',
      'w.badDate': 'Date “{value}” not recognised (YYYY-MM-DD or DD.MM.YYYY).',
      'w.expired': 'Notice “{value}” expired on {date} and is not shown.',
      'w.badPreset': 'Unknown design preset “{value}” (fresh, warm, classic, calm, bold).',
      'w.badColor': 'design → {key}: “{value}” is not a colour like "#0f766e".',
      'w.badValue': 'design → {key}: “{value}” unknown.',
      yamlError: 'YAML error in line {line}: {msg}',
      yamlErrorNoLine: 'YAML error: {msg}',
      stale: 'The preview shows the last version without errors.',
      fileError: 'The file could not be read.',
      tooBig: 'The file is too large (1 MB at most).',
      notYaml: 'This does not look like a YAML file: {msg}',
      loaded: 'Loaded: {name}', exampleLoaded: 'Example loaded', blankLoaded: 'Empty template loaded',
      replaceQ: 'Replace the current YAML text? Save it first if you still need it.',
      resetQ: 'Delete the YAML text and start over?',
      copied: 'YAML copied', copyFail: 'Copying did not work',
      exported: 'Website saved: {name}', applied: 'Design applied to YAML',
      exampleError: 'The example could not be loaded. Are you offline and the app was never online?',
      scale: 'Width {w} px, scaled to {p} %', scaleFull: 'Width {w} px',
      presetFile: 'From the file', fresh: 'Fresh', warm: 'Warm', classic: 'Classic', calm: 'Calm', bold: 'Bold',
      'mcp.yaml': 'YAML replaced', 'mcp.design': 'Design chosen',
      'w.badImage': 'Image “{value}”: not recognised – name of an uploaded image (e.g. practice.jpg) or an address with https://.',
      'w.missingImage': 'Image “{value}” is not uploaded yet (add it under “Images”).',
      phRemote: 'Image from the web – appears after “Load images”', phFailed: 'Image could not be loaded',
      remoteNote: 'The file uses {n} image(s) from the web. The preview loads them only after a tap – the other server learns your IP address.',
      remoteFailed: '{n} image(s) from the web could not be loaded: the server cannot be reached or does not allow loading in other pages. On the finished website they still appear if the address is right. Safer: download the image and upload it here.',
      imgNone: 'No images uploaded yet.', imgMeta: '{w} × {h} px · {size}', imgInsert: 'Insert {name} into the YAML',
      imgDel: 'Delete: {name}', imgDeleted: 'Image deleted: {name}', imgAdded: 'Uploaded: {names}',
      imgTooBig: '{name}: too large (25 MB at most, GIF/SVG 3 MB).', imgBad: '{name}: not a readable image.',
      imgNoKeep: 'Images last only until the page reloads – this browser cannot keep them.',
      inserted: 'Inserted: {name}',
      imgH: 'Images', imgIntro: 'Use them in the YAML by name, e.g. image: practice.jpg – or with an address https://…',
      imgUpload: 'Upload images', loadRemote: 'Load images',
    },
  });
  const t = Tools.t, $ = Tools.$;

  // Speicher: YAML-Text und Vorschau-Einstellungen (Präfix site-builder.)
  const LS_YAML = 'site-builder.yaml.v1', LS_SET = 'site-builder.settings.v1';
  const settings = Object.assign({ preset: '', device: '', view: 'preview' }, Tools.load(LS_SET, {}));
  const saveSettings = () => Tools.save(LS_SET, settings);
  let yamlText = Tools.load(LS_YAML, null);
  if (typeof yamlText !== 'string') yamlText = null;

  const MAX_BYTES = 1024 * 1024;
  const WIDTHS = { mobile: 390, tablet: 820, desktop: 1280 };
  const PRESET_KEYS = Object.keys(SiteRender.PRESETS);
  const BLANK = `# Website-Baukasten: leere Vorlage – Aufbau in der Anleitung (Menü → Anleitung)
site:
  name: Name der Website
  tagline: Kurze Unterzeile
  lang: de

design:
  preset: fresh

sections:
  - type: hero
    title: Herzlich willkommen!
    text: Ein, zwei Sätze, worum es geht.
    buttons:
      - label: Anrufen
        href: tel:+491234567890
        icon: phone

  - type: hours
    title: Öffnungszeiten
    rows:
      - day: Montag bis Freitag
        times: ["9:00–17:00"]

  - type: contact
    title: Kontakt
    address: |
      Musterstraße 1
      12345 Musterstadt
    phone: 01234 567890
    email: info@example.org

footer:
  text: Musterstraße 1 · 12345 Musterstadt
`;

  /* ---------- Symbole aus dem Sprite (für Vorschau und Export als eingebettetes SVG) ---------- */
  let icons = new Map();
  const iconsReady = fetch('../assets/icons.svg').then(r => r.ok ? r.text() : '').then(text => {
    icons = new Map([...text.matchAll(/<symbol id="([a-z0-9-]+)" viewBox="0 0 24 24">([\s\S]*?)<\/symbol>/g)]
      .filter(m => SiteRender.ICONS.includes(m[1])).map(m => [m[1], m[2]]));
    Tools.diag.log('icons loaded', { count: icons.size });
  }).catch(e => Tools.diag.log('icons failed', e));

  /* ---------- Bilder: hochgeladen (Tools.keep, Präfix img/) und aus dem Netz (nur nach Tippen) ---------- */
  const uploads = new Map();   // Name → { file, url, w, h }
  const remote = new Map();    // https-Adresse → { state: 'loading' | 'ok' | 'failed', url }
  const IMG_MAX = 1600, IMG_BYTES = 25 * 1024 * 1024, IMG_KEEP_AS_IS = 3 * 1024 * 1024;
  const fmtSize = b => b < 1024 * 1024 ? Tools.fmt(b / 1024, 0) + ' KB' : Tools.fmt(b / 1024 / 1024, 1) + ' MB';
  async function measure(file) {
    try { const bmp = await createImageBitmap(file); const r = { w: bmp.width, h: bmp.height }; bmp.close(); return r; }
    catch (_) {
      return new Promise(res => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => { res({ w: im.naturalWidth, h: im.naturalHeight }); URL.revokeObjectURL(u); }; im.onerror = () => { res({ w: 0, h: 0 }); URL.revokeObjectURL(u); }; im.src = u; });
    }
  }
  function addUpload(name, file, size) {
    const old = uploads.get(name);
    if (old) URL.revokeObjectURL(old.url);
    uploads.set(name, Object.assign({ file, url: URL.createObjectURL(file) }, size));
  }
  const imagesReady = (async () => {
    for (const key of (await Tools.keep.names()).filter(k => k.startsWith('img/')).sort()) {
      const f = await Tools.keep.get(key);
      if (!f || !/^image\//.test(f.type)) { await Tools.keep.remove(key); continue; }   // beschädigt: verwerfen
      addUpload(key.slice(4), f, await measure(f));
    }
    Tools.diag.log('images restored', { count: uploads.size });
  })().catch(e => Tools.diag.log('images restore failed', e));

  function imageName(file, ext) {
    const base = (file.name || 'bild').replace(/\.[^.]*$/, '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'bild';
    let name = `${base}.${ext}`, i = 2;
    while (uploads.has(name)) name = `${base}-${i++}.${ext}`;
    return name;
  }
  // Fotos auf höchstens 1600 px verkleinern (JPEG; PNG bleibt PNG wegen Transparenz), SVG/GIF unverändert
  async function prepareImage(file) {
    const type = file.type || '', lower = (file.name || '').toLowerCase();
    if (file.size > IMG_BYTES) throw new Error('tooBig');
    if (type === 'image/svg+xml' || lower.endsWith('.svg') || type === 'image/gif' || lower.endsWith('.gif')) {
      if (file.size > IMG_KEEP_AS_IS) throw new Error('tooBig');
      const ext = type === 'image/gif' || lower.endsWith('.gif') ? 'gif' : 'svg';
      const out = new File([file], 'x.' + ext, { type: ext === 'gif' ? 'image/gif' : 'image/svg+xml' });
      const size = await measure(out);
      if (!size.w) throw new Error('bad');
      return { file: out, ext, size };
    }
    let bmp = null;
    try { bmp = (window.Heic && await Heic.load(file)) || await createImageBitmap(file); }
    catch (e) { Tools.diag.log('image decode failed', e); throw new Error('bad'); }
    const scale = Math.min(1, IMG_MAX / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
    const png = type === 'image/png';
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(bmp, 0, 0, w, h);
    if (bmp.close) bmp.close();
    let blob = await Tools.canvasBlob(canvas, png ? 'image/png' : 'image/jpeg', 0.85);
    if (!blob) throw new Error('bad');
    let ext = png ? 'png' : 'jpg';
    // Schon klein genug und sparsamer als neu kodiert: Original behalten
    if (scale === 1 && /^image\/(jpeg|png|webp)$/.test(type) && file.size <= blob.size) { blob = file; ext = type === 'image/webp' ? 'webp' : type === 'image/png' ? 'png' : 'jpg'; }
    return { file: new File([blob], 'x.' + ext, { type: blob.type || (png ? 'image/png' : 'image/jpeg') }), ext, size: { w, h } };
  }
  async function uploadImages(files) {
    const added = [];
    for (const f of files) {
      try {
        const r = await prepareImage(f);
        const name = imageName(f, r.ext);
        const file = new File([r.file], name, { type: r.file.type });
        if (!await Tools.keep.put('img/' + name, file)) Tools.toast(t('imgNoKeep'));
        addUpload(name, file, r.size);
        added.push(name);
        Tools.diag.log('image added', { bytes: file.size, w: r.size.w, h: r.size.h, type: file.type });
      } catch (e) {
        Tools.toast(t(e.message === 'tooBig' ? 'imgTooBig' : 'imgBad', { name: f.name || '?' }));
      }
    }
    if (added.length) { Tools.toast(t('imgAdded', { names: added.join(', ') })); renderImages(); renderPreview(); }
    return added;
  }
  function renderImages() {
    const list = $('imgList');
    if (!uploads.size) { list.innerHTML = `<li class="muted">${Tools.esc(t('imgNone'))}</li>`; return; }
    list.innerHTML = [...uploads].map(([name, u]) => `<li><img class="thumb" src="${Tools.esc(u.url)}" alt="">`
      + `<button type="button" class="open" data-insert="${Tools.esc(name)}" aria-label="${Tools.esc(t('imgInsert', { name }))}" title="${Tools.esc(t('imgInsert', { name }))}"><span class="name">${Tools.esc(name)}</span>`
      + `<span class="meta">${Tools.esc(t('imgMeta', { w: Tools.fmt(u.w, 0), h: Tools.fmt(u.h, 0), size: fmtSize(u.file.size) }))}</span></button>`
      + `<button type="button" class="btn icon" data-del="${Tools.esc(name)}" aria-label="${Tools.esc(t('imgDel', { name }))}" title="${Tools.esc(t('imgDel', { name }))}">${Tools.icon('trash')}</button></li>`).join('');
  }
  async function loadRemote() {
    const urls = last ? last.result.images.filter(r => r.kind === 'url').map(r => r.src) : [];
    Tools.diag.log('remote images', { count: urls.length });
    for (const u of urls) if (!remote.has(u) || remote.get(u).state === 'failed') remote.set(u, { state: 'loading' });
    renderPreview();
    await Promise.all(urls.filter(u => remote.get(u).state === 'loading').map(async u => {
      try {
        const r = await fetch(u, { credentials: 'omit', mode: 'cors', referrerPolicy: 'no-referrer' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const blob = await r.blob();
        if (!/^image\//.test(blob.type) || blob.size > IMG_BYTES) throw new Error('not an image');
        remote.set(u, { state: 'ok', url: URL.createObjectURL(blob) });
      } catch (e) {
        remote.set(u, { state: 'failed' });
        Tools.diag.log('remote image failed', { reason: String(e && e.message || e).slice(0, 60) });
      }
    }));
    renderPreview();
  }
  function renderRemoteNote() {
    const urls = last && !parseError ? last.result.images.filter(r => r.kind === 'url').map(r => r.src) : [];
    const open = urls.filter(u => !remote.has(u)).length, failed = urls.filter(u => remote.has(u) && remote.get(u).state === 'failed').length;
    $('remoteNote').hidden = !open;
    $('remoteText').textContent = t('remoteNote', { n: open });
    $('remoteFailed').hidden = !failed;
    $('remoteFailedText').textContent = t('remoteFailed', { n: failed });
  }
  function previewImage(ref) {
    if (ref.kind === 'file') { const u = uploads.get(ref.name); return u ? { src: u.url } : null; }
    const r = remote.get(ref.src);
    return r && r.state === 'ok' ? { src: r.url } : { pending: !r || r.state === 'loading', failed: !!r && r.state === 'failed' };
  }
  const placeholder = r => t(r.failed ? 'phFailed' : 'phRemote');
  const dataUrl = file => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsDataURL(file); });

  /* ---------- Lesen und Darstellen ---------- */
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  let last = null;          // letztes Ergebnis ohne YAML-Fehler: { result, data }
  let parseError = null;    // { line, msg }
  const shadow = $('host').attachShadow({ mode: 'open' });

  function parse(text) {
    try { return { data: window.jsyaml.load(text, { json: true }) }; }
    catch (e) {
      const line = e && e.mark && Number.isInteger(e.mark.line) ? e.mark.line + 1 : null;
      return { error: { line, msg: String((e && (e.reason || e.message)) || e).split('\n')[0] } };
    }
  }
  // Export: hochgeladene Bilder als Daten-URL (eine Datei), Bilder aus dem Netz mit ihrer Adresse
  function build(data, embedded) {
    return SiteRender.render(data, { icons, today: today(), preview: false, preset: settings.preset || null,
      image: ref => ref.kind === 'url' ? { src: ref.src } : (embedded && embedded.has(ref.name) ? { src: embedded.get(ref.name) } : (uploads.has(ref.name) ? { src: ref.name } : null)) });
  }

  function renderPreview() {
    if (yamlText == null) return;
    const p = parse(yamlText);
    parseError = p.error || null;
    if (!parseError) {
      const result = SiteRender.render(p.data, { icons, today: today(), preview: true, preset: settings.preset || null, image: previewImage, placeholder });
      last = { result, data: p.data };
      shadow.innerHTML = `<style>:host{all:initial;display:block}${result.css}</style>` + result.html;
    } else Tools.diag.log('yaml error', { line: parseError.line });
    renderProblems();
    renderRemoteNote();
    layoutFrame();
  }
  function renderProblems() {
    const box = $('problems');
    const items = [];
    if (parseError) {
      items.push(`<li class="form-error" role="alert">${Tools.esc(parseError.line ? t('yamlError', { line: parseError.line, msg: parseError.msg }) : t('yamlErrorNoLine', { msg: parseError.msg }))}${last ? ' ' + Tools.esc(t('stale')) : ''}</li>`);
    } else if (last) {
      const seen = new Set();
      for (const w of last.result.warnings) {
        const text = t('w.' + w.code, Object.assign({ types: SiteRender.TYPES.join(', ') }, w, { date: w.date ? new Date(w.date + 'T12:00').toLocaleDateString(Tools.locale()) : '' }));
        if (seen.has(text)) continue;
        seen.add(text);
        items.push(`<li class="notice warn">${Tools.icon('alert-triangle')}<span>${Tools.esc(text)}</span></li>`);
      }
    }
    box.innerHTML = items.join('');
  }

  // Vorschau in fester Breite (Handy, Tablet, Computer), bei Bedarf verkleinert
  function deviceNow() { return WIDTHS[settings.device] ? settings.device : (innerWidth < 861 ? 'mobile' : 'desktop'); }
  function layoutFrame() {
    const frame = $('frame'), host = $('host');
    if (!frame || !host) return;
    const avail = frame.clientWidth, h = frame.clientHeight;
    if (!avail || !h) return;
    const w = WIDTHS[deviceNow()];
    const width = Math.max(w, 320), scale = Math.min(1, avail / width);
    host.style.width = width + 'px';
    host.style.height = (h / scale) + 'px';
    host.style.transform = scale < 1 ? `scale(${scale})` : '';
    host.style.left = scale < 1 ? '0' : Math.max(0, (avail - width) / 2) + 'px';
    $('scaleNote').textContent = scale < 1 ? t('scale', { w: Tools.fmt(width, 0), p: Tools.fmt(scale * 100, 0) }) : t('scaleFull', { w: Tools.fmt(width, 0) });
    for (const b of document.querySelectorAll('#deviceSeg button')) b.setAttribute('aria-pressed', String(b.dataset.device === deviceNow()));
  }
  if ('ResizeObserver' in window) new ResizeObserver(() => layoutFrame()).observe($('frame'));
  else addEventListener('resize', layoutFrame);

  // Links in der Vorschau: Sprungmarken im Shadow Root, fremde Seiten in neuem Tab, tel:/mailto: wie gewohnt
  shadow.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (href.startsWith('#')) {
      e.preventDefault();
      const target = href === '#top' ? shadow.querySelector('.site') : shadow.getElementById(href.slice(1));
      if (!target) return;
      const host = $('host'), head = shadow.querySelector('.s-head');
      const top = target === shadow.querySelector('.site') ? 0 : target.offsetTop - (head ? head.offsetHeight : 0);
      host.scrollTo({ top, behavior: Tools.reducedMotion() ? 'auto' : 'smooth' });
    } else if (/^https?:/i.test(href)) {
      e.preventDefault();
      window.open(href, '_blank', 'noopener,noreferrer');
    }
  });

  /* ---------- Ansicht ---------- */
  function renderUi() {
    const has = yamlText != null;
    $('setup').hidden = has;
    $('editCard').hidden = $('previewCard').hidden = $('viewSeg').hidden = $('fileMenu').hidden = !has;
    $('main').classList.toggle('ready', has);
    $('main').dataset.view = settings.view === 'edit' ? 'edit' : 'preview';
    for (const b of document.querySelectorAll('#viewSeg button')) b.setAttribute('aria-pressed', String(b.dataset.view === $('main').dataset.view));
    if (has && $('yaml').value !== yamlText) $('yaml').value = yamlText;
    const chips = $('presetChips');
    chips.innerHTML = ['', ...PRESET_KEYS].map(k => {
      const p = SiteRender.PRESETS[k];
      const sw = p ? `<span class="swatch" style="background:${p.primary}" aria-hidden="true"></span>` : '';
      return `<button type="button" data-preset="${k}" aria-pressed="${settings.preset === k}">${sw}${Tools.esc(t(k || 'presetFile'))}</button>`;
    }).join('');
    $('presetNote').hidden = !settings.preset;
    $('btnShare').hidden = !Tools.canShareFile('website.html', 'text/html');
    $('btnFull').hidden = !Tools.fullscreen.supported();
    renderImages();
    const names = SiteRender.ICONS.join(' · ');
    $('iconNamesDe').textContent = names; $('iconNamesEn').textContent = names;
    renderPreview();
  }

  function setYaml(text, source) {
    yamlText = text;
    Tools.save(LS_YAML, yamlText);
    Tools.diag.log('yaml set', { source, bytes: text.length });
    renderUi();
  }

  async function confirmReplace() {
    if (yamlText == null || !yamlText.trim()) return true;
    return Tools.confirm(t('replaceQ'), { action: 'replace' });
  }

  async function openFile(file) {
    const err = $('setupError');
    err.hidden = true;
    if (!file) return;
    const fail = msg => { if (yamlText == null) { err.textContent = msg; err.hidden = false; } else Tools.toast(msg); };
    if (file.size > MAX_BYTES) { fail(t('tooBig')); return; }
    let text;
    try { text = await file.text(); } catch (e) { Tools.diag.log('file read failed', e); fail(t('fileError')); return; }
    const p = parse(text);
    if (p.error && yamlText == null) { fail(t('notYaml', { msg: p.error.msg })); return; }
    if (!await confirmReplace()) return;
    setYaml(text.replace(/^﻿/, ''), 'file');
    Tools.toast(t('loaded', { name: file.name }));
  }

  async function loadExample() {
    if (!await confirmReplace()) return;
    try {
      const r = await fetch('examples/hausarztpraxis.yaml');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      setYaml(await r.text(), 'example');
      Tools.toast(t('exampleLoaded'));
    } catch (e) {
      Tools.diag.log('example failed', e);
      Tools.toast(t('exampleError'));
    }
  }
  async function loadBlank() {
    if (!await confirmReplace()) return;
    setYaml(BLANK, 'blank');
    settings.view = 'edit'; saveSettings(); renderUi();
    Tools.toast(t('blankLoaded'));
  }

  /* ---------- Export ---------- */
  function fileBase() {
    const name = last && last.result.title || 'website';
    return name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'website';
  }
  async function htmlFile() {
    if (!last || parseError) return null;
    const embedded = new Map();
    for (const ref of last.result.images) if (ref.kind === 'file' && uploads.has(ref.name)) embedded.set(ref.name, await dataUrl(uploads.get(ref.name).file));
    return new File([SiteRender.document(build(last.data, embedded))], fileBase() + '.html', { type: 'text/html' });
  }

  /* ---------- Bedienung ---------- */
  $('file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; openFile(f); });
  const drop = $('drop');
  for (const el of [drop, $('yaml')]) {
    el.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); drop.classList.add('over'); } });
    el.addEventListener('dragleave', () => drop.classList.remove('over'));
    el.addEventListener('drop', e => {
      const files = e.dataTransfer ? [...e.dataTransfer.files] : [];
      drop.classList.remove('over');
      if (!files.length) return;
      e.preventDefault();
      const isImg = f => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name);
      if (yamlText != null && files.every(isImg)) uploadImages(files);
      else openFile(files[0]);
    });
  }
  $('btnExample').addEventListener('click', loadExample);
  $('btnBlank').addEventListener('click', loadBlank);
  const pickFile = () => { Tools.menu.close(); $('file').click(); };
  $('btnOpen').addEventListener('click', pickFile);
  $('mOpen').addEventListener('click', pickFile);
  $('mExample').addEventListener('click', () => { Tools.menu.close(); loadExample(); });
  $('mBlank').addEventListener('click', () => { Tools.menu.close(); loadBlank(); });
  $('mReset').addEventListener('click', async () => {
    if (!await Tools.confirm(t('resetQ'), { action: 'delete' })) return;
    Tools.menu.close();
    yamlText = null; last = null; parseError = null;
    Tools.remove(LS_YAML);
    shadow.innerHTML = '';
    Tools.diag.log('reset');
    renderUi();
  });

  let timer = 0;
  $('yaml').addEventListener('input', () => {
    yamlText = $('yaml').value;
    clearTimeout(timer);
    timer = setTimeout(() => { Tools.save(LS_YAML, yamlText); renderPreview(); }, 250);
  });
  // Tab rückt im Textfeld ein (zwei Leerzeichen); Escape gibt den Fokus wieder frei
  let tabEscaped = false;
  $('yaml').addEventListener('keydown', e => {
    if (e.key === 'Escape') { tabEscaped = true; return; }
    if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || tabEscaped) { tabEscaped = false; return; }
    e.preventDefault();
    const ta = e.target, s = ta.selectionStart;
    ta.setRangeText('  ', s, ta.selectionEnd, 'end');
    ta.dispatchEvent(new Event('input'));
  });

  $('btnSaveYaml').addEventListener('click', () => {
    if (yamlText == null) return;
    Tools.download(new File([yamlText], fileBase() + '.yaml', { type: 'application/yaml' }));
    Tools.diag.log('yaml saved');
  });
  $('btnCopy').addEventListener('click', async () => {
    const ok = await Tools.copyText(yamlText || '');
    Tools.toast(t(ok ? 'copied' : 'copyFail'));
  });
  $('btnExport').addEventListener('click', async () => {
    const f = await htmlFile();
    if (!f) return;
    Tools.download(f);
    Tools.diag.log('html exported', { bytes: f.size });
    Tools.toast(t('exported', { name: f.name }));
  });
  $('btnShare').addEventListener('click', async () => {
    const f = await htmlFile();
    if (!f) return;
    try { await navigator.share({ files: [f], title: last.result.title }); Tools.diag.log('html shared'); }
    catch (e) { if (e && e.name !== 'AbortError') Tools.diag.log('share failed', e); }
  });
  $('btnFull').addEventListener('click', () => Tools.fullscreen.toggle($('frame')));
  $('imgFile').addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) uploadImages(fs); });
  $('btnLoadRemote').addEventListener('click', loadRemote);
  $('imgList').addEventListener('click', async e => {
    const ins = e.target.closest('[data-insert]'), del = e.target.closest('[data-del]');
    if (ins) {
      const ta = $('yaml'), name = ins.dataset.insert;
      const at = ta.selectionStart ?? ta.value.length;
      ta.setRangeText(name, at, ta.selectionEnd ?? at, 'end');
      ta.dispatchEvent(new Event('input'));
      Tools.toast(t('inserted', { name }));
    } else if (del) {
      const name = del.dataset.del, u = uploads.get(name);
      if (!u) return;
      uploads.delete(name);
      await Tools.keep.remove('img/' + name);
      Tools.diag.log('image deleted');
      renderImages(); renderPreview();
      Tools.undo(t('imgDeleted', { name }), async () => {
        uploads.set(name, u);
        await Tools.keep.put('img/' + name, u.file);
        renderImages(); renderPreview();
      });
    }
  });
  Tools.fullscreen.onChange(() => requestAnimationFrame(layoutFrame));

  for (const b of document.querySelectorAll('#viewSeg button')) b.addEventListener('click', () => {
    settings.view = b.dataset.view; saveSettings(); renderUi();
  });
  for (const b of document.querySelectorAll('#deviceSeg button')) b.addEventListener('click', () => {
    settings.device = b.dataset.device; saveSettings(); layoutFrame();
  });
  $('presetChips').addEventListener('click', e => {
    const b = e.target.closest('button[data-preset]');
    if (!b) return;
    setPreset(b.dataset.preset);
  });
  function setPreset(k) {
    settings.preset = PRESET_KEYS.includes(k) ? k : '';
    saveSettings();
    Tools.diag.log('preset', { preset: settings.preset || 'file' });
    renderUi();
  }
  $('btnApplyPreset').addEventListener('click', () => {
    if (!settings.preset || yamlText == null) return;
    const next = SiteRender.withDesign(yamlText, settings.preset);
    settings.preset = ''; saveSettings();
    setYaml(next, 'preset');
    Tools.toast(t('applied'));
  });

  Tools.diag.info(() => ({
    hasYaml: yamlText != null, bytes: yamlText ? yamlText.length : 0, yamlError: parseError ? parseError.line : null,
    sections: last && last.data && Array.isArray(last.data.sections) ? last.data.sections.length : 0,
    warnings: last ? last.result.warnings.length : 0, preset: settings.preset || 'file', device: deviceNow(), icons: icons.size,
    uploads: uploads.size, remoteOk: [...remote.values()].filter(r => r.state === 'ok').length, remoteFailed: [...remote.values()].filter(r => r.state === 'failed').length,
    heic: window.Heic ? Heic.info() : null,
  }));
  Tools.onLang(renderUi);

  /* ---------- WebMCP ---------- */
  const PRESET_ENUM = ['file', ...PRESET_KEYS];
  Tools.mcp.register({
    name: 'get_site', title: 'Read website YAML', readOnly: true, untrusted: true,
    description: 'Reads the YAML text the website is built from, the section types in order, the design preset chosen for the preview, YAML errors and warnings (as codes). The YAML may come from a file the user opened.',
    execute: () => ({
      yaml: yamlText,
      error: parseError ? { line: parseError.line, message: parseError.msg } : null,
      sections: last && last.data && Array.isArray(last.data.sections) ? last.data.sections.map(s => (s && s.type) || null) : [],
      warnings: last ? last.result.warnings.map(w => w.code) : [],
      design_preset: settings.preset || 'file',
      uploaded_images: [...uploads.keys()],
    }),
  });
  Tools.mcp.register({
    name: 'set_yaml', title: 'Replace website YAML',  // no label: the undo note below is the visible notice
    description: `Replaces the YAML text the website is built from and updates the preview; the user can undo it. Images: the name of an uploaded image (see get_site uploaded_images) or an https address (the preview loads web images only after the user taps). Top-level keys: site (name, tagline, description, logo – icon, letters or image, lang), design (preset, primary, accent, font, corners, hero), topbar, sections (list; type one of ${SiteRender.TYPES.join(', ')}), footer (text, links). Returns YAML errors and warnings.`,
    inputSchema: { type: 'object', properties: { yaml: { type: 'string', minLength: 1, maxLength: MAX_BYTES, description: 'The complete YAML text.' } }, required: ['yaml'], additionalProperties: false },
    execute: ({ yaml }) => {
      const before = yamlText;
      setYaml(yaml, 'agent');
      Tools.undo(t('mcp.used', { action: t('mcp.yaml') }), () => { if (before == null) { yamlText = null; Tools.remove(LS_YAML); last = null; shadow.innerHTML = ''; renderUi(); } else setYaml(before, 'undo'); });
      return {
        error: parseError ? { line: parseError.line, message: parseError.msg } : null,
        warnings: last && !parseError ? last.result.warnings.map(w => ({ code: w.code, value: w.value || null })) : [],
      };
    },
  });
  Tools.mcp.register({
    name: 'set_design', title: 'Choose design preset', label: 'mcp.design',
    description: 'Chooses a design preset for preview and export without changing the YAML text ("file" = use the design section of the YAML).',
    inputSchema: { type: 'object', properties: { preset: { type: 'string', enum: PRESET_ENUM } }, required: ['preset'], additionalProperties: false },
    execute: ({ preset }) => { setPreset(preset === 'file' ? '' : preset); return { design_preset: settings.preset || 'file' }; },
  });

  // Start: erst die Symbole, dann darstellen (sonst fehlen sie in der ersten Vorschau)
  renderUi();
  Promise.all([iconsReady, imagesReady]).then(() => { renderImages(); renderPreview(); });
})();
