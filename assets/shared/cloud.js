/* Cloud – shared profiles over Supabase (BACKEND-KONZEPT.md, phase 3). window.Cloud.
   Only for apps with <meta name="tool:cloud"> (build.mjs then allows the connection in the CSP) and
   <meta name="tool:profiles" content="true">. Without signing in nothing leaves the device.
   Account and managing (sign in/out, shared profiles, members, what each app shares) live on one page,
   "Profile & Konto" (profiles/, <meta name="tool:cloud" content="*">): Cloud.mount(element, onUpdate) draws the
   account part there; the topics of every app come from profiles/apps.js (window.PROFILE_APPS, build.mjs).
   An app only matches its topics (Cloud.topic) and shows the state next to "Profil: …".

   No library: the few calls go straight to the REST interfaces with fetch (credentials: 'omit').
     Auth      POST /auth/v1/otp (code by e-mail, create_user: false – accounts only by invitation),
               POST /auth/v1/verify (code → session), POST /auth/v1/token?grant_type=refresh_token, /logout
     Data      /rest/v1/members, /profiles, /topics, /records, /rpc/topic_role – what a person may see or change
               is decided by the database (row level security, supabase/migrations), the app only follows it.
     Accounts  POST /functions/v1/invite (Edge Function, supabase/functions/invite) – only the operator creates accounts
     Files     /storage/v1/object/files/<profile>/<app>/<topic>/<id> – files that belong to the records of a topic
               (Cloud.files, rights as for the records: supabase/migrations/…_files.sql)
     Realtime  wss://…/realtime/v1/websocket (Phoenix protocol, postgres_changes of "records" for the active
               profile) – only announces that something changed; the match itself still goes over REST.
   The publishable key below is public on purpose (it only identifies the project); the secret key never
   leaves Supabase and GitHub.

   Account: localStorage "tools.account.v1" = { access_token, refresh_token, expires_at (s), user: { id, email } }
   – shared by all apps of this origin, not part of a backup. Signing in is a choice of the user (after
   explicit confirmation in the login dialog, explained in the help "Konto & geteilte Profile"), never by an AI agent.

   Shared profiles: the profiles of the account are entries of the local profile list (Tools.profiles.setShared)
   with id = the profile's uuid without dashes – the app keeps its data in them like in a local profile, and
   the topics the profile shares are matched with the server:

     const topic = Cloud.topic('expenses', {
       get: () => data,                          // the app's current data
       set: next => { data = next; save(); render(); },   // data after changes from the server
       toRecords: data => ({ key: payload, … }), // one record per entry (JSON, ≤ 100 kB each)
       fromRecords: map => data,                 // the other way round (map: { key: payload })
       merge: (base, server, local) => payload,  // optional: one record changed here and on the server
     });
     topic.changed(saved)   pass the result of saving each local change (debounced)
     topic.sync()      match now; also at start, when the page becomes visible, back online and every minute
     topic.info()      { state, role, at } – state: local | signedOut | notShared | syncing | synced | storage | offline | error
     While the page is shown, a Realtime connection announces changes of other devices within a second or two;
     without it (blocked, offline, page hidden) the minute's match catches up.

   Matching (per record): the last state seen on the server is kept as the base ("<prefix>cloud.<topic>.v1", in
   the profile like all app data). A record that differs locally from its base is sent with the base's version
   (update … where version = n); a record that changed on the server and not locally is taken over. Both
   changed: opt.merge joins both if the app gives it, otherwise the local change wins (it is the later one);
   the result is sent on top. A record this device never matched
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
  const PAGE = 1000, EVERY = 60000, EVERY_LIVE = 300000;

  const TEXT = {
    de: {
      h: 'Konto & geteilte Profile', info: 'Mit einem Konto teilst du Profile wie „Familie“ mit anderen – Konten gibt es nur auf Einladung.',
      login: 'Anmelden', logout: 'Abmelden', refresh: 'Aktualisieren', as: 'Angemeldet als {email}',
      consent: 'Mit „Code senden“ übermittelst du deine E-Mail-Adresse und nach Anmeldung die Daten geteilter Profile an Supabase (Server in Irland). Lokale Profile wie „Privat“ bleiben auf dem Gerät.',
      emailQ: 'E-Mail-Adresse', codeQ: '6-stelliger Code aus der E-Mail', cancel: 'Abbrechen',
      sendCode: 'Code senden', editEmail: 'E-Mail ändern', resend: 'Code erneut senden', sent: 'Nach der sechsten Ziffer wirst du automatisch angemeldet.', enterCode: 'Bitte den Code eingeben.', badEmail: 'Bitte eine gültige E-Mail-Adresse eingeben.',
      noAccount: 'Für diese Adresse gibt es kein Konto. Konten gibt es nur auf Einladung.', tooMany: 'Zu viele Versuche – bitte kurz warten.',
      badCode: 'Code falsch oder abgelaufen.', signedIn: 'Angemeldet', signedOut: 'Abgemeldet',
      logoutQ: 'Abmelden?\nDie geteilten Profile verschwinden von diesem Gerät, auf dem Server bleiben sie. Änderungen, die noch nicht abgeglichen sind, gehen verloren.',
      offline: 'Keine Verbindung – später nochmal versuchen.', oops: 'Hat nicht geklappt', failed: 'Fehlercode: {code}',
      profiles: '{n} geteilte Profile', profiles1: '1 geteiltes Profil', profiles0: 'Noch in keinem geteilten Profil.',
      'st.signedOut': 'Geteilt · bitte anmelden', 'st.notShared': 'Geteilt · {topic} hier nicht freigegeben',
      'st.syncing': 'Geteilt · wird abgeglichen …', 'st.synced': 'Geteilt · abgeglichen {time}', 'st.offline': 'Geteilt · offline, wird später abgeglichen',
      'st.storage': 'Geteilt · Speicherfehler, bitte Speicherplatz prüfen',
      'st.error': 'Geteilt · Abgleich gestört', 'st.viewer': 'nur ansehen', denied: 'Keine Berechtigung – Änderung zurückgenommen.',
      'role.admin': 'Admin', 'role.editor': 'Bearbeiten', 'role.viewer': 'Ansehen',
      manage: 'Verwalten', yourRole: 'Deine Rolle: {role}', create: 'Geteiltes Profil anlegen', createQ: 'Name des geteilten Profils',
      created: '„{name}“ angelegt', members: 'Mitglieder', you: '{name} (du)', addH: 'Mitglied aufnehmen', email: 'E-Mail-Adresse',
      roleL: 'Rolle', add: 'Aufnehmen', added: '{name} aufgenommen', removed: '{name} entfernt', roleOf: 'Rolle von {name}', removeL: '{name} entfernen',
      notFound: 'Kein Konto mit dieser Adresse. Neue Konten lädt der Betreiber ein.',
      invite: 'Person einladen', inviteQ: 'E-Mail-Adresse der Person\nSie bekommt ein Konto und eine Einladung per E-Mail.', inviteOk: 'Einladen',
      invited: 'Einladung an {email} verschickt', hasAccount: 'Diese Adresse hat schon ein Konto.', inviteFailed: 'Einladen hat nicht geklappt – bitte nochmal versuchen.',
      inviteAddQ: 'Für {email} gibt es noch kein Konto. Einladen und aufnehmen?\nDie Person bekommt eine Einladung per E-Mail.', already: '{name} ist schon dabei.',
      lastAdmin: 'Ein Profil braucht mindestens einen Admin.', denied2: 'Keine Berechtigung.',
      shareH: 'In den Apps teilen', shareL: '{topic} teilen', scopeL: 'Ändern dürfen', 'scope.all': 'alle Einträge (Editoren)',
      'scope.own': 'nur eigene Einträge (Admins alle)', sharedYes: '{topic}: geteilt', sharedNo: '{topic}: nicht geteilt',
      unshareQ: '{topic} in „{name}“ nicht mehr teilen?\nDie geteilten Einträge werden auf dem Server gelöscht; auf den Geräten bleibt die letzte Fassung.',
      rename: 'Umbenennen', renameQ: 'Neuer Name für „{name}“', leave: 'Verlassen', leaveQ: '„{name}“ verlassen?\nDie geteilten Daten verschwinden von deinen Geräten.',
      left: '„{name}“ verlassen', del: 'Profil löschen', delQ: 'Geteiltes Profil „{name}“ löschen?\nAlle Mitgliedschaften und geteilten Einträge werden auf dem Server gelöscht.',
      deleted: '„{name}“ gelöscht', close: 'Schließen', loading: 'Wird geladen …',
    },
    en: {
      h: 'Account & shared profiles', info: 'With an account you share profiles like “Family” with others – accounts are by invitation only.',
      login: 'Sign in', logout: 'Sign out', refresh: 'Refresh', as: 'Signed in as {email}',
      consent: '“Send code” sends your e-mail address and, after sign-in, shared profile data to Supabase (servers in Ireland). Local profiles like “Private” stay on the device.',
      emailQ: 'E-mail address', codeQ: '6-digit code from the e-mail', cancel: 'Cancel',
      sendCode: 'Send code', editEmail: 'Change e-mail', resend: 'Resend code', sent: 'You’ll sign in automatically after the sixth digit.', enterCode: 'Please enter the code.', badEmail: 'Please enter a valid e-mail address.',
      noAccount: 'There is no account for this address. Accounts are by invitation only.', tooMany: 'Too many attempts – please wait a moment.',
      badCode: 'Wrong or expired code.', signedIn: 'Signed in', signedOut: 'Signed out',
      logoutQ: 'Sign out?\nThe shared profiles disappear from this device; they stay on the server. Changes not matched yet are lost.',
      offline: 'No connection – please try again later.', oops: 'That did not work', failed: 'Error code: {code}',
      profiles: '{n} shared profiles', profiles1: '1 shared profile', profiles0: 'Not in any shared profile yet.',
      'st.signedOut': 'Shared · please sign in', 'st.notShared': 'Shared · {topic} not released here',
      'st.syncing': 'Shared · matching …', 'st.synced': 'Shared · matched {time}', 'st.offline': 'Shared · offline, will match later',
      'st.storage': 'Shared · could not save, check storage space',
      'st.error': 'Shared · matching failed', 'st.viewer': 'view only', denied: 'Not allowed – change taken back.',
      'role.admin': 'Admin', 'role.editor': 'Edit', 'role.viewer': 'View',
      manage: 'Manage', yourRole: 'Your role: {role}', create: 'Create shared profile', createQ: 'Name of the shared profile',
      created: '“{name}” created', members: 'Members', you: '{name} (you)', addH: 'Add member', email: 'E-mail address',
      roleL: 'Role', add: 'Add', added: '{name} added', removed: '{name} removed', roleOf: 'Role of {name}', removeL: 'Remove {name}',
      notFound: 'No account with this address. New accounts are invited by the operator.',
      invite: 'Invite person', inviteQ: 'E-mail address of the person\nThey get an account and an invitation by e-mail.', inviteOk: 'Invite',
      invited: 'Invitation sent to {email}', hasAccount: 'This address already has an account.', inviteFailed: 'Inviting did not work – please try again.',
      inviteAddQ: 'There is no account for {email} yet. Invite and add?\nThe person gets an invitation by e-mail.', already: '{name} is already in.',
      lastAdmin: 'A profile needs at least one admin.', denied2: 'Not allowed.',
      shareH: 'Share in the apps', shareL: 'Share {topic}', scopeL: 'Who may change', 'scope.all': 'all entries (editors)',
      'scope.own': 'own entries only (admins all)', sharedYes: '{topic}: shared', sharedNo: '{topic}: not shared',
      unshareQ: 'Stop sharing {topic} in “{name}”?\nThe shared entries are deleted on the server; the devices keep the last version.',
      rename: 'Rename', renameQ: 'New name for “{name}”', leave: 'Leave', leaveQ: 'Leave “{name}”?\nThe shared data disappears from your devices.',
      left: 'Left “{name}”', del: 'Delete profile', delQ: 'Delete the shared profile “{name}”?\nAll memberships and shared entries are deleted on the server.',
      deleted: '“{name}” deleted', close: 'Close', loading: 'Loading …',
    },
  };
  const tr = (k, v) => {
    const s = (TEXT[T.lang()] || TEXT.de)[k] || TEXT.de[k] || k;
    return v ? s.replace(/\{(\w+)\}/g, (m, n) => (n in v ? v[n] : m)) : s;
  };

  // Topics the app offers: <meta name="tool:cloud" content="expenses: Ausgaben | Expenses (own); …">
  // ("*" = the page "Profile & Konto": no topics of its own, it manages those of every app)
  const META = ((document.querySelector('meta[name="tool:cloud"]') || {}).content || '').trim();
  const MANAGER = META === '*';
  const TOPICS = {};
  for (const part of MANAGER ? [] : META.split(';')) {
    const m = part.trim().match(/^([a-z0-9-]+)\s*:\s*([^|]+)\|\s*([^(]+?)\s*(?:\((own|all)\))?$/);
    if (m) TOPICS[m[1]] = { de: m[2].trim(), en: m[3].trim(), scope: m[4] || 'all' };
  }
  // What can be released in a shared profile: the topics of every app with tool:cloud (on the manager page)
  const SHARE = MANAGER
    ? (root.PROFILE_APPS || []).filter(a => a.topics).map(a => ({ app: a.id, title: { de: a.title, en: a.titleEn }, topics: a.topics }))
    : [];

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

  // A problem stays until it is read; the next successful step takes it away (done)
  let problem = null;
  const oops = text => { problem = T.message({ kind: 'err', key: 'cloud', title: tr('oops'), text }); };
  const done = text => { if (problem) problem.close(); problem = null; T.toast(text); };
  function errorText(e) {
    if (e && e.code === 'offline') return tr('offline');
    return tr('failed', { code: (e && (e.code || e.status)) || '?' });
  }

  // Keep both steps in one dialog. No native form submission under form-action 'none'.
  function loginDialog() {
    return new Promise(resolve => {
      const dlg = document.createElement('dialog');
      dlg.className = 'dialog';
      dlg.id = 'cloudSignIn';
      dlg.setAttribute('aria-labelledby', 'loginTitle');
      const label = key => T.esc(tr(key));
      dlg.innerHTML = `<div class="dialog-body">
        <h2 class="dialog-title" id="loginTitle">${label('login')}</h2>
        <p id="loginConsent" class="muted">${label('consent')}</p>
        <div class="form-field"><label for="loginEmail">${label('emailQ')}</label>
          <input id="loginEmail" type="email" autocomplete="email" maxlength="254" aria-describedby="loginConsent" autofocus></div>
        <div class="form-field" hidden><label for="loginCode">${label('codeQ')}</label>
          <div class="login-digits">
            <input id="loginCode" type="text" inputmode="numeric" autocomplete="one-time-code" aria-describedby="loginStatus">
            ${'<span aria-hidden="true"></span>'.repeat(6)}
          </div></div>
        <p class="form-error" role="alert" hidden></p>
        <p id="loginStatus" class="muted" role="status" hidden></p>
        <div class="row" hidden>
          <button type="button" class="btn" id="loginEdit">${T.icon('pencil')}<span>${label('editEmail')}</span></button>
          <button type="button" class="btn" id="loginResend">${T.icon('refresh')}<span>${label('resend')}</span></button>
        </div></div>
        <div class="dialog-actions">
          <button type="button" class="btn" id="loginCancel">${T.icon('x')}<span>${label('cancel')}</span></button>
          <button type="button" class="btn primary" id="loginNext">${T.icon('login')}<span>${label('sendCode')}</span></button>
        </div>`;
      const find = sel => dlg.querySelector(sel);
      const email = find('#loginEmail'), code = find('#loginCode'), next = find('#loginNext');
      const edit = find('#loginEdit'), resend = find('#loginResend');
      const error = find('[role=alert]'), status = find('[role=status]');
      const field = code.closest('.form-field');
      const cells = code.parentElement.querySelectorAll('span');
      function drawCode() {
        cells.forEach((cell, i) => {
          cell.textContent = code.value[i] || '';
          cell.classList.toggle('active', i === code.selectionStart || (i > code.selectionStart && i < code.selectionEnd));
        });
      }
      function step(verify) {
        email.readOnly = verify;
        field.hidden = edit.parentElement.hidden = !verify;
        find('#loginConsent').hidden = verify;
        next.hidden = verify;
        next.lastElementChild.textContent = tr('sendCode');
        error.hidden = status.hidden = true;
        code.value = '';
        drawCode();
        (verify ? code : email).focus();
      }
      async function submit(again = false) {
        if (next.disabled || !dlg.open) return;
        const verify = !field.hidden && !again;
        const address = email.value.trim(), token = code.value.replace(/\s/g, '');
        error.hidden = status.hidden = true;
        const input = verify ? code : email;
        function fail(message) {
          error.textContent = message;
          error.hidden = false;
          if (!input.readOnly) { input.focus(); input.select(); }
        }
        if (!validEmail(address)) return fail(tr('badEmail'));
        if (verify && token.length !== 6) return fail(tr('enterCode'));
        next.disabled = edit.disabled = resend.disabled = code.readOnly = email.readOnly = true;
        status.textContent = tr('loading');
        status.hidden = false;
        try {
          const body = verify ? { type: 'email', email: address, token } : { email: address, create_user: false };
          const result = await request(verify ? '/auth/v1/verify' : '/auth/v1/otp', { method: 'POST', body, auth: false });
          if (!dlg.open) return;
          if (verify) {
            storeAccount(sessionFrom(result));
            dlg.close('ok');
          } else {
            T.diag.log('cloud: code sent');
            code.readOnly = false;
            step(true);
            status.textContent = tr('sent');
            status.hidden = false;
          }
        } catch (e) {
          if (!dlg.open) return;
          T.diag.log(verify ? 'cloud: verify failed' : 'cloud: code request failed', { code: e.code, status: e.status });
          status.hidden = true;
          input.readOnly = again;
          if (verify && (e.status === 429 || e.code === 'offline')) {
            next.lastElementChild.textContent = tr('login');
            next.hidden = false;
          }
          if (verify && e.status !== 429 && e.code !== 'offline') {
            code.value = '';
            drawCode();
          }
          if (e.status === 429 || e.code === 'over_email_send_rate_limit') fail(tr('tooMany'));
          else if (verify) fail(tr(e.code === 'offline' ? 'offline' : 'badCode'));
          else fail(e.status === 400 || e.status === 422 || e.code === 'otp_disabled' || e.code === 'signup_disabled' ? tr('noAccount') : errorText(e));
        } finally {
          next.disabled = edit.disabled = resend.disabled = code.readOnly = false;
        }
      }
      // Keep native editing, paste and OTP autofill on one input, including leading zeroes.
      function updateCode() {
        const digits = code.value.replace(/\D/g, '');
        if (digits.length > 6) {
          code.value = '';
          drawCode();
          return;
        }
        next.hidden = true;
        if (code.value !== digits) code.value = digits;
        error.hidden = true;
        drawCode();
        if (digits.length === 6) submit();
      }
      code.addEventListener('input', e => { if (!e.isComposing) updateCode(); });
      code.addEventListener('selectionchange', drawCode);
      code.addEventListener('paste', e => {
        const digits = e.clipboardData.getData('text').replace(/\s/g, '');
        if (/^\d{1,5}$/.test(digits)) return;
        e.preventDefault();
        if (!/^\d{6}$/.test(digits) || code.readOnly) return;
        code.value = digits;
        updateCode();
      });
      next.onclick = () => submit();
      edit.onclick = () => step(false);
      resend.onclick = () => submit(true);
      find('#loginCancel').onclick = () => dlg.close();
      for (const input of [email, code]) {
        input.addEventListener('keydown', e => {
          if (e.key === 'Enter' && !e.isComposing && !e.repeat) { e.preventDefault(); submit(); }
        });
      }
      dlg.addEventListener('close', () => { dlg.remove(); resolve(dlg.returnValue === 'ok'); });
      document.body.append(dlg);
      dlg.showModal();
    });
  }

  async function signIn() {
    if (document.getElementById('cloudSignIn') || !await loginDialog()) return false;
    T.diag.log('cloud: signed in');
    done(tr('signedIn'));
    try { await loadProfiles(); } catch (e) { oops(errorText(e)); }
    renderAccount();
    for (const tp of topics) tp.sync();
    for (const r of rooms) r.check();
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
    done(tr('signedOut'));
    T.profiles.setShared([]);
    renderAccount();
    for (const r of rooms) r.check();
    return true;
  }

  /* ---------- Page "Profile & Konto": the account part (Cloud.mount) ---------- */
  let slot = null, onUpdate = null;
  function renderAccount() {
    if (onUpdate) try { onUpdate(); } catch (_) {}
    if (!slot) return;
    const a = account();
    const btn = (id, ic, text) => `<button type="button" class="btn" id="${id}">${ic}<span>${T.esc(text)}</span></button>`;
    const n = lastProfiles ? lastProfiles.length : null;
    slot.innerHTML = (a
      ? `<p>${T.esc(tr('as', { email: a.user.email || '' }))}</p>`
        + (n == null ? '' : `<p class="muted">${T.esc(n === 0 ? tr('profiles0') : n === 1 ? tr('profiles1') : tr('profiles', { n }))}</p>`)
        + (n ? `<ul class="list-rows" id="cloudProfiles">${lastProfiles.map(p => `<li><button type="button" class="open" data-manage="${T.esc(p.id)}"`
          + ` aria-label="${T.esc(tr('manage') + ': ' + p.name)}"><span class="name">${T.esc(p.name)}</span>`
          + `<span class="meta">${T.esc(tr('role.' + p.role))} · ${T.esc(tr('manage'))}</span></button></li>`).join('')}</ul>` : '')
        + `<div class="row">${isOwner(a) ? btn('cloudCreate', T.icon('users-plus'), tr('create')) + btn('cloudInvite', T.icon('user-plus'), tr('invite')) : ''}`
        + `${btn('cloudRefresh', T.icon('cloud-download'), tr('refresh'))}${btn('cloudLogout', T.icon('logout'), tr('logout'))}</div>`
      : `<p class="muted">${T.esc(tr('info'))}</p><div class="row">${btn('cloudLogin', T.icon('login'), tr('login'))}</div>`);
    const on = (id, fn) => { const b = slot.querySelector('#' + id); if (b) b.addEventListener('click', fn); };
    on('cloudLogin', () => signIn());
    on('cloudLogout', () => signOut());
    on('cloudCreate', () => createProfile());
    on('cloudInvite', () => invitePerson());
    for (const b of slot.querySelectorAll('[data-manage]')) b.addEventListener('click', () => manage(b.dataset.manage));
    on('cloudRefresh', async () => {
      try { await loadProfiles(); renderAccount(); for (const tp of topics) tp.sync(); } catch (e) { oops(errorText(e)); }
    });
  }
  function mount(el, fn) {
    slot = el; onUpdate = fn || null;
    renderAccount();
    T.onLang(() => renderAccount());
  }

  /* ---------- Managing shared profiles (phase 4) ----------
     What a button does is checked by the database (RLS, supabase/migrations): the operator creates and deletes
     profiles and invites people (new accounts, Edge Function invite), admins add members (existing accounts, found by e-mail with find_account), change roles, release
     topics and rename; everyone may leave. Every change asks the server and shows what it answered. */
  const refreshAll = async () => { await loadProfiles(); renderAccount(); for (const tp of topics) tp.sync(); };
  // A write the server refused without an error (RLS leaves the row out): [] back with return=representation
  const wrote = rows => { if (!rows || !rows.length) throw new CloudError('denied'); return rows; };
  function actionError(e) {
    T.diag.log('cloud: manage failed', { code: e.code, status: e.status });
    if (e.body && /last_admin/.test(e.body.message || '')) return tr('lastAdmin');
    if (e.code === 'account_exists') return tr('hasAccount');
    if (e.code === 'bad_email') return tr('badEmail');
    if (e.code === 'invite_failed' || e.code === 'confirm_failed') return tr('inviteFailed');
    if (e.status === 429) return tr('tooMany');
    if (e.code === 'denied' || e.code === '42501' || e.status === 403) return tr('denied2');
    return errorText(e);
  }

  // New account for an address (operator only, checked in supabase/functions/invite); the person gets an e-mail
  const validEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
  async function inviteAccount(email) {
    await request('/functions/v1/invite', { method: 'POST', body: { email } });
    T.diag.log('cloud: person invited');
    done(tr('invited', { email }));
  }
  async function invitePerson() {
    const email = ((await T.prompt(tr('inviteQ'), { type: 'email', autocomplete: 'off', maxlength: 254, ok: tr('inviteOk') })) || '').trim();
    if (!email) return;
    if (!validEmail(email)) { oops(tr('badEmail')); return; }
    try { await inviteAccount(email); } catch (e) { oops(actionError(e)); }
  }

  async function createProfile() {
    const name = ((await T.prompt(tr('createQ'), { maxlength: 60 })) || '').trim().slice(0, 60);
    if (!name) return;
    try {
      const row = wrote(await rest('profiles', { method: 'POST', prefer: 'return=representation', body: { name } }))[0];
      T.diag.log('cloud: profile created');
      done(tr('created', { name }));
      await refreshAll();
      manage(hex(row.id));
    } catch (e) { oops(actionError(e)); }
  }

  let dlg = null;
  function manage(id) {
    const p = (lastProfiles || []).find(x => x.id === id);
    const a = account();
    if (!p || !a) return;
    const profile = uuid(id), admin = p.role === 'admin' || isOwner(a);
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'dialog'; dlg.id = 'cloudManage'; dlg.setAttribute('aria-labelledby', 'cloudManageH');
      document.body.append(dlg);
    }
    const roleSelect = (cls, value, label) => `<select class="${cls}" aria-label="${T.esc(label)}">`
      + ['admin', 'editor', 'viewer'].map(r => `<option value="${r}"${r === value ? ' selected' : ''}>${T.esc(tr('role.' + r))}</option>`).join('') + '</select>';
    dlg.innerHTML = `<div class="dialog-head"><h2 id="cloudManageH">${T.esc(p.name)}</h2>`
      + `<button type="button" class="head-btn" data-close aria-label="${T.esc(tr('close'))}" title="${T.esc(tr('close'))}">${T.icon('x')}</button></div>`
      + `<div class="dialog-body"><p class="muted">${T.esc(tr('yourRole', { role: tr('role.' + p.role) }))}</p>`
      + `<h3>${T.esc(tr('members'))}</h3><ul class="list-rows" id="cmMembers"><li class="muted">${T.esc(tr('loading'))}</li></ul>`
      + (admin ? `<h3>${T.esc(tr('addH'))}</h3><form id="cmAdd" novalidate>`
        + `<div class="form-field"><label for="cmEmail">${T.esc(tr('email'))}</label><input id="cmEmail" type="email" autocomplete="off" maxlength="254"></div>`
        + `<div class="form-field"><label for="cmRole">${T.esc(tr('roleL'))}</label>${roleSelect('', 'editor', tr('roleL')).replace('<select class=""', '<select id="cmRole"')}</div>`
        + `<p class="form-error" id="cmErr" hidden></p>`
        + `<div class="row"><button type="submit" class="btn">${T.icon('user-plus')}<span>${T.esc(tr('add'))}</span></button></div></form>` : '')
      + (SHARE.length ? `<h3>${T.esc(tr('shareH'))}</h3><div id="cmTopics"></div>` : '')
      + '</div><div class="dialog-actions">'
      + (isOwner(a) ? `<button type="button" class="btn danger" id="cmDelete">${T.icon('trash')}<span>${T.esc(tr('del'))}</span></button>` : '')
      + (admin ? `<button type="button" class="btn" id="cmRename">${T.icon('pencil')}<span>${T.esc(tr('rename'))}</span></button>` : '')
      + `<button type="button" class="btn" id="cmLeave">${T.icon('logout')}<span>${T.esc(tr('leave'))}</span></button></div>`;
    const $d = sel => dlg.querySelector(sel);

    async function loadMembers() {
      const ul = $d('#cmMembers');
      try {
        const rows = await rest(`members?select=user_id,role,account:accounts(display_name)&profile_id=eq.${profile}&order=added_at`) || [];
        ul.innerHTML = rows.map(m => {
          const name = (m.account && m.account.display_name) || '?', me = m.user_id === a.user.id;
          const label = me ? tr('you', { name }) : name;
          return `<li data-user="${T.esc(m.user_id)}" data-role="${m.role}" data-name="${T.esc(name)}"><span class="open"><span class="name">${T.esc(label)}</span>`
            + (admin ? '' : `<span class="meta">${T.esc(tr('role.' + m.role))}</span>`) + '</span>'
            + (admin ? roleSelect('cm-role', m.role, tr('roleOf', { name })) : '')
            + (admin && !me ? `<button type="button" class="btn icon cm-remove" aria-label="${T.esc(tr('removeL', { name }))}" title="${T.esc(tr('removeL', { name }))}">${T.icon('trash')}</button>` : '')
            + '</li>';
        }).join('');
      } catch (e) { ul.innerHTML = `<li class="muted">${T.esc(actionError(e))}</li>`; }
    }
    async function loadTopics() {
      const box = $d('#cmTopics');
      if (!box) return;
      let html = '';
      for (const a of SHARE) {
        let on = [];
        try { on = await rest(`topics?select=topic,edit_scope&profile_id=eq.${profile}&app=eq.${a.app}`) || []; } catch (e) { box.textContent = actionError(e); return; }
        html += `<h4>${T.esc(a.title[T.lang()] || a.title.de)}</h4>` + Object.entries(a.topics).map(([name, def]) => {
          const label = def[T.lang()] || def.de, cur = on.find(x => x.topic === name), key = `${a.app}-${name}`;
          if (!admin) return `<p>${T.esc(tr(cur ? 'sharedYes' : 'sharedNo', { topic: label }))}</p>`;
          return `<label class="check"><input type="checkbox" class="cm-share" data-app="${a.app}" data-topic="${name}"${cur ? ' checked' : ''}><span>${T.esc(tr('shareL', { topic: label }))}</span></label>`
            + (cur ? `<div class="form-field"><label for="cmScope-${key}">${T.esc(tr('scopeL'))}</label><select id="cmScope-${key}" class="cm-scope" data-app="${a.app}" data-topic="${name}">`
              + ['all', 'own'].map(v => `<option value="${v}"${cur.edit_scope === v ? ' selected' : ''}>${T.esc(tr('scope.' + v))}</option>`).join('') + '</select></div>' : '');
        }).join('');
      }
      box.innerHTML = html;
    }

    dlg.onchange = async e => {
      const t = e.target;
      try {
        if (t.matches('.cm-role')) {
          const li = t.closest('li');
          await rest(`members?profile_id=eq.${profile}&user_id=eq.${li.dataset.user}`, { method: 'PATCH', prefer: 'return=representation', body: { role: t.value } }).then(wrote);
          T.diag.log('cloud: role changed');
          if (li.dataset.user === a.user.id) await refreshAll();
          await loadMembers();
        } else if (t.matches('.cm-share')) {
          const app = t.dataset.app, name = t.dataset.topic;
          const def = (SHARE.find(a => a.app === app) || { topics: {} }).topics[name];
          if (!def) return;
          const label = def[T.lang()] || def.de;
          if (t.checked) {
            await rest('topics', { method: 'POST', prefer: 'return=representation', body: { profile_id: profile, app, topic: name, edit_scope: def.scope } }).then(wrote);
          } else {
            if (!await T.confirm(tr('unshareQ', { topic: label, name: p.name }), { action: 'delete' })) { t.checked = true; return; }
            await rest(`topics?profile_id=eq.${profile}&app=eq.${app}&topic=eq.${name}`, { method: 'DELETE', prefer: 'return=representation' }).then(wrote);
          }
          T.diag.log('cloud: topic ' + (t.checked ? 'shared' : 'unshared'));
          await loadTopics();
          for (const tp of topics) tp.sync();
        } else if (t.matches('.cm-scope')) {
          await rest(`topics?profile_id=eq.${profile}&app=eq.${t.dataset.app}&topic=eq.${t.dataset.topic}`, { method: 'PATCH', prefer: 'return=representation', body: { edit_scope: t.value } }).then(wrote);
        }
      } catch (err) { oops(actionError(err)); loadMembers(); loadTopics(); }
    };
    dlg.onclick = async e => {
      const rm = e.target.closest('.cm-remove');
      if (!rm) return;
      const li = rm.closest('li'), user = li.dataset.user, role = li.dataset.role, name = li.dataset.name;
      try {
        await rest(`members?profile_id=eq.${profile}&user_id=eq.${user}`, { method: 'DELETE', prefer: 'return=representation' }).then(wrote);
        T.diag.log('cloud: member removed');
        await loadMembers();
        T.undo(tr('removed', { name }), async () => {
          try { await rest('members', { method: 'POST', prefer: 'return=representation', body: { profile_id: profile, user_id: user, role } }).then(wrote); await loadMembers(); }
          catch (err) { oops(actionError(err)); }
        });
      } catch (err) { oops(actionError(err)); }
    };
    const addForm = $d('#cmAdd');
    if (addForm) addForm.addEventListener('submit', async e => {
      e.preventDefault();
      const err = $d('#cmErr'), email = $d('#cmEmail').value.trim();
      const fail = text => { err.textContent = text; err.hidden = false; };
      err.hidden = true;
      if (!validEmail(email)) { fail(tr('badEmail')); return; }
      try {
        const find = async () => (await rest('rpc/find_account', { method: 'POST', body: { p_email: email } }) || [])[0];
        let found = await find();
        if (!found && isOwner(a)) {
          if (!await T.confirm(tr('inviteAddQ', { email }), { ok: tr('inviteOk') })) return;
          await inviteAccount(email);
          found = await find();
        }
        if (!found) { fail(tr('notFound')); return; }
        try {
          await rest('members', { method: 'POST', prefer: 'return=representation', body: { profile_id: profile, user_id: found.id, role: $d('#cmRole').value } }).then(wrote);
        } catch (x) {
          if (x.status === 409 || x.code === '23505') { fail(tr('already', { name: found.display_name })); return; }
          throw x;
        }
        T.diag.log('cloud: member added');
        $d('#cmEmail').value = '';
        done(tr('added', { name: found.display_name }));
        await loadMembers();
      } catch (x) { fail(actionError(x)); }
    });
    const click = (sel, fn) => { const b = $d(sel); if (b) b.addEventListener('click', fn); };
    click('#cmRename', async () => {
      const name = ((await T.prompt(tr('renameQ', { name: p.name }), { value: p.name, maxlength: 60 })) || '').trim().slice(0, 60);
      if (!name || name === p.name) return;
      try {
        await rest(`profiles?id=eq.${profile}`, { method: 'PATCH', prefer: 'return=representation', body: { name } }).then(wrote);
        await refreshAll();
        manage(id);
      } catch (e) { oops(actionError(e)); }
    });
    click('#cmLeave', async () => {
      if (!await T.confirm(tr('leaveQ', { name: p.name }), { ok: tr('leave'), action: 'leave' })) return;
      try {
        await rest(`members?profile_id=eq.${profile}&user_id=eq.${a.user.id}`, { method: 'DELETE', prefer: 'return=representation' }).then(wrote);
        T.diag.log('cloud: left profile');
        dlg.close();
        done(tr('left', { name: p.name }));
        await refreshAll();
      } catch (e) { oops(actionError(e)); }
    });
    click('#cmDelete', async () => {
      if (!await T.confirm(tr('delQ', { name: p.name }), { action: 'delete' })) return;
      try {
        await rest(`profiles?id=eq.${profile}`, { method: 'DELETE', prefer: 'return=representation' }).then(wrote);
        T.diag.log('cloud: profile deleted');
        dlg.close();
        done(tr('deleted', { name: p.name }));
        await refreshAll();
      } catch (e) { oops(actionError(e)); }
    });
    if (!dlg.open) dlg.showModal();
    loadMembers();
    loadTopics();
  }

  /* ---------- Topics ---------- */
  // JSON with sorted keys: the database stores jsonb, which does not keep the order of keys
  const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x)
    ? Object.keys(x).sort().reduce((o, key) => { o[key] = x[key]; return o; }, {}) : x);

  const topics = [];
  function topic(name, opt) {
    if (!TOPICS[name]) throw new Error(`cloud: topic "${name}" is missing in <meta name="tool:cloud">`);
    const STORE = `${PREFIX}cloud.${name}.v1`;
    let info = { state: 'local', role: null, at: null };
    let running = null, again = false, timer = 0, unsaved = false;
    const label = () => (TOPICS[name][T.lang()] || TOPICS[name].de);

    function setInfo(next) {
      info = Object.assign({}, info, next);
      showStatus();
      rtUpdate();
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
    // Both sides changed one record since the base: opt.merge(base, server, local) joins them (all three as
    // parsed payloads); without it, or when a side deleted the record, the local state wins
    const merge = (bj, rj, lj) => {
      if (!opt.merge || bj === null || rj === null || lj === null) return lj;
      try {
        const m = opt.merge(JSON.parse(bj), JSON.parse(rj), JSON.parse(lj));
        return m === undefined ? lj : canon(m);
      } catch (e) { T.diag.log('cloud: merge failed', { topic: name, error: String(e && e.message || e) }); return lj; }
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
      if (unsaved) { setInfo({ state: 'storage' }); return; }
      const profile = uuid(active.id);
      setInfo({ state: 'syncing' });
      try {
        const q = `profile_id=eq.${profile}&app=eq.${APP}&topic=eq.${name}`;
        const shared = await rest(`topics?select=topic&${q}`);
        // Not (or no longer) released: forget the last match – released again later, the device starts afresh
        if (!shared || !shared.length) { T.remove(STORE); setInfo({ state: 'notShared', role: null }); return; }
        const role = await rest('rpc/topic_role', { method: 'POST', body: { p_profile: profile, p_app: APP, p_topic: name } });
        info.role = role || null;

        const st = loadState();
        const start = toMap(opt.get());
        const local = new Map(start);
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
            } else if (b && lj !== rj) {
              // Changed here and there: the app may join both (e.g. ticks in different entries of one list)
              const mj = merge(b.j, rj, lj);
              if (mj !== lj) { local.set(r.key, mj); fromServer = true; }
            }
            st.base[r.key] = { id: r.id, v: r.version, j: rj };
          }
          if (rows.length < PAGE) break;
        }
        // 2. Send what changed here
        let denied = 0, sent = 0;
        const keys = new Set([...local.keys(), ...Object.keys(st.base).filter(k => st.base[k].j !== null)]);
        for (const key of keys) {
          let lj = local.has(key) ? local.get(key) : null;
          let b = st.base[key];
          if (lj === (b ? b.j : null)) continue;
          let row = null;
          for (let attempt = 0; attempt < 3 && !row; attempt++) {
            if (unsaved) throw new CloudError('storage');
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
            if (cur && (!b || cur.version !== b.v)) {
              if (b) { const mj = merge(b.j, nb.j, lj); if (mj !== lj) { lj = mj; local.set(key, mj); fromServer = true; } }
              st.base[key] = b = nb;
              continue;
            }
            // Gone on the server altogether (topic released anew): send it as a new record
            if (!cur && b) { delete st.base[key]; b = undefined; continue; }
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
        if (unsaved) throw new CloudError('storage');
        // Edits can arrive during any request, even before the editor's debounce fires.
        // Replay only those edits over the result. The next match sends them against st.base.
        const current = toMap(opt.get());
        for (const key of new Set([...start.keys(), ...current.keys()])) {
          const before = start.get(key) ?? null, now = current.get(key) ?? null;
          if (before === now) continue;
          if (now === null) local.delete(key);
          else {
            const matched = local.get(key) ?? null;
            local.set(key, matched === before ? now : merge(before, matched, now));
          }
          again = true;
        }
        // Never advance the checkpoint ahead of durable app data. A reload would
        // otherwise interpret stale local data as a new edit and upload it.
        if (fromServer && opt.set(fromMap(local)) === false) throw new CloudError('storage');
        if (!T.save(STORE, st)) throw new CloudError('storage');
        if (denied) oops(tr('denied'));
        T.diag.log('cloud: matched', { topic: name, sent, denied, fromServer });
        setInfo({ state: 'synced', at: Date.now() });
      } catch (e) {
        T.diag.log('cloud: match failed', { topic: name, code: e.code, status: e.status });
        if (unsaved || e.code === 'storage') setInfo({ state: 'storage' });
        else if (e.code === 'signedOut') setInfo({ state: 'signedOut', role: null });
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
    function changed(saved) {
      if (!T.profiles.active().cloud) return;
      unsaved = saved === false;
      if (unsaved) { setInfo({ state: 'storage' }); return; }
      clearTimeout(timer);
      timer = setTimeout(sync, 800);
    }
    // Realtime: a record of this topic changed on the server – match soon, unless it is this device's own write
    // (the announcement of an own write may arrive before the answer to it: wait for a running match first)
    let heard = [], checking = null;
    const known = r => { if (!r || !r.key) return false; const b = loadState().base[r.key]; return !!b && b.v >= r.version; };
    function remote(r) {
      if (known(r)) return;
      heard.push(r);
      checking = checking || new Promise(res => setTimeout(res, 300)).then(async () => {
        if (running) await running.catch(() => {});
        const open = heard.filter(x => !known(x));
        heard = []; checking = null;
        if (open.length) sync();
      });
    }
    const api = { name, sync, changed, remote, info: () => Object.assign({}, info) };
    topics.push(api);
    T.onLang(showStatus);
    sync();
    return api;
  }

  /* ---------- Files (Supabase Storage, bucket "files") ----------
     Files that belong to the records of a topic, e.g. the pictures and attachments of a note. Stored under
     <profile uuid>/<app>/<topic>/<id>; whoever may see the topic may download, whoever may write in it may upload
     and delete (edit_scope 'own': editors only their own) – checked by the storage rules (…_files.sql). Name, type
     and which entry a file belongs to are the app's business and go into its records: the store only sees ids
     and sizes. A file is never changed – new content gets a new id –, so an id that is already there counts as
     uploaded. Always sent as application/octet-stream (the store never serves anything as a page).
       const store = Cloud.files('notes');
       store.ready()           true in a shared profile while signed in (otherwise the calls throw)
       await store.put(id, blob)   upload, at most 10 MB (CloudError 'too_large')
       await store.get(id)     → Blob (without type), or null when the server has no such file (yet)
       await store.list()      → [{ id, size, created (ISO) }] of the topic
       await store.remove(ids) → how many were deleted (the rest: not allowed or gone already) */
  const FILE_ID = /^[A-Za-z0-9_-]{1,80}$/, BUCKET = 'files', MAX_FILE = 10 * 1024 * 1024;
  async function storage(path, { method = 'GET', json, file, blob, retried } = {}) {
    const headers = { apikey: API_KEY, Authorization: 'Bearer ' + await token() };
    let body;
    if (json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
    else if (file !== undefined) { headers['Content-Type'] = 'application/octet-stream'; headers['x-upsert'] = 'false'; body = file; }
    let r;
    try {
      r = await fetch(BASE + '/storage/v1/' + path, { method, headers, body, credentials: 'omit', cache: 'no-store' });
    } catch (_) { throw new CloudError('offline'); }
    if (r.ok && blob) return r.blob();
    const text = await r.text();
    let j = null;
    try { j = text ? JSON.parse(text) : null; } catch (_) {}
    // Storage answers errors as { statusCode: "404", error: "not_found", message } – older versions with HTTP 400
    const status = r.ok ? r.status : Number(j && j.statusCode) || r.status;
    if ((status === 401 || (j && /jwt/i.test(String(j.error || j.message || '')))) && !r.ok && !retried) {
      await token(true);
      return storage(path, { method, json, file, blob, retried: true });
    }
    if (!r.ok) throw new CloudError(String((j && (j.error || j.code)) || 'http_' + status), status, j);
    return j;
  }
  function files(name) {
    if (!TOPICS[name]) throw new Error(`cloud: topic "${name}" is missing in <meta name="tool:cloud">`);
    const dir = () => {
      const a = T.profiles.active();
      if (!a.cloud) throw new CloudError('local');
      if (!account()) throw new CloudError('signedOut');
      return `${uuid(a.id)}/${APP}/${name}`;
    };
    const path = id => {
      if (!FILE_ID.test(String(id))) throw new Error('cloud: not a file id');
      return `${dir()}/${id}`;
    };
    const enc = p => p.split('/').map(encodeURIComponent).join('/');
    return {
      ready: () => !!T.profiles.active().cloud && !!account(),
      async put(id, blob) {
        if (blob.size > MAX_FILE) throw new CloudError('too_large', 413);
        try {
          await storage(`object/${BUCKET}/${enc(path(id))}`, { method: 'POST', file: blob });
        } catch (e) {
          if (e.status === 409 || /duplicate|already exists/i.test(`${e.code} ${e.body && e.body.message}`)) return true;
          throw e;
        }
        T.diag.log('cloud: file sent', { topic: name, bytes: blob.size });
        return true;
      },
      async get(id) {
        try {
          return await storage(`object/authenticated/${BUCKET}/${enc(path(id))}`, { blob: true });
        } catch (e) {
          if (e.status === 404 || /not.?found/i.test(e.code)) return null;
          throw e;
        }
      },
      async list() {
        const out = [];
        for (let offset = 0; ; offset += PAGE) {
          const rows = await storage(`object/list/${BUCKET}`, { method: 'POST',
            json: { prefix: dir(), limit: PAGE, offset, sortBy: { column: 'name', order: 'asc' } } }) || [];
          for (const r of rows) if (r && r.id && FILE_ID.test(r.name))
            out.push({ id: r.name, size: Number(r.metadata && r.metadata.size) || 0, created: r.created_at });
          if (rows.length < PAGE) break;
        }
        return out;
      },
      async remove(ids) {
        if (!ids.length) return 0;
        const rows = await storage(`object/${BUCKET}`, { method: 'DELETE', json: { prefixes: ids.map(path) } }) || [];
        T.diag.log('cloud: files removed', { topic: name, asked: ids.length, removed: rows.length });
        return rows.length;
      },
    };
  }

  /* ---------- Realtime ---------- */
  // One WebSocket per channel (Phoenix protocol, as Supabase Realtime speaks it). live({ name, config, wanted,
  // onJoin, onEvent, label }) keeps the channel open while wanted() is true: joins with the access token, sends
  // each new token (it runs out after an hour, Realtime would end the channel), a heartbeat every 25 s, and opens
  // again after 2, 4, 8 … at most 60 s when it is closed or refused. → { update(), push(event, payload), joined() }
  const RT_URL = BASE.replace(/^https:/, 'wss:') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(API_KEY) + '&vsn=1.0.0';
  function live(o) {
    const c = { ws: null, joined: false, ref: 0, beat: 0, sent: null, tries: 0, retry: 0, channel: null };
    function send(msg) { try { if (c.ws && c.ws.readyState === 1) { c.ws.send(JSON.stringify(msg)); return true; } } catch (_) {} return false; }
    function close() {
      clearInterval(c.beat); clearTimeout(c.retry);
      const ws = c.ws;
      Object.assign(c, { ws: null, channel: null, joined: false, beat: 0, retry: 0, sent: null });
      if (ws) { ws.onclose = ws.onmessage = ws.onerror = null; try { ws.close(); } catch (_) {} }
    }
    async function newToken() {
      try {
        const tok = await token();
        if (c.joined && tok !== c.sent) { c.sent = tok; send({ topic: c.channel, event: 'access_token', payload: { access_token: tok }, ref: String(++c.ref) }); }
      } catch (_) {}
    }
    async function open() {
      let tok;
      try { tok = await token(); } catch (_) { return; }
      if (c.ws || !o.wanted()) return;
      const channel = 'realtime:' + o.name();
      let ws;
      try { ws = new WebSocket(RT_URL); } catch (e) { T.diag.log('cloud: realtime blocked', { channel: o.label, error: String(e && e.name) }); return; }
      Object.assign(c, { ws, channel, joined: false });
      ws.onopen = () => {
        const join = String(++c.ref);
        send({ topic: channel, event: 'phx_join', ref: join, join_ref: join, payload: { access_token: tok, config: o.config() } });
        c.sent = tok;
        c.beat = setInterval(() => { send({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++c.ref) }); newToken(); }, 25000);
      };
      ws.onmessage = e => {
        let m;
        try { m = JSON.parse(e.data); } catch (_) { return; }
        if (m.topic !== channel) return;
        if (m.event === 'phx_reply' && !c.joined) {
          if (m.payload && m.payload.status === 'ok') {
            c.joined = true; c.tries = 0;
            T.diag.log('cloud: realtime on', { channel: o.label });
            if (o.onJoin) o.onJoin();
          } else {
            T.diag.log('cloud: realtime refused', { channel: o.label, status: m.payload && m.payload.status });
            if (o.onRefused) o.onRefused();
            ws.close();
          }
        } else if (m.event === 'phx_error' || m.event === 'phx_close' || (m.event === 'system' && m.payload && m.payload.status === 'error')) {
          T.diag.log('cloud: realtime ended', { channel: o.label, event: m.event });
          ws.close();
        } else if (c.joined && m.event !== 'phx_reply') o.onEvent(m.event, m.payload || {});
      };
      ws.onerror = () => {};
      ws.onclose = () => {
        const was = c.joined;
        close();
        if (o.onLeave) o.onLeave();
        if (!o.wanted()) return;
        const wait = Math.min(60000, 2000 * 2 ** Math.min(c.tries++, 5));
        T.diag.log('cloud: realtime closed', { channel: o.label, joined: was, retryIn: wait });
        c.retry = setTimeout(() => { c.retry = 0; update(); }, wait);
      };
    }
    function update() {
      if (!o.wanted()) { if (c.ws || c.retry) { close(); if (o.onLeave) o.onLeave(); } return; }
      if (!c.ws && !c.retry) open();
    }
    const channels = live.all || (live.all = []);
    channels.push({ update, reset: () => { c.tries = 0; } });
    return {
      update,
      push: (event, payload) => c.joined && send({ topic: c.channel, event, payload, ref: String(++c.ref) }),
      joined: () => c.joined,
      state: () => c.joined ? 'on' : c.ws ? 'connecting' : 'off',
    };
  }

  // Changes of the shared records: one channel per page while it is shown, the active profile is shared and one
  // of its topics is matched. Supabase sends the changes of the profile's records that the account may read (row
  // level security, as for REST). An announcement only starts the match of that topic; gone or refused, the
  // minute's match is the fallback. Hidden page, signed out, local profile: no connection.
  function rtWanted() {
    const a = T.profiles.active();
    return document.visibilityState === 'visible' && !!a.cloud && !!account() && typeof WebSocket === 'function'
      && topics.some(tp => ['synced', 'syncing', 'offline', 'error'].includes(tp.info().state));
  }
  const records = live({
    label: 'records',
    name: () => 'records-' + T.profiles.active().id,
    config: () => ({ broadcast: { self: false }, presence: { key: '' }, private: false,
      postgres_changes: [{ event: '*', schema: 'public', table: 'records', filter: 'profile_id=eq.' + uuid(T.profiles.active().id) }] }),
    wanted: rtWanted,
    onJoin: () => syncAll(),   // changes made while connecting
    onEvent(event, payload) {
      if (event !== 'postgres_changes') return;
      const d = payload.data || {};
      const r = d.record && d.record.app ? d.record : null;
      for (const tp of topics) if (!r || (r.app === APP && r.topic === tp.name)) tp.remote(r);
    },
  });
  const rtUpdate = () => records.update();

  /* ---------- Rooms: devices of a shared profile that find each other (phase 6, first app: intercom) ----------
     A private Realtime channel per profile and topic, "room:<app>:<topic>:<profile uuid>": Presence shows which
     devices are there, Broadcast carries short messages between them (intercom: offers and answers for direct
     WebRTC connections, sealed with assets/shared/e2e.js). Who may join is decided by the database (policies
     on realtime.messages with room_role → the role in the topic, supabase/migrations/…_rooms.sql). Nothing is
     stored by Realtime. The topic must be in <meta name="tool:cloud"> and released in the profile (like Cloud.topic).
     Stays connected while the page runs in the background (messages, babyphone), not only while it is shown.

       const room = Cloud.room('radio', {
         key: () => deviceId,            // presence key of this device (E2E.identity(…).id); no room while empty
         meta: () => ({ … }),            // what this device shows the others in Presence (no names or contents);
                                         // null: not shown yet (room.track() once it may be)
         onState(info),                  // { state: local | signedOut | notShared | connecting | on | offline | error, role, profile, user }
         onPresence(devices),            // Map key → meta of the other devices in the room
         onMessage(event, payload),      // a broadcast of another device
       });
       room.send(event, payload) → true when handed to the channel     room.track() (meta changed)
       room.info()                       room.start() (again, e.g. once the key is there)   room.stop() (leave until start)
       await room.devices()  → [{ device_id, user_id, public_key, seen_at }]  (table "devices")
       await room.register(deviceId, publicKey)   own device: "last seen" now, or new
       await room.members()  → [{ user_id, name }]  accounts of the profile
       Mailbox (table "mailbox", only ciphertext "E1.…", gone after 30 days):
       await room.mail.put([{ recipient_device, ref, body }]) · await room.mail.take(deviceId) → rows
       await room.mail.drop(ids) · await room.mail.waiting(refs) → [{ ref, recipient_device }] of own messages not fetched yet */
  const rooms = [];
  function room(name, opt) {
    if (!TOPICS[name]) throw new Error(`cloud: topic "${name}" is missing in <meta name="tool:cloud">`);
    let info = { state: 'local', role: null, profile: null, user: null };
    let others = new Map(), checking = null, stopped = false;
    const key = () => String((typeof opt.key === 'function' ? opt.key() : opt.key) || '');
    const set = next => {
      const before = info.state;
      info = Object.assign({}, info, next);
      if (info.state !== before) T.diag.log('cloud: room', { topic: name, state: info.state });
      if (opt.onState) try { opt.onState(Object.assign({}, info)); } catch (e) { T.diag.log('cloud: room onState', e); }
    };
    const presence = () => { if (opt.onPresence) try { opt.onPresence(new Map(others)); } catch (e) { T.diag.log('cloud: room onPresence', e); } };
    const wanted = () => !stopped && !!key() && !!info.profile && ['connecting', 'on'].includes(info.state) && !!account() && typeof WebSocket === 'function'
      && T.profiles.active().cloud && uuid(T.profiles.active().id) === info.profile;
    const metaOf = m => { const x = Object.assign({}, m); delete x.phx_ref; delete x.phx_ref_prev; return x; };
    const ch = live({
      label: 'room',
      name: () => `room:${APP}:${name}:${info.profile}`,
      config: () => ({ broadcast: { self: false, ack: false }, presence: { key: key() }, private: true }),
      wanted,
      onJoin() { set({ state: 'on' }); track(); },
      onLeave() { if (others.size) { others = new Map(); presence(); } if (info.state === 'on') set({ state: 'connecting' }); },
      onRefused() { check(true); },
      onEvent(event, p) {
        if (event === 'presence_state' || event === 'presence_diff') {
          const add = event === 'presence_state' ? p : p.joins || {}, gone = event === 'presence_diff' ? p.leaves || {} : {};
          if (event === 'presence_state') others = new Map();
          for (const k of Object.keys(gone)) others.delete(k);
          for (const [k, v] of Object.entries(add)) {
            const metas = v && Array.isArray(v.metas) ? v.metas : [];
            if (k !== key() && metas.length) others.set(k, metaOf(metas[metas.length - 1]));
          }
          presence();
        } else if (event === 'broadcast' && p && typeof p.event === 'string') {
          if (opt.onMessage) try { opt.onMessage(p.event, p.payload || {}); } catch (e) { T.diag.log('cloud: room onMessage', e); }
        }
      },
    });
    // meta() → null: not yet (e.g. the device is not registered yet) – the app calls room.track() later
    function track() {
      const meta = opt.meta ? opt.meta() : {};
      if (meta !== null) ch.push('presence', { type: 'presence', event: 'track', payload: meta });
    }
    // Is the topic released here, and with which role? (again after a refused join: rights may have changed)
    async function check(refused) {
      if (checking) return checking;
      checking = (async () => {
        const active = T.profiles.active();
        if (!active.cloud) { set({ state: 'local', role: null, profile: null }); return; }
        const a = account();
        if (!a) { set({ state: 'signedOut', role: null, profile: null }); return; }
        const profile = uuid(active.id);
        try {
          const shared = await rest(`topics?select=topic&profile_id=eq.${profile}&app=eq.${APP}&topic=eq.${name}`);
          const role = shared && shared.length ? await rest('rpc/topic_role', { method: 'POST', body: { p_profile: profile, p_app: APP, p_topic: name } }) : null;
          if (!role) { set({ state: 'notShared', role: null, profile, user: a.user.id }); ch.update(); return; }
          set({ state: ch.joined() ? 'on' : refused ? 'error' : 'connecting', role, profile, user: a.user.id });
        } catch (e) {
          T.diag.log('cloud: room check failed', { topic: name, code: e.code, status: e.status });
          set({ state: e.code === 'signedOut' ? 'signedOut' : e.code === 'offline' ? 'offline' : 'error', profile: e.code === 'signedOut' ? null : profile });
        }
        ch.update();
      })().finally(() => { checking = null; });
      return checking;
    }
    const scope = () => {
      if (!info.profile) throw new CloudError('notShared');
      return `profile_id=eq.${info.profile}&app=eq.${APP}&topic=eq.${name}`;
    };
    const api = {
      name,
      start: () => { stopped = false; return check(); },
      stop: () => { stopped = true; ch.update(); },
      info: () => Object.assign({}, info),
      track,
      send: (event, payload) => !!ch.push('broadcast', { type: 'broadcast', event, payload }),
      async devices() {
        return await rest(`devices?select=device_id,user_id,public_key,seen_at&${scope()}&order=seen_at.desc`) || [];
      },
      async register(deviceId, publicKey) {
        const q = scope();
        const seen = await rest(`devices?${q}&device_id=eq.${encodeURIComponent(deviceId)}`, { method: 'PATCH', prefer: 'return=representation', body: { seen_at: new Date().toISOString() } });
        if (seen && seen.length) return seen[0];
        const row = await rest('devices', { method: 'POST', prefer: 'return=representation',
          body: { profile_id: info.profile, app: APP, topic: name, device_id: deviceId, public_key: publicKey } });
        T.diag.log('cloud: device registered', { topic: name });
        return row && row[0];
      },
      async members() {
        scope();
        const rows = await rest(`members?select=user_id,account:accounts(display_name)&profile_id=eq.${info.profile}`) || [];
        return rows.map(m => ({ user_id: m.user_id, name: (m.account && m.account.display_name) || '?' }));
      },
      mail: {
        async put(rows) {
          if (!rows.length) return [];
          const base = { profile_id: info.profile, app: APP, topic: name };
          scope();
          return await rest('mailbox', { method: 'POST', prefer: 'return=representation',
            body: rows.map(r => Object.assign({}, base, { sender_device: r.sender_device, recipient_device: r.recipient_device, ref: r.ref, body: r.body })) }) || [];
        },
        async take(deviceId) {
          return await rest(`mailbox?select=id,sender,sender_device,ref,body,created_at&${scope()}&recipient_device=eq.${encodeURIComponent(deviceId)}&order=created_at.asc&limit=500`) || [];
        },
        async drop(ids) {
          if (!ids.length) return;
          await rest(`mailbox?id=in.(${ids.map(encodeURIComponent).join(',')})`, { method: 'DELETE' });
        },
        async waiting(refs) {
          const a = account();
          if (!refs.length || !a) return [];
          return await rest(`mailbox?select=ref,recipient_device&${scope()}&sender=eq.${a.user.id}&ref=in.(${refs.map(encodeURIComponent).join(',')})`) || [];
        },
      },
    };
    rooms.push({ check, ch });
    Promise.resolve().then(() => check());   // after the caller has its room
    return api;
  }

  // Match again when the page comes back, the network returns, and every minute while it is shown
  // (every five minutes while Realtime is on – it announces the changes in between)
  const syncAll = () => { for (const tp of topics) tp.sync(); };
  const checkRooms = () => { for (const r of rooms) if (r.ch.state() === 'off') r.check(); };
  document.addEventListener('visibilitychange', () => {
    rtUpdate();
    if (document.visibilityState === 'visible') { syncAll(); checkRooms(); }
  });
  window.addEventListener('online', () => { for (const c of live.all || []) c.reset(); syncAll(); checkRooms(); });
  let ticks = 0;
  setInterval(() => {
    ticks++;
    if (document.visibilityState !== 'visible' || !account() || !T.profiles.active().cloud) return;
    if (!records.joined() || ticks % (EVERY_LIVE / EVERY) === 0) syncAll();
  }, EVERY);
  // Signed in or out in another tab
  window.addEventListener('storage', e => { if (e.key === ACCOUNT || e.key === null) { renderAccount(); syncAll(); for (const r of rooms) r.check(); } });

  // The profile list from the server once per page (memberships may have changed)
  if (account()) loadProfiles().then(() => renderAccount()).catch(e => T.diag.log('cloud: profiles failed', { code: e.code }));

  T.diag.info(() => ({ cloud: { signedIn: !!account(), sharedProfiles: lastProfiles ? lastProfiles.length : null,
    topics: topics.map(tp => Object.assign({ name: tp.name }, tp.info(), { at: undefined })), realtime: records.state(),
    rooms: rooms.length ? rooms.map(r => r.ch.state()).join(',') : undefined } }));

  root.Cloud = { topic, files, room, mount, signIn, signOut, manage, createProfile, account: () => { const a = account(); return a ? { id: a.user.id, email: a.user.email } : null; },
    profiles: () => lastProfiles, reload: loadProfiles, TOPICS, URL: BASE };
})(window);
