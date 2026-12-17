/* Storyboard – data model without DOM: reading and checking the two JSON files, examples, timing.
   window.SB (also usable in tests via page.evaluate).

   Corporate design (JSON):
     { "name": "Muster GmbH",                      shown nowhere except the diagnostics count; optional
       "colors": { "primary": "#0f5aa8",           title slides, headings, bars
                   "secondary": "#f2a516",         decorations, bullets
                   "background": "#ffffff",        content slides
                   "text": "#1d2430",              body text
                   "accent": "#e4572e" },          optional (numbers, quote marks); default = secondary
       "font": "sans" | "serif" | "rounded" | "mono" | a font family name of the device,
       "logo": "data:image/png;base64,…" or only the Base64 text (PNG, JPEG, WebP, GIF, SVG),
       "logoPosition": "top-right" | "top-left" | "bottom-right" | "bottom-left",
       "footer": "© Muster GmbH" }                 small text at the bottom of content slides
   Storyboard (JSON):
     { "title": "…", "lang": "de" | "en" | other language tag (voice), "format": "16:9" | "9:16" | "1:1" | "4:3",
       "transition": "fade" | "slide" | "zoom" | "none",
       "design": { … }                             optional: a corporate design in the same file
       "slides": [ { "layout": "title" | "bullets" | "text" | "quote" | "image" | "stat" | "two-columns" | "end",
                     "title", "subtitle", "text", "bullets": […], "quote", "author", "image" (data URL), "caption",
                     "value", "label", "left": { "title", "bullets" }, "right": { … },
                     "narration": "speaker text",  (aliases "notes", "speakerNotes", "voiceover")
                     "duration": seconds at least, "transition": … } ] }
   Errors are thrown as Error with .code (translated by the page), .field and .n (slide number). */
'use strict';
window.SB = (() => {
  const LIMITS = { slides: 100, narration: 4000, text: 600, short: 200, bullets: 8, image: 4e6, duration: 120 };
  const LAYOUTS = ['title', 'bullets', 'text', 'quote', 'image', 'stat', 'two-columns', 'end'];
  const FORMATS = { '16:9': [1280, 720], '9:16': [720, 1280], '1:1': [1080, 1080], '4:3': [1280, 960] };
  const TRANSITIONS = ['fade', 'slide', 'zoom', 'none'];
  const POSITIONS = ['top-right', 'top-left', 'bottom-right', 'bottom-left'];
  const FONTS = {
    sans: 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    serif: 'Georgia, Cambria, "Times New Roman", serif',
    rounded: '"Nunito", "Varela Round", ui-rounded, "Segoe UI", system-ui, sans-serif',
    mono: 'ui-monospace, Menlo, Consolas, "Liberation Mono", monospace',
  };
  const fail = (code, extra = {}) => Object.assign(new Error(code), { code }, extra);

  function parseJson(input) {
    if (input && typeof input === 'object') return input;
    const s = String(input == null ? '' : input).replace(/^\uFEFF/, '').trim();
    if (!s) throw fail('empty');
    try { return JSON.parse(s); } catch (e) { throw fail('json', { detail: String(e.message || '').slice(0, 120) }); }
  }
  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : typeof v === 'number' ? String(v) : '');
  const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
  function color(v, fallback, field) {
    if (v == null || v === '') return fallback;
    const s = String(v).trim();
    if (!HEX.test(s)) throw fail('color', { field });
    return s.length === 4 ? '#' + [...s.slice(1)].map(c => c + c).join('').toLowerCase() : s.toLowerCase();
  }
  // Base64 text without a data: prefix – the type from the first bytes
  const MAGIC = [['iVBOR', 'image/png'], ['/9j/', 'image/jpeg'], ['UklGR', 'image/webp'], ['R0lGOD', 'image/gif'],
    ['PHN2Zy', 'image/svg+xml'], ['PD94bW', 'image/svg+xml']];
  function image(v, field, n) {
    if (v == null || v === '') return '';
    if (typeof v !== 'string') throw fail('image', { field, n });
    const s = v.replace(/\s+/g, '');
    if (s.length > LIMITS.image) throw fail('imageSize', { field, n });
    const m = /^data:(image\/(?:png|jpeg|jpg|webp|gif|svg\+xml));base64,([A-Za-z0-9+/]+=*)$/i.exec(s);
    if (m) return 'data:' + m[1].toLowerCase().replace('jpg', 'jpeg') + ';base64,' + m[2];
    if (/^[A-Za-z0-9+/]+=*$/.test(s)) {
      const hit = MAGIC.find(([p]) => s.startsWith(p));
      if (hit) return 'data:' + hit[1] + ';base64,' + s;
    }
    // Addresses on the internet are never loaded (privacy, offline)
    throw fail(/^(https?:|\/\/)/i.test(s) ? 'imageUrl' : 'image', { field, n });
  }
  function font(v) {
    const s = str(v, 60);
    if (!s) return FONTS.sans;
    if (FONTS[s.toLowerCase()]) return FONTS[s.toLowerCase()];
    if (/^(sans-serif|serif|monospace)$/i.test(s)) return FONTS[{ 'sans-serif': 'sans', serif: 'serif', monospace: 'mono' }[s.toLowerCase()]];
    // A family name of the device, e.g. "Arial" or "Open Sans" – only harmless characters, the rest falls back
    const clean = s.replace(/[^\p{L}\p{N} ,'"-]/gu, '').trim();
    return clean ? (/["',]/.test(clean) ? clean : '"' + clean + '"') + ', ' + FONTS.sans : FONTS.sans;
  }

  const DEFAULT_DESIGN = { name: '', colors: { primary: '#334155', secondary: '#94a3b8', background: '#ffffff', text: '#1e293b', accent: '#94a3b8' },
    font: FONTS.sans, fontName: 'sans', logo: '', logoPosition: 'top-right', footer: '' };
  function parseDesign(input) {
    const o = parseJson(input);
    if (!o || typeof o !== 'object' || Array.isArray(o)) throw fail('designShape');
    const c = o.colors && typeof o.colors === 'object' ? o.colors : {};
    const d = DEFAULT_DESIGN.colors;
    const colors = {
      primary: color(c.primary, d.primary, 'colors.primary'),
      secondary: color(c.secondary, d.secondary, 'colors.secondary'),
      background: color(c.background, d.background, 'colors.background'),
      text: color(c.text, d.text, 'colors.text'),
    };
    colors.accent = color(c.accent, colors.secondary, 'colors.accent');
    const pos = str(o.logoPosition, 20).toLowerCase();
    return {
      name: str(o.name, 80), colors, font: font(o.font), fontName: str(o.font, 60) || 'sans',
      logo: image(o.logo, 'logo'),
      logoPosition: POSITIONS.includes(pos) ? pos : 'top-right',
      footer: str(o.footer, 120),
    };
  }

  const list = (v, n, field) => {
    if (v == null) return [];
    if (!Array.isArray(v)) throw fail('list', { field, n });
    return v.map(x => str(typeof x === 'object' && x ? x.text : x, LIMITS.short)).filter(Boolean).slice(0, LIMITS.bullets);
  };
  function column(v, n, field) {
    if (Array.isArray(v)) return { title: '', bullets: list(v, n, field) };
    const o = v && typeof v === 'object' ? v : {};
    return { title: str(o.title, LIMITS.short), bullets: list(o.bullets, n, field + '.bullets') };
  }
  function parseSlide(s, i, board) {
    const n = i + 1;
    if (!s || typeof s !== 'object' || Array.isArray(s)) throw fail('slideShape', { n });
    let layout = str(s.layout || s.type, 20).toLowerCase().replace(/[ _]/g, '-');
    if (layout === 'two-column' || layout === 'columns') layout = 'two-columns';
    if (!layout) layout = s.bullets ? 'bullets' : s.quote ? 'quote' : s.image ? 'image' : s.value != null ? 'stat' : i === 0 ? 'title' : 'text';
    if (!LAYOUTS.includes(layout)) throw fail('layout', { n, value: layout.slice(0, 30) });
    const narration = str(s.narration ?? s.notes ?? s.speakerNotes ?? s.voiceover ?? s.speech, LIMITS.narration);
    const dur = Number(s.duration);
    const tr = str(s.transition, 10).toLowerCase();
    return {
      layout,
      title: str(s.title, LIMITS.short), subtitle: str(s.subtitle, LIMITS.short), text: str(s.text, LIMITS.text),
      bullets: list(s.bullets, n, 'bullets'),
      quote: str(s.quote, LIMITS.text), author: str(s.author, LIMITS.short),
      image: image(s.image, 'image', n), caption: str(s.caption, LIMITS.short),
      value: str(s.value, 30), label: str(s.label, LIMITS.short),
      left: column(s.left, n, 'left'), right: column(s.right, n, 'right'),
      narration,
      duration: Number.isFinite(dur) && dur > 0 ? Math.min(LIMITS.duration, dur) : 0,
      transition: TRANSITIONS.includes(tr) ? tr : board.transition,
    };
  }
  function parseBoard(input) {
    let o = parseJson(input);
    if (Array.isArray(o)) o = { slides: o };
    if (!o || typeof o !== 'object') throw fail('boardShape');
    if (!Array.isArray(o.slides) || !o.slides.length) throw fail('noSlides');
    if (o.slides.length > LIMITS.slides) throw fail('tooMany', { max: LIMITS.slides });
    const format = FORMATS[str(o.format, 8)] ? str(o.format, 8) : '16:9';
    const tr = str(o.transition, 10).toLowerCase();
    const lang = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(str(o.lang, 20)) ? str(o.lang, 20) : '';
    const board = { title: str(o.title, LIMITS.short), lang, format, transition: TRANSITIONS.includes(tr) ? tr : 'fade', slides: [] };
    board.slides = o.slides.map((s, i) => parseSlide(s, i, board));
    // A corporate design in the same file
    board.design = o.design && typeof o.design === 'object' ? parseDesign(o.design) : null;
    return board;
  }

  /* ---------- Timing ---------- */
  // Seconds a voice needs for a text at speed 1 (about 150 words a minute, pauses at sentence ends)
  function estimate(text, rate = 1) {
    const s = String(text || '').trim();
    if (!s) return 0;
    const words = s.split(/\s+/).length, stops = (s.match(/[.!?;:]+(\s|$)/g) || []).length;
    return (words / 2.5 + stops * 0.35) / Math.max(0.4, rate);
  }
  const TRANSITION_S = 0.7, LEAD_S = 0.5, TAIL_S = 0.8;
  // Length of a slide: the speech (measured, or estimated) plus lead and tail, at least its duration and the builds
  function slideDuration(slide, speechS) {
    const builds = buildEnd(slide);
    const talk = speechS > 0 ? LEAD_S + speechS + TAIL_S : 0;
    return Math.max(slide.duration || 0, talk, builds + 1.5, slide.narration ? 0 : 4);
  }
  // Items that appear one after another (bullets, columns)
  function items(slide) {
    if (slide.layout === 'bullets') return slide.bullets.length;
    if (slide.layout === 'two-columns') return slide.left.bullets.length + slide.right.bullets.length;
    return 0;
  }
  // When item i appears: spread over the first 70 % of the slide (at least 0.4 s, at most 2.5 s apart)
  function itemTime(slide, i, dur) {
    const n = items(slide);
    if (!n) return 0;
    const step = Math.min(2.5, Math.max(0.4, ((dur || 6) * 0.7 - 1) / n));
    return 0.9 + i * step;
  }
  // From here on nothing moves any more (except the slow zoom of images)
  function buildEnd(slide, dur = 0) {
    const n = items(slide);
    return Math.max(1.6, n ? itemTime(slide, n - 1, dur) + 0.6 : 0, slide.layout === 'stat' ? 2.2 : 0);
  }

  /* ---------- Examples ---------- */
  const LOGO = 'PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNDAiIGhlaWdodD0iMjQwIiB2aWV3Qm94PSIwIDAgMTIwIDEyMCI+PHJlY3Qgd2lkdGg9IjEyMCIgaGVpZ2h0PSIxMjAiIHJ4PSIyNiIgZmlsbD0iIzBmNWFhOCIvPjxjaXJjbGUgY3g9IjQ0IiBjeT0iNDgiIHI9IjIwIiBmaWxsPSIjZjJhNTE2Ii8+PHBhdGggZD0iTTU4IDkyIDg2IDM2bDIwIDU2eiIgZmlsbD0iI2ZmZiIvPjwvc3ZnPg==';
  const PICTURE = 'PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMjgwIiBoZWlnaHQ9IjgwMCIgdmlld0JveD0iMCAwIDY0MCA0MDAiPjxyZWN0IHdpZHRoPSI2NDAiIGhlaWdodD0iNDAwIiBmaWxsPSIjZGJlOGY2Ii8+PGNpcmNsZSBjeD0iNTIwIiBjeT0iOTAiIHI9IjQ2IiBmaWxsPSIjZjJhNTE2Ii8+PHBhdGggZD0iTTAgMzAwIDE1MCAxNjBsMTEwIDEwMCA5MC03MCAyOTAgMTYwSDB6IiBmaWxsPSIjMGY1YWE4Ii8+PHBhdGggZD0iTTAgMzQwIDIwMCAyMzBsMTQwIDkwIDEyMC02MCAxODAgODB2NjBIMHoiIGZpbGw9IiMwYjNmNzgiLz48L3N2Zz4=';
  const exampleDesign = () => ({
    name: 'Muster & Co.',
    colors: { primary: '#0f5aa8', secondary: '#f2a516', background: '#ffffff', text: '#1d2430', accent: '#e4572e' },
    font: 'sans',
    logo: 'data:image/svg+xml;base64,' + LOGO,
    logoPosition: 'top-right',
    footer: '© Muster & Co.',
  });
  const EX = {
    de: {
      title: 'Unser neues Team-Portal', lang: 'de',
      slides: [
        ['title', { title: 'Unser neues Team-Portal', subtitle: 'Kurz vorgestellt in zwei Minuten' }, 'Hallo zusammen! In den nächsten zwei Minuten zeige ich euch unser neues Team-Portal.'],
        ['bullets', { title: 'Was ist neu?', bullets: ['Alle Termine an einem Ort', 'Dateien teilen mit einem Tipp', 'Läuft auf Handy und Computer'] },
          'Was ist neu? Erstens: alle Termine an einem Ort. Zweitens: Dateien teilt ihr mit einem einzigen Tipp. Und drittens: das Portal läuft auf dem Handy genauso wie am Computer.'],
        ['stat', { value: '35 %', label: 'weniger E-Mails im Testmonat' }, 'Im Testmonat hat das Pilotteam damit ein gutes Drittel weniger E-Mails geschrieben.'],
        ['image', { title: 'Überall dabei', image: 'data:image/svg+xml;base64,' + PICTURE, caption: 'Auch unterwegs und offline' }, 'Und weil es auch offline funktioniert, habt ihr eure Unterlagen auch unterwegs immer dabei.'],
        ['two-columns', { title: 'Bisher und neu', left: { title: 'Bisher', bullets: ['Drei Programme', 'Lange Mail-Ketten'] }, right: { title: 'Neu', bullets: ['Ein Portal', 'Kommentare direkt am Dokument'] } },
          'Bisher brauchten wir drei Programme und lange Mail-Ketten. Jetzt gibt es ein Portal, und Kommentare stehen direkt am Dokument.'],
        ['quote', { quote: 'Endlich finde ich alles auf Anhieb.', author: 'Anna, Vertrieb' }, 'Oder, wie Anna aus dem Vertrieb sagt: Endlich finde ich alles auf Anhieb.'],
        ['end', { title: 'Danke!', subtitle: 'Fragen gern an das Portal-Team' }, 'Danke fürs Zuhören! Fragen beantwortet gern das Portal-Team.'],
      ],
    },
    en: {
      title: 'Our new team portal', lang: 'en',
      slides: [
        ['title', { title: 'Our new team portal', subtitle: 'Introduced in two minutes' }, 'Hello everyone! In the next two minutes I will show you our new team portal.'],
        ['bullets', { title: 'What is new?', bullets: ['All dates in one place', 'Share files with one tap', 'Works on phone and computer'] },
          'What is new? First: all dates in one place. Second: you share files with a single tap. And third: the portal works on your phone just as well as on your computer.'],
        ['stat', { value: '35 %', label: 'fewer emails in the test month' }, 'In the test month, the pilot team wrote about a third fewer emails.'],
        ['image', { title: 'Always with you', image: 'data:image/svg+xml;base64,' + PICTURE, caption: 'On the go and offline too' }, 'And because it works offline as well, your documents are always with you on the go.'],
        ['two-columns', { title: 'Before and now', left: { title: 'Before', bullets: ['Three programs', 'Long email threads'] }, right: { title: 'Now', bullets: ['One portal', 'Comments right on the document'] } },
          'Before, we needed three programs and long email threads. Now there is one portal, and comments sit right on the document.'],
        ['quote', { quote: 'Finally I find everything right away.', author: 'Anna, Sales' }, 'Or, as Anna from sales puts it: Finally I find everything right away.'],
        ['end', { title: 'Thank you!', subtitle: 'Questions are welcome at the portal team' }, 'Thanks for listening! The portal team is happy to answer your questions.'],
      ],
    },
  };
  function exampleBoard(lang) {
    const e = EX[lang === 'en' ? 'en' : 'de'];
    return { title: e.title, lang: e.lang, format: '16:9', transition: 'fade',
      slides: e.slides.map(([layout, o, narration]) => ({ layout, ...o, narration })) };
  }

  return { LIMITS, LAYOUTS, FORMATS, TRANSITIONS, POSITIONS, FONTS, DEFAULT_DESIGN, TRANSITION_S, LEAD_S, TAIL_S,
    parseJson, parseDesign, parseBoard, estimate, slideDuration, items, itemTime, buildEnd, exampleDesign, exampleBoard };
})();
