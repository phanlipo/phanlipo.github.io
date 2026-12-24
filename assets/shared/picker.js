/* Picker – choosing one of many (from about 20 entries): instead of a long <select>, a button shows the choice and
   opens a sheet with a search, categories as chips and a list in groups. Rule: UI-KONZEPT.md "Große Auswahl",
   look: base.css (.picker-btn, .picker). Used by songbook, karaoke and piano (SongPicker below: their songs).

     <div class="form-field"><span id="songL">Lied</span>
       <button type="button" class="picker-btn" id="song" aria-labelledby="songL song"></button></div>

     const p = Picker.init({
       button,                      // the page's button; the picker fills it (data-value = id of the choice)
       title: () => 'Lied wählen',  // heading of the sheet
       hint: () => 'Titel, …',      // label of the search field
       count: n => '12 Lieder',     // the line above the list
       empty: () => 'Kein …',       // nothing found
       groups: () => [{ id, name }],                      // categories in their order; without entries left out
       items: () => [{ id, group, name, meta, search }],  // meta: small second line, search: more words to find it by
       value: () => id,             // the current choice (null = none: the button shows title())
       onPick: id => …,
     });
     p.update()   after the choice, the entries or the language changed
     p.open()     opens the sheet

   Search: every word must occur (umlauts and accents do not matter), over all categories. Entries whose name
   matches come first. The keyboard opens by itself only where there is a real one (not on phones). */
(function (root) {
  'use strict';
  const T = root.Tools;
  const norm = s => String(s).toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[’‘']/g, '');
  const TEXT = { de: { all: 'Alle', close: 'Schließen', cats: 'Kategorie' }, en: { all: 'All', close: 'Close', cats: 'Category' } };
  const x = k => (TEXT[T.lang()] || TEXT.de)[k];
  let count = 0;

  function init(opt) {
    const btn = opt.button, n = ++count;
    let cat = 'all', dlg = null, entries = [];
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const part = s => dlg.querySelector(s);

    function build() {
      dlg = el('dialog', 'dialog picker');
      dlg.id = `picker${n}`;
      dlg.setAttribute('aria-labelledby', `picker${n}H`);
      dlg.innerHTML = `<div class="dialog-head"><h2 id="picker${n}H"></h2><button type="button" class="head-btn" data-close>${T.icon('x')}</button></div>` +
        `<div class="picker-tools"><div class="form-field"><label for="picker${n}Q"></label><input type="search" id="picker${n}Q" autocomplete="off" enterkeyhint="search" maxlength="80"></div>` +
        '<div class="chips" role="group"></div></div>' +
        '<div class="dialog-body"><p class="picker-count muted" role="status"></p><div class="picker-list"></div></div>';
      document.body.append(dlg);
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
        const b = e.target.closest('[data-pick]');
        if (!b) return;
        dlg.close();
        opt.onPick(b.dataset.pick);
      });
    }

    function load() {
      entries = opt.items().map(i => ({ ...i, inName: norm(i.name), all: norm([i.name, i.meta, i.search].filter(Boolean).join(' ')) }));
    }

    function renderFrame() {
      part('h2').textContent = opt.title();
      for (const a of ['aria-label', 'title']) part('[data-close]').setAttribute(a, x('close'));
      part('label').textContent = opt.hint();
      const chips = part('.chips');
      chips.setAttribute('aria-label', x('cats'));
      const used = opt.groups().filter(g => entries.some(i => i.group === g.id));
      if (!used.some(g => g.id === cat)) cat = 'all';
      chips.replaceChildren(...[{ id: 'all', name: x('all') }, ...used].map(g => {
        const b = el('button', '', g.name);
        b.type = 'button'; b.dataset.cat = g.id; b.setAttribute('aria-pressed', String(g.id === cat));
        return b;
      }));
    }

    function renderList() {
      const words = norm(part('input').value).split(/\s+/).filter(Boolean), cur = opt.value();
      const hits = entries.filter(i => (cat === 'all' || i.group === cat) && words.every(w => i.all.includes(w)));
      const row = i => {
        const li = el('li'), b = el('button', 'open');
        b.type = 'button'; b.dataset.pick = i.id;
        b.append(el('span', 'name', i.name));
        if (i.meta) b.append(el('span', 'meta', i.meta));
        li.append(b);
        if (i.id === cur) { b.setAttribute('aria-current', 'true'); li.insertAdjacentHTML('beforeend', T.icon('check')); }
        return li;
      };
      const list = rows => { const ul = el('ul', 'list-rows wrap'); ul.append(...rows.map(row)); return ul; };
      const out = [];
      if (words.length) {
        // Searching: one list, hits in the name first
        const inName = i => words.every(w => i.inName.includes(w));
        if (hits.length) out.push(list([...hits.filter(inName), ...hits.filter(i => !inName(i))]));
      } else for (const g of opt.groups()) {
        const rows = hits.filter(i => i.group === g.id);
        if (!rows.length) continue;
        if (cat === 'all') out.push(el('h3', '', g.name));
        out.push(list(rows));
      }
      part('.picker-list').replaceChildren(...out);
      part('.picker-count').textContent = hits.length ? opt.count(hits.length) : opt.empty();
    }

    function open() {
      if (!dlg) build();
      if (dlg.open) return;
      cat = 'all'; part('input').value = '';
      load(); renderFrame(); renderList();
      dlg.showModal();
      if (root.matchMedia('(hover: hover) and (pointer: fine)').matches) part('input').focus();
      const cur = part('[aria-current]');
      if (cur) cur.scrollIntoView({ block: 'center' });
      part('.chips').scrollLeft = 0;
    }

    function update() {
      load();
      const cur = entries.find(i => i.id === opt.value());
      btn.dataset.value = cur ? cur.id : '';
      const words = el('span', 'picker-value');
      words.append(el('span', 'name', cur ? cur.name : opt.title()));
      if (cur) {
        const g = opt.groups().find(k => k.id === cur.group);
        if (g) words.append(el('span', 'meta', g.name));
      }
      btn.replaceChildren(words);
      btn.insertAdjacentHTML('beforeend', T.icon('chevron-down'));
      if (dlg && dlg.open) { renderFrame(); renderList(); }
    }

    btn.setAttribute('aria-haspopup', 'dialog');
    btn.addEventListener('click', open);
    update();
    return { update, open };
  }
  root.Picker = { init };

  /* The songs of the songbook (songs.js, load it first) – the same in every app:
       SongPicker.init({ button, value, onPick, songs: () => […], groups: () => […] })   songs and groups are optional
     Found by title (both languages), country, authors, category, "EG 46" and the words of the lyrics. */
  const SONG = {
    de: { title: 'Lied wählen', hint: 'Suchen (Titel, Land, Komponist, Liedtext)', one: '1 Lied', many: '{n} Lieder', empty: 'Kein Lied gefunden.', trad: 'Volksweise', folk: 'Volkslied' },
    en: { title: 'Choose a song', hint: 'Search (title, country, composer, lyrics)', one: '1 song', many: '{n} songs', empty: 'No song found.', trad: 'traditional', folk: 'Folk song' }
  };
  const s = k => (SONG[T.lang()] || SONG.de)[k];
  const lyrics = song => song.lyrics.join(' ').replace(/(^|[\s-])[_*](?=[\s-]|$)/g, '$1').replace(/-+(?=\s|$)/g, '').replace(/-/g, '').replace(/‿/g, ' ').replace(/\s+/g, ' ');
  function songMeta(song) {
    const c = song.credits || {}, L = T.lang(), out = [];
    if (song.country) out.push(song.country[L] || song.country.de);
    if (song.eg) out.push('EG ' + song.eg);
    if (c.melody === 'trad' && (!c.text || c.text === 'trad')) out.push(s('folk'));
    else {
      const who = [c.melody, c.text].filter(Boolean).map(a => a === 'trad' ? s('trad') : a.replace(/\s*\([^)]*\)$/, ''));
      out.push(...new Set(who));
    }
    return out.join(' · ');
  }
  root.SongPicker = {
    init(opt) {
      const Songs = root.Songs, L = () => T.lang();
      const groups = () => (opt.groups ? opt.groups() : Songs.groups).map(g => ({ id: g.id, name: g.title[L()] || g.title.de, both: g.title }));
      return root.Picker.init({
        button: opt.button, value: opt.value, onPick: opt.onPick, groups,
        title: () => s('title'), hint: () => s('hint'), empty: () => s('empty'),
        count: k => k === 1 ? s('one') : s('many').replace('{n}', T.fmt(k, 0)),
        items: () => {
          const names = new Map(groups().map(g => [g.id, g.both]));
          return (opt.songs ? opt.songs() : Songs.list).map(song => {
            const g = names.get(song.group) || {}, c = song.country || {};
            return { id: song.id, group: song.group, name: song.title[L()] || song.title.de, meta: songMeta(song),
              search: [song.title.de, song.title.en, c.de, c.en, g.de, g.en, lyrics(song)].filter(Boolean).join(' ') };
          });
        }
      });
    }
  };
})(window);
