/* Mini window that SHOWS something (picture in picture of a video) – window.PipVideo.
   A canvas is drawn, its stream feeds a silent video, and the video goes into the browser's picture-in-picture window.
   Works on Android and computers (Chrome, Edge) and where Safari offers it. While it is open, Android usually keeps the
   app running although another app is in front. It cannot be operated (picture only): real buttons and fields need
   assets/shared/pip-document.js, which only exists on computers. Comparison: UI-KONZEPT.md 4e.

   Progress of long work (loading an AI model, computing, export) – all an app has to do:
     <button type="button" class="btn block" id="btnPip" hidden aria-pressed="false">…icon picture-in-picture… Mini-Fenster</button>
     const pip = PipVideo.progress({ button, color });   color of the bar: the app's light accent (the window is always dark)
     pip.start(() => t('loading'))          when the work begins, directly in the tap that starts it: shows the button
     pip.show(() => t('loading'), 40)       next state in percent; without a number the running time shows that it is
                                            working (it ticks by itself, also while no messages come)
     pip.end(() => t('done'), 100)          finished or failed: the window keeps this state until it is closed
     pip.isOpen()                           the app counts as in front, e.g. go on at once instead of waiting
   Labels as functions follow a language switch.

   Own picture (example "timer"):
     const pip = PipVideo.create({ button, draw(ctx, W, H) { … }, onChange(open) { … }, onPause() { … } });
     pip.prepare()   once before the button is used; pip.redraw() on every change; pip.toggle(), pip.isOpen()
     onPause: Safari's pause button in the window (Chrome: Media Session actions of the app)
   Both: supported (false → the button stays hidden) and info() for Tools.diag.info. */
window.PipVideo = (function () {
  'use strict';
  const W = 480, H = 270;
  const failText = () => Tools.lang() === 'en' ? 'The mini window could not be opened.' : 'Das Mini-Fenster ließ sich nicht öffnen.';

  function create({ button, draw, onChange, onPause }) {
    const video = document.createElement('video'), canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const std = () => !!(document.pictureInPictureEnabled && 'requestPictureInPicture' in video);
    const webkit = () => typeof video.webkitSetPresentationMode === 'function' && typeof video.webkitSupportsPresentationMode === 'function' && video.webkitSupportsPresentationMode('picture-in-picture');
    const supported = !!ctx && 'captureStream' in canvas && (std() || webkit());
    const isOpen = () => document.pictureInPictureElement === video || video.webkitPresentationMode === 'picture-in-picture';
    const play = () => video.play().catch(e => Tools.diag.log('video play failed', { error: e && e.name }));
    let active = false;    // prepared: the stream should be running

    function redraw() { if (supported) draw(ctx, W, H); }
    function prepare() {
      if (!supported) return;
      if (!video.srcObject) {
        try { video.srcObject = canvas.captureStream(); } catch (e) { Tools.diag.log('capture failed', { error: e && e.name }); return; }
      }
      active = true;
      redraw();
      if (video.paused) play();
    }
    /** No longer needed (stops the stream unless the window is open); prepare() starts it again */
    function rest() { active = false; if (!isOpen()) video.pause(); }
    async function toggle() {
      try {
        if (isOpen()) {
          if (document.pictureInPictureElement) await document.exitPictureInPicture(); else video.webkitSetPresentationMode('inline');
          return;
        }
        prepare();
        if (std()) await video.requestPictureInPicture(); else video.webkitSetPresentationMode('picture-in-picture');
      } catch (e) { Tools.diag.log('pip failed', { error: e && e.name }); Tools.failed(failText()); }
    }
    function changed() {
      const on = isOpen();
      button.setAttribute('aria-pressed', String(on));
      Tools.diag.log(on ? 'pip on' : 'pip off');
      if (on && video.paused) play();
      if (!on && !active) video.pause();
      if (onChange) onChange(on);
    }
    if (supported) {
      // The page shows the state itself, the video only feeds the window (hidden videos would not play)
      video.muted = true; video.playsInline = true; video.tabIndex = -1;
      video.setAttribute('playsinline', ''); video.setAttribute('aria-hidden', 'true');
      Object.assign(video.style, { position: 'fixed', insetBlockEnd: '0', insetInlineStart: '0', width: '2px', height: '2px', opacity: '0', pointerEvents: 'none' });
      document.body.append(video);
      button.addEventListener('click', toggle);
      for (const ev of ['enterpictureinpicture', 'leavepictureinpicture', 'webkitpresentationmodechanged']) video.addEventListener(ev, changed);
      // Safari's window pauses the video itself: tell the app, then keep drawing
      video.addEventListener('pause', () => { if (!isOpen()) return; if (onPause) onPause(); play(); });
      // Browsers pause silent videos in the background; back in front the window must be ready again
      document.addEventListener('visibilitychange', () => { if (!document.hidden && active && video.paused) play(); });
    }
    return { supported, isOpen, prepare, redraw, rest, toggle,
      info: () => ({ supported, standard: std(), webkit: webkit(), open: isOpen(), videoReady: video.readyState }) };
  }

  const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function progress({ button, color = '#e4e4e7', onChange }) {
    let label = '', percent = null, started = 0, running = false, timer = 0;
    const pip = create({
      button,
      draw(ctx) {
        ctx.fillStyle = '#18181b'; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#d4d4d8'; ctx.font = '600 34px system-ui, sans-serif';
        ctx.fillText(typeof label === 'function' ? label() : label, W / 2, 56, W - 32);
        ctx.fillStyle = '#ffffff'; ctx.font = '800 96px system-ui, sans-serif';
        ctx.fillText(percent === null ? mmss(Date.now() - started) : percent + ' %', W / 2, H / 2 + 10, W - 32);
        if (percent === null) return;
        ctx.fillStyle = '#3f3f46'; ctx.fillRect(24, H - 44, W - 48, 14);
        ctx.fillStyle = color; ctx.fillRect(24, H - 44, (W - 48) * percent / 100, 14);
      },
      onChange(on) { button.hidden = !(running || on); if (onChange) onChange(on); },
    });
    function set(l, p) {
      label = l;
      percent = typeof p === 'number' && isFinite(p) ? Math.min(100, Math.max(0, Math.floor(p))) : null;
      pip.redraw();
    }
    return {
      supported: pip.supported, isOpen: pip.isOpen, info: pip.info,
      start(l) {
        running = true; started = Date.now();
        clearInterval(timer);
        if (!pip.supported) return;
        set(l);
        timer = setInterval(pip.redraw, 1000);
        pip.prepare();
        button.hidden = false;
      },
      show(l, p) { if (running) set(l, p); },
      end(l, p) {
        if (!running) return;
        running = false;
        clearInterval(timer);
        // Without a number the last percentage stays, never a time that looks as if it were still running
        set(l, p ?? percent ?? 0);
        pip.rest();
        button.hidden = !pip.isOpen();
      },
    };
  }
  return { create, progress };
})();
