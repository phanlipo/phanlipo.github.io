/* Website-Baukasten – Renderer ohne DOM: aus den gelesenen YAML-Daten wird HTML + CSS einer einseitigen Website.
   Dieselbe Ausgabe dient der Vorschau (in einem Shadow Root) und dem Export (eigenständige HTML-Datei ohne Skript).
   Aufbau und YAML-Format: site-builder/README.md.

   SiteRender.render(data, { icons, preview, today, lang }) → { html, css, title, lang, warnings: [{ code, … }] }
     icons    Map Name → innerer SVG-Code (aus assets/icons.svg); erlaubt sind nur Namen aus SiteRender.ICONS
     preview  true: Kopf, Inhalt und Fuß als <div> statt als Landmarken (die App hat schon eigene)
     today    'YYYY-MM-DD' – Meldungen mit abgelaufenem „until“ werden ausgeblendet
   SiteRender.document(result) → komplette HTML-Datei (Export)
   SiteRender.PRESETS / SiteRender.designBlock(preset) → Design-Vorlagen und ihr YAML-Text
   Warnungen sind Codes mit Werten (die Seite übersetzt sie), nie Inhalte. */
(function (root) {
  'use strict';

  // Symbole, die eine Website nutzen darf. Namen wörtlich als icon-Eintrag, damit build-icons.mjs sie ins Sprite nimmt.
  const ICON_LIST = [
    { icon: 'phone' }, { icon: 'mail' }, { icon: 'printer' }, { icon: 'map-pin' }, { icon: 'clock' }, { icon: 'calendar' },
    { icon: 'stethoscope' }, { icon: 'heartbeat' }, { icon: 'heart' }, { icon: 'vaccine' }, { icon: 'first-aid-kit' },
    { icon: 'ambulance' }, { icon: 'activity' }, { icon: 'lungs' }, { icon: 'microscope' }, { icon: 'needle' },
    { icon: 'report-medical' }, { icon: 'pill' }, { icon: 'building-hospital' }, { icon: 'wheelchair' },
    { icon: 'user' }, { icon: 'users' }, { icon: 'home' }, { icon: 'car' }, { icon: 'bus' }, { icon: 'bike' },
    { icon: 'plane' }, { icon: 'info-circle' }, { icon: 'alert-triangle' }, { icon: 'star' }, { icon: 'check' },
    { icon: 'sun' }, { icon: 'leaf' }, { icon: 'file-text' }, { icon: 'shield-check' }, { icon: 'mood-smile' },
    { icon: 'school' }, { icon: 'briefcase' }, { icon: 'tools' }, { icon: 'coffee' }, { icon: 'scissors' },
    { icon: 'paw' }, { icon: 'world' }, { icon: 'message' }, { icon: 'shopping-cart' }, { icon: 'music' },
    { icon: 'camera' }, { icon: 'photo' }, { icon: 'book' }, { icon: 'run' }, { icon: 'massage' }, { icon: 'eye' }, { icon: 'dental' },
  ];
  const ICONS = ICON_LIST.map(x => x.icon);

  // Design-Vorlagen: schnell ein anderes Aussehen ausprobieren (Farben mit genug Kontrast auf Weiß)
  const PRESETS = {
    fresh: { primary: '#0f766e', accent: '#f59e0b', font: 'sans', corners: 'round', hero: 'gradient' },
    warm: { primary: '#b4532a', accent: '#e9b44c', font: 'rounded', corners: 'round', hero: 'light' },
    classic: { primary: '#1e3a5f', accent: '#b08d57', font: 'serif', corners: 'square', hero: 'solid' },
    calm: { primary: '#3f6b4f', accent: '#8fbf9a', font: 'sans', corners: 'soft', hero: 'light' },
    bold: { primary: '#6d28d9', accent: '#f43f5e', font: 'sans', corners: 'round', hero: 'gradient' },
  };
  const FONTS = {
    sans: { body: 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif', head: null },
    serif: { body: 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif', head: 'Georgia,"Iowan Old Style","Palatino Linotype",Palatino,"Times New Roman",serif' },
    rounded: { body: 'ui-rounded,"SF Pro Rounded","Nunito","Varela Round",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', head: null },
  };
  const RADIUS = { round: [18, 999], soft: [10, 10], square: [3, 3] };
  const TYPES = ['hero', 'news', 'hours', 'cards', 'team', 'text', 'gallery', 'faq', 'contact', 'notice'];
  const IMAGE_EXT = /\.(jpe?g|png|webp|gif|svg|avif)$/i;
  // Bild-Angabe: Adresse im Netz (nur https) oder Name eines hochgeladenen Bildes („praxis.jpg“)
  function imageRef(v) {
    const s = str(v).trim();
    if (/^https:\/\/[^\s"'<>()\\]+$/i.test(s)) return { kind: 'url', src: s, key: s };
    if (/^[\p{L}\p{N}_.-]{1,80}$/u.test(s) && IMAGE_EXT.test(s) && !s.startsWith('.')) return { kind: 'file', name: s, key: s };
    return null;
  }
  const TONES = ['info', 'warning', 'success'];

  /* ---------- Farben ---------- */
  function hex(c) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c == null ? '' : c).trim());
    if (!m) return null;
    let h = m[1];
    if (h.length === 3) h = h.split('').map(x => x + x).join('');
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  }
  const toHex = rgb => '#' + rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  function lum(rgb) {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  }
  function contrast(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  const WHITE = [255, 255, 255], INK = [23, 28, 36];
  // Dunkelt c ab, bis es auf bg mindestens ratio erreicht
  function inkOn(c, bg, ratio) {
    let x = c;
    for (let i = 0; i < 20 && contrast(x, bg) < ratio; i++) x = mix(x, INK, 0.12);
    return x;
  }
  const onColor = c => contrast(c, WHITE) >= contrast(c, INK) ? WHITE : INK;

  /* ---------- Text ---------- */
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const str = v => v == null ? '' : (typeof v === 'string' ? v : (typeof v === 'number' || typeof v === 'boolean') ? String(v)
    : v instanceof Date ? isoDate(v) : '');
  // Nur sichere Ziele: Web, E-Mail, Telefon, Sprungmarke, relative Pfade
  function safeHref(h) {
    const s = str(h).trim();
    if (!s) return null;
    if (/^(https?:\/\/|mailto:|tel:|#|\/(?!\/)|\.\.?\/)/i.test(s)) return s;
    if (/^www\./i.test(s)) return 'https://' + s;
    return null;
  }
  const telHref = p => { const d = str(p).replace(/[^\d+]/g, ''); return d.length >= 3 ? 'tel:' + d : null; };
  const linkAttrs = href => /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
  // Inline-Markdown: **fett**, *kursiv*, [Text](Ziel) – alles andere wird maskiert
  function inline(s) {
    let out = esc(s);
    out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, href) => {
      const h = safeHref(href.replace(/&amp;/g, '&'));
      return h ? `<a href="${esc(h)}"${linkAttrs(h)}>${text}</a>` : text;
    });
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    return out;
  }
  // Absätze (Leerzeile), Listen („- “), Zeilenumbruch innerhalb eines Absatzes
  function md(text) {
    const s = str(text).replace(/\r\n?/g, '\n').trim();
    if (!s) return '';
    return s.split(/\n\s*\n/).map(block => {
      const lines = block.split('\n');
      if (lines.every(l => /^\s*[-*•]\s+/.test(l))) return '<ul>' + lines.map(l => `<li>${inline(l.replace(/^\s*[-*•]\s+/, ''))}</li>`).join('') + '</ul>';
      return '<p>' + lines.map(inline).join('<br>') + '</p>';
    }).join('');
  }
  const pad2 = n => String(n).padStart(2, '0');
  const isoDate = d => `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  // js-yaml liest 2026-12-22 als Date; Text wie „22.12.2026“ geht auch
  function parseDate(v) {
    if (v instanceof Date && !isNaN(v)) return isoDate(v);
    const s = str(v).trim();
    let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (m) return s;
    m = /^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/.exec(s);
    if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad2(m[2])}-${pad2(m[1])}`;
    return null;
  }
  function fmtDate(iso, lang) {
    const [y, mo, d] = iso.split('-').map(Number);
    try { return new Date(Date.UTC(y, mo - 1, d)).toLocaleDateString(lang === 'en' ? 'en-GB' : 'de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); }
    catch (_) { return iso; }
  }
  const slug = s => str(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  // Monogramm aus einem Namen ohne Anrede und Titel
  function initials(name) {
    const words = str(name).replace(/\b(Frau|Herr|Dr|med|dent|Prof|Dipl|rer|nat|phil|PD)\b\.?/gi, ' ').split(/[\s-]+/).filter(w => /^\p{L}/u.test(w));
    if (!words.length) return '';
    const a = words[0][0], b = words.length > 1 ? words[words.length - 1][0] : '';
    return (a + b).toUpperCase();
  }
  const list = v => Array.isArray(v) ? v : (v == null ? [] : [v]);
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) ? v : {};

  /* ---------- Design ---------- */
  function design(d, preset, warn) {
    const base = PRESETS[str(d.preset)] || PRESETS.fresh;
    if (d.preset != null && !PRESETS[str(d.preset)]) warn('badPreset', { value: str(d.preset) });
    const o = Object.assign({}, base);
    for (const k of ['primary', 'accent', 'font', 'corners', 'hero']) if (d[k] != null) o[k] = str(d[k]);
    if (preset && PRESETS[preset]) Object.assign(o, PRESETS[preset]);
    let p = hex(o.primary);
    if (!p) { warn('badColor', { key: 'primary', value: str(o.primary) }); p = hex(base.primary); }
    let a = hex(o.accent);
    if (!a) { warn('badColor', { key: 'accent', value: str(o.accent) }); a = hex(base.accent); }
    if (!FONTS[o.font]) { warn('badValue', { key: 'font', value: str(o.font) }); o.font = 'sans'; }
    if (!RADIUS[o.corners]) { warn('badValue', { key: 'corners', value: str(o.corners) }); o.corners = 'round'; }
    if (!['gradient', 'solid', 'light'].includes(o.hero)) { warn('badValue', { key: 'hero', value: str(o.hero) }); o.hero = 'gradient'; }
    return { p, a, font: o.font, corners: o.corners, hero: o.hero };
  }

  function css(ds) {
    const tint = mix(ds.p, WHITE, 0.92), tint2 = mix(ds.p, WHITE, 0.85);
    const pInk = inkOn(ds.p, tint, 4.6);              // Markenfarbe als Textfarbe (auch auf dem Tönungs-Hintergrund)
    const onP = onColor(ds.p);
    const deep = onP === WHITE ? inkOn(mix(ds.p, INK, 0.35), WHITE, 7) : mix(ds.p, WHITE, 0.35);
    const aSoft = mix(ds.a, WHITE, 0.75), aInk = inkOn(ds.a, aSoft, 4.6);
    // Helden-Bereich: Hintergrund und Textfarbe mit sicherem Kontrast
    let heroBg, heroFg, heroSub;
    if (ds.hero === 'light') { heroBg = `linear-gradient(180deg,${toHex(tint)},#ffffff)`; heroFg = toHex(INK); heroSub = toHex(pInk); }
    else {
      const bg = onP === WHITE ? inkOn(ds.p, WHITE, 4.6) : ds.p;
      heroBg = ds.hero === 'gradient' ? `linear-gradient(135deg,${toHex(bg)} 0%,${toHex(onP === WHITE ? inkOn(mix(bg, INK, 0.3), WHITE, 6) : mix(bg, WHITE, 0.3))} 100%)` : toHex(bg);
      heroFg = toHex(onP); heroSub = toHex(onP);
    }
    const f = FONTS[ds.font], [r, rb] = RADIUS[ds.corners];
    return `
.site{--p:${toHex(ds.p)};--p-ink:${toHex(pInk)};--on-p:${toHex(onP)};--p-deep:${toHex(deep)};--tint:${toHex(tint)};--tint-2:${toHex(tint2)};
  --a:${toHex(ds.a)};--a-soft:${toHex(aSoft)};--a-ink:${toHex(aInk)};--ink:#171c24;--muted:#4a5361;--line:#dde2e8;--bg:#ffffff;
  --r:${r}px;--rb:${rb}px;--hero-bg:${heroBg};--hero-fg:${heroFg};--hero-sub:${heroSub};
  --font:${f.body};--font-head:${f.head || f.body};
  container-type:inline-size;container-name:site;background:var(--bg);color:var(--ink);font-family:var(--font);
  font-size:17px;line-height:1.6;-webkit-text-size-adjust:100%;text-align:left;min-height:100%}
.site *,.site *::before,.site *::after{box-sizing:border-box}
.site h1,.site h2,.site h3{font-family:var(--font-head);line-height:1.2;margin:0;color:inherit;letter-spacing:-.01em}
.site p{margin:0 0 .8em}.site p:last-child{margin-bottom:0}
.site ul{margin:0 0 .8em;padding-left:1.2em}.site ul:last-child{margin-bottom:0}.site li{margin:.2em 0}
.site a{color:var(--p-ink);text-underline-offset:2px}
.site a:focus-visible,.site summary:focus-visible{outline:3px solid var(--a);outline-offset:2px;border-radius:4px}
.site .ic{width:1.25em;height:1.25em;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;vertical-align:-.25em}
.s-wrap{width:100%;max-width:1080px;margin:0 auto;padding:0 18px}
.s-topbar{background:var(--p-deep);color:${toHex(onColor(deep))};font-size:14px;padding:8px 0;text-align:center}
.s-topbar a{color:inherit;font-weight:700}
.s-head{position:sticky;top:0;z-index:5;background:rgba(255,255,255,.96);border-bottom:1px solid var(--line);backdrop-filter:blur(8px)}
.s-head .s-wrap{display:flex;flex-direction:column;gap:6px;padding-top:10px;padding-bottom:6px}
.s-brand{display:flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;min-width:0}
.s-logo{display:grid;place-items:center;width:42px;height:42px;flex:none;border-radius:calc(var(--r) * .7);background:var(--p);color:var(--on-p);font-weight:800;font-size:16px;letter-spacing:.02em}
.s-logo .ic{width:24px;height:24px}
.s-logo.has-img{background:#fff;border:1px solid var(--line);overflow:hidden}
.s-logo img{width:100%;height:100%;object-fit:contain}
.site img{max-width:100%;display:block}
.s-ph{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:repeating-linear-gradient(135deg,#eef1f4 0 12px,#e4e8ec 12px 24px);color:#3f4854;font-size:14px;font-weight:600;text-align:center;padding:12px;min-height:120px}
.s-ph .ic{width:28px;height:28px}
.s-hero.photo{background:linear-gradient(rgba(12,17,26,.66),rgba(12,17,26,.66)),var(--hero-img) center/cover no-repeat;color:#fff}
.s-hero.photo .s-eyebrow,.s-hero.photo .s-lead{color:#fff}
.s-hero-grid{display:grid;gap:26px;align-items:center}
.s-hero-media{border-radius:var(--r);overflow:hidden;box-shadow:0 10px 36px rgba(16,24,40,.22);aspect-ratio:4/3;background:#fff}
.s-hero-media>*{width:100%;height:100%;object-fit:cover}
.s-card-img{margin:-18px -18px 14px;width:calc(100% + 36px);max-width:none;aspect-ratio:16/10;object-fit:cover;border-radius:var(--r) var(--r) 0 0}
.s-card:has(>.s-card-img){overflow:hidden}
.s-avatar.s-photo{object-fit:cover;padding:0;width:72px;height:72px}
.s-split{display:grid;gap:22px;align-items:start}
.s-split figure,.s-gallery figure{margin:0}
.s-split figure>:first-child{border-radius:var(--r);width:100%;object-fit:cover;max-height:520px}
.s-gallery{display:grid;gap:14px}
.s-gallery figure>:first-child{border-radius:var(--r);width:100%;aspect-ratio:4/3;object-fit:cover}
.site figcaption{color:var(--muted);font-size:14px;margin-top:8px}
.s-brand strong{display:block;text-wrap:balance;font-family:var(--font-head);font-size:17px;line-height:1.25}
.s-brand small{display:block;color:var(--muted);font-size:13px;line-height:1.3}
.s-nav{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;margin:0 -18px;padding:0 14px 4px}
.s-nav::-webkit-scrollbar{display:none}
.s-nav a{flex:none;padding:8px 12px;border-radius:var(--rb);color:var(--muted);text-decoration:none;font-size:15px;font-weight:600;min-height:40px;display:flex;align-items:center}
.s-nav a:hover{background:var(--tint);color:var(--p-ink)}
.s-hero{background:var(--hero-bg);color:var(--hero-fg);padding:44px 0 40px}
.s-eyebrow{display:inline-block;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--hero-sub);margin-bottom:10px;opacity:.95}
.s-hero h1{font-size:clamp(28px,7cqi,48px);max-width:20ch}
.s-hero .s-lead{font-size:18px;max-width:60ch;margin-top:14px;color:var(--hero-fg)}
.s-hero .s-lead a{color:inherit}
.s-btns{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
.s-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:10px 18px;border-radius:var(--rb);font-weight:700;text-decoration:none;font-size:16px;border:2px solid transparent}
.s-btn.primary{background:var(--a);color:${toHex(onColor(ds.a))};}
.s-btn.secondary{border-color:currentColor;color:inherit}
.s-section .s-btn.primary{background:var(--p);color:var(--on-p)}
.s-section .s-btn.secondary{color:var(--p-ink)}
.s-facts{display:grid;gap:10px;margin-top:28px}
.s-fact{display:flex;gap:12px;align-items:flex-start;background:#fff;color:var(--ink);border-radius:var(--r);padding:14px 16px;box-shadow:0 6px 24px rgba(16,24,40,.12);text-decoration:none}
.s-fact .s-ico{color:var(--p-ink);background:var(--tint);border-radius:calc(var(--r) * .6);width:38px;height:38px;display:grid;place-items:center;flex:none}
.s-fact small{display:block;color:var(--muted);font-size:13px;font-weight:600}
.s-fact span{display:block;font-weight:700;line-height:1.35}
.s-section{padding:44px 0}
.s-section.alt{background:var(--tint)}
.s-h2{font-size:clamp(24px,5cqi,34px);display:flex;flex-direction:column;gap:10px}
.s-h2::after{content:"";width:48px;height:4px;border-radius:4px;background:var(--a)}
.s-intro{color:var(--muted);max-width:65ch;margin-top:12px;font-size:17px}
.s-body{margin-top:22px}
.s-narrow{max-width:72ch}
.s-grid{display:grid;gap:14px}
.s-card{background:#fff;border:1px solid var(--line);border-radius:var(--r);padding:18px}
.s-card h3{font-size:18px;margin-bottom:6px}
.s-card .s-ico{color:var(--p-ink);background:var(--tint);width:44px;height:44px;border-radius:calc(var(--r) * .6);display:grid;place-items:center;margin-bottom:12px}
.s-card .s-ico .ic{width:24px;height:24px}
.s-card p,.s-card li{color:var(--muted)}
.alt .s-card{border-color:var(--tint-2)}
.s-news{display:grid;gap:12px}
.s-item{background:#fff;border:1px solid var(--line);border-left:6px solid var(--p);border-radius:var(--r);padding:16px 18px}
.s-item.warning{border-left-color:#b45309}.s-item.success{border-left-color:#15803d}
.s-item h3{font-size:18px}
.s-date{display:inline-flex;align-items:center;gap:6px;font-size:14px;font-weight:700;color:var(--p-ink);margin:4px 0 8px}
.s-item.warning .s-date{color:#92400e}.s-item.success .s-date{color:#166534}
.s-table{width:100%;border-collapse:collapse;background:#fff;border-radius:var(--r);overflow:hidden;border:1px solid var(--line);font-size:16px}
.s-table th,.s-table td{padding:12px 14px;text-align:left;vertical-align:top;border-bottom:1px solid var(--line)}
.s-table tr:last-child th,.s-table tr:last-child td{border-bottom:0}
.s-table thead th{background:var(--p);color:var(--on-p);font-size:14px;letter-spacing:.02em}
.s-table tbody th{font-weight:700;white-space:nowrap}
.s-table td.closed{color:var(--muted)}
.s-tablewrap{overflow-x:auto;border-radius:var(--r)}
.s-note{margin-top:16px}
.s-member{display:flex;gap:14px;align-items:flex-start}
.s-avatar{width:56px;height:56px;flex:none;border-radius:50%;display:grid;place-items:center;background:var(--tint-2);color:var(--p-ink);font-weight:800;font-size:19px;letter-spacing:.02em}
.s-member .s-role{color:var(--p-ink);font-weight:600;font-size:15px;margin:2px 0 6px}
.s-group+.s-group{margin-top:28px}
.s-group h3.s-gh{font-size:19px;margin-bottom:12px}
.s-names{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:0}
.s-names li{background:#fff;border:1px solid var(--line);border-radius:var(--rb);padding:8px 14px;margin:0;font-size:15px}
.s-names li small{color:var(--muted);margin-left:6px}
.site details{border-top:1px solid var(--line)}
.site details:last-child{border-bottom:1px solid var(--line)}
.site summary{cursor:pointer;font-weight:700;padding:14px 4px;list-style-position:outside;margin-left:1.1em}
.site details>div{padding:0 4px 14px 1.1em;color:var(--muted)}
.s-card details{border:0;margin-top:8px}.s-card summary{padding:6px 0;font-size:15px;color:var(--p-ink)}
.s-card details>div{padding:0 0 4px 1.1em}
.s-contact{display:grid;gap:14px}
.s-lines{display:grid;gap:10px;list-style:none;padding:0;margin:0}
.s-lines li{display:flex;gap:12px;align-items:flex-start;margin:0}
.s-lines .s-ico{color:var(--p-ink);margin-top:2px}
.s-lines small{display:block;color:var(--muted);font-size:13px;font-weight:600}
.s-notice{display:flex;gap:14px;align-items:flex-start;border-radius:var(--r);padding:18px;background:var(--a-soft);color:var(--ink)}
.s-notice .s-ico{color:var(--a-ink)}
.s-notice.warning{background:#fef3c7}.s-notice.warning .s-ico{color:#92400e}
.s-notice.success{background:#dcfce7}.s-notice.success .s-ico{color:#166534}
.s-notice.info{background:var(--tint-2)}.s-notice.info .s-ico{color:var(--p-ink)}
.s-notice h2{font-size:20px;margin-bottom:4px}
.s-notice .ic{width:28px;height:28px}
.s-foot{background:var(--p-deep);color:${toHex(onColor(deep))};padding:32px 0;font-size:15px}
.s-foot a{color:inherit}
.s-foot .s-links{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:12px;padding:0;list-style:none}
.s-foot .s-copy{margin-top:16px;opacity:.85;font-size:14px}
@container site (min-width:640px){
  .s-facts{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
  .s-grid.c2,.s-grid.c3,.s-grid.c4{grid-template-columns:repeat(2,1fr)}
  .s-contact{grid-template-columns:1fr 1fr}
  .s-gallery.c2,.s-gallery.c3,.s-gallery.c4{grid-template-columns:repeat(2,1fr)}
}
@container site (min-width:900px){
  .s-head .s-wrap{padding-top:12px}
  .s-nav{flex-wrap:wrap;margin:0 -12px;padding:0 0 2px;overflow:visible}
  .s-hero{padding:72px 0 64px}
  .s-section{padding:64px 0}
  .s-grid.c3{grid-template-columns:repeat(3,1fr)}
  .s-grid.c4{grid-template-columns:repeat(4,1fr)}
  .s-gallery.c3{grid-template-columns:repeat(3,1fr)}
  .s-gallery.c4{grid-template-columns:repeat(4,1fr)}
  .s-hero-grid.media{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)}
  .s-split.right{grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)}
  .s-split.left{grid-template-columns:minmax(0,1fr) minmax(0,1.2fr)}
  .s-split.left figure{order:-1}
}`;
  }

  /* ---------- Bereiche ---------- */
  function render(data, opts) {
    // image(ref) → { src } (anzeigen), { pending: true } / { failed: true } (Platzhalter in der Vorschau) oder null (unbekannt)
    const o = Object.assign({ icons: new Map(), preview: false, today: null, preset: null, image: null, placeholder: null }, opts);
    const warnings = [];
    const warn = (code, v) => warnings.push(Object.assign({ code }, v || {}));
    const d = obj(data);
    if (data == null || typeof data !== 'object' || Array.isArray(data)) warn('notMapping');
    const site = obj(d.site);
    const lang = str(site.lang) === 'en' ? 'en' : 'de';
    const T = lang === 'en' ? { closed: 'closed', day: 'Day', more: 'More', menu: 'Sections', until: 'until', from: 'from', phone: 'Phone', fax: 'Fax', email: 'Email', address: 'Address', map: 'Show on map', top: 'Back to top' }
      : { closed: 'geschlossen', day: 'Tag', more: 'Mehr', menu: 'Bereiche', until: 'bis', from: 'ab', phone: 'Telefon', fax: 'Fax', email: 'E-Mail', address: 'Adresse', map: 'Auf der Karte zeigen', top: 'Nach oben' };
    const name = str(site.name).trim();
    if (!name) warn('noName');
    const ic = n => {
      const k = str(n).trim();
      if (!k) return '';
      if (!ICONS.includes(k) || !o.icons.has(k)) { warn('badIcon', { value: k }); return ''; }
      return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${o.icons.get(k)}</svg>`;
    };
    const ds = design(obj(d.design), o.preset, warn);
    const images = [];
    // Bild als <img> (oder Platzhalter); mode 'url' liefert nur die Adresse (Hintergrundbild)
    const pic = (v, alt, cls, mode) => {
      if (v == null || str(v).trim() === '') return '';
      const ref = imageRef(v);
      if (!ref) { warn('badImage', { value: str(v).trim() }); return ''; }
      const r = o.image ? o.image(ref) : (ref.kind === 'url' ? { src: ref.src } : null);
      if (!r) { warn('missingImage', { value: ref.key }); return ''; }
      if (!images.some(x => x.key === ref.key)) images.push(ref);
      if (mode === 'url') return r.src || '';
      if (r.src) return `<img${cls ? ` class="${cls}"` : ''} src="${esc(r.src)}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
      const text = o.placeholder ? o.placeholder(r) : '';
      return `<span class="${cls ? cls + ' ' : ''}s-ph">${o.icons.has('photo') ? `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${o.icons.get('photo')}</svg>` : ''}${esc(text)}</span>`;
    };
    const tag = (t, cls, inner, extra) => {
      const real = o.preview && ['header', 'main', 'footer'].includes(t) ? 'div' : t;
      return `<${real}${cls ? ` class="${cls}"` : ''}${extra || ''}>${inner}</${real}>`;
    };
    const ids = new Set(['top']);
    const sections = list(d.sections);
    if (d.sections != null && !Array.isArray(d.sections)) warn('sectionsNotList');
    if (!sections.length) warn('noSections');
    const nav = [];
    let alt = false, n = 0;
    const btns = bs => {
      const items = list(bs).map(obj).map(b => {
        const href = safeHref(b.href) || telHref(b.phone);
        const label = str(b.label).trim();
        if (!label) return '';
        if (!href) { warn('badLink', { value: label }); return ''; }
        const style = str(b.style) === 'secondary' ? 'secondary' : 'primary';
        return `<a class="s-btn ${style}" href="${esc(href)}"${linkAttrs(href)}>${ic(b.icon)}${esc(label)}</a>`;
      }).join('');
      return items ? `<div class="s-btns">${items}</div>` : '';
    };
    const head = (s, id) => (s.title ? `<h2 class="s-h2" id="${id}-h">${esc(s.title)}</h2>` : '') + (s.intro ? `<div class="s-intro">${md(s.intro)}</div>` : '');
    const cols = (c, count) => { const v = Number(c); return 'c' + (v >= 1 && v <= 4 ? v : Math.min(3, Math.max(1, count))); };

    const body = sections.map((raw, i) => {
      const s = obj(raw);
      const type = str(s.type).trim();
      if (!TYPES.includes(type)) { warn('badType', { index: i + 1, value: type }); return ''; }
      const title = str(s.title).trim();
      let id = slug(s.id || title || type) || type;
      while (ids.has(id)) id += '-' + (++n);
      ids.add(id);
      const navLabel = s.nav === false ? '' : str(s.nav).trim() || (type !== 'hero' && type !== 'notice' ? title : '');
      if (navLabel) nav.push(`<a href="#${id}">${esc(navLabel)}</a>`);
      const sec = { title, intro: s.intro };
      const labelled = title ? ` aria-labelledby="${id}-h"` : '';
      const wrap = (inner, cls) => {
        const bg = s.background === 'alt' || (s.background == null && alt) ? ' alt' : '';
        alt = !alt;
        return `<section class="s-section${cls ? ' ' + cls : ''}${bg}" id="${id}"${labelled}><div class="s-wrap">${inner}</div></section>`;
      };
      switch (type) {
        case 'hero': {
          alt = false;
          const facts = list(s.facts).map(obj).map(f => {
            const href = safeHref(f.href);
            const inner = `<span class="s-ico">${ic(f.icon)}</span><div><small>${esc(f.label)}</small><span>${inline(str(f.value))}</span></div>`;
            return href ? `<a class="s-fact" href="${esc(href)}"${linkAttrs(href)}>${inner}</a>` : `<div class="s-fact">${inner}</div>`;
          }).join('');
          const bgUrl = pic(s.background, '', '', 'url');
          const media = pic(s.image, str(s.imageAlt), '');
          const bgStyle = bgUrl ? ` style="--hero-img:url(&quot;${esc(bgUrl.replace(/["\\\n]/g, encodeURIComponent))}&quot;)"` : '';
          return `<section class="s-hero${bgUrl ? ' photo' : ''}" id="${id}"${title ? ` aria-labelledby="${id}-h"` : ''}${bgStyle}><div class="s-wrap">`
            + `<div class="s-hero-grid${media ? ' media' : ''}"><div>`
            + (s.eyebrow ? `<span class="s-eyebrow">${esc(s.eyebrow)}</span>` : '')
            + `<h1 id="${id}-h">${esc(title || name)}</h1>`
            + (s.text ? `<div class="s-lead">${md(s.text)}</div>` : '') + btns(s.buttons) + `</div>`
            + (media ? `<div class="s-hero-media">${media}</div>` : '') + `</div>`
            + (facts ? `<div class="s-facts">${facts}</div>` : '') + `</div></section>`;
        }
        case 'news': {
          const items = list(s.items).map(obj).filter(it => {
            const until = parseDate(it.until);
            if (it.until != null && !until) warn('badDate', { value: str(it.until) });
            if (until && o.today && until < o.today) { warn('expired', { value: str(it.title), date: until }); return false; }
            return true;
          }).map(it => {
            const tone = TONES.includes(str(it.tone)) ? str(it.tone) : 'info';
            const from = parseDate(it.date), until = parseDate(it.until);
            if (it.date != null && !from) warn('badDate', { value: str(it.date) });
            const when = from && until ? `${fmtDate(from, lang)} – ${fmtDate(until, lang)}` : from ? fmtDate(from, lang) : until ? `${T.until} ${fmtDate(until, lang)}` : '';
            return `<article class="s-item ${tone}">${it.title ? `<h3>${esc(it.title)}</h3>` : ''}`
              + (when ? `<div class="s-date">${ic('calendar')}${esc(when)}</div>` : '') + md(it.text) + `</article>`;
          }).join('');
          return wrap(head(sec, id) + `<div class="s-body s-news">${items}</div>` + btns(s.buttons));
        }
        case 'hours': {
          const colsH = list(s.columns).map(str);
          const rows = list(s.rows).map(obj).map(r => {
            const times = list(r.times).map(t => Array.isArray(t) ? t.map(str).join('\n') : str(t));
            const cells = (times.length ? times : ['']).map(t => {
              const v = t.trim();
              return !v || /^(geschlossen|closed|-|–)$/i.test(v) ? `<td class="closed">${esc(v && v !== '-' ? v : T.closed)}</td>` : `<td>${esc(v).replace(/\n/g, '<br>')}</td>`;
            }).join('');
            return `<tr><th scope="row">${esc(r.day)}</th>${cells}</tr>`;
          }).join('');
          const thead = colsH.length ? `<thead><tr><th scope="col">${esc(str(s.dayLabel) || T.day)}</th>${colsH.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>` : '';
          return wrap(head(sec, id) + `<div class="s-body s-tablewrap"><table class="s-table">${thead}<tbody>${rows}</tbody></table></div>`
            + (s.note ? `<div class="s-note">${md(s.note)}</div>` : '') + btns(s.buttons));
        }
        case 'cards': {
          const items = list(s.items).map(it => typeof it === 'string' ? { title: it } : obj(it));
          const html = items.map(it => `<div class="s-card">${pic(it.image, str(it.imageAlt), 's-card-img')}${it.icon ? `<div class="s-ico">${ic(it.icon)}</div>` : ''}`
            + (it.title ? `<h3>${esc(it.title)}</h3>` : '') + md(it.text) + `</div>`).join('');
          return wrap(head(sec, id) + `<div class="s-body s-grid ${cols(s.columns, items.length)}">${html}</div>` + (s.note ? `<div class="s-note">${md(s.note)}</div>` : '') + btns(s.buttons));
        }
        case 'team': {
          const groups = s.groups != null ? list(s.groups).map(obj) : [{ members: s.members }];
          const html = groups.map(g => {
            const members = list(g.members).map(m => typeof m === 'string' ? { name: m } : obj(m));
            const compact = g.compact === true || (g.compact == null && members.every(m => !m.text && !m.details));
            const gh = g.title ? `<h3 class="s-gh">${esc(g.title)}</h3>` : '';
            if (compact) return `<div class="s-group">${gh}<ul class="s-names">${members.map(m => `<li>${esc(m.name)}${m.role ? `<small>${esc(m.role)}</small>` : ''}</li>`).join('')}</ul></div>`;
            const cards = members.map(m => {
              const details = list(m.details).map(str).filter(Boolean);
              const photo = pic(m.photo, '', 's-avatar s-photo');
              return `<div class="s-card s-member">${photo || `<div class="s-avatar" aria-hidden="true">${esc(initials(m.name))}</div>`}<div>`
                + `<h3>${esc(m.name)}</h3>${m.role ? `<div class="s-role">${esc(m.role)}</div>` : ''}${md(m.text)}`
                + (details.length ? `<details><summary>${esc(str(g.detailsLabel) || (lang === 'en' ? 'Career' : 'Werdegang'))}</summary><div><ul>${details.map(x => `<li>${inline(x)}</li>`).join('')}</ul></div></details>` : '')
                + `</div></div>`;
            }).join('');
            return `<div class="s-group">${gh}<div class="s-grid ${cols(g.columns, Math.min(2, members.length))}">${cards}</div></div>`;
          }).join('');
          return wrap(head(sec, id) + `<div class="s-body">${html}</div>`);
        }
        case 'text': {
          const fig = pic(s.image, str(s.imageAlt), '');
          if (!fig) return wrap(head(sec, id) + `<div class="s-body s-narrow">${md(s.text)}</div>` + btns(s.buttons));
          const pos = str(s.imagePosition) === 'left' ? 'left' : 'right';
          return wrap(head(sec, id) + `<div class="s-body s-split ${pos}"><div>${md(s.text)}${btns(s.buttons)}</div>`
            + `<figure>${fig}${s.caption ? `<figcaption>${inline(str(s.caption))}</figcaption>` : ''}</figure></div>`);
        }
        case 'gallery': {
          const items = list(s.items).map(it => typeof it === 'string' ? { image: it } : obj(it));
          const figs = items.map(it => {
            const im = pic(it.image, str(it.alt != null ? it.alt : (it.caption || '')), '');
            return im ? `<figure>${im}${it.caption ? `<figcaption>${inline(str(it.caption))}</figcaption>` : ''}</figure>` : '';
          }).join('');
          return wrap(head(sec, id) + `<div class="s-body s-gallery ${cols(s.columns, items.length)}">${figs}</div>` + btns(s.buttons));
        }
        case 'faq': {
          const items = list(s.items).map(obj).map(it => `<details><summary>${esc(it.q || it.question)}</summary><div>${md(it.a || it.answer)}</div></details>`).join('');
          return wrap(head(sec, id) + `<div class="s-body s-narrow">${items}</div>`);
        }
        case 'contact': {
          const line = (icon, label, value, href) => value ? `<li><span class="s-ico">${ic(icon)}</span><div><small>${esc(label)}</small>`
            + (href ? `<a href="${esc(href)}"${linkAttrs(href)}>${esc(value).replace(/\n/g, '<br>')}</a>` : esc(value).replace(/\n/g, '<br>')) + `</div></li>` : '';
          const address = str(s.address).trim();
          const mapHref = s.map === false || !address ? null : 'https://www.openstreetmap.org/search?query=' + encodeURIComponent(address.replace(/\n/g, ', '));
          const email = str(s.email).trim();
          const lines = line('map-pin', T.address, address, mapHref) + line('phone', T.phone, str(s.phone).trim(), telHref(s.phone))
            + line('printer', T.fax, str(s.fax).trim(), null) + line('mail', T.email, email, email ? 'mailto:' + email : null)
            + list(s.items).map(obj).map(it => line(it.icon, str(it.label), str(it.value), safeHref(it.href))).join('');
          return wrap(head(sec, id) + `<div class="s-body s-contact"><ul class="s-lines">${lines}</ul>`
            + (s.text ? `<div>${md(s.text)}</div>` : '') + `</div>` + btns(s.buttons));
        }
        case 'notice': {
          const tone = TONES.includes(str(s.tone)) ? str(s.tone) : 'info';
          const icon = s.icon ? ic(s.icon) : ic(tone === 'warning' ? 'alert-triangle' : tone === 'success' ? 'check' : 'info-circle');
          return `<section class="s-section" id="${id}"${labelled} style="padding-top:22px;padding-bottom:22px"><div class="s-wrap"><div class="s-notice ${tone}"><span class="s-ico">${icon}</span><div>`
            + (title ? `<h2 id="${id}-h">${esc(title)}</h2>` : '') + md(s.text) + btns(s.buttons) + `</div></div></div></section>`;
        }
      }
      return '';
    }).join('');

    const top = obj(d.topbar);
    const topbar = str(top.text || (typeof d.topbar === 'string' ? d.topbar : '')).trim();
    const logo = str(site.logo).trim();
    const logoImg = imageRef(logo) ? pic(logo, '', '') : '';
    const logoHtml = logoImg || (ICONS.includes(logo) ? ic(logo) : esc(logo ? logo.slice(0, 3) : initials(name)));
    const header = tag('header', 's-head', `<div class="s-wrap"><a class="s-brand" href="#top"><span class="s-logo${logoImg ? ' has-img' : ''}" aria-hidden="true">${logoHtml}</span>`
      + `<span><strong>${esc(name)}</strong>${site.tagline ? `<small>${esc(site.tagline)}</small>` : ''}</span></a>`
      + (nav.length ? `<nav class="s-nav" aria-label="${T.menu}">${nav.join('')}</nav>` : '') + `</div>`);
    const foot = obj(d.footer);
    const links = list(foot.links).map(obj).map(l => { const h = safeHref(l.href); return l.label && h ? `<li><a href="${esc(h)}"${linkAttrs(h)}>${esc(l.label)}</a></li>` : ''; }).join('');
    const year = (o.today || '').slice(0, 4) || String(new Date().getFullYear());
    const footer = tag('footer', 's-foot', `<div class="s-wrap">${md(foot.text)}${links ? `<ul class="s-links">${links}</ul>` : ''}`
      + `<p class="s-copy">© ${year} ${esc(foot.copyright != null ? str(foot.copyright) : name)}</p></div>`);
    const html = `<div class="site" id="top">${topbar ? `<div class="s-topbar"><div class="s-wrap">${inline(topbar)}</div></div>` : ''}`
      + header + tag('main', '', body) + footer + `</div>`;
    return { html, css: css(ds), title: name || 'Website', description: str(site.description).trim(), lang, warnings, images };
  }

  function documentHtml(r) {
    return `<!DOCTYPE html>
<html lang="${r.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(r.title)}</title>
${r.description ? `<meta name="description" content="${esc(r.description)}">\n` : ''}<meta name="generator" content="Website-Baukasten (phanlipo.github.io/site-builder)">
<style>
html{scroll-behavior:smooth;scroll-padding-top:120px}body{margin:0}
${r.css.trim()}
</style>
</head>
<body>
${r.html}
</body>
</html>
`;
  }

  // YAML-Text eines design:-Blocks für eine Vorlage (zum Übernehmen in die Datei)
  function designBlock(preset) {
    const p = PRESETS[preset];
    return `design:\n  preset: ${preset}\n  primary: "${p.primary}"\n  accent: "${p.accent}"\n  font: ${p.font}\n  corners: ${p.corners}\n  hero: ${p.hero}\n`;
  }
  // Ersetzt den design:-Block oben in der Datei (oder fügt ihn nach site: bzw. am Anfang ein); Kommentare bleiben sonst unberührt
  function withDesign(yamlText, preset) {
    const block = designBlock(preset);
    const lines = yamlText.replace(/\r\n?/g, '\n').split('\n');
    const start = lines.findIndex(l => /^design\s*:/.test(l));
    const blockEnd = from => { let i = from + 1; while (i < lines.length && (/^\s/.test(lines[i]) || lines[i] === '')) i++; while (i > from + 1 && lines[i - 1] === '') i--; return i; };
    if (start >= 0) { lines.splice(start, blockEnd(start) - start, ...block.trimEnd().split('\n')); return lines.join('\n'); }
    const site = lines.findIndex(l => /^site\s*:/.test(l));
    const at = site >= 0 ? blockEnd(site) : 0;
    lines.splice(at, 0, ...(site >= 0 ? ['', ...block.trimEnd().split('\n')] : [...block.trimEnd().split('\n'), '']));
    return lines.join('\n');
  }

  root.SiteRender = { render, document: documentHtml, ICONS, PRESETS, TYPES, imageRef, designBlock, withDesign, md, initials, contrast: (a, b) => contrast(hex(a), hex(b)) };
})(typeof window !== 'undefined' ? window : globalThis);
