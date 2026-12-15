// A stand-in for the Supabase project of shared profiles (assets/shared/cloud.js) – no real requests in tests.
// It answers the few calls cloud.js makes, with the rules of supabase/migrations (topic_role, can_write, RLS:
// rows a role may not change are silently left out of an update, a refused insert is 403 / 42501).
// The database rules themselves are tested with pgTAP (supabase/tests); this only lets pages talk to "a server".
//
//   const fake = new FakeSupabase({ users: [{ id, email, owner? }], profiles, members, topics });
//   await fake.install(context or page);   // routes https://<ref>.supabase.co/** for that browser context/page
//   await fake.signIn(page, userId)        // a session in localStorage, as after entering the code
//   fake.records, fake.requests            // what the "server" holds / was asked
//   fake.offline = true                    // every request fails like without network
import { readFileSync } from 'node:fs';

const CLOUD = readFileSync(new URL('../assets/shared/cloud.js', import.meta.url), 'utf8');
export const ORIGIN = CLOUD.match(/const BASE = '([^']+)'/)[1];
export const CODE = '123456';
export const hex = id => id.replace(/-/g, '');

const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
// jsonb does not keep the order of keys – hand them back in another order, as the real database may
const shuffle = v => Array.isArray(v) ? v.map(shuffle)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).reverse().map(k => [k, shuffle(v[k])])) : v;

export class FakeSupabase {
  constructor({ users = [], profiles = [], members = [], topics = [], records = [] } = {}) {
    Object.assign(this, { users, profiles, members, topics, records });
    this.sessions = new Map();   // access token → { user, expires }
    this.refresh = new Map();    // refresh token → user id
    this.requests = [];
    this.offline = false;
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

  async install(target) {
    await target.route(`${ORIGIN}/**`, route => this.handle(route));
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
    const body = req.postData() ? JSON.parse(req.postData()) : null;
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

    // ---------- REST (only what cloud.js asks) ----------
    const q = {};
    for (const [k, v] of url.searchParams) q[k] = v;
    const eq = k => (q[k] || '').startsWith('eq.') ? q[k].slice(3) : undefined;
    const table = path.replace('/rest/v1/', '');
    if (table === 'members' && req.method() === 'GET') {
      return json(200, this.members.filter(m => m.user_id === eq('user_id') && (m.user_id === u.id || this.isOwner(u)))
        .map(m => ({ role: m.role, profile: this.profiles.find(p => p.id === m.profile_id) || null })));
    }
    if (table === 'profiles' && req.method() === 'GET') {
      return json(200, this.profiles.filter(p => this.isOwner(u) || this.memberRole(u, p.id)).map(p => ({ id: p.id, name: p.name })));
    }
    if (table === 'topics' && req.method() === 'GET') {
      return json(200, this.topics.filter(t => t.profile_id === eq('profile_id') && t.app === eq('app') && t.topic === eq('topic')
        && (this.isOwner(u) || this.memberRole(u, t.profile_id))).map(t => ({ topic: t.topic })));
    }
    if (table === 'rpc/topic_role') return json(200, this.topicRole(u, body.p_profile, body.p_app, body.p_topic));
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
        return json(201, [out(r)]);
      }
      if (req.method() === 'PATCH') {
        const rows = this.records.filter(r => r.id === eq('id') && String(r.version) === eq('version') && visible(r)
          && this.canWrite(u, r.profile_id, r.app, r.topic, r.created_by));
        for (const r of rows) Object.assign(r, { payload: body.payload, deleted: !!body.deleted, version: r.version + 1, updated_by: u.id, updated_at: this.now() });
        return json(200, rows.map(out));
      }
    }
    return json(404, { code: 'PGRST205', message: `fake: ${req.method()} ${path} not handled` });
  }

  // Records of a topic as { key: payload } (deleted ones left out)
  live(app, topic) {
    return Object.fromEntries(this.records.filter(r => r.app === app && r.topic === topic && !r.deleted).map(r => [r.key, r.payload]));
  }
}
