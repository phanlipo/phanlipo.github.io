/* Song picker – the songs of the songbook (songs.js) in the shared picker (picker.js); load both first. The same in
   songbook, karaoke and piano:
     SongPicker.init({ button, value, onPick, songs: () => […], groups: () => […] })   songs and groups are optional
   Favourites: one list for all three apps, localStorage "tools.song-favorites.v1" = [song id, …] (AGENTS.md; own songs
   of the songbook too, the other apps just do not show them). SongPicker.forget(id): a song was deleted.
   Found by title (both languages), country, authors, category, "EG 46" and the words of the lyrics. */
(function (root) {
  'use strict';
  const T = root.Tools;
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
  const FAV_KEY = 'tools.song-favorites.v1';
  // Always read fresh: another app or tab may have changed the list
  const favorites = () => { const v = T.load(FAV_KEY, []); return Array.isArray(v) ? v.filter(i => typeof i === 'string') : []; };
  function forget(id) { const v = favorites(); if (v.includes(id)) T.save(FAV_KEY, v.filter(i => i !== id)); }
  function toggle(id) { if (favorites().includes(id)) forget(id); else T.save(FAV_KEY, [...favorites(), id]); }
  root.SongPicker = {
    forget,
    init(opt) {
      const Songs = root.Songs, L = () => T.lang();
      const groups = () => (opt.groups ? opt.groups() : Songs.groups).map(g => ({ id: g.id, name: g.title[L()] || g.title.de, both: g.title }));
      return root.Picker.init({
        button: opt.button, value: opt.value, onPick: opt.onPick, groups, favorites: { list: favorites, toggle },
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
