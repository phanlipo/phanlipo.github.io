/* Picker – choosing one of many (from about 20 entries): instead of a long <select>, a button shows the choice and
   opens a sheet with a search, categories as chips and a list in groups. Rule: UI-KONZEPT.md "Große Auswahl",
   look: base.css (.picker-btn, .picker). Songs: song-picker.js.

     <div class="form-field"><span id="songL">Lied</span>
       <button type="button" class="picker-btn" id="song" aria-labelledby="songL song"></button></div>

     const p = Picker.init({
       button,                      // the page's button; the picker fills it (data-value = id of the choice)
       title: () => 'Lied wählen',  // heading of the sheet
       hint: () => 'Titel, …',      // label of the search field
       count: n => '12 Lieder',     // the line above the list
       empty: () => 'Kein …',       // nothing found
       groups: () => [{ id, name }],                      // optional: categories in their order; without entries left out
       items: () => [{ id, group, name, meta, search }],  // meta: small second line, search: more words to find it by
       detail: item => 'UTC+1',     // optional: second line of the button, '' = none (default: name of the category)
       favorites: { list: () => [id], toggle: id => … },  // optional: a star on every entry, category "Favourites"
       value: () => id,             // the current choice (null = none: the button shows title())
       onPick: id => …,
     });
     p.update()   after the choice, the entries or the language changed
     p.open()     opens the sheet

   Entries without a category ("Automatic", "None") stand at the top, before the first category. The sheet exists only
   while it is open, so a page may throw its button away and build it again (init again); the focus then goes to the
   new button with the same id. A button with disabled does not open.

   Favourites (UI-KONZEPT.md: only where people come back to the same few entries): the app keeps the list. An entry
   whose star was just removed stays in the open list, so a slip of the finger is undone with a second tap.

   Search: every word must occur (umlauts and accents do not matter), over all categories. Entries whose name
   matches come first. The keyboard opens by itself only where there is a real one (not on phones).
   A list on the page itself (UI-KONZEPT.md: browsing is the main thing) searches the same way:
     const words = Picker.words(query);  Picker.matches(Picker.norm(text), words)   keep the normalised texts */
(function (root) {
  'use strict';
  const T = root.Tools;
  const norm = s => String(s).toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[’‘']/g, '');
  const words = query => norm(query).split(/\s+/).filter(Boolean);
  const matches = (text, ws) => ws.every(w => text.includes(w));
  const TEXT = { de: { all: 'Alle', close: 'Schließen', cats: 'Kategorie', fav: 'Favoriten', star: 'Favorit: {name}' }, en: { all: 'All', close: 'Close', cats: 'Category', fav: 'Favourites', star: 'Favourite: {name}' } };
  const x = k => (TEXT[T.lang()] || TEXT.de)[k];
  const FAV = '*favorites';   // category of the starred entries
  let count = 0;

  function init(opt) {
    const btn = opt.button, n = ++count;
    let cat = 'all', dlg = null, entries = [], favs = new Set();
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const part = s => dlg.querySelector(s);
    const groups = () => opt.groups ? opt.groups() : [];

    function build() {
      dlg = el('dialog', 'dialog picker');
      dlg.id = `picker${n}`;
      dlg.setAttribute('aria-labelledby', `picker${n}H`);
      dlg.innerHTML = `<div class="dialog-head"><h2 id="picker${n}H"></h2><button type="button" class="head-btn" data-close>${T.icon('x')}</button></div>` +
        `<div class="picker-tools"><div class="form-field"><label for="picker${n}Q"></label><input type="search" id="picker${n}Q" autocomplete="off" enterkeyhint="search" maxlength="80"></div>` +
        '<div class="chips" role="group"></div></div>' +
        '<div class="dialog-body"><p class="picker-count muted" role="status"></p><div class="picker-list"></div></div>';
      document.body.append(dlg);
      dlg.addEventListener('close', e => { e.target.remove(); if (dlg === e.target) dlg = null; });
      part('input').addEventListener('input', () => { renderList(); part('.dialog-body').scrollTop = 0; });
      // Enter takes the only hit; otherwise it just closes the keyboard of a phone
      part('input').addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const hits = dlg.querySelectorAll('[data-pick]');
        if (hits.length === 1) hits[0].click(); else part('input').blur();
      });
      part('.chips').addEventListener('click', e => {
        const b = e.target.closest('[data-cat]');
        if (!b) return;
        cat = b.dataset.cat;
        for (const c of part('.chips').children) c.setAttribute('aria-pressed', String(c === b));
        renderList();
        part('.dialog-body').scrollTop = 0;
      });
      part('.picker-list').addEventListener('click', e => {
        const star = e.target.closest('[data-fav]');
        if (star) {
          opt.favorites.toggle(star.dataset.fav);
          loadFavs();
          star.setAttribute('aria-pressed', String(favs.has(star.dataset.fav)));
          renderChips();
          return;
        }
        const b = e.target.closest('[data-pick]');
        if (!b) return;
        const id = b.dataset.pick;
        dlg.close();
        opt.onPick(id);
        // The page built its fields again: on to the new button
        if (!btn.isConnected && btn.id && document.activeElement === document.body) document.getElementById(btn.id)?.focus();
      });
    }

    function loadFavs() { favs = new Set(opt.favorites ? opt.favorites.list() : []); }

    function load() {
      loadFavs();
      entries = opt.items().map(i => ({ ...i, inName: norm(i.name), all: norm([i.name, i.meta, i.search].filter(Boolean).join(' ')) }));
    }

    function renderFrame() {
      part('h2').textContent = opt.title();
      for (const a of ['aria-label', 'title']) part('[data-close]').setAttribute(a, x('close'));
      part('label').textContent = opt.hint();
      part('.chips').setAttribute('aria-label', x('cats'));
      renderChips();
    }

    function renderChips() {
      const chips = part('.chips');
      const used = groups().filter(g => entries.some(i => i.group === g.id));
      // The open category stays when its last star goes
      if (opt.favorites && (cat === FAV || entries.some(i => favs.has(i.id)))) used.unshift({ id: FAV, name: x('fav'), icon: 'star' });
      if (!used.some(g => g.id === cat)) cat = 'all';
      chips.hidden = !used.length;
      chips.replaceChildren(...[{ id: 'all', name: x('all') }, ...used].map(g => {
        const b = el('button');
        if (g.icon) b.innerHTML = T.icon(g.icon);
        b.append(el('span', '', g.name));
        b.type = 'button'; b.dataset.cat = g.id; b.setAttribute('aria-pressed', String(g.id === cat));
        return b;
      }));
    }

    function renderList() {
      const ws = words(part('input').value), cur = opt.value(), gs = groups();
      const hits = entries.filter(i => (cat === 'all' || (cat === FAV ? favs.has(i.id) : i.group === cat)) && matches(i.all, ws));
      const row = i => {
        const li = el('li'), b = el('button', 'open');
        b.type = 'button'; b.dataset.pick = i.id;
        b.append(el('span', 'name', i.name));
        if (i.meta) b.append(el('span', 'meta', i.meta));
        li.append(b);
        if (i.id === cur) { b.setAttribute('aria-current', 'true'); li.insertAdjacentHTML('beforeend', T.icon('check')); }
        if (opt.favorites) {
          const star = el('button', 'btn icon fav'), name = x('star').replace('{name}', () => i.name);
          star.type = 'button'; star.dataset.fav = i.id; star.innerHTML = T.icon('star');
          star.setAttribute('aria-pressed', String(favs.has(i.id)));
          star.setAttribute('aria-label', name); star.title = name;
          li.append(star);
        }
        return li;
      };
      const list = rows => { const ul = el('ul', 'list-rows wrap'); ul.append(...rows.map(row)); return ul; };
      const out = [];
      if (ws.length) {
        // Searching: one list, hits in the name first
        const inName = i => matches(i.inName, ws);
        if (hits.length) out.push(list([...hits.filter(inName), ...hits.filter(i => !inName(i))]));
      } else {
        const top = hits.filter(i => !gs.some(g => g.id === i.group));
        if (top.length) out.push(list(top));
        for (const g of gs) {
          const rows = hits.filter(i => i.group === g.id);
          if (!rows.length) continue;
          if (cat === 'all') out.push(el('h3', '', g.name));
          out.push(list(rows));
        }
      }
      part('.picker-list').replaceChildren(...out);
      part('.picker-count').textContent = hits.length ? opt.count(hits.length) : opt.empty();
    }

    function open() {
      if (btn.disabled || (dlg && dlg.open)) return;
      build();
      cat = 'all';
      load(); renderFrame(); renderList();
      dlg.showModal();
      if (root.matchMedia('(hover: hover) and (pointer: fine)').matches) part('input').focus();
      const cur = part('[aria-current]');
      if (cur) cur.scrollIntoView({ block: 'center' });
      part('.chips').scrollLeft = 0;
    }

    function update() {
      const val = opt.value(), cur = opt.items().find(i => i.id === val);
      btn.dataset.value = cur ? cur.id : '';
      const face = el('span', 'picker-value');
      face.append(el('span', 'name', cur ? cur.name : opt.title()));
      if (cur) {
        const second = opt.detail ? opt.detail(cur) : (groups().find(g => g.id === cur.group) || {}).name;
        if (second) face.append(el('span', 'meta', second));
      }
      btn.replaceChildren(face);
      btn.insertAdjacentHTML('beforeend', T.icon('chevron-down'));
      if (dlg && dlg.open) { load(); renderFrame(); renderList(); }
    }

    btn.setAttribute('aria-haspopup', 'dialog');
    btn.addEventListener('click', open);
    update();
    return { update, open };
  }
  root.Picker = { init, norm, words, matches };
})(window);
