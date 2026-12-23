// Edge Function "invite": the operator creates an account for an e-mail address (page "Profile & Konto",
// assets/shared/cloud.js). Plain web APIs, no library, so tests/invite-function.spec.mjs can run it in Node;
// index.ts starts it in Supabase. The whole way with a real Auth server: supabase/tests/functions/invite.mjs.
//
//   POST { email }, Authorization: Bearer <session of the operator>
//   200 { id } · 400 bad_request | bad_email · 401 no_session · 403 denied · 409 account_exists
//   429 over_email_send_rate_limit · 502 invite_failed | confirm_failed     (errors: { code })
//
// 1. Auth is asked who sent the request (/user): a session that ended or an operator role taken away counts
//    at once, not only when the token runs out.
// 2. /invite creates the account and sends templates/invite.html (works although sign-up is off).
// 3. The account is confirmed right away. Otherwise Auth treats its first sign-in by code as a sign-up, which
//    is off. Nobody gets in through this: signing in still needs the code sent to that address.
// If step 3 fails, inviting the same address again repeats both steps.
// The secret key stays in here; addresses are neither logged nor sent back.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Keys Supabase gives every function: SUPABASE_SECRET_KEYS (JSON { name: 'sb_secret_…' }), and the older
// SUPABASE_SERVICE_ROLE_KEY as the way out while a project (or the local instance) has only that one
export function secretKeys(env) {
  let named = {};
  try { named = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}') || {}; } catch (_) {}
  return [...new Set([named.default, ...Object.values(named), env('SUPABASE_SERVICE_ROLE_KEY')])].filter(k => typeof k === 'string' && k);
}

export async function handle(req, { url, keys, origins, fetch = globalThis.fetch, log = () => {} }) {
  const origin = req.headers.get('origin');
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origins.includes(origin)) {
    Object.assign(headers, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type' });
  }
  const answer = (status, body) => new Response(body ? JSON.stringify(body) : null, { status, headers });
  if (req.method === 'OPTIONS') return answer(204);
  if (req.method !== 'POST') return answer(405, { code: 'bad_request' });

  // A call to Auth. New secret keys are no JWT and go only into "apikey", the older one also as Bearer.
  async function auth(path, { method = 'GET', body, bearer } = {}) {
    let out = { status: 0, json: null };
    for (const key of keys) {
      const h = { apikey: key };
      if (bearer || !key.startsWith('sb_')) h.Authorization = 'Bearer ' + (bearer || key);
      if (body) h['Content-Type'] = 'application/json';
      const r = await fetch(url + '/auth/v1' + path, { method, headers: h, body: body && JSON.stringify(body) });
      out = { status: r.status, json: await r.json().catch(() => null) };
      // Key not accepted: try the next one. With a bearer the answer is about the session, not the key.
      if (bearer || (r.status !== 401 && r.status !== 403)) break;
    }
    return out;
  }
  const ok = r => r.status >= 200 && r.status < 300;
  const codeOf = r => (r.json && (r.json.error_code || r.json.code)) || '';

  try {
    const bearer = (/^Bearer (.+)$/i.exec(req.headers.get('authorization') || '') || [])[1];
    if (!bearer) return answer(401, { code: 'no_session' });
    const me = await auth('/user', { bearer });
    if (me.status === 401 || me.status === 403) return answer(401, { code: 'no_session' });
    if (!ok(me) || !me.json) throw new Error('user ' + me.status);
    // app_metadata can only be changed with the secret key or by SQL, never by the person
    if (!me.json.app_metadata || me.json.app_metadata.role !== 'owner') return answer(403, { code: 'denied' });

    const body = await req.json().catch(() => null);
    if (!body || typeof body.email !== 'string') return answer(400, { code: 'bad_request' });
    const email = body.email.trim().toLowerCase();
    if (email.length > 254 || !EMAIL.test(email)) return answer(400, { code: 'bad_email' });

    const invited = await auth('/invite', { method: 'POST', body: { email } });
    if (codeOf(invited) === 'email_exists') return answer(409, { code: 'account_exists' });
    if (codeOf(invited) === 'email_address_invalid') return answer(400, { code: 'bad_email' });
    if (invited.status === 429) return answer(429, { code: 'over_email_send_rate_limit' });
    if (!ok(invited) || !invited.json || !invited.json.id) {
      log('invite failed', invited.status, codeOf(invited));
      return answer(502, { code: 'invite_failed' });
    }
    const id = invited.json.id;
    const confirmed = await auth('/admin/users/' + encodeURIComponent(id), { method: 'PUT', body: { email_confirm: true } });
    if (!ok(confirmed)) {
      log('confirm failed', confirmed.status, codeOf(confirmed));
      return answer(502, { code: 'confirm_failed' });
    }
    return answer(200, { id });
  } catch (e) {
    log('invite: Auth not reachable', e instanceof Error ? e.name : '');
    return answer(502, { code: 'invite_failed' });
  }
}
