// A stand-in for the Supabase project of shared profiles (assets/shared/cloud.js) – no real requests in tests.
// It answers the few calls cloud.js makes, with the rules of supabase/migrations (topic_role, can_write, RLS:
// rows a role may not change are silently left out of an update, a refused insert is 403 / 42501).
// The database rules themselves are tested with pgTAP (supabase/tests); this only lets pages talk to "a server".
//
//   const fake = new FakeSupabase({ users: [{ id, email, name?, owner? }], profiles, members, topics });
//   await fake.install(context or page);   // routes https://<ref>.supabase.co/** for that browser context/page
//   await fake.signIn(page, userId)        // a session in localStorage, as after entering the code
//   fake.records, fake.requests            // what the "server" holds / was asked
//   fake.offline = true                    // every request fails like without network (and Realtime drops)
//   fake.inviteError = { status, code }   // the Edge Function invite answers with this error
//   fake.realtime = false                  // Realtime refuses connections (as if blocked)
//   fake.sockets                           // open Realtime connections: { user, profile, joined } (records),
//                                          // rooms: { user, room, key, meta } (private channels "room:<app>:<topic>:<profile>")
//   fake.devices, fake.mailbox, fake.broadcasts // rooms (migration …_rooms.sql): what the server holds / carried
//   fake.files                             // Storage, bucket "files" (…_files.sql): { profile_id, app, topic, id,
//                                          // owner, bytes (Buffer), created_at }
import { readFileSync } from 'node:fs';

const CLOUD = readFileSync(new URL('../assets/shared/cloud.js', import.meta.url), 'utf8');
export const ORIGIN = CLOUD.match(/const BASE = '([^']+)'/)[1];
export const CODE = '123456';
export const hex = id => id.replace(/-/g, '');

const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const ws = s => s.ws;
// jsonb does not keep the order of keys – hand them back in another order, as the real database may
const shuffle = v => Array.isArray(v) ? v.map(shuffle)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).reverse().map(k => [k, shuffle(v[k])])) : v;

export class FakeSupabase {
  constructor({ users = [], profiles = [], members = [], topics = [], records = [] } = {}) {
    Object.assign(this, { users, profiles, members, topics, records });
    this.devices = [];
    this.mailbox = [];
    this.files = [];
    this.broadcasts = [];   // { room, from (user id), event, payload } – everything a room carried
    this.sessions = new Map();   // access token → { user, expires }
    this.refresh = new Map();    // refresh token → user id
    this.requests = [];
    this._offline = false;
    this.realtime = true;
    this.sockets = [];
    this.n = 0;
    this.clock = Date.parse('2026-12-01T10:00:00Z');
  }
  now() { this.clock += 1000; return new Date(this.clock).toISOString().replace('Z', '+00:00'); }

  session(userId, { expiresIn = 3600 } = {}) {
    const user = this.users.find(u => u.id === userId);
    const n = ++this.n;
    const access = `${b64({ alg: 'none' })}.${b64({ sub: user.id, app_metadata: user.owner ? { role: 'owner' } : {} })}.sig${n}`;
    const refresh = `rt-${n}`;
    const expiresAt = Math.floor(Date.now() / 1000) + expiresIn;
    this.sessions.set(access, { user, expires: expiresAt });
    this.refresh.set(refresh, user.id);
    return { access_token: access, refresh_token: refresh, expires_in: expiresIn, expires_at: expiresAt, token_type: 'bearer',
      user: { id: user.id, email: user.email } };
  }
  async signIn(page, userId, opt) {
    const s = this.session(userId, opt);
    await page.evaluate(a => localStorage.setItem('tools.account.v1', JSON.stringify(a)),
      { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, user: s.user });
  }

  get offline() { return this._offline; }
  set offline(v) {
    this._offline = v;
    if (v) for (const s of [...this.sockets]) s.ws.close({ code: 1001, reason: 'offline' });
  }

  async install(target) {
    await target.route(`${ORIGIN}/**`, route => this.handle(route));
    await target.routeWebSocket(`${ORIGIN.replace('https:', 'wss:')}/realtime/v1/websocket**`, ws => this.socket(ws));
  }

  // ---------- Realtime (Phoenix protocol, postgres_changes of "records", filtered like the select rule) ----------
  socket(ws) {
    const url = new URL(ws.url());
    if (this._offline || !this.realtime || url.searchParams.get('apikey') !== CLOUD.match(/const API_KEY = '([^']+)'/)[1]) {
      ws.close({ code: 1008, reason: 'refused' });
      return;
    }
    const s = { ws, user: null, profile: null, topic: null, joined: false };
    this.sockets.push(s);
    const reply = (m, status, response = {}) => ws.send(JSON.stringify({ topic: m.topic, event: 'phx_reply', ref: m.ref, join_ref: m.join_ref, payload: { status, response } }));
    const userOf = tok => { const x = this.sessions.get(tok); return x && x.expires * 1000 > Date.now() ? x.user : null; };
    ws.onMessage(raw => {
      const m = JSON.parse(String(raw));
      if (m.topic === 'phoenix' && m.event === 'heartbeat') return reply(m, 'ok');
      // Private rooms: joining and sending as the policies on realtime.messages allow (room_role)
      if (/^realtime:room:/.test(m.topic) || s.room) return this.roomMessage(s, m, reply, userOf);
      if (m.event === 'phx_join') {
        const pc = (m.payload.config.postgres_changes || [])[0] || {};
        const f = /^profile_id=eq\.(.+)$/.exec(pc.filter || '');
        s.user = userOf(m.payload.access_token);
        if (!s.user || pc.table !== 'records' || !f) return reply(m, 'error', { reason: 'unauthorized' });
        Object.assign(s, { profile: f[1], topic: m.topic, joined: true });
        return reply(m, 'ok', { postgres_changes: [{ id: 1, event: '*', schema: 'public', table: 'records', filter: pc.filter }] });
      }
      if (m.event === 'access_token') { const u = userOf(m.payload.access_token); if (u) s.user = u; return reply(m, 'ok'); }
    });
    ws.onClose(() => { this.sockets = this.sockets.filter(x => x !== s); if (s.room && s.joined) this.presenceDiff(s, 'leaves'); });
  }

  // ---------- Rooms: Broadcast and Presence in private channels (as Supabase Realtime with authorization) ----------
  roomRole(u, topic) {
    const m = /^room:([a-z0-9-]+):([a-z0-9-]+):([0-9a-f-]{36})$/.exec(topic || '');
    if (!u || !m || !this.memberRole(u, m[3])) return null;
    return this.topicRole(u, m[3], m[1], m[2]);
  }
  roomPeers(s) { return this.sockets.filter(x => x.room === s.room && x.joined); }
  presenceDiff(s, kind) {
    const diff = { joins: {}, leaves: {} };
    diff[kind][s.key] = { metas: [Object.assign({ phx_ref: 'r' + (++this.n) }, s.meta)] };
    for (const x of this.roomPeers(s)) x.ws.send(JSON.stringify({ topic: x.topic, event: 'presence_diff', ref: null, payload: diff }));
  }
  roomMessage(s, m, reply, userOf) {
    if (m.event === 'phx_join') {
      const cfg = m.payload.config || {};
      s.user = userOf(m.payload.access_token);
      const room = m.topic.replace(/^realtime:/, '');
      if (!cfg.private || !s.user || this.roomRole(s.user, room) === null) return reply(m, 'error', { reason: 'Unauthorized: You do not have permissions to read from this Channel topic' });
      Object.assign(s, { room, topic: m.topic, joined: true, key: (cfg.presence && cfg.presence.key) || 'k' + (++this.n), meta: null, self: !!(cfg.broadcast && cfg.broadcast.self) });
      reply(m, 'ok', {});
      const state = {};
      for (const x of this.roomPeers(s)) if (x.meta) state[x.key] = { metas: [Object.assign({ phx_ref: 'r' + (++this.n) }, x.meta)] };
      return ws(s).send(JSON.stringify({ topic: s.topic, event: 'presence_state', ref: null, payload: state }));
    }
    if (!s.joined || m.topic !== s.topic) return;
    if (m.event === 'access_token') { const u = userOf(m.payload.access_token); if (u) s.user = u; return reply(m, 'ok'); }
    // Rights may have changed since joining (left the profile, topic withdrawn): sending is checked each time
    if (this.roomRole(s.user, s.room) === null) return;
    if (m.event === 'presence' && m.payload && m.payload.event === 'track') {
      s.meta = m.payload.payload || {};
      return this.presenceDiff(s, 'joins');
    }
    if (m.event === 'broadcast' && m.payload && m.payload.type === 'broadcast') {
      this.broadcasts.push({ room: s.room, from: s.user.id, event: m.payload.event, payload: m.payload.payload });
      for (const x of this.roomPeers(s)) if (x !== s || s.self)
        x.ws.send(JSON.stringify({ topic: x.topic, event: 'broadcast', ref: null, payload: m.payload }));
    }
  }
  // A record changed: tell every joined connection of its profile whose account may read it
  announce(r, type) {
    for (const s of this.sockets) {
      if (!s.joined || s.profile !== r.profile_id || this.topicRole(s.user, r.profile_id, r.app, r.topic) === null) continue;
      s.ws.send(JSON.stringify({ topic: s.topic, event: 'postgres_changes', ref: null, payload: { ids: [1], data: {
        schema: 'public', table: 'records', type, commit_timestamp: r.updated_at, errors: null, record: Object.assign({}, r) } } }));
    }
  }

  // ---------- rules (as in the migration) ----------
  isOwner(u) { return !!u.owner; }
  memberRole(u, p) { const m = this.members.find(x => x.profile_id === p && x.user_id === u.id); return m ? m.role : null; }
  topicRole(u, p, app, topic) {
    const t = this.topics.find(x => x.profile_id === p && x.app === app && x.topic === topic);
    if (!t) return null;
    const m = this.memberRole(u, p);
    if (this.isOwner(u) || m === 'admin') return 'admin';
    if (!m) return null;
    const tr = (t.roles || {})[u.id];
    return tr || t.default_role || m;
  }
  canWrite(u, p, app, topic, createdBy) {
    const r = this.topicRole(u, p, app, topic);
    if (r === 'admin') return true;
    if (r !== 'editor') return false;
    const t = this.topics.find(x => x.profile_id === p && x.app === app && x.topic === topic);
    return (t.edit_scope || 'all') === 'all' || createdBy === u.id;
  }

  async handle(route) {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    this.requests.push(`${req.method()} ${path}${url.search}`);
    if (this.offline) return route.abort('internetdisconnected');
    const binary = !/json/.test(req.headers()['content-type'] || '') && path.startsWith('/storage/');
    const body = binary || !req.postData() ? null : JSON.parse(req.postData());
    const json = (status, data) => route.fulfill({ status, contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' }, body: data === undefined ? '' : JSON.stringify(data) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: {
      'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (req.headers().apikey !== CLOUD.match(/const API_KEY = '([^']+)'/)[1]) return json(401, { message: 'No API key found in request' });

    // ---------- Auth ----------
    if (path === '/auth/v1/otp') {
      if (body.create_user !== false) return json(400, { error_code: 'validation_failed' });
      if (!this.users.some(u => u.email === body.email)) return json(422, { error_code: 'otp_disabled', msg: 'Signups not allowed for otp' });
      return json(200, {});
    }
    if (path === '/auth/v1/verify') {
      const user = this.users.find(u => u.email === body.email);
      if (!user || body.token !== CODE || body.type !== 'email') return json(403, { error_code: 'otp_expired' });
      return json(200, this.session(user.id));
    }
    if (path === '/auth/v1/token') {
      const id = this.refresh.get(body.refresh_token);
      if (!id) return json(400, { error_code: 'refresh_token_not_found' });
      this.refresh.delete(body.refresh_token);
      return json(200, this.session(id));
    }
    const auth = (req.headers().authorization || '').replace(/^Bearer /, '');
    const s = this.sessions.get(auth);
    if (!s || s.expires * 1000 < Date.now()) return json(401, { code: 'PGRST301', message: 'JWT expired' });
    const u = s.user;
    if (path === '/auth/v1/logout') { this.sessions.delete(auth); return json(204); }

    // ---------- Edge Function invite (answers as in supabase/functions/invite/handler.mjs) ----------
    if (path === '/functions/v1/invite') {
      if (!this.isOwner(u)) return json(403, { code: 'denied' });
      if (this.inviteError) return json(this.inviteError.status, { code: this.inviteError.code });
      const email = body.email.trim().toLowerCase();
      if (this.users.some(x => x.email.toLowerCase() === email)) return json(409, { code: 'account_exists' });
      const id = `55555555-5555-4555-8555-${String(++this.n).padStart(12, '0')}`;
      this.users.push({ id, email });
      return json(200, { id });
    }

    // ---------- Storage, bucket "files" (rules as in …_files.sql: read = topic_role, write = can_write) ----------
    if (path.startsWith('/storage/v1/')) return this.storage(route, req, path, body, u, json);

    // ---------- REST (only what cloud.js asks) ----------
    const q = {};
    for (const [k, v] of url.searchParams) q[k] = v;
    const eq = k => (q[k] || '').startsWith('eq.') ? q[k].slice(3) : undefined;
    const table = path.replace('/rest/v1/', '');
    const admin = p => this.isOwner(u) || this.memberRole(u, p) === 'admin';
    const sees = p => this.isOwner(u) || !!this.memberRole(u, p);
    const nameOf = id => { const x = this.users.find(y => y.id === id); return x ? x.name || x.email.split('@')[0] : '?'; };
    if (table === 'members') {
      const match = m => (eq('user_id') === undefined || m.user_id === eq('user_id')) && (eq('profile_id') === undefined || m.profile_id === eq('profile_id'));
      if (req.method() === 'GET') {
        if (q.select.includes('profile:')) return json(200, this.members.filter(m => match(m) && (m.user_id === u.id || this.isOwner(u)))
          .map(m => ({ role: m.role, profile: this.profiles.find(p => p.id === m.profile_id) || null })));
        return json(200, this.members.filter(m => match(m) && sees(m.profile_id))
          .map(m => ({ user_id: m.user_id, role: m.role, account: { display_name: nameOf(m.user_id) } })));
      }
      // keep_one_admin: the last admin can neither leave nor be demoted (while the profile exists)
      const lastAdmin = m => m.role === 'admin' && !this.members.some(x => x !== m && x.profile_id === m.profile_id && x.role === 'admin');
      if (req.method() === 'POST') {
        if (!admin(body.profile_id)) return json(403, { code: '42501' });
        if (this.members.some(m => m.profile_id === body.profile_id && m.user_id === body.user_id)) return json(409, { code: '23505' });
        const m = { profile_id: body.profile_id, user_id: body.user_id, role: body.role || 'editor' };
        this.members.push(m);
        return json(201, [m]);
      }
      if (req.method() === 'PATCH') {
        const rows = this.members.filter(m => match(m) && admin(m.profile_id));
        if (rows.some(m => body.role !== 'admin' && lastAdmin(m))) return json(400, { code: 'P0001', message: 'last_admin' });
        for (const m of rows) m.role = body.role;
        return json(200, rows);
      }
      if (req.method() === 'DELETE') {
        const rows = this.members.filter(m => match(m) && (admin(m.profile_id) || m.user_id === u.id));
        if (rows.some(lastAdmin)) return json(400, { code: 'P0001', message: 'last_admin' });
        this.members = this.members.filter(m => !rows.includes(m));
        return json(200, rows);
      }
    }
    if (table === 'profiles') {
      if (req.method() === 'GET') return json(200, this.profiles.filter(p => sees(p.id)).map(p => ({ id: p.id, name: p.name })));
      if (req.method() === 'POST') {
        if (!this.isOwner(u)) return json(403, { code: '42501' });
        const p = { id: `cccccccc-cccc-4ccc-8ccc-${String(++this.n).padStart(12, '0')}`, name: body.name };
        this.profiles.push(p);
        this.members.push({ profile_id: p.id, user_id: u.id, role: 'admin' });
        return json(201, [p]);
      }
      const rows = this.profiles.filter(p => p.id === eq('id') && (req.method() === 'DELETE' ? this.isOwner(u) : admin(p.id)));
      if (req.method() === 'PATCH') { for (const p of rows) p.name = body.name; return json(200, rows); }
      if (req.method() === 'DELETE') {
        const ids = rows.map(p => p.id);
        this.profiles = this.profiles.filter(p => !ids.includes(p.id));
        this.members = this.members.filter(m => !ids.includes(m.profile_id));
        this.topics = this.topics.filter(t => !ids.includes(t.profile_id));
        this.records = this.records.filter(r => !ids.includes(r.profile_id));
        return json(200, rows);
      }
    }
    if (table === 'topics') {
      const match = t => t.profile_id === eq('profile_id') && t.app === eq('app') && (eq('topic') === undefined || t.topic === eq('topic'));
      if (req.method() === 'GET') return json(200, this.topics.filter(t => match(t) && sees(t.profile_id)).map(t => ({ topic: t.topic, edit_scope: t.edit_scope || 'all' })));
      if (req.method() === 'POST') {
        if (!admin(body.profile_id)) return json(403, { code: '42501' });
        const t = { profile_id: body.profile_id, app: body.app, topic: body.topic, edit_scope: body.edit_scope || 'all' };
        this.topics.push(t);
        return json(201, [t]);
      }
      const rows = this.topics.filter(t => match(t) && admin(t.profile_id));
      if (req.method() === 'PATCH') { for (const t of rows) t.edit_scope = body.edit_scope; return json(200, rows); }
      if (req.method() === 'DELETE') {
        this.topics = this.topics.filter(t => !rows.includes(t));
        this.records = this.records.filter(r => !rows.some(t => t.profile_id === r.profile_id && t.app === r.app && t.topic === r.topic));
        return json(200, rows);
      }
    }
    // ---------- Rooms: devices and mailbox (rules as in …_rooms.sql) ----------
    const inScope = r => r.profile_id === eq('profile_id') && r.app === eq('app') && r.topic === eq('topic');
    const inList = (k, v) => { const x = q[k] || ''; if (x.startsWith('eq.')) return v === x.slice(3); if (x.startsWith('in.(')) return x.slice(4, -1).split(',').map(decodeURIComponent).includes(v); return true; };
    if (table === 'devices') {
      const sees = r => this.topicRole(u, r.profile_id, r.app, r.topic) !== null;
      const out = r => ({ device_id: r.device_id, user_id: r.user_id, public_key: r.public_key, seen_at: r.seen_at });
      if (req.method() === 'GET') return json(200, this.devices.filter(r => sees(r) && inScope(r)).sort((a, b) => b.seen_at.localeCompare(a.seen_at)).map(out));
      if (req.method() === 'PATCH') {
        if (Object.keys(body).some(k => k !== 'seen_at')) return json(403, { code: '42501', message: 'permission denied for table devices' });
        const rows = this.devices.filter(r => inScope(r) && inList('device_id', r.device_id) && r.user_id === u.id);
        for (const r of rows) r.seen_at = this.now();
        return json(200, rows.map(out));
      }
      if (req.method() === 'POST') {
        if (!this.memberRole(u, body.profile_id) || this.topicRole(u, body.profile_id, body.app, body.topic) === null)
          return json(403, { code: '42501', message: 'new row violates row-level security policy for table "devices"' });
        if (!/^[a-z0-9]{16,40}$/.test(body.device_id) || !/^[A-Za-z0-9_-]{80,100}$/.test(body.public_key)) return json(400, { code: '23514' });
        if (this.devices.some(r => r.profile_id === body.profile_id && r.app === body.app && r.topic === body.topic && r.device_id === body.device_id))
          return json(409, { code: '23505' });
        const r = { profile_id: body.profile_id, app: body.app, topic: body.topic, device_id: body.device_id, user_id: u.id, public_key: body.public_key, seen_at: this.now() };
        this.devices.push(r);
        return json(201, [out(r)]);
      }
      if (req.method() === 'DELETE') {
        const rows = this.devices.filter(r => inScope(r) && inList('device_id', r.device_id) && (r.user_id === u.id || this.isOwner(u) || this.memberRole(u, r.profile_id) === 'admin'));
        this.devices = this.devices.filter(r => !rows.includes(r));
        return json(200, rows.map(out));
      }
    }
    if (table === 'mailbox') {
      const live = r => (r.recipient === u.id || r.sender === u.id) && this.topicRole(u, r.profile_id, r.app, r.topic) !== null;
      if (req.method() === 'GET') {
        const rows = this.mailbox.filter(r => live(r) && inScope(r) && inList('recipient_device', r.recipient_device) && inList('sender', r.sender) && inList('ref', r.ref));
        return json(200, rows.map(r => ({ id: r.id, sender: r.sender, sender_device: r.sender_device, recipient_device: r.recipient_device, ref: r.ref, body: r.body, created_at: r.created_at })));
      }
      if (req.method() === 'POST') {
        const out = [];
        for (const b of Array.isArray(body) ? body : [body]) {
          if (!this.canWrite(u, b.profile_id, b.app, b.topic, u.id)) return json(403, { code: '42501', message: 'new row violates row-level security policy for table "mailbox"' });
          if (!/^E1\.[A-Za-z0-9_.-]+$/.test(b.body || '')) return json(400, { code: '23514', message: 'mailbox_body_check' });
          const dev = id => this.devices.find(d => d.profile_id === b.profile_id && d.app === b.app && d.topic === b.topic && d.device_id === id);
          if (!dev(b.sender_device) || dev(b.sender_device).user_id !== u.id) return json(400, { code: 'P0001', message: 'unknown_sender_device' });
          if (!dev(b.recipient_device)) return json(400, { code: 'P0001', message: 'unknown_device' });
          out.push({ id: `dddddddd-dddd-4ddd-8ddd-${String(++this.n).padStart(12, '0')}`, profile_id: b.profile_id, app: b.app, topic: b.topic,
            sender: u.id, sender_device: b.sender_device, recipient: dev(b.recipient_device).user_id, recipient_device: b.recipient_device,
            ref: b.ref, body: b.body, created_at: this.now() });
        }
        this.mailbox.push(...out);
        return json(201, out);
      }
      if (req.method() === 'DELETE') {
        const rows = this.mailbox.filter(r => (r.recipient === u.id || r.sender === u.id) && inList('id', r.id));
        this.mailbox = this.mailbox.filter(r => !rows.includes(r));
        return json(204);
      }
    }
    if (table === 'rpc/topic_role') return json(200, this.topicRole(u, body.p_profile, body.p_app, body.p_topic));
    if (table === 'rpc/find_account') {
      const x = this.users.find(y => y.email.toLowerCase() === String(body.p_email).trim().toLowerCase());
      const may = this.isOwner(u) || this.members.some(m => m.user_id === u.id && m.role === 'admin');
      return json(200, x && may ? [{ id: x.id, display_name: nameOf(x.id) }] : []);
    }
    if (table === 'records') {
      const visible = r => this.topicRole(u, r.profile_id, r.app, r.topic) !== null;
      const out = r => ({ id: r.id, key: r.key, payload: shuffle(r.payload), version: r.version, deleted: r.deleted, updated_at: r.updated_at });
      if (req.method() === 'GET') {
        const since = (q.updated_at || '').startsWith('gte.') ? Date.parse(q.updated_at.slice(4)) : null;
        const rows = this.records.filter(r => visible(r) && r.profile_id === eq('profile_id') && r.app === eq('app') && r.topic === eq('topic')
          && (eq('key') === undefined || r.key === eq('key')) && (since === null || Date.parse(r.updated_at) >= since))
          .sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at));
        const off = +(q.offset || 0), lim = +(q.limit || 1e9);
        return json(200, rows.slice(off, off + lim).map(out));
      }
      if (req.method() === 'POST') {
        if (!this.canWrite(u, body.profile_id, body.app, body.topic, u.id)) return json(403, { code: '42501', message: 'new row violates row-level security policy' });
        if (this.records.some(r => r.profile_id === body.profile_id && r.app === body.app && r.topic === body.topic && r.key === body.key))
          return json(409, { code: '23505', message: 'duplicate key value violates unique constraint' });
        const t = this.now();
        const r = { id: `00000000-0000-4000-8000-${String(++this.n).padStart(12, '0')}`, profile_id: body.profile_id, app: body.app, topic: body.topic,
          key: body.key, payload: body.payload, version: 1, deleted: false, created_by: u.id, updated_by: u.id, updated_at: t };
        this.records.push(r);
        this.announce(r, 'INSERT');
        return json(201, [out(r)]);
      }
      if (req.method() === 'PATCH') {
        const rows = this.records.filter(r => r.id === eq('id') && String(r.version) === eq('version') && visible(r)
          && this.canWrite(u, r.profile_id, r.app, r.topic, r.created_by));
        for (const r of rows) {
          Object.assign(r, { payload: body.payload, deleted: !!body.deleted, version: r.version + 1, updated_by: u.id, updated_at: this.now() });
          this.announce(r, 'UPDATE');
        }
        return json(200, rows.map(out));
      }
    }
    return json(404, { code: 'PGRST205', message: `fake: ${req.method()} ${path} not handled` });
  }

  storage(route, req, path, body, u, json) {
    // Errors as Supabase Storage gives them: HTTP 400 with the real status in the body
    const fail = (statusCode, error, message) => json(400, { statusCode: String(statusCode), error, message });
    const scope = name => {
      const m = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([a-z0-9]+(?:-[a-z0-9]+)*)\/([a-z0-9]+(?:-[a-z0-9]+)*)\/([A-Za-z0-9_-]{1,80})$/.exec(name);
      return m && { profile_id: m[1], app: m[2], topic: m[3], id: m[4] };
    };
    const reads = f => this.topicRole(u, f.profile_id, f.app, f.topic) !== null;
    const at = f => this.files.find(x => x.profile_id === f.profile_id && x.app === f.app && x.topic === f.topic && x.id === f.id);
    const rest = decodeURIComponent(path.replace(/^\/storage\/v1\/object\//, ''));
    const m = req.method();
    if (m === 'POST' && rest.startsWith('files/')) {
      const f = scope(rest.slice(6));
      if (!f || !this.canWrite(u, f.profile_id, f.app, f.topic, u.id)) return fail(403, 'Unauthorized', 'new row violates row-level security policy');
      if (at(f)) return fail(409, 'Duplicate', 'The resource already exists');
      const bytes = req.postDataBuffer() || Buffer.alloc(0);
      if (bytes.length > 10 * 1024 * 1024) return fail(413, 'Payload too large', 'The object exceeded the maximum allowed size');
      this.files.push(Object.assign(f, { owner: u.id, bytes, created_at: this.now() }));
      return json(200, { Key: 'files/' + rest.slice(6), Id: 'obj-' + (++this.n) });
    }
    if (m === 'GET' && rest.startsWith('authenticated/files/')) {
      const f = scope(rest.slice(20)), x = f && at(f);
      // What RLS hides looks like a missing file
      if (!x || !reads(x)) return fail(404, 'not_found', 'Object not found');
      return route.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: x.bytes });
    }
    if (m === 'POST' && rest === 'list/files') {
      const p = String(body.prefix || '').replace(/\/$/, '');
      const rows = this.files.filter(x => reads(x) && `${x.profile_id}/${x.app}/${x.topic}` === p)
        .sort((a, b) => a.id.localeCompare(b.id)).slice(+body.offset || 0, (+body.offset || 0) + (+body.limit || 100));
      return json(200, rows.map(x => ({ name: x.id, id: 'obj-' + x.id, created_at: x.created_at, metadata: { size: x.bytes.length } })));
    }
    if (m === 'DELETE' && rest === 'files') {
      const gone = [];
      for (const name of body.prefixes || []) {
        const f = scope(name), x = f && at(f);
        if (x && reads(x) && this.canWrite(u, x.profile_id, x.app, x.topic, x.owner)) gone.push(x);
      }
      this.files = this.files.filter(x => !gone.includes(x));
      return json(200, gone.map(x => ({ name: `${x.profile_id}/${x.app}/${x.topic}/${x.id}`, bucket_id: 'files' })));
    }
    return json(404, { message: `fake: ${m} ${path} not handled` });
  }

  // Records of a topic as { key: payload } (deleted ones left out)
  live(app, topic) {
    return Object.fromEntries(this.records.filter(r => r.app === app && r.topic === topic && !r.deleted).map(r => [r.key, r.payload]));
  }
}
