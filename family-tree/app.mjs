// Stammbaum: page logic – open a GEDCOM file, show family / ancestors / descendants / list and one person's details.
// Reading and relationships live in gedcom.mjs (no DOM). Architecture in README.md.
import * as G from './gedcom.mjs';

const EV = {
  BIRT: ['Geburt', 'Birth'], CHR: ['Taufe', 'Christening'], BAPM: ['Taufe', 'Baptism'], ADOP: ['Adoption', 'Adoption'],
  BARM: ['Bar Mizwa', 'Bar mitzvah'], BASM: ['Bat Mizwa', 'Bat mitzvah'], CONF: ['Konfirmation', 'Confirmation'],
  FCOM: ['Erstkommunion', 'First communion'], ORDN: ['Ordination', 'Ordination'], GRAD: ['Abschluss', 'Graduation'],
  EDUC: ['Ausbildung', 'Education'], OCCU: ['Beruf', 'Occupation'], RELI: ['Religion', 'Religion'], TITL: ['Titel', 'Title'],
  NATI: ['Herkunft', 'Nationality'], RESI: ['Wohnort', 'Residence'], CENS: ['Volkszählung', 'Census'], EMIG: ['Auswanderung', 'Emigration'],
  IMMI: ['Einwanderung', 'Immigration'], NATU: ['Einbürgerung', 'Naturalisation'], MILI: ['Militärdienst', 'Military service'],
  _MILT: ['Militärdienst', 'Military service'], RETI: ['Ruhestand', 'Retirement'], PROP: ['Besitz', 'Property'], WILL: ['Testament', 'Will'],
  PROB: ['Nachlass', 'Probate'], DEAT: ['Tod', 'Death'], BURI: ['Beerdigung', 'Burial'], CREM: ['Einäscherung', 'Cremation'],
  DSCR: ['Beschreibung', 'Description'], NCHI: ['Anzahl Kinder', 'Number of children'], NMR: ['Anzahl Ehen', 'Number of marriages'],
  SSN: ['Sozialversicherung', 'Social security no.'], IDNO: ['Kennnummer', 'ID number'], CAST: ['Stand', 'Caste'], FACT: ['Angabe', 'Fact'],
  EVEN: ['Ereignis', 'Event'], _DEG: ['Abschluss', 'Degree'], _ELEC: ['Wahl', 'Election'], _MDCL: ['Gesundheit', 'Medical'],
  ENGA: ['Verlobung', 'Engagement'], MARB: ['Aufgebot', 'Marriage banns'], MARC: ['Ehevertrag', 'Marriage contract'],
  MARL: ['Eheerlaubnis', 'Marriage licence'], MARS: ['Ehevereinbarung', 'Marriage settlement'], MARR: ['Heirat', 'Marriage'],
  ANUL: ['Annullierung', 'Annulment'], DIVF: ['Scheidungsantrag', 'Divorce filed'], DIV: ['Scheidung', 'Divorce'], _SEPR: ['Trennung', 'Separation'],
};
const de = {}, en = {};
for (const [k, [d, e]] of Object.entries(EV)) { de['ev.' + k] = d; en['ev.' + k] = e; }
Tools.i18n({
  de: Object.assign(de, {
    noName: '(ohne Namen)', unknown: 'unbekannt', father: 'Vater', mother: 'Mutter', parentsH: 'Eltern & Großeltern', siblingsH: 'Geschwister',
    partnersH: 'Partner & Kinder', noParents: 'Keine Eltern eingetragen.', noSiblings: 'Keine Geschwister eingetragen.',
    noPartners: 'Keine Partner oder Kinder eingetragen.', noChildren: 'Keine Kinder eingetragen.', unknownPartner: 'Partner unbekannt',
    half: 'halb', married: 'verheiratet', divorced: 'geschieden', inPlace: 'in {p}',     more: '+ {n} weitere Nachkommen – tippen, um weiterzugehen', listSum: '{n} von {total} Personen', listMore: 'Die ersten {n} sind zu sehen – Suche eingrenzen.',
    noMatch: 'Niemand gefunden.', isHome: 'Das ist die Startperson.', relTo: 'Verwandtschaft zu {n}:', noRel: 'Keine Verwandtschaft zu {n} gefunden.',
    age: 'Alter: {a}', cause: 'Ursache: {c}', aka: 'auch: {n}', marriedName: 'Ehename: {n}', nick: 'genannt „{n}“',
    notesH: 'Notizen', sourcesH: 'Quellen', mediaH: 'Fotos & Dokumente', photo: 'Foto {n}', mediaHint: 'Öffnet im Browser beim Anbieter des Stammbaums.',
    homeSet: '{n} ist jetzt die Startperson.', copiedOk: 'Kopiert', copyFail: 'Kopieren hat nicht geklappt',
    closed: 'Stammbaum geschlossen',
    'err.empty': 'Die Datei ist leer.', 'err.notGedcom': 'Das ist keine GEDCOM-Datei (sie muss mit „0 HEAD“ beginnen).',
    'err.noPeople': 'In der Datei stehen keine Personen.', 'err.read': 'Die Datei ließ sich nicht lesen.', 'err.big': 'Die Datei ist zu groß (höchstens 100 MB).',
    'err.example': 'Das Beispiel ließ sich nicht laden.',
    stPeople: 'Personen', stFamilies: 'Familien', stSurnames: 'Nachnamen', stGens: 'Generationen über der Startperson', stEarliest: 'früheste Geburt',
    fName: 'Name', fProgram: 'Programm', fVersion: 'GEDCOM-Version', fCharset: 'Zeichensatz', fDate: 'Exportiert', fBad: 'Unlesbare Zeilen',
    'mcp.example': 'Beispiel geöffnet', 'mcp.show': 'Person gezeigt',
  }),
  en: Object.assign(en, {
    title: 'Family Tree', toHome: 'To the home person', searchPerson: 'Search person', startH: 'Open a family tree', pick: 'Choose GEDCOM file',
    pickHint: 'or drop it here', formats: 'GEDCOM (.ged) is the exchange format of genealogy. You can export it from MyHeritage, Ancestry, FamilySearch, Gramps, Geneanet, Legacy and almost every family tree program.',
    private: 'The file is only read on this device and never uploaded.', exampleH: 'To try it out', exSample: 'Sample family', exSampleSub: '24 people, 5 generations',
    chartH: 'Family tree', viewLabel: 'View', vFamily: 'Family', vAncestors: 'Ancestors', vDescendants: 'Descendants', vList: 'All',
    gensLabel: 'Generations', searchLabel: 'Search (name, year, place)', personActions: 'Actions for the person',
    setHome: 'Home person', setHomeLong: 'Make home person', copy: 'Copy', copyLong: 'Copy details', openOther: 'Open another file',
    close: 'Close family tree', overviewH: 'Overview', noFile: 'No file open yet.', surnamesH: 'Most common surnames', fileH: 'File',
    'set.h': 'Settings', 'set.keep': 'Open the last family tree again at the next start',
    noName: '(no name)', unknown: 'unknown', father: 'Father', mother: 'Mother', parentsH: 'Parents & grandparents', siblingsH: 'Siblings',
    partnersH: 'Partners & children', noParents: 'No parents recorded.', noSiblings: 'No siblings recorded.',
    noPartners: 'No partners or children recorded.', noChildren: 'No children recorded.', unknownPartner: 'Partner unknown',
    half: 'half', married: 'married', divorced: 'divorced', inPlace: 'in {p}',     more: '+ {n} more descendants – tap to go on', listSum: '{n} of {total} people', listMore: 'The first {n} are shown – narrow the search.',
    noMatch: 'Nobody found.', isHome: 'This is the home person.', relTo: 'Relationship to {n}:', noRel: 'No relationship to {n} found.',
    age: 'Age: {a}', cause: 'Cause: {c}', aka: 'also: {n}', marriedName: 'Married name: {n}', nick: 'called “{n}”',
    notesH: 'Notes', sourcesH: 'Sources', mediaH: 'Photos & documents', photo: 'Photo {n}', mediaHint: 'Opens in the browser at the provider of the family tree.',
    homeSet: '{n} is now the home person.', copiedOk: 'Copied', copyFail: 'Copying failed',
    closed: 'Family tree closed',
    'err.empty': 'The file is empty.', 'err.notGedcom': 'This is not a GEDCOM file (it must start with “0 HEAD”).',
    'err.noPeople': 'The file contains no people.', 'err.read': 'The file could not be read.', 'err.big': 'The file is too large (at most 100 MB).',
    'err.example': 'The sample could not be loaded.',
    stPeople: 'People', stFamilies: 'Families', stSurnames: 'Surnames', stGens: 'Generations above the home person', stEarliest: 'Earliest birth',
    fName: 'Name', fProgram: 'Program', fVersion: 'GEDCOM version', fCharset: 'Character set', fDate: 'Exported', fBad: 'Unreadable lines',
    'mcp.example': 'Sample opened', 'mcp.show': 'Person shown',
  }),
});
const t = Tools.t, $ = Tools.$, esc = Tools.esc;
const lang = () => (Tools.lang() === 'en' ? 'en' : 'de');

/* ---------- State ---------- */
const LS = 'family-tree.settings.v1';
const VIEWS = ['family', 'ancestors', 'descendants', 'list'];
const settings = Object.assign({ keep: true, view: 'family', gens: 4 }, Tools.load(LS, {}));
if (!VIEWS.includes(settings.view)) settings.view = 'family';
if (![3, 4, 5, 6].includes(settings.gens)) settings.gens = 4;
const save = () => Tools.save(LS, settings);
const EXAMPLE = 'demo/beispiel.ged';
const MAX = 100 * 1024 * 1024, LIST_MAX = 300;
let model = null, focus = null, home = null, fileName = '', example = false, token = 0, lastError = null;

const person = id => model.people.get(id);
const nameOf = id => { const p = id && person(id); return p ? (p.name || t('noName')) : t('unknown'); };
const SEX_ICON = { M: 'man', F: 'woman', U: 'user' };
function pbox(id, cls = '', note = '') {
  const p = person(id);
  const years = [G.lifeSpan(p), note].filter(Boolean).join(' · ');
  // The person in the centre is no button: tapping them would change nothing
  const tag = cls.includes('focus') ? 'div' : 'button';
  return `<${tag}${tag === 'button' ? ' type="button"' : ''} class="pbox ${cls}${id === home ? ' home' : ''}" data-id="${esc(id)}" data-sex="${p.sex}">${Tools.icon(SEX_ICON[p.sex])}`
    + `<span class="pt"><span class="pn">${esc(p.name || t('noName'))}</span>${years ? `<span class="py">${esc(years)}</span>` : ''}</span></${tag}>`;
}
const emptyBox = label => `<span class="pbox empty">${esc(label)}</span>`;

/* ---------- Views ---------- */
function marriageLine(fam) {
  const parts = [];
  for (const e of fam.events) {
    if (e.tag !== 'MARR' && e.tag !== 'DIV') continue;
    const when = [G.formatDate(e.date, lang()), e.place && t('inPlace', { p: e.place })].filter(Boolean).join(' ');
    parts.push(`${e.tag === 'MARR' ? '⚭ ' + t('married') : t('divorced')}${when ? ' ' + when : ''}`);
  }
  return parts.length ? `<p class="marr">${esc(parts.join(' · '))}</p>` : '';
}
function renderFamily() {
  const bf = G.birthFamily(model, focus);
  const side = (pid, label) => {
    if (!pid) return `<div class="fam-side">${emptyBox(t(label) + ': ' + t('unknown'))}</div>`;
    const gf = G.birthFamily(model, pid);
    const gp = gf && (gf.husb || gf.wife) ? `<div class="gp">${[gf.husb, gf.wife].filter(Boolean).map(id => pbox(id)).join('')}</div>` : '';
    return `<div class="fam-side">${gp}${pbox(pid)}</div>`;
  };
  let h = `<div class="fam"><h3>${esc(t('parentsH'))}</h3>`;
  h += bf && (bf.husb || bf.wife) ? `<div class="fam-parents">${side(bf.husb, 'father')}${side(bf.wife, 'mother')}</div>` : `<p class="none">${esc(t('noParents'))}</p>`;
  h += pbox(focus, 'focus');
  const sib = G.siblingsOf(model, focus);
  h += `<h3>${esc(t('siblingsH'))}</h3>`;
  h += sib.length ? `<div class="fam-list">${sib.map(s => pbox(s.id, '', s.half ? t('half') : '')).join('')}</div>` : `<p class="none">${esc(t('noSiblings'))}</p>`;
  const parts = G.partnersOf(model, focus);
  h += `<h3>${esc(t('partnersH'))}</h3>`;
  if (!parts.length) h += `<p class="none">${esc(t('noPartners'))}</p>`;
  for (const { fam, partner } of parts) {
    h += `<div class="fam-partner">${partner ? pbox(partner) : emptyBox(t('unknownPartner'))}${marriageLine(fam)}`;
    h += fam.children.length ? `<div class="fam-list">${fam.children.map(c => pbox(c)).join('')}</div>` : `<p class="none">${esc(t('noChildren'))}</p>`;
    h += '</div>';
  }
  return h + '</div>';
}
function renderAncestors() {
  const n = settings.gens, rows = 2 ** (n - 1);
  const gens = [[focus]];
  for (let g = 1; g < n; g++) {
    gens[g] = [];
    for (const id of gens[g - 1]) {
      const f = id ? G.birthFamily(model, id) : null;
      gens[g].push(f ? f.husb : null, f ? f.wife : null);
    }
  }
  let h = `<div class="scroll-x"><div class="pedigree" style="grid-template-columns:repeat(${n},minmax(140px,1fr));grid-template-rows:repeat(${rows},auto)">`;
  for (let g = 0; g < n; g++) {
    const span = 2 ** (n - 1 - g);
    gens[g].forEach((id, i) => {
      // An unknown parent only as a gap next to a known one
      if (!id && (g === 0 || !gens[g][i ^ 1])) return;
      const hasParents = g < n - 1 && (gens[g + 1][2 * i] || gens[g + 1][2 * i + 1]);
      const cls = ['ped-cell', g ? (i % 2 ? 'down' : 'up') : ''].filter(Boolean).join(' ');
      const kids = hasParents ? '<span class="ped-r" aria-hidden="true"></span>' : '';
      h += `<div class="${cls}" style="grid-column:${g + 1};grid-row:${i * span + 1} / span ${span}">${id ? pbox(id, g ? '' : 'focus') : emptyBox(t('unknown'))}${kids}</div>`;
    });
  }
  return h + '</div></div>';
}
function renderDescendants() {
  const n = settings.gens, seen = new Set();
  const count = id => { let c = 0; const s = new Set(); const walk = x => { for (const k of G.childrenOf(model, x)) if (!s.has(k)) { s.add(k); c++; walk(k); } }; walk(id); return c; };
  const node = (id, depth) => {
    seen.add(id);
    let h = `<li><div class="drow">${pbox(id, depth ? '' : 'focus')}</div>`;
    for (const { fam, partner } of G.partnersOf(model, id)) {
      if (partner) h += `<div class="drow"><span class="dpart"><span aria-hidden="true">⚭</span><span class="sr-only">${esc(t('married'))}</span>${pbox(partner)}</span></div>`;
      const kids = fam.children.filter(k => !seen.has(k));
      if (!kids.length) continue;
      if (depth < n - 1) h += `<ul>${kids.map(k => node(k, depth + 1)).join('')}</ul>`;
      else h += `<p class="more-gens">${esc(t('more', { n: Tools.fmt(kids.reduce((s, k) => s + 1 + count(k), 0), 0) }))}</p>`;
    }
    return h + '</li>';
  };
  const none = G.childrenOf(model, focus).length ? '' : `<p class="none">${esc(t('noChildren'))}</p>`;
  return `<div class="scroll-x"><ul class="desc">${node(focus, 0)}</ul></div>${none}`;
}
function renderList() {
  const q = $('q').value;
  const found = G.search(model, q);
  const shown = found.slice(0, LIST_MAX);
  $('list').innerHTML = shown.length ? shown.map(p => {
    const b = G.birthOf(p);
    const meta = [G.lifeSpan(p), b && b.place].filter(Boolean).join(' · ');
    const label = p.surname ? `${p.surname}, ${p.given || '…'}` : (p.name || t('noName'));
    return `<li${p.id === focus ? ' class="current"' : ''}><button type="button" class="open" data-id="${esc(p.id)}" data-sex="${p.sex}"><span class="name">${esc(label)}</span>${meta ? `<span class="meta">${esc(meta)}</span>` : ''}</button></li>`;
  }).join('') : `<li class="muted">${esc(t('noMatch'))}</li>`;
  $('listSum').textContent = t('listSum', { n: Tools.fmt(found.length, 0), total: Tools.fmt(model.people.size, 0) })
    + (found.length > LIST_MAX ? ' ' + t('listMore', { n: Tools.fmt(LIST_MAX, 0) }) : '');
}
function renderChart() {
  for (const b of document.querySelectorAll('#views [data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === settings.view));
  for (const b of document.querySelectorAll('#gens [data-gens]')) b.setAttribute('aria-pressed', String(+b.dataset.gens === settings.gens));
  $('gens').hidden = settings.view !== 'ancestors' && settings.view !== 'descendants';
  const list = settings.view === 'list';
  $('listView').hidden = !list; $('chart').hidden = list;
  if (list) { renderList(); $('chart').innerHTML = ''; return; }
  $('chart').innerHTML = settings.view === 'family' ? renderFamily() : settings.view === 'ancestors' ? renderAncestors() : renderDescendants();
}

/* ---------- Person details ---------- */
function eventText(e) {
  const main = [e.value, G.formatDate(e.date, lang()), e.place].filter(Boolean);
  const extra = [e.age && t('age', { a: e.age.replace(/y/i, '').trim() }), e.cause && t('cause', { c: e.cause })].filter(Boolean);
  return { main: main.join(' · '), extra, notes: e.notes, sources: e.sources };
}
const evLabel = e => ((e.tag === 'EVEN' || e.tag === 'FACT') && e.type) ? e.type : t('ev.' + e.tag);
function renderPerson() {
  const p = person(focus);
  $('pName').textContent = p.name || t('noName');
  const sub = [p.nick && t('nick', { n: p.nick }), ...p.married.map(n => t('marriedName', { n })), ...p.otherNames.map(n => t('aka', { n }))].filter(Boolean);
  $('pSub').textContent = sub.join(' · '); $('pSub').hidden = !sub.length;
  if (focus === home) $('pRel').textContent = t('isHome');
  else {
    const r = G.relationship(model, home, focus, lang());
    $('pRel').innerHTML = r ? `${esc(t('relTo', { n: nameOf(home) }))} <b>${esc(r)}</b>` : esc(t('noRel', { n: nameOf(home) }));
  }
  $('pFacts').innerHTML = p.events.map(e => {
    const x = eventText(e);
    const more = [...x.extra, ...x.notes].map(s => `<span class="extra">${esc(s)}</span>`).join('');
    return `<dt>${esc(evLabel(e))}</dt><dd>${esc(x.main || '–')}${more}</dd>`;
  }).join('');
  $('pFacts').hidden = !p.events.length;
  // Partners with marriage and divorce
  const parts = G.partnersOf(model, focus);
  $('pParts').innerHTML = parts.length ? `<h3>${esc(t('partnersH'))}</h3><div class="p-parts">${parts.map(({ fam, partner }) =>
    `<div>${partner ? pbox(partner) : emptyBox(t('unknownPartner'))}${marriageLine(fam)}</div>`).join('')}</div>` : '';
  const notes = [...p.notes, ...parts.flatMap(x => x.fam.notes)];
  $('pNotes').innerHTML = notes.length ? `<h3>${esc(t('notesH'))}</h3>${notes.map(n => `<p class="p-note">${esc(n)}</p>`).join('')}` : '';
  const src = new Map();
  for (const s of [...p.sources, ...p.events.flatMap(e => e.sources)]) src.set(s.title + '|' + s.page, s);
  $('pSources').innerHTML = src.size ? `<h3>${esc(t('sourcesH'))}</h3><ul>${[...src.values()].map(s => `<li>${esc([s.title, s.page].filter(Boolean).join(', '))}</li>`).join('')}</ul>` : '';
  const media = p.media.filter(m => m.file);
  $('pMedia').innerHTML = media.length ? `<h3>${esc(t('mediaH'))}</h3><ul>${media.map((m, i) => {
    const label = m.title || t('photo', { n: i + 1 });
    return /^https?:\/\//i.test(m.file)
      ? `<li><a href="${esc(m.file)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a> ${Tools.icon('external-link')}</li>`
      : `<li>${esc(label)}: <span class="mono">${esc(m.file)}</span></li>`;
  }).join('')}</ul>${media.some(m => /^https?:/i.test(m.file)) ? `<p class="none">${esc(t('mediaHint'))}</p>` : ''}` : '';
  $('btnSetHome').disabled = focus === home;
}
function personText() {
  const p = person(focus);
  const lines = [p.name || t('noName')];
  if (p.married.length) lines.push(t('marriedName', { n: p.married.join(', ') }));
  for (const e of p.events) { const x = eventText(e); lines.push(`${evLabel(e)}: ${[x.main, ...x.extra].filter(Boolean).join(', ')}`); }
  const bf = G.birthFamily(model, focus);
  if (bf && bf.husb) lines.push(`${t('father')}: ${nameOf(bf.husb)}`);
  if (bf && bf.wife) lines.push(`${t('mother')}: ${nameOf(bf.wife)}`);
  for (const n of p.notes) lines.push('', n);
  return lines.join('\n');
}

/* ---------- Show / navigate ---------- */
function renderAll() {
  const open = !!model;
  $('start').hidden = open; $('chartCard').hidden = !open; $('personCard').hidden = !open;
  $('btnHome').hidden = !open; $('btnSearch').hidden = !open; $('mClose').disabled = !open;
  renderOverview();
  if (!open) return;
  renderChart(); renderPerson();
}
function go(id, opts = {}) {
  if (!model || !model.people.has(id)) return;
  focus = id;
  if (opts.view) { settings.view = opts.view; save(); }
  renderChart(); renderPerson(); persistState();
  if (opts.from !== 'agent') {
    const f = document.querySelector('#chart .pbox.focus') || document.querySelector(`#list [data-id="${CSS.escape(id)}"]`);
    if (f) f.focus({ preventScroll: true });
  }
}
document.querySelector('main').addEventListener('click', e => {
  const b = e.target.closest('button[data-id]');
  if (!b || !model) return;
  const fromList = b.closest('#list');
  go(b.dataset.id, fromList ? { view: 'family' } : {});
  if (fromList || b.closest('#personCard')) $('chartCard').scrollIntoView({ block: 'start' });
});
$('views').addEventListener('click', e => {
  const b = e.target.closest('[data-view]'); if (!b) return;
  settings.view = b.dataset.view; save(); renderChart();
  Tools.diag.log('view', { view: settings.view });
});
$('gens').addEventListener('click', e => {
  const b = e.target.closest('[data-gens]'); if (!b) return;
  settings.gens = +b.dataset.gens; save(); renderChart();
});
$('q').addEventListener('input', renderList);
$('btnHome').addEventListener('click', () => go(home));
$('btnSearch').addEventListener('click', () => {
  settings.view = 'list'; save(); renderChart();
  $('chartCard').scrollIntoView({ block: 'start' });
  $('q').focus();
});
$('btnSetHome').addEventListener('click', () => {
  home = focus; persistState(); renderChart(); renderPerson(); renderOverview();
  Tools.toast(t('homeSet', { n: nameOf(home) }));
});
$('btnCopy').addEventListener('click', async () => {
  const ok = await Tools.copyText(personText());
  Tools.toast(t(ok ? 'copiedOk' : 'copyFail'));
});

/* ---------- Overview (menu) ---------- */
function renderOverview() {
  $('ovEmpty').hidden = !!model; $('ovBody').hidden = !model;
  if (!model) return;
  let earliest = Infinity;
  for (const p of model.people.values()) { const b = G.birthOf(p), y = b && G.yearOf(b.date); if (y != null && y < earliest) earliest = y; }
  const names = G.surnames(model);
  const stat = (v, k) => `<div class="stat-box"><b>${esc(String(v))}</b><small>${esc(t(k))}</small></div>`;
  $('ovStats').innerHTML = stat(Tools.fmt(model.people.size, 0), 'stPeople') + stat(Tools.fmt(model.families.size, 0), 'stFamilies')
    + stat(Tools.fmt(names.length, 0), 'stSurnames') + stat(Tools.fmt(G.ancestorDepth(model, home) - 1, 0), 'stGens')
    + (earliest < Infinity ? stat(earliest, 'stEarliest') : '');
  $('ovNames').innerHTML = names.slice(0, 30).map(([n, c]) => `<button type="button" data-surname="${esc(n)}">${esc(n)} <small>${Tools.fmt(c, 0)}</small></button>`).join('');
  const h = model.head;
  const rows = [['fName', fileName], ['fProgram', h.source], ['fVersion', h.version], ['fCharset', model.encoding], ['fDate', h.date && G.formatDate(h.date, lang())],
    ['fBad', model.bad ? Tools.fmt(model.bad, 0) : '']];
  $('ovFile').innerHTML = rows.filter(r => r[1]).map(([k, v]) => `<dt>${esc(t(k))}</dt><dd>${esc(v)}</dd>`).join('');
}
$('ovNames').addEventListener('click', e => {
  const b = e.target.closest('[data-surname]'); if (!b) return;
  Tools.menu.close();
  $('q').value = b.dataset.surname;
  settings.view = 'list'; save(); renderChart();
  $('chartCard').scrollIntoView({ block: 'start' });
});

/* ---------- Open, keep, close ---------- */
function showError(code) {
  lastError = code;
  $('openErr').hidden = !code;
  $('openErrText').dataset.code = code || '';
  $('openErrText').textContent = code ? t('err.' + code) : '';
}
async function openFile(file, opts = {}) {
  const my = ++token;
  showError(null);
  try {
    if (file.size > MAX) throw new Error('big');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const m = G.read(bytes);
    if (my !== token) return false;
    model = m; fileName = file.name || ''; example = !!opts.example;
    const st = opts.state || {};
    home = model.people.has(st.home) ? st.home : model.order[0];
    focus = model.people.has(st.focus) ? st.focus : home;
    $('q').value = '';
    Tools.diag.log('opened', { people: m.people.size, families: m.families.size, encoding: m.encoding, version: m.head.version || null,
      bad: m.bad, restored: !!opts.restored, example: example });
    renderAll();
    if (!opts.restored) { keepFile(file); window.scrollTo(0, 0); }
    return true;
  } catch (e) {
    const code = ['empty', 'notGedcom', 'noPeople', 'big'].includes(e && e.message) ? e.message : 'read';
    Tools.diag.log('open failed', { code, name: e && e.name });
    if (opts.restored) { forget(); return false; }
    showError(code);
    return false;
  }
}
async function openExample(opts = {}) {
  try {
    const res = await fetch(EXAMPLE);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await openFile(new File([await res.blob()], 'beispiel.ged', { type: 'application/x-gedcom' }), { ...opts, example: true });
  } catch (e) {
    Tools.diag.log('example failed', { message: String(e && e.message || e).slice(0, 80) });
    if (!opts.restored) showError('example');
    return false;
  }
}
// Kept work (Tools.keep, Cache Storage "file:family-tree"): the file, or for the sample only a flag, plus focus and home
async function keepFile(file) {
  await forget();
  if (!settings.keep) return;
  if (!example) await Tools.keep.put('file', file);
  persistState();
}
function persistState() {
  if (!settings.keep || !model) return;
  Tools.keep.putJson('state', { focus, home, example });
}
async function forget() { await Tools.keep.remove('file'); await Tools.keep.remove('state'); }
async function restore() {
  if (!settings.keep) return;
  const st = await Tools.keep.json('state', null);
  if (!st || token) return;
  if (st.example) { openExample({ restored: true, state: st }); return; }
  const f = await Tools.keep.get('file');
  if (f && !token) openFile(f, { restored: true, state: st });
}
function closeTree() {
  token++; model = null; focus = home = null; fileName = ''; example = false;
  forget(); showError(null); renderAll();
}

const fileIn = $('fileIn');
fileIn.addEventListener('change', () => { const f = fileIn.files[0]; fileIn.value = ''; if (f) openFile(f); });
$('mOpen').addEventListener('click', () => { Tools.menu.close(); fileIn.click(); });
$('mClose').addEventListener('click', () => { Tools.menu.close(); closeTree(); Tools.toast(t('closed')); Tools.diag.log('closed'); });
$('examples').addEventListener('click', e => { if (e.target.closest('[data-example]')) openExample(); });
const dz = $('dropzone');
dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('over'); });
dz.addEventListener('dragleave', () => dz.classList.remove('over'));
dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) openFile(f); });
document.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
document.addEventListener('drop', e => {
  if (e.target.closest && e.target.closest('#dropzone')) return;
  const f = e.dataTransfer && e.dataTransfer.files[0];
  if (f) { e.preventDefault(); openFile(f); }
});
$('optKeep').checked = settings.keep;
$('optKeep').addEventListener('change', e => {
  settings.keep = e.target.checked; save();
  if (!settings.keep) forget();
  else if (model) Tools.keep.get('file').then(f => { if (!f && !example) return; persistState(); });
});

Tools.onLang(() => { if (lastError) showError(lastError); renderAll(); });
renderAll();
// A file shared to the installed app or opened with it; otherwise the tree kept from last time
Tools.takeSharedFile().then(f => {
  if (f) { Tools.diag.log('shared file'); openFile(f); return; }
  restore();
});
Tools.diag.info(async () => ({
  open: !!model, people: model ? model.people.size : 0, families: model ? model.families.size : 0, encoding: model ? model.encoding : null,
  version: model ? model.head.version || null : null, program: model ? model.head.source || null : null, badLines: model ? model.bad : 0,
  example, view: settings.view, gens: settings.gens, keep: settings.keep, error: lastError, kept: (await Tools.keep.names()).length,
}));

/* ---------- WebMCP: tools for AI agents (see AGENTS.md "WebMCP") ----------
   Only the tree the user opened, or the sample; nothing is changed in the file, no files are opened or shared. */
const need = () => { if (!model) throw new Error('No family tree is open. Ask the user to open a GEDCOM file, or open the sample with open_example.'); };
const pid = id => {
  const s = String(id || '').trim(), x = /^@.*@$/.test(s) ? s : `@${s}@`;
  if (!model.people.has(x)) throw new Error('Unknown person id. Use find_people to look up ids.');
  return x;
};
const brief = id => { const p = person(id); const b = G.birthOf(p); return { id, name: p.name || null, years: G.lifeSpan(p) || null, birthPlace: (b && b.place) || null }; };
const evOut = e => ({ type: (e.tag === 'EVEN' || e.tag === 'FACT') && e.type ? e.type : EV[e.tag][1].toLowerCase(), value: e.value || null,
  date: G.formatDate(e.date, 'en') || null, place: e.place || null });
Tools.mcp.register({
  name: 'open_example', title: 'Open sample family', label: 'mcp.example',
  description: 'Opens the invented sample family tree of the app (24 people over 5 generations) in place of the open tree. Returns the number of people.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  execute: async () => {
    if (!await openExample()) throw new Error('The sample could not be loaded.');
    return { opened: 'sample', people: model.people.size };
  },
});
Tools.mcp.register({
  name: 'get_overview', title: 'Family tree overview', readOnly: true, untrusted: true,
  description: 'Reads an overview of the open family tree: number of people and families, the home person, the person currently shown, the view and the most common surnames.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  execute: () => {
    if (!model) return { open: false };
    return { open: true, people: model.people.size, families: model.families.size, homePerson: brief(home), shownPerson: brief(focus), view: settings.view,
      surnames: G.surnames(model).slice(0, 10).map(([surname, count]) => ({ surname, count })) };
  },
});
Tools.mcp.register({
  name: 'find_people', title: 'Find people', readOnly: true, untrusted: true,
  description: 'Searches the open family tree for people whose name (also married names), life years or birth place contain every word of the query. Returns ids for the other tools.',
  inputSchema: { type: 'object', properties: {
    query: { type: 'string', minLength: 1, maxLength: 100, description: 'Words to look for, e.g. a surname, a first name or a year.' },
    limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Most people to return. Default 20.' },
  }, required: ['query'], additionalProperties: false },
  execute: ({ query, limit = 20 }) => {
    need();
    const found = G.search(model, query);
    return { total: found.length, people: found.slice(0, limit).map(p => brief(p.id)) };
  },
});
Tools.mcp.register({
  name: 'get_person', title: 'Read person', readOnly: true, untrusted: true,
  description: 'Reads one person of the open family tree: names, sex, events with date and place, parents, siblings, partners with marriage, children, notes and the relationship to the home person. Without id: the person currently shown.',
  inputSchema: { type: 'object', properties: { id: { type: 'string', maxLength: 40, description: 'Person id from find_people, e.g. "I12".' } }, additionalProperties: false },
  execute: ({ id } = {}) => {
    need();
    const x = id ? pid(id) : focus, p = person(x), bf = G.birthFamily(model, x);
    return {
      ...brief(x), sex: { M: 'male', F: 'female', U: 'unknown' }[p.sex], marriedNames: p.married, nickname: p.nick || null,
      events: p.events.map(evOut),
      father: bf && bf.husb ? brief(bf.husb) : null, mother: bf && bf.wife ? brief(bf.wife) : null,
      siblings: G.siblingsOf(model, x).map(s => ({ ...brief(s.id), half: s.half })),
      partners: G.partnersOf(model, x).map(({ fam, partner }) => ({ partner: partner ? brief(partner) : null, events: fam.events.map(evOut), children: fam.children.map(brief) })),
      notes: p.notes, relationshipToHomePerson: x === home ? 'home person' : (G.relationship(model, home, x, 'en') || null),
    };
  },
});
Tools.mcp.register({
  name: 'show_person', title: 'Show person', label: 'mcp.show',
  description: 'Shows a person of the open family tree in the app, with the chosen view: family (parents, siblings, partners, children), ancestors, descendants or the list of all people.',
  inputSchema: { type: 'object', properties: {
    id: { type: 'string', maxLength: 40, description: 'Person id from find_people.' },
    view: { type: 'string', enum: VIEWS, description: 'View to show. Default: keep the current view.' },
    generations: { type: 'integer', minimum: 3, maximum: 6, description: 'Generations for the ancestors and descendants views.' },
  }, required: ['id'], additionalProperties: false },
  execute: ({ id, view, generations }) => {
    need();
    const x = pid(id);
    if (generations) { settings.gens = generations; save(); }
    go(x, { view, from: 'agent' });
    return { shown: brief(x), view: settings.view, generations: settings.gens };
  },
});
Tools.mcp.register({
  name: 'get_relationship', title: 'Relationship of two people', readOnly: true, untrusted: true,
  description: 'Works out how one person is related to another in the open family tree (blood relatives, spouses, in-laws, step family), e.g. "great-grandfather" or "first cousin once removed". Without from: seen from the home person.',
  inputSchema: { type: 'object', properties: {
    to: { type: 'string', maxLength: 40, description: 'Id of the person whose relationship is asked.' },
    from: { type: 'string', maxLength: 40, description: 'Id of the person it is seen from. Default: the home person.' },
  }, required: ['to'], additionalProperties: false },
  execute: ({ to, from }) => {
    need();
    const a = from ? pid(from) : home, b = pid(to);
    return { from: brief(a), to: brief(b), relationship: a === b ? 'same person' : (G.relationship(model, a, b, 'en') || null) };
  },
});
