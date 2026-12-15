/* Buttons on a map (no library) – window.MapControls. The markup stays in the app (texts with data-i18n);
   this gives them the same behaviour everywhere. Styles: .map-ctl, .map-pop, .map-attr in assets/base.css.

   <div class="map-ctl">                         buttons in the upper right corner of the map
     <button class="btn icon" id="btnZoomIn">…zoom-in…</button> <button … id="btnZoomOut">…zoom-out…</button>
     <button class="btn icon" id="btnLayers" aria-haspopup="true" aria-expanded="false" aria-controls="layerPop">…stack-2…</button>
   </div>
   <div class="menu-list map-pop" id="layerPop" role="group" aria-label="…" hidden>   small menu next to its button
     <button type="button" aria-pressed="true">…icon…<span>Layer</span></button> …
   </div>

   MapControls.zoom(view, btnIn, btnOut)               zoom in/out by one level (view: MapView.View)
   const pop = MapControls.popup(btn, popEl, { wrap, keepOpen })
     opens next to the button (within wrap), focus on the chosen entry; Escape closes and returns to the button;
     a tap outside closes – on the map that tap only closes (no point, no pan). keepOpen: switches (several layers
     at once) leave it open, choices (one of several) close it. Only one popup is open at a time.
     pop.open() / pop.close(focus) / pop.isOpen()
   MapControls.pressed(el, on)                          aria-pressed as a string */
window.MapControls = (function () {
  'use strict';
  const pops = [];

  function zoom(view, btnIn, btnOut) {
    if (btnIn) btnIn.addEventListener('click', () => view.zoom(1));
    if (btnOut) btnOut.addEventListener('click', () => view.zoom(-1));
  }
  function closeAll(except) { for (const p of pops) if (p !== except) p.close(false); }

  function popup(btn, el, { wrap = el.parentElement, keepOpen = false } = {}) {
    const api = {
      isOpen: () => !el.hidden,
      open() {
        closeAll(api);
        el.hidden = false; btn.setAttribute('aria-expanded', 'true');
        const top = btn.offsetParent === wrap ? btn.offsetTop : btn.parentElement.offsetTop + btn.offsetTop;
        el.style.insetBlockStart = Math.max(8, Math.min(top, wrap.clientHeight - el.offsetHeight - 8)) + 'px';
        (el.querySelector('[aria-pressed="true"]') || el.querySelector('button')).focus();
      },
      close(focus) {
        if (el.hidden) return;
        el.hidden = true; btn.setAttribute('aria-expanded', 'false');
        if (focus) btn.focus();
      },
    };
    btn.addEventListener('click', () => (el.hidden ? api.open() : api.close(false)));
    el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); api.close(true); } });
    if (!keepOpen) el.addEventListener('click', e => { if (e.target.closest('button')) api.close(true); });
    // a tap outside closes; on the map (inside wrap) it does nothing else
    document.addEventListener('pointerdown', e => {
      if (el.hidden || el.contains(e.target) || btn.contains(e.target)) return;
      api.close(false);
      if (e.target.tagName === 'CANVAS' && wrap.contains(e.target)) e.stopPropagation();
    }, true);
    pops.push(api);
    return api;
  }
  const pressed = (el, on) => el.setAttribute('aria-pressed', String(!!on));

  return { zoom, popup, pressed, closeAll };
})();
