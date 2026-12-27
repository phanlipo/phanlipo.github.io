(function () {
'use strict';
Tools.i18n({
  de: {
    'topic.all': 'Alle', 'topic.food': 'Essen & Trinken', 'topic.nature': 'Tiere & Natur', 'topic.fun': 'Kurioses', 'topic.culture': 'Kultur & Bräuche',
    'topic.science': 'Wissen & Technik', 'topic.health': 'Gesundheit', 'topic.people': 'Menschen', 'topic.memory': 'Gedenken',
    'from.int': 'international', 'from.un': 'Vereinte Nationen', 'from.eu': 'Europa', 'from.de': 'Deutschland', 'from.us': 'USA', 'from.uk': 'Großbritannien',
    isToday: 'Heute', tomorrow: 'Morgen', yesterday: 'Gestern', inDays: 'In {n} Tagen', ago: 'Vor {n} Tagen',
    backM: 'Voriger Monat', fwdM: 'Nächster Monat', backY: 'Voriges Jahr', fwdY: 'Nächstes Jahr',
    count: '{n} besondere Tage', count1: '1 besonderer Tag', copied: 'Tag kopiert', 'mcp.show': 'Tag geöffnet', 'mcp.find': 'Tage gesucht',
  },
  en: {
    title: 'Special Days', sub: 'What is celebrated today?', prev: 'Back', prevT: 'Back to the day before', today: 'Today', todayT: 'Show today', next: 'Next', nextT: 'Next day',
    date: 'Date', copy: 'Copy', copyT: 'Copy the day with all entries', share: 'Share', shareT: 'Share the day with all entries',
    search: 'Search the whole year', searchP: 'Search the whole year, e.g. apple', topic: 'Topic', viewL: 'Period', month: 'Month', year: 'Whole year', empty: 'No day matches.',
    'topic.all': 'All', 'topic.food': 'Food & drink', 'topic.nature': 'Animals & nature', 'topic.fun': 'Curious', 'topic.culture': 'Culture & customs',
    'topic.science': 'Science & technology', 'topic.health': 'Health', 'topic.people': 'People', 'topic.memory': 'Remembrance',
    'from.int': 'international', 'from.un': 'United Nations', 'from.eu': 'Europe', 'from.de': 'Germany', 'from.us': 'USA', 'from.uk': 'United Kingdom',
    isToday: 'Today', tomorrow: 'Tomorrow', yesterday: 'Yesterday', inDays: 'In {n} days', ago: '{n} days ago',
    backM: 'Previous month', fwdM: 'Next month', backY: 'Previous year', fwdY: 'Next year',
    count: '{n} special days', count1: '1 special day', copied: 'Day copied', 'mcp.show': 'day opened', 'mcp.find': 'days searched',
  },
});
const t = Tools.t, $ = Tools.$, S = window.SpecialDays;
const ICONS = [
  { id: 'food', icon: 'tools-kitchen-2' }, { id: 'nature', icon: 'leaf' }, { id: 'fun', icon: 'confetti' }, { id: 'culture', icon: 'book' },
  { id: 'science', icon: 'microscope' }, { id: 'health', icon: 'heartbeat' }, { id: 'people', icon: 'users' }, { id: 'memory', icon: 'flame' },
];
const iconOf = Object.fromEntries(ICONS.map(x => [x.id, x.icon]));
const MIN_YEAR = 2000, MAX_YEAR = 2100;

/* ---------- State ---------- */
const LS = 'special-days.settings.v1';
const settings = Object.assign({ topic: 'all', view: 'month' }, Tools.load(LS, {}));
if (!iconOf[settings.topic]) settings.topic = 'all';
if (settings.view !== 'year') settings.view = 'month';
const save = () => { if (!Tools.save(LS, settings)) Tools.notSaved(); };
const now = () => Tools.isoDate();
let today = now(), day = today, query = '';
let calYear = +day.slice(0, 4), calMonth = +day.slice(5, 7);   // what the calendar shows

/* ---------- Dates: 'YYYY-MM-DD', calculated and shown in UTC ---------- */
const utc = key => new Date(key + 'T00:00:00Z');
const shift = S.shift;
const inRange = key => +key.slice(0, 4) >= MIN_YEAR && +key.slice(0, 4) <= MAX_YEAR;
const show = (key, options) => utc(key).toLocaleDateString(Tools.locale(), { timeZone: 'UTC', ...options });
const longDate = key => show(key, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
function relative(key) {
  const n = Math.round((utc(key) - utc(today)) / 864e5);
  return n === 0 ? t('isToday') : n === 1 ? t('tomorrow') : n === -1 ? t('yesterday') : t(n > 0 ? 'inDays' : 'ago', { n: Tools.fmt(Math.abs(n), 0) });
}

/* ---------- Entries ---------- */
const name = e => Tools.lang() === 'en' ? e.en : e.de;
const note = e => Tools.lang() === 'en' ? e.noteEn : e.noteDe;
const entriesOf = key => S.of(+key.slice(0, 4)).get(key);
const searchText = new Map(S.ENTRIES.map(e => [e, Tools.search.norm([e.de, e.en, e.noteDe, e.noteEn].join(' '))]));
// [[date, matching entries], …] of a year; month 0 = all months
function find(year, { q = '', topic = 'all', month = 0 } = {}) {
  const words = Tools.search.words(q), out = [];
  for (const [key, list] of S.of(year)) {
    if (month && +key.slice(5, 7) !== month) continue;
    const hits = list.filter(e => (topic === 'all' || e.topic === topic) && Tools.search.matches(searchText.get(e), words));
    if (hits.length) out.push([key, hits]);
  }
  return out;
}

/* ---------- The open day ---------- */
function renderDay() {
  $('when').textContent = relative(day);
  $('dayH').textContent = longDate(day);
  if ($('date').value !== day) $('date').value = day;
  $('entries').innerHTML = entriesOf(day).map(e => `<li>${Tools.icon(iconOf[e.topic])}<div><b>${Tools.esc(name(e))}</b><small>${Tools.esc(t('topic.' + e.topic))} · ${Tools.esc(t('from.' + e.origin))}</small>${note(e) ? `<p>${Tools.esc(note(e))}</p>` : ''}</div></li>`).join('');
  $('btnToday').disabled = day === today;
  $('btnPrev').disabled = !inRange(shift(day, -1));
  $('btnNext').disabled = !inRange(shift(day, 1));
}
function openDay(key, { focus = false } = {}) {
  day = key; calYear = +key.slice(0, 4); calMonth = +key.slice(5, 7);
  renderDay(); renderList();
  Tools.diag.log('open day', { key });
  if (focus) { if (!matchMedia('(min-width:861px)').matches) window.scrollTo(0, 0); $('dayH').focus({ preventScroll: true }); }
}
const step = n => openDay(shift(day, n));
$('btnPrev').addEventListener('click', () => step(-1));
$('btnNext').addEventListener('click', () => step(1));
$('btnToday').addEventListener('click', () => { openDay(today); $('dayH').focus({ preventScroll: true }); });

// Typing on a computer passes through half-finished years (0002, 0020 …): only a date in range opens; leaving the field shows the open day again
$('date').addEventListener('change', e => { const v = e.target.value; if (v && inRange(v) && v !== day) openDay(v); });
$('date').addEventListener('blur', () => { $('date').value = day; });

const dayText = () => `${longDate(day)}\n${entriesOf(day).map(e => `• ${name(e)}`).join('\n')}`;
$('btnCopy').addEventListener('click', async () => { Tools.copied(await Tools.copyText(dayText()), t('copied')); });
$('btnShare').hidden = !navigator.share;
$('btnShare').addEventListener('click', () => Tools.share({ text: dayText() }));

/* ---------- The calendar ---------- */
const wholeYear = () => settings.view === 'year' || !!query.trim();   // a search always covers the whole year
function renderTopics() {
  $('topics').innerHTML = ['all', ...S.TOPICS].map(id => `<button type="button" data-topic="${id}" aria-pressed="${id === settings.topic}">${iconOf[id] ? Tools.icon(iconOf[id]) : ''}<span>${Tools.esc(t('topic.' + id))}</span></button>`).join('');
}
function row([key, hits]) {
  const cls = [key === day && 'current', key === today && 'today', utc(key).getUTCDay() === 0 && 'sun'].filter(Boolean).join(' ');
  const more = hits.slice(1).map(name).join(' · ');
  return `<li class="${cls}"><button type="button" class="open" data-day="${key}"${key === day ? ' aria-current="true"' : ''}>`
    + `<span class="date"><b>${+key.slice(8)}</b><small>${Tools.esc(show(key, { weekday: 'short' }))}</small></span>`
    + `<span class="names"><span class="name">${Tools.esc(name(hits[0]))}</span>${more ? `<span class="meta">${Tools.esc(more)}</span>` : ''}</span></button></li>`;
}
function renderList() {
  const year = wholeYear(), days = find(calYear, { q: query, topic: settings.topic, month: year ? 0 : calMonth });
  const month1 = m => `${calYear}-${String(m).padStart(2, '0')}-01`;
  let html = '';
  for (let m = 1; m <= 12; m++) {
    const rows = days.filter(([key]) => +key.slice(5, 7) === m);
    if (rows.length) html += `${year ? `<h3>${Tools.esc(show(month1(m), { month: 'long' }))}</h3>` : ''}<ul class="list-rows wrap">${rows.map(row).join('')}</ul>`;
  }
  $('list').innerHTML = html;
  $('calH').textContent = year ? String(calYear) : show(month1(calMonth), { month: 'long', year: 'numeric' });
  for (const [id, key] of [['btnBack', year ? 'backY' : 'backM'], ['btnFwd', year ? 'fwdY' : 'fwdM']]) { $(id).setAttribute('aria-label', t(key)); $(id).title = t(key); }
  $('btnBack').disabled = calYear === MIN_YEAR && (year || calMonth === 1);
  $('btnFwd').disabled = calYear === MAX_YEAR && (year || calMonth === 12);
  const n = days.reduce((sum, [, hits]) => sum + hits.length, 0);
  $('empty').hidden = n > 0;
  $('count').textContent = !n ? '' : n === 1 ? t('count1') : t('count', { n: Tools.fmt(n, 0) });
  for (const b of document.querySelectorAll('#view button')) b.setAttribute('aria-pressed', String((b.dataset.view === 'year') === year));
}
function turn(n) {
  if (wholeYear()) calYear += n;
  else { const m = calYear * 12 + calMonth - 1 + n; calYear = Math.floor(m / 12); calMonth = m % 12 + 1; }
  renderList();
}
$('btnBack').addEventListener('click', () => turn(-1));
$('btnFwd').addEventListener('click', () => turn(1));
$('list').addEventListener('click', e => { const b = e.target.closest('button[data-day]'); if (b) openDay(b.dataset.day, { focus: true }); });
$('topics').addEventListener('click', e => {
  const b = e.target.closest('button[data-topic]'); if (!b) return;
  settings.topic = b.dataset.topic; save();
  for (const o of $('topics').children) o.setAttribute('aria-pressed', String(o === b));
  renderList();
});
$('view').addEventListener('click', e => {
  const b = e.target.closest('button[data-view]'); if (!b) return;
  settings.view = b.dataset.view; save();
  if (settings.view === 'month') { clearTimeout(timer); query = $('q').value = ''; }   // the search covers the year, so a month ends it
  renderList();
});
let timer = 0;
$('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { query = $('q').value; renderList(); }, 120); });

/* ---------- Start; a new day while the app stays open ---------- */
function render() { renderTopics(); renderDay(); renderList(); }
function newDay() {
  if (now() === today) return;
  const follow = day === today;
  today = now();
  if (follow) openDay(today); else render();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) newDay(); });
setInterval(newDay, 60000);
render();
Tools.diag.info(() => ({ today, day, view: settings.view, topic: settings.topic, calendar: `${calYear}-${calMonth}`, searching: !!query.trim() }));
Tools.onLang(render);

/* ---------- WebMCP: tools for AI agents (AGENTS.md "WebMCP") ---------- */
const forAgent = e => ({ name: e.en, name_de: e.de, topic: e.topic, origin: e.origin, ...(e.noteEn ? { note: e.noteEn } : {}) });
Tools.mcp.register({
  name: 'show_day', title: 'Show a day', label: 'mcp.show',
  description: 'Opens a date in the app and returns the special days (awareness days, food days, days of remembrance …) celebrated on it. Without a date: today. origin: int = international, un = United Nations, eu = Europe, de = Germany, us = USA, uk = United Kingdom.',
  inputSchema: { type: 'object', properties: { date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'Date as YYYY-MM-DD, years 2000 to 2100. Default today.' } }, additionalProperties: false },
  execute: ({ date = now() }) => {
    if (!inRange(date) || !entriesOf(date)) throw new Error('No such date. Use YYYY-MM-DD, years 2000 to 2100.');
    openDay(date);
    return { date, special_days: entriesOf(date).map(forAgent) };
  },
});
Tools.mcp.register({
  name: 'find_days', title: 'Find special days', label: 'mcp.find',
  description: 'Searches the special days of a whole year by words (German or English) and topic, shows the matches in the calendar of the app and returns up to 50 of them with their dates.',
  inputSchema: { type: 'object', properties: {
    query: { type: 'string', maxLength: 100, description: 'Words that must all occur, e.g. "beer". Default: no search.' },
    topic: { type: 'string', enum: ['all', ...S.TOPICS], description: 'Only this topic. Default all.' },
    year: { type: 'integer', minimum: MIN_YEAR, maximum: MAX_YEAR, description: 'Default: the current year.' },
  }, additionalProperties: false },
  execute: ({ query: q = '', topic = 'all', year = +now().slice(0, 4) }) => {
    clearTimeout(timer);
    query = $('q').value = q; settings.topic = topic; settings.view = 'year'; calYear = year;
    save(); renderTopics(); renderList();
    const all = find(year, { q, topic }).flatMap(([date, hits]) => hits.map(e => ({ date, ...forAgent(e) })));
    return { year, total: all.length, special_days: all.slice(0, 50) };
  },
});
})();
