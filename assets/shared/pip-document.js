/* Mini window to OPERATE (Document Picture-in-Picture) – window.PipDocument.
   A real part of the page (buttons, text fields) moves into a small window above all other windows and comes back when
   it closes. Only on computers with Chrome or Edge; elsewhere the button stays hidden, so the app has to be complete
   without it. To show progress or a time, also on phones: assets/shared/pip-video.js. Comparison: UI-KONZEPT.md 4e.

     const mini = PipDocument.create({ button, element, home, note, back, width: 340, height: 300, canOpen, onOpen, onClose, onError });
       element   moves into the window with its event listeners (the page's styles are copied, body class "pip")
       home      container around it, hidden while the window is open (optional)
       note      hint in the page while it is open (.notice with a button `back` "Zurück in dieses Fenster")
       canOpen   () => false: the button does nothing right now
       onClose   before the element returns: end what belongs to the window (e.g. its audio context)
       onError   instead of the standard message
     mini.win()  the open window or null – clipboard, microphone and dialogs need the window the user taps in
     mini.isOpen(), mini.close(), mini.supported */
window.PipDocument = (function () {
  'use strict';
  const failText = () => Tools.lang() === 'en' ? 'The mini window could not be opened.' : 'Das Mini-Fenster ließ sich nicht öffnen.';

  function create({ button, element, home, note, back, width = 340, height = 300, canOpen, onOpen, onClose, onError }) {
    const supported = 'documentPictureInPicture' in window;
    const place = document.createComment('mini window');
    let win = null;

    function copyStyles() {
      if (!win) return;
      const d = win.document;
      for (const s of d.head.querySelectorAll('style')) s.remove();
      // Copied as they are now: common.js has already applied light/dark and the view to the rules
      for (const sheet of document.styleSheets) {
        try {
          const st = d.createElement('style');
          st.textContent = [...sheet.cssRules].map(r => r.cssText).join('\n');
          d.head.append(st);
        } catch (_) {}
      }
      for (const a of document.documentElement.attributes) d.documentElement.setAttribute(a.name, a.value);
    }
    function mark(on) {
      if (home) home.hidden = on;
      if (note) note.hidden = !on;
      button.setAttribute('aria-pressed', String(on));
      Tools.diag.log(on ? 'mini window open' : 'mini window closed');
    }
    function close() { if (win) win.close(); }
    async function open() {
      if (win) return close();
      if (canOpen && !canOpen()) return;
      let w;
      try { w = await window.documentPictureInPicture.requestWindow({ width, height }); }
      catch (e) {
        Tools.diag.log('mini window failed', { error: e && e.name });
        if (onError) onError(e); else Tools.failed(failText());
        return;
      }
      win = w;
      w.document.title = document.title;
      w.document.body.className = 'pip';
      copyStyles();
      element.before(place);
      w.document.body.append(element);
      mark(true);
      if (onOpen) onOpen(w);
      w.addEventListener('pagehide', () => {
        if (win !== w) return;
        win = null;
        if (onClose) onClose();
        place.replaceWith(element);
        mark(false);
      });
    }
    if (supported) {
      button.hidden = false;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', open);
      if (back) back.addEventListener('click', close);
      Tools.theme.onChange(copyStyles);
    }
    return { supported, isOpen: () => !!win, win: () => win, close };
  }
  return { create };
})();
