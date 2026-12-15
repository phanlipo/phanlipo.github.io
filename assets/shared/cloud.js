/* Cloud – shared profiles over Supabase (BACKEND-KONZEPT.md, phase 3). window.Cloud.
   Only for apps with <meta name="tool:cloud"> (build.mjs then allows the connection in the CSP) and
   <meta name="tool:profiles" content="true">. Without signing in nothing leaves the device.

   No library: the few calls go straight to the REST interfaces with fetch (credentials: 'omit').
     Auth      POST /auth/v1/otp (code by e-mail, create_user: false – accounts only by invitation),
               POST /auth/v1/verify (code → session), POST /auth/v1/token?grant_type=refresh_token, /logout
     Data      /rest/v1/members, /profiles, /topics, /records, /rpc/topic_role – what a person may see or change
               is decided by the database (row level security, supabase/migrations), the app only follows it.
   The publishable key below is public on purpose (it only identifies the project); the secret key never
   leaves Supabase and GitHub.

   Account: localStorage "tools.account.v1" = { access_token, refresh_token, expires_at (s), user: { id, email } }
   – shared by all apps of this origin, not part of a backup. Signing in is a choice of the user (after
   Tools.confirm, explained in the help "Konto & geteilte Profile"), never by an AI agent.

   Shared profiles: the profiles of the account are entries of the local profile list (Tools.profiles.setShared)
   with id = the profile's uuid without dashes – the app keeps its data in them like in a local profile, and
   the topics the profile shares are matched with the server:

     const topic = Cloud.topic('expenses', {
       get: () => data,                          // the app's current data
       set: next => { data = next; save(); render(); },   // data after changes from the server
       toRecords: data => ({ key: payload, … }), // one record per entry (JSON, ≤ 100 kB each)
       fromRecords: map => data,                 // the other way round (map: { key: payload })
     });
     topic.changed()   after every local change (debounced)
     topic.sync()      match now; also at start, when the page becomes visible, back online and every minute
     topic.info()      { state, role, at } – state: local | signedOut | notShared | syncing | synced | offline | error

   Matching (per record): the last state seen on the server is kept as the base ("<prefix>cloud.<topic>.v1", in
   the profile like all app data). A record that differs locally from its base is sent with the base's version
   (update … where version = n); a record that changed on the server and not locally is taken over. Both
   changed: the local change wins (it is the later one) and is sent on top. A record this device never matched
   before comes from the server (a new device does not overwrite the group with its empty data). Deleting sends deleted = true, so
   other devices learn about it. The server refuses what the role does not allow (viewer, someone else's entry
   with edit_scope own) – the change is taken back with a message. */
(function (root) {
  'use strict';
  const T = root.Tools;
  const BASE = 'https://tysoyarvdaqlgpxkiixs.supabase.co';
  const API_KEY = 'sb_publishable_cHVTQLkaeLsIH4nvFROq_g_4tzYevRY';
  const ACCOUNT = 'tools.account.v1';
  const APP = T.data.appId();
  const PREFIX = T.data.prefixes()[0] || APP + '.';
  const PAGE = 1000, EVERY = 60000;

  const TEXT = {
    de: {
      h: 'Konto & geteilte Profile', info: 'Mit einem Konto teilst du Profile wie „Familie“ mit anderen – Konten gibt es nur auf Einladung.',
      login: 'Anmelden', logout: 'Abmelden', refresh: 'Aktualisieren', as: 'Angemeldet als {email}',
      consent: 'Anmelden?\nDeine E-Mail-Adresse und die Daten geteilter Profile gehen dann an Supabase (Server in Irland). Lokale Profile wie „Privat“ bleiben auf dem Gerät.',
      emailQ: 'E-Mail-Adresse', codeQ: 'Code aus der E-Mail an {email}', badEmail: 'Bitte eine gültige E-Mail-Adresse eingeben.',
      noAccount: 'Für diese Adresse gibt es kein Konto. Konten gibt es nur auf Einladung.', tooMany: 'Zu viele Versuche – bitte kurz warten.',
      badCode: 'Code falsch oder abgelaufen.', signedIn: 'Angemeldet', signedOut: 'Abgemeldet',
      logoutQ: 'Abmelden?\nDie geteilten Profile verschwinden von diesem Gerät, auf dem Server bleiben sie. Änderungen, die noch nicht abgeglichen sind, gehen verloren.',
      offline: 'Keine Verbindung – später nochmal versuchen.', failed: 'Hat nicht geklappt ({code}).',
      profiles: '{n} geteilte Profile', profiles1: '1 geteiltes Profil', profiles0: 'Noch in keinem geteilten Profil.',
      'st.signedOut': 'Geteilt · bitte anmelden', 'st.notShared': 'Geteilt · {topic} hier nicht freigegeben',
      'st.syncing': 'Geteilt · wird abgeglichen …', 'st.synced': 'Geteilt · abgeglichen {time}', 'st.offline': 'Geteilt · offline, wird später abgeglichen',
      'st.error': 'Geteilt · Abgleich gestört', 'st.viewer': 'nur ansehen', denied: 'Keine Berechtigung – Änderung zurückgenommen.',
      'role.admin': 'Admin', 'role.editor': 'Bearbeiten', 'role.viewer': 'Ansehen',
    },
    en: {
      h: 'Account & shared profiles', info: 'With an account you share profiles like “Family” with others – accounts are by invitation only.',
      login: 'Sign in', logout: 'Sign out', refresh: 'Refresh', as: 'Signed in as {email}',
      consent: 'Sign in?\nYour e-mail address and the data of shared profiles then go to Supabase (servers in Ireland). Local profiles like “Private” stay on the device.',
      emailQ: 'E-mail address', codeQ: 'Code from the e-mail to {email}', badEmail: 'Please enter a valid e-mail address.',
      noAccount: 'There is no account for this address. Accounts are by invitation only.', tooMany: 'Too many attempts – please wait a moment.',
      badCode: 'Wrong or expired code.', signedIn: 'Signed in', signedOut: 'Signed out',
      logoutQ: 'Sign out?\nThe shared profiles disappear from this device; they stay on the server. Changes not matched yet are lost.',
      offline: 'No connection – please try again later.', failed: 'That did not work ({code}).',
      profiles: '{n} shared profiles', profiles1: '1 shared profile', profiles0: 'Not in any shared profile yet.',
      'st.signedOut': 'Shared · please sign in', 'st.notShared': 'Shared · {topic} not released here',
      'st.syncing': 'Shared · matching …', 'st.synced': 'Shared · matched {time}', 'st.offline': 'Shared · offline, will match later',
      'st.error': 'Shared · matching failed', 'st.viewer': 'view only', denied: 'Not allowed – change taken back.',
      'role.admin': 'Admin', 'role.editor': 'Edit', 'role.viewer': 'View',
    },
  };
  const tr = (k, v) => {
    const s = (TEXT[T.lang()] || TEXT.de)[k] || TEXT.de[k] || k;
    return v ? s.replace(/\{(\w+)\}/g, (m, n) => (n in v ? v[n] : m)) : s;
  };

  // Topics the app offers: <meta name="tool:cloud" content="expenses: Ausgaben | Expenses (own); …">
  const TOPICS = {};
  for (const part of ((document.querySelector('meta[name="tool:cloud"]') || {}).content || '').split(';')) {
    const m = part.trim().match(/^([a-z0-9-]+)\s*:\s*([^|]+)\|\s*([^(]+?)\s*(?:\((own|all)\))?$/);
    if (m) TOPICS[m[1]] = { de: m[2].trim(), en: m[3].trim(), scope: m[4] || 'all' };
  }

  /* ---------- Account ---------- */
  function account() {
    try {
      const a = JSON.parse(localStorage.getItem(ACCOUNT));
      return a && a.refresh_token && a.user && a.user.id ? a : null;
    } catch (_) { return null; }
  }
  function storeAccount(a) {
    try { if (a) localStorage.setItem(ACCOUNT, JSON.stringify(a)); else localStorage.removeItem(ACCOUNT); } catch (_) {}
  }
  const sessionFrom = j => ({
    access_token: j.access_token, refresh_token: j.refresh_token,
    expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
    user: { id: j.user && j.user.id, email: j.user && j.user.email },
  });
  // Owner of the whole project (app_metadata.role = 'owner', set in the dashboard): sees every profile
  function isOwner(a) {
    try { return JSON.parse(atob(a.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).app_metadata.role === 'owner'; } catch (_) { return false; }
  }

  class CloudError extends Error {
    constructor(code, status, body) { super(code); this.code = code; this.status = status; this.body = body; }
  }

  let refreshing = null;
  async function token(force) {
    const a = account();
    if (!a) throw new CloudError('signedOut');
    if (!force && a.access_token && a.expires_at * 1000 - 60000 > Date.now()) return a.access_token;
    // One refresh at a time (refresh tokens are used once)
    refreshing = refreshing || (async () => {
      try {
        const j = await request('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: a.refresh_token }, auth: false });
        storeAccount(sessionFrom(j));
        return j.access_token;
      } catch (e) {
        // Another tab may have used the token already – its new session is in storage then
        const b = account();
        if (b && b.refresh_token !== a.refresh_token) return b.access_token;
        if (e.status === 400 || e.status === 401) { storeAccount(null); T.diag.log('cloud: session ended'); throw new CloudError('signedOut'); }
        throw e;
      } finally { setTimeout(() => { refreshing = null; }, 0); }
    })();
    return refreshing;
  }

  async function request(path, { method = 'GET', body, auth = true, prefer, retried, bearer } = {}) {
    const headers = { apikey: API_KEY };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (prefer) headers.Prefer = prefer;
    if (bearer) headers.Authorization = 'Bearer ' + bearer;
    else if (auth) headers.Authorization = 'Bearer ' + await token();
    let r;
    try {
      r = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'omit', cache: 'no-store' });
    } catch (_) { throw new CloudError('offline'); }
    const text = await r.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch (_) {}
    if (r.status === 401 && auth && !retried) { await token(true); return request(path, { method, body, auth, prefer, retried: true }); }
    if (!r.ok) {
      const code = (json && (json.error_code || json.code || json.error)) || 'http_' + r.status;
      throw new CloudError(String(code), r.status, json);
    }
    return json;
  }
  const rest = (path, o) => request('/rest/v1/' + path, o);

  /* ---------- Shared profiles ---------- */
  const hex = uuid => String(uuid).replace(/-/g, '').toLowerCase();
  const uuid = h => /^[0-9a-f]{32}$/.test(h) ? `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}` : null;
  let lastProfiles = null;
  async function loadProfiles() {
    const a = account();
    if (!a) return null;
    const mine = await rest(`members?select=role,profile:profiles(id,name)&user_id=eq.${a.user.id}`);
    const map = new Map();
    for (const m of mine || []) if (m.profile) map.set(m.profile.id, { id: hex(m.profile.id), name: m.profile.name, role: m.role });
    if (isOwner(a)) for (const p of await rest('profiles?select=id,name&order=name') || [])
      if (!map.has(p.id)) map.set(p.id, { id: hex(p.id), name: p.name, role: 'admin' });
    lastProfiles = [...map.values()].sort((x, y) => x.name.localeCompare(y.name));
    T.profiles.setShared(lastProfiles.map(p => ({ id: p.id, name: p.name })));
    T.diag.log('cloud: profiles', { n: lastProfiles.length });
    return lastProfiles;
  }

  function errorText(e) {
    if (e && e.code === 'offline') return tr('offline');
    return tr('failed', { code: (e && (e.code || e.status)) || '?' });
  }

  async function signIn() {
    if (!await T.confirm(tr('consent'), { ok: tr('login') })) return false;
    const email = ((await T.prompt(tr('emailQ'), { type: 'email', autocomplete: 'email', maxlength: 254 })) || '').trim();
    if (!email) return false;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { T.toast(tr('badEmail')); return false; }
    try {
      await request('/auth/v1/otp', { method: 'POST', body: { email, create_user: false }, auth: false });
    } catch (e) {
      T.diag.log('cloud: code request failed', { code: e.code, status: e.status });
      T.toast(e.status === 429 || e.code === 'over_email_send_rate_limit' ? tr('tooMany')
        : e.status === 400 || e.status === 422 || e.code === 'otp_disabled' || e.code === 'signup_disabled' ? tr('noAccount') : errorText(e));
      return false;
    }
    T.diag.log('cloud: code sent');
    const code = ((await T.prompt(tr('codeQ', { email }), { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 10 })) || '').replace(/\s/g, '');
    if (!code) return false;
    try {
      const j = await request('/auth/v1/verify', { method: 'POST', body: { type: 'email', email, token: code }, auth: false });
      storeAccount(sessionFrom(j));
    } catch (e) {
      T.diag.log('cloud: verify failed', { code: e.code, status: e.status });
      T.toast(e.status === 429 ? tr('tooMany') : e.code === 'offline' ? tr('offline') : tr('badCode'));
      return false;
    }
    T.diag.log('cloud: signed in');
    T.toast(tr('signedIn'));
    try { await loadProfiles(); } catch (e) { T.toast(errorText(e)); }
    renderAccount();
    for (const tp of topics) tp.sync();
    return true;
  }

  async function signOut() {
    if (!await T.confirm(tr('logoutQ'), { ok: tr('logout'), action: 'leave' })) return false;
    const a = account();
    storeAccount(null);
    // End the session on the server too (best effort, not longer than a few seconds: the page may reload next)
    if (a) await Promise.race([request('/auth/v1/logout', { method: 'POST', auth: false, bearer: a.access_token }).catch(() => {}),
      new Promise(r => setTimeout(r, 3000))]);
    lastProfiles = null;
    T.diag.log('cloud: signed out');
    T.toast(tr('signedOut'));
    T.profiles.setShared([]);
    renderAccount();
    return true;
  }

  /* ---------- Menu page "Profile": the account part (common.js draws the list) ---------- */
  let slot = null;
  function renderAccount(el) {
    if (el) slot = el;
    if (!slot) return;
    const a = account();
    const btn = (id, ic, text) => `<button type="button" class="btn" id="${id}">${ic}<span>${T.esc(text)}</span></button>`;
    const n = lastProfiles ? lastProfiles.length : null;
    slot.innerHTML = `<h3>${T.esc(tr('h'))}</h3>` + (a
      ? `<p>${T.esc(tr('as', { email: a.user.email || '' }))}</p>`
        + (n == null ? '' : `<p class="muted">${T.esc(n === 0 ? tr('profiles0') : n === 1 ? tr('profiles1') : tr('profiles', { n }))}</p>`)
        + `<div class="row">${btn('cloudRefresh', T.icon('cloud-download'), tr('refresh'))}${btn('cloudLogout', T.icon('logout'), tr('logout'))}</div>`
      : `<p class="muted">${T.esc(tr('info'))}</p><div class="row">${btn('cloudLogin', T.icon('login'), tr('login'))}</div>`);
    const on = (id, fn) => { const b = slot.querySelector('#' + id); if (b) b.addEventListener('click', fn); };
    on('cloudLogin', () => signIn());
    on('cloudLogout', () => signOut());
    on('cloudRefresh', async () => {
      try { await loadProfiles(); renderAccount(); for (const tp of topics) tp.sync(); } catch (e) { T.toast(errorText(e)); }
    });
  }
  // The list re-renders (language, other tab …) – draw the account part again
  T.profiles.onRender(el => renderAccount(el));

  /* ---------- Topics ---------- */
  // JSON with sorted keys: the database stores jsonb, which does not keep the order of keys
  const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x)
    ? Object.keys(x).sort().reduce((o, key) => { o[key] = x[key]; return o; }, {}) : x);

  const topics = [];
  function topic(name, opt) {
    if (!TOPICS[name]) throw new Error(`cloud: topic "${name}" is missing in <meta name="tool:cloud">`);
    const STORE = `${PREFIX}cloud.${name}.v1`;
    let info = { state: 'local', role: null, at: null };
    let running = null, again = false, timer = 0;
    const label = () => (TOPICS[name][T.lang()] || TOPICS[name].de);

    function setInfo(next) {
      info = Object.assign({}, info, next);
      showStatus();
      if (opt.onStatus) opt.onStatus(info);
    }
    function showStatus() {
      for (const box of document.querySelectorAll('[data-profile-switch]')) {
        let s = box.querySelector('.cloud-status');
        if (info.state === 'local') { if (s) s.remove(); continue; }
        if (!s) { s = document.createElement('span'); s.className = 'cloud-status muted'; s.setAttribute('role', 'status'); box.append(s); }
        const time = info.at ? new Date(info.at).toLocaleTimeString(T.locale(), { hour: '2-digit', minute: '2-digit' }) : '';
        let text = tr('st.' + info.state, { topic: label(), time });
        if (info.role === 'viewer' && info.state !== 'notShared') text += ' · ' + tr('st.viewer');
        s.textContent = text;
      }
    }

    const toMap = data => {
      const m = new Map();
      for (const [k, v] of Object.entries(opt.toRecords(data) || {})) if (v !== undefined) m.set(k, canon(v));
      return m;
    };
    const fromMap = m => opt.fromRecords(Object.fromEntries([...m].map(([k, v]) => [k, JSON.parse(v)])));
    const loadState = () => {
      const s = T.load(STORE, null);
      return s && typeof s === 'object' && s.base && typeof s.base === 'object' ? s : { since: null, base: {} };
    };

    async function run() {
      const active = T.profiles.active();
      if (!active.cloud) { setInfo({ state: 'local', role: null }); return; }
      if (!account()) { setInfo({ state: 'signedOut', role: null }); return; }
      const profile = uuid(active.id);
      setInfo({ state: 'syncing' });
      try {
        const q = `profile_id=eq.${profile}&app=eq.${APP}&topic=eq.${name}`;
        const shared = await rest(`topics?select=topic&${q}`);
        if (!shared || !shared.length) { setInfo({ state: 'notShared', role: null }); return; }
        const role = await rest('rpc/topic_role', { method: 'POST', body: { p_profile: profile, p_app: APP, p_topic: name } });
        info.role = role || null;

        const st = loadState();
        const local = toMap(opt.get());
        let fromServer = false;
        // 1. Fetch what changed on the server (a minute of overlap: rows of slow transactions, dedup by version)
        const since = st.since ? new Date(new Date(st.since).getTime() - 60000).toISOString() : null;
        for (let offset = 0; ; offset += PAGE) {
          const rows = await rest(`records?select=id,key,payload,version,deleted,updated_at&${q}`
            + (since ? `&updated_at=gte.${encodeURIComponent(since)}` : '') + `&order=updated_at.asc,id.asc&limit=${PAGE}&offset=${offset}`) || [];
          for (const r of rows) {
            const b = st.base[r.key];
            if (!st.since || r.updated_at > st.since) st.since = r.updated_at;
            if (b && b.v >= r.version) continue;
            const rj = r.deleted ? null : canon(r.payload);
            const lj = local.has(r.key) ? local.get(r.key) : null;
            // Not changed here since the last match – or never matched (a new device takes the server's state):
            // take the server's state; otherwise the local change wins below
            if ((!b || lj === b.j) && lj !== rj) {
              if (rj === null) local.delete(r.key); else local.set(r.key, rj);
              fromServer = true;
            }
            st.base[r.key] = { id: r.id, v: r.version, j: rj };
          }
          if (rows.length < PAGE) break;
        }
        // 2. Send what changed here
        let denied = 0, sent = 0;
        const keys = new Set([...local.keys(), ...Object.keys(st.base).filter(k => st.base[k].j !== null)]);
        for (const key of keys) {
          const lj = local.has(key) ? local.get(key) : null;
          let b = st.base[key];
          if (lj === (b ? b.j : null)) continue;
          let row = null;
          for (let attempt = 0; attempt < 3 && !row; attempt++) {
            try {
              if (!b) {
                if (lj === null) break;
                const out = await rest('records', { method: 'POST', prefer: 'return=representation',
                  body: { profile_id: profile, app: APP, topic: name, key, payload: JSON.parse(lj) } });
                row = out && out[0];
              } else {
                const out = await rest(`records?id=eq.${b.id}&version=eq.${b.v}`, { method: 'PATCH', prefer: 'return=representation',
                  body: lj === null ? { deleted: true, payload: {} } : { deleted: false, payload: JSON.parse(lj) } });
                row = out && out[0];
              }
            } catch (e) {
              if (e.code === 'offline' || e.code === 'signedOut') throw e;
              if (e.status !== 409 && e.status !== 403 && e.code !== '42501') throw e;
            }
            if (row) break;
            // Not written: someone else was quicker (newer version → try again on top of it) or not allowed
            const cur = (await rest(`records?select=id,key,payload,version,deleted,updated_at&${q}&key=eq.${encodeURIComponent(key)}`) || [])[0];
            const nb = cur ? { id: cur.id, v: cur.version, j: cur.deleted ? null : canon(cur.payload) } : null;
            if (cur && (!b || cur.version !== b.v)) { st.base[key] = b = nb; continue; }
            // Same state as before and still refused: the role does not allow it – back to the server's state
            denied++;
            if (nb && nb.j !== null) local.set(key, nb.j); else local.delete(key);
            if (nb) st.base[key] = nb;
            fromServer = true;
            break;
          }
          if (row) {
            st.base[key] = { id: row.id, v: row.version, j: row.deleted ? null : canon(row.payload) };
            if (!st.since || row.updated_at > st.since) st.since = row.updated_at;
            sent++;
          }
        }
        T.save(STORE, st);
        if (fromServer) opt.set(fromMap(local));
        if (denied) T.toast(tr('denied'));
        T.diag.log('cloud: matched', { topic: name, sent, denied, fromServer });
        setInfo({ state: 'synced', at: Date.now() });
      } catch (e) {
        T.diag.log('cloud: match failed', { topic: name, code: e.code, status: e.status });
        if (e.code === 'signedOut') setInfo({ state: 'signedOut', role: null });
        else setInfo({ state: e.code === 'offline' ? 'offline' : 'error' });
      }
    }

    function sync() {
      if (running) { again = true; return running; }
      running = run().finally(() => {
        running = null;
        if (again) { again = false; sync(); }
      });
      return running;
    }
    function changed() {
      if (!T.profiles.active().cloud) return;
      clearTimeout(timer);
      timer = setTimeout(sync, 800);
    }
    const api = { name, sync, changed, info: () => Object.assign({}, info) };
    topics.push(api);
    T.onLang(showStatus);
    sync();
    return api;
  }

  // Match again when the page comes back, the network returns, and every minute while it is shown
  const syncAll = () => { for (const tp of topics) tp.sync(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncAll(); });
  window.addEventListener('online', syncAll);
  setInterval(() => { if (document.visibilityState === 'visible' && account() && T.profiles.active().cloud) syncAll(); }, EVERY);
  // Signed in or out in another tab
  window.addEventListener('storage', e => { if (e.key === ACCOUNT || e.key === null) { renderAccount(); syncAll(); } });

  // The profile list from the server once per page (memberships may have changed)
  if (account()) loadProfiles().then(() => renderAccount()).catch(e => T.diag.log('cloud: profiles failed', { code: e.code }));

  T.diag.info(() => ({ cloud: { signedIn: !!account(), sharedProfiles: lastProfiles ? lastProfiles.length : null,
    topics: topics.map(tp => Object.assign({ name: tp.name }, tp.info(), { at: undefined })) } }));

  root.Cloud = { topic, signIn, signOut, account: () => { const a = account(); return a ? { id: a.user.id, email: a.user.email } : null; },
    profiles: () => lastProfiles, reload: loadProfiles, TOPICS, URL: BASE };
})(window);
