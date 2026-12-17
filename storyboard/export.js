/* Storyboard – PDF and video from the slides (window.SBExport). Draws with SBRender, so files look like the preview.

   SBExport.timeline(board, parts, rate) → [{ dur, parts: [{ text, start, end, samples?, sampleRate? }] }]
     parts[i] = the speaker text of slide i as [{ text, pause, samples?, sampleRate? }] (Speech.splitText, with the
     audio of an AI voice if there is one); without audio the length is estimated (SB.estimate at speed rate).
   SBExport.pdf({ board, design, images, notes, onProgress, cancelled }) → File (pdf-lib)
     notes = A4 handout with the speaker text under each slide, else one page per slide in its format.
   SBExport.video({ board, design, images, timeline, short, captions, onProgress, cancelled }) → File
     MP4 (H.264/VP9/AV1/HEVC, AAC or Opus) with Mediabunny, WebM if the browser cannot encode MP4. Sound only if
     the timeline carries samples. Frames where nothing moves are written once with a longer duration.
   Errors: Error with .code 'cancelled' | 'noCodec' | 'pdfLib'. */
'use strict';
window.SBExport = (() => {
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const stop = cancelled => { if (cancelled && cancelled()) throw Object.assign(new Error('cancelled'), { code: 'cancelled' }); };
  const tick = () => new Promise(r => setTimeout(r, 0));

  function timeline(board, parts, rate = 1) {
    return board.slides.map((slide, i) => {
      let at = SB.LEAD_S;
      const ps = (parts[i] || []).map(p => {
        const len = p.samples ? p.samples.length / p.sampleRate : SB.estimate(p.text, rate);
        const q = { text: p.text, start: at, end: at + len + (p.pause || 0), samples: p.samples, sampleRate: p.sampleRate };
        at = q.end;
        return q;
      });
      const speech = ps.length ? ps[ps.length - 1].end - (parts[i][parts[i].length - 1].pause || 0) - SB.LEAD_S : 0;
      // whole video frames (30 fps): no frame shorter than the others
      return { dur: Math.ceil(SB.slideDuration(slide, speech) * 30 - 1e-6) / 30, parts: ps };
    });
  }

  /* ---------- PDF ---------- */
  let libP = null;
  function pdfLib() {
    if (window.PDFLib) return Promise.resolve(window.PDFLib);
    return libP || (libP = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '../assets/vendor/pdf-lib/pdf-lib.min.js';
      s.onload = () => (window.PDFLib ? resolve(window.PDFLib) : reject(Object.assign(new Error('PDFLib missing'), { code: 'pdfLib' })));
      s.onerror = () => { libP = null; s.remove(); reject(Object.assign(new Error('pdf-lib could not be loaded'), { code: 'pdfLib' })); };
      document.head.append(s);
    }));
  }
  async function slideJpeg(o, i, short) {
    const { w, h } = SBRender.size(o.board.format, short);
    const c = canvas(w, h);
    SBRender.frame(c.getContext('2d'), { W: w, H: h, board: o.board, design: o.design, images: o.images, index: i, t: 0, dur: 1, still: true });
    const blob = await Tools.canvasBlob(c, 'image/jpeg', 0.9);
    c.width = 0;
    return new Uint8Array(await blob.arrayBuffer());
  }
  // Standard fonts know only WinAnsi characters: everything else becomes "?"
  function cleanText(font, s) {
    const ok = new Set(font.getCharacterSet());
    return [...String(s).replace(/[\u2028\u2029\t]/g, ' ')].map(ch => (ch === '\n' || ok.has(ch.codePointAt(0)) ? ch : '?')).join('');
  }
  function wrapPdf(font, size, text, maxW) {
    const out = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const next = line ? line + ' ' + word : word;
        if (line && font.widthOfTextAtSize(next, size) > maxW) { out.push(line); line = word; } else line = next;
      }
      out.push(line);
    }
    return out;
  }
  async function pdf(o) {
    const lib = await pdfLib();
    const doc = await lib.PDFDocument.create();
    doc.setTitle(o.board.title || 'Storyboard'); doc.setCreator('phanlipo.github.io'); doc.setProducer('pdf-lib');
    const n = o.board.slides.length;
    const { w, h } = SBRender.size(o.board.format, 1080);
    if (!o.notes) {
      // one page per slide: the long side as wide as A4 is long
      const k = 841.89 / Math.max(w, h), pw = w * k, ph = h * k;
      for (let i = 0; i < n; i++) {
        stop(o.cancelled);
        const img = await doc.embedJpg(await slideJpeg(o, i, 1080));
        doc.addPage([pw, ph]).drawImage(img, { x: 0, y: 0, width: pw, height: ph });
        o.onProgress && o.onProgress((i + 1) / n);
        await tick();
      }
    } else {
      const font = await doc.embedFont(lib.StandardFonts.Helvetica), bold = await doc.embedFont(lib.StandardFonts.HelveticaBold);
      const PW = 595.28, PH = 841.89, M = 48, maxW = PW - 2 * M, size = 12, lh = 17;
      const grey = lib.rgb(0.35, 0.38, 0.43), ink = lib.rgb(0.1, 0.12, 0.16);
      for (let i = 0; i < n; i++) {
        stop(o.cancelled);
        const slide = o.board.slides[i];
        const img = await doc.embedJpg(await slideJpeg(o, i, 720));
        // portrait slides take at most half the page height
        let iw = maxW, ih = maxW * h / w;
        if (ih > PH * 0.5) { ih = PH * 0.5; iw = ih * w / h; }
        let page = doc.addPage([PW, PH]);
        page.drawImage(img, { x: M + (maxW - iw) / 2, y: PH - M - ih, width: iw, height: ih });
        page.drawRectangle({ x: M + (maxW - iw) / 2, y: PH - M - ih, width: iw, height: ih, borderColor: lib.rgb(0.8, 0.82, 0.86), borderWidth: 0.6 });
        let y = PH - M - ih - 28;
        const label = cleanText(bold, `${o.labels.slide} ${i + 1} / ${n}` + (slide.title ? ' \u2013 ' + slide.title : ''));
        for (const l of wrapPdf(bold, 11, label, maxW)) { page.drawText(l, { x: M, y, size: 11, font: bold, color: grey }); y -= 16; }
        y -= 6;
        const text = slide.narration ? cleanText(font, slide.narration) : '';
        for (const l of wrapPdf(font, size, text || o.labels.none, maxW)) {
          if (y < M) { page = doc.addPage([PW, PH]); y = PH - M; }
          page.drawText(l, { x: M, y, size, font, color: text ? ink : grey });
          y -= lh;
        }
        o.onProgress && o.onProgress((i + 1) / n);
        await tick();
      }
    }
    const bytes = await doc.save({ useObjectStreams: false });
    return new File([bytes], o.name + '.pdf', { type: 'application/pdf' });
  }

  /* ---------- Video ---------- */
  const loadMB = () => import('../assets/vendor/mediabunny/mediabunny.min.mjs');
  const RATE = 48000;
  // First container + codecs this browser can encode: MP4 (H.264 …), else WebM
  async function formats(MB, W, H, sound) {
    if (!('VideoEncoder' in window)) return null;
    for (const [Fmt, ext, mime, vc, ac] of [[MB.Mp4OutputFormat, 'mp4', 'video/mp4', ['avc', 'vp9', 'av1', 'hevc'], ['aac', 'opus']],
      [MB.WebMOutputFormat, 'webm', 'video/webm', ['vp9', 'vp8', 'av1'], ['opus', 'vorbis']]]) {
      const video = await MB.getFirstEncodableVideoCodec(vc, { width: W, height: H }).catch(() => null);
      if (!video) continue;
      const audio = sound ? await MB.getFirstEncodableAudioCodec(ac, { numberOfChannels: 1, sampleRate: RATE }).catch(() => null) : null;
      if (sound && !audio && ext === 'mp4') continue;   // try WebM with sound before giving up the sound
      return { format: new Fmt(ext === 'mp4' ? { fastStart: 'in-memory' } : {}), ext, mime, video, audio };
    }
    // a container without sound is better than nothing
    return sound ? formats(MB, W, H, false) : null;
  }
  async function canVideo() {
    try { const MB = await loadMB(); return !!(await formats(MB, 1280, 720, false)); } catch (_) { return false; }
  }
  // All speech of the video on one track at 48 kHz (the browser resamples the voices' 22–44 kHz)
  async function soundTrack(tl, total) {
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new Ctx(1, Math.max(1, Math.ceil(total * RATE)), RATE);
    let at = 0;
    for (const s of tl) {
      for (const p of s.parts) {
        if (!p.samples || !p.samples.length) continue;
        const b = ctx.createBuffer(1, p.samples.length, p.sampleRate);
        b.copyToChannel(p.samples, 0);
        const src = ctx.createBufferSource();
        src.buffer = b; src.connect(ctx.destination); src.start(at + p.start);
      }
      at += s.dur;
    }
    return ctx.startRendering();
  }
  async function video(o) {
    const { board, timeline: tl } = o;
    const { w: W, h: H } = SBRender.size(board.format, o.short || 720);
    const sound = tl.some(s => s.parts.some(p => p.samples));
    const MB = await loadMB();
    const pick = await formats(MB, W, H, sound);
    if (!pick) throw Object.assign(new Error('no codec'), { code: 'noCodec' });
    const fps = 30, total = tl.reduce((a, s) => a + s.dur, 0);
    Tools.diag.log('video', { codec: pick.video, audio: pick.audio || null, ext: pick.ext, w: W, h: H, seconds: Math.round(total) });
    const output = new MB.Output({ format: pick.format, target: new MB.BufferTarget() });
    const c = canvas(W, H), ctx = c.getContext('2d');
    const src = new MB.CanvasSource(c, { codec: pick.video, bitrate: MB.QUALITY_HIGH, keyFrameInterval: 2 });
    output.addVideoTrack(src, { frameRate: fps });
    let audioSrc = null;
    if (pick.audio) { audioSrc = new MB.AudioBufferSource({ codec: pick.audio, bitrate: MB.QUALITY_MEDIUM }); output.addAudioTrack(audioSrc); }
    await output.start();
    try {
      if (audioSrc) { await audioSrc.add(await soundTrack(tl, total)); audioSrc.close(); }
      // Counted in whole frames: frames shorter than 1/fps can stall the encoder
      let f0 = 0, frames = 0;
      for (let i = 0; i < board.slides.length; i++) {
        const slide = board.slides[i], D = tl[i].dur, F = Math.max(1, Math.round(D * fps)), parts = tl[i].parts;
        const moving = i > 0 && slide.transition !== 'none' ? SB.TRANSITION_S : 0;
        const settle = slide.layout === 'image' ? D : Math.max(moving, SB.buildEnd(slide, D));
        const marks = o.captions ? parts.flatMap(p => [p.start, p.end]) : [];
        for (let k = 0; k < F;) {
          const t = k / fps;
          let n = 1;
          // nothing moves until the next subtitle changes or the slide ends: one frame for all of it
          if (t >= settle) n = Math.max(1, Math.floor((Math.min(D, ...marks.filter(x => x > t + 1e-6)) - t) * fps + 1e-6));
          n = Math.min(n, F - k);
          const part = o.captions ? parts.find(p => t >= p.start && t < p.end) : null;
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          SBRender.frame(ctx, { W, H, board, design: o.design, images: o.images, index: i, t, dur: D, prevDur: i ? tl[i - 1].dur : 0, caption: part ? part.text : '' });
          await src.add((f0 + k) / fps, n / fps);
          k += n; frames++;
          if (frames % 8 === 0) { stop(o.cancelled); o.onProgress && o.onProgress(Math.min(1, (f0 + k) / fps / total)); await tick(); }
        }
        f0 += F;
      }
      src.close();
      await output.finalize();
      Tools.diag.log('video built', { frames, bytes: output.target.buffer.byteLength });
      return new File([output.target.buffer], o.name + '.' + pick.ext, { type: pick.mime });
    } catch (e) {
      try { await output.cancel(); } catch (_) {}
      throw e;
    } finally { c.width = 0; }
  }

  return { timeline, pdf, video, canVideo };
})();
