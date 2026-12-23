// Edge Function "invite" (supabase/functions/invite/handler.mjs) in Node with a stand-in for Auth: only the
// operator, what is sent to Auth with which key, errors. With the real Auth: supabase/tests/functions/invite.mjs.
import { test, expect } from '@playwright/test';
import { handle, secretKeys } from '../supabase/functions/invite/handler.mjs';

const PAGE = 'https://phanlipo.github.io';
const OWNER = { status: 200, json: { id: 'o', app_metadata: { role: 'owner' } } };

// answers: { 'GET /user': { status, json }, … } (or a function of the headers); returns the answer and the calls to Auth
async function run(answers, { email = 'neu@example.org', body = JSON.stringify({ email }), session = 'tok', keys = ['sb_secret_x'], origin = PAGE, method = 'POST' } = {}) {
  const calls = [], logs = [];
  const fetch = async (url, o) => {
    const name = `${o.method} ${url.replace('https://x.test/auth/v1', '')}`;
    calls.push({ name, headers: o.headers, body: o.body && JSON.parse(o.body) });
    let a = answers[name];
    if (typeof a === 'function') a = a(o.headers);
    if (!a) throw new TypeError('network');
    return new Response(JSON.stringify(a.json || {}), { status: a.status });
  };
  const req = new Request('https://x.test/functions/v1/invite', { method, body: method === 'POST' ? body : undefined,
    headers: { origin, ...(session && { authorization: 'Bearer ' + session }) } });
  const res = await handle(req, { url: 'https://x.test', keys, origins: [PAGE], fetch, log: (...a) => logs.push(a.join(' ')) });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null, headers: res.headers, calls, logs };
}
const GOOD = { 'GET /user': OWNER, 'POST /invite': { status: 200, json: { id: 'n1' } }, 'PUT /admin/users/n1': { status: 200, json: { id: 'n1' } } };

test('the operator invites: account created, then confirmed so that signing in by code works', async () => {
  const r = await run(GOOD, { email: ' Neu@Example.org ' });
  expect(r.status).toBe(200);
  expect(r.json).toEqual({ id: 'n1' });
  expect(r.calls.map(c => c.name)).toEqual(['GET /user', 'POST /invite', 'PUT /admin/users/n1']);
  expect(r.calls[0].headers.Authorization).toBe('Bearer tok');
  // The new secret key is no JWT: only in "apikey"
  expect(r.calls[1].headers).toMatchObject({ apikey: 'sb_secret_x' });
  expect(r.calls[1].headers.Authorization).toBeUndefined();
  expect(r.calls[1].body).toEqual({ email: 'neu@example.org' });
  expect(r.calls[2].body).toEqual({ email_confirm: true });
});

test('nobody else: no session, ended session, no operator – nothing is created', async () => {
  const none = await run(GOOD, { session: null });
  expect([none.status, none.calls.length]).toEqual([401, 0]);
  for (const [user, status] of [[{ status: 403, json: { error_code: 'session_not_found' } }, 401], [{ status: 401 }, 401],
    [{ status: 200, json: { id: 'a', app_metadata: {}, user_metadata: { role: 'owner' }, role: 'owner' } }, 403],
    [{ status: 200, json: { id: 'a' } }, 403], [{ status: 500 }, 502]]) {
    const r = await run({ ...GOOD, 'GET /user': user });
    expect(r.status).toBe(status);
    expect(r.calls.map(c => c.name)).toEqual(['GET /user']);
  }
});

test('bad input and errors of Auth become codes, addresses are not logged', async () => {
  for (const o of [{ email: 'x' }, { email: 'a b@c.de' }, { email: 'a'.repeat(250) + '@b.de' }, { email: 5 }, { body: 'no json' }, { body: 'null' }]) {
    const r = await run(GOOD, o);
    expect(r.status).toBe(400);
    expect(r.calls).toHaveLength(1);
  }
  const auth = async (a, status, code) => {
    const r = await run({ ...GOOD, ...a });
    expect(r.status).toBe(status);
    expect(r.json).toEqual({ code });
    expect(r.logs.join()).not.toContain('example.org');
  };
  await auth({ 'POST /invite': { status: 422, json: { error_code: 'email_exists', msg: 'neu@example.org' } } }, 409, 'account_exists');
  await auth({ 'POST /invite': { status: 429, json: { error_code: 'over_email_send_rate_limit' } } }, 429, 'over_email_send_rate_limit');
  await auth({ 'POST /invite': { status: 500, json: { msg: 'neu@example.org' } } }, 502, 'invite_failed');
  await auth({ 'POST /invite': null }, 502, 'invite_failed');
  await auth({ 'PUT /admin/users/n1': { status: 500 } }, 502, 'confirm_failed');
});

test('keys: new ones first, the older service key when Auth refuses them', async () => {
  const env = o => k => o[k];
  expect(secretKeys(env({ SUPABASE_SECRET_KEYS: '{"other":"sb_secret_b","default":"sb_secret_a"}', SUPABASE_SERVICE_ROLE_KEY: 'eyJ' })))
    .toEqual(['sb_secret_a', 'sb_secret_b', 'eyJ']);
  expect(secretKeys(env({ SUPABASE_SERVICE_ROLE_KEY: 'eyJ' }))).toEqual(['eyJ']);
  expect(secretKeys(env({ SUPABASE_SECRET_KEYS: 'broken' }))).toEqual([]);
  const only = good => h => h.apikey === 'eyJ' && h.Authorization === 'Bearer eyJ' ? good : { status: 403, json: { error_code: 'bad_jwt' } };
  const r = await run({ 'GET /user': OWNER, 'POST /invite': only(GOOD['POST /invite']), 'PUT /admin/users/n1': only(GOOD['PUT /admin/users/n1']) },
    { keys: ['sb_secret_x', 'eyJ'] });
  expect(r.status).toBe(200);
});

test('CORS: only the own pages', async () => {
  const pre = await run({}, { method: 'OPTIONS', session: null });
  expect(pre.status).toBe(204);
  expect(pre.headers.get('access-control-allow-origin')).toBe(PAGE);
  expect(pre.headers.get('access-control-allow-headers')).toContain('authorization');
  expect((await run({}, { method: 'OPTIONS', session: null, origin: 'https://example.com' })).headers.get('access-control-allow-origin')).toBeNull();
  expect((await run(GOOD, { method: 'GET' })).status).toBe(405);
});
