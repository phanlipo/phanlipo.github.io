// The Edge Function "invite" against the local instance with the real Auth server and mailbox (supabase start):
// only the operator may invite, and the invited person can sign in by code right away, as cloud.js does it.
//   node supabase/tests/functions/invite.mjs      (supabase must be in the PATH)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const env = Object.fromEntries([...execFileSync('supabase', ['status', '-o', 'env'], { encoding: 'utf8' })
  .matchAll(/^(\w+)="?([^"\n]*)"?$/gm)].map(m => [m[1], m[2]]));
const API = env.API_URL, ANON = env.ANON_KEY, SERVICE = env.SERVICE_ROLE_KEY;
const MAIL = env.MAILPIT_URL || env.INBUCKET_URL || 'http://127.0.0.1:54324';
assert.ok(API && ANON && SERVICE, 'supabase status: API_URL, ANON_KEY, SERVICE_ROLE_KEY expected, got ' + Object.keys(env));
assert.match(new URL(API).hostname, /^(127\.0\.0\.1|localhost)$/, 'only for the local instance');

async function call(path, { body, bearer, key = ANON, method = 'POST' } = {}) {
  const r = await fetch(API + path, { method, body: body && JSON.stringify(body),
    headers: { apikey: key, 'Content-Type': 'application/json', Origin: 'http://localhost:4173', ...(bearer && { Authorization: 'Bearer ' + bearer }) } });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text, headers: r.headers };
}
const stamp = Date.now();
async function person(name, app_metadata) {
  const email = `${name}-${stamp}@example.org`, password = crypto.randomUUID();
  const made = await call('/auth/v1/admin/users', { key: SERVICE, bearer: SERVICE, body: { email, password, email_confirm: true, app_metadata } });
  assert.equal(made.status, 200, made.text);
  const s = await call('/auth/v1/token?grant_type=password', { body: { email, password } });
  assert.equal(s.status, 200, s.text);
  return s.json.access_token;
}
// The newest mail to an address that matches; mails take a moment
async function mail(to, pattern) {
  let seen = [];
  for (let i = 0; i < 40; i++) {
    const list = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent('to:' + to)}`)).json();
    seen = [];
    for (const m of list.messages || []) {
      const full = await (await fetch(`${MAIL}/api/v1/message/${m.ID}`)).json();
      const hit = pattern.exec(full.HTML || '');
      if (hit) return hit;
      seen.push(`${full.Subject}: ${full.HTML}`);
    }
    await new Promise(r => setTimeout(r, 250));
  }
  assert.fail(`no mail to ${to} with ${pattern} at ${MAIL}, found: ${JSON.stringify(seen)}`);
}
const invite = (bearer, email) => call('/functions/v1/invite', { bearer, body: { email } });
const guest = `gast-${stamp}@example.org`;

const pre = await call('/functions/v1/invite', { method: 'OPTIONS' });
assert.ok(pre.status < 300, 'preflight ' + pre.status);

assert.equal((await invite(null, guest)).status, 401, 'without a session');
const other = await invite(await person('admin'), guest);
assert.equal(other.status, 403, 'not the operator: ' + other.text);

const owner = await person('betreiber', { role: 'owner' });
const done = await invite(owner, guest);
assert.equal(done.status, 200, 'operator: ' + done.text);
await mail(guest, /eingeladen/);

const otp = await call('/auth/v1/otp', { body: { email: guest, create_user: false } });
assert.equal(otp.status, 200, 'code for the invited person: ' + otp.text);
const [, code] = await mail(guest, />(\d{6})</);
const session = await call('/auth/v1/verify', { body: { type: 'email', email: guest, token: code } });
assert.equal(session.status, 200, 'sign in with the code: ' + session.text);
assert.equal(session.json.user.id, done.json.id);

const again = await invite(owner, guest);
assert.equal(again.status, 409, 'invited twice: ' + again.text);
assert.equal(again.json.code, 'account_exists');
console.log('invite: ok');
const raw = `roh-${stamp}@example.org`;
await call('/auth/v1/invite', { key: SERVICE, bearer: SERVICE, body: { email: raw } });
const probe = await call('/auth/v1/otp', { body: { email: raw, create_user: false } });
console.log('invite: ok probe', probe.status, probe.text);
