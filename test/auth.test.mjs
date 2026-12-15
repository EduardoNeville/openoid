// The frozen auth and publishing contract, over a real socket: register, sign
// in, /v1/me, publish, sign out, plus the routing status codes the UI consumes.
// Its own server process and its own database: nothing here needs the network.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIR = mkdtempSync(join(tmpdir(), 'openoid-auth-'));
const DB = join(DIR, 'openoid.db');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const freePort = () => new Promise((res, rej) => {
  const probe = createServer();
  probe.on('error', rej);
  probe.listen(0, '127.0.0.1', () => {
    const { port } = probe.address();
    probe.close(() => res(port));
  });
});

let child;
let logs = '';
let base;
try {
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ['src/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', OPENOID_DB: DB },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (c) => { logs += c; });
  child.stderr.on('data', (c) => { logs += c; });
  let exited = null;
  child.on('exit', (code, signal) => { exited = `exit ${code}/${signal}`; });

  const deadline = Date.now() + 20_000;
  let up = false;
  while (!up && !exited && Date.now() < deadline) {
    try {
      if ((await fetch(`${base}/health`)).ok) up = true;
    } catch { /* still starting */ }
    if (!up) await sleep(150);
  }
  assert.ok(up, `the server started (${exited}):\n${logs.slice(-800)}`);

  const json = (method, path, { body, cookie } = {}) => fetch(`${base}${path}`, {
    method,
    headers: {
      ...(method === 'GET' ? {} : { 'content-type': 'application/json' }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });

  const cookieFrom = (res) => {
    const raw = res.headers.getSetCookie()[0];
    return raw.split(';')[0];
  };

  // ---------------------------------------------------------------- register
  const email = 'publisher@example.com';
  const password = 'correct horse battery';
  const reg = await json('POST', '/v1/accounts', { body: { email, password } });
  const regBody = await reg.json();
  assert.equal(reg.status, 201, 'register answers 201');
  assert.ok(regBody.account_id, 'register returns account_id');
  assert.equal(regBody.email, email, 'register echoes the email');
  assert.ok(String(regBody.api_key).startsWith('ok_'), 'register returns an api_key');
  assert.equal('trial_micros' in regBody, false, 'no trial_micros field any more');

  const cookie = cookieFrom(reg);
  assert.match(cookie, /^openoid_session=/, 'the cookie is named openoid_session');
  const rawCookie = reg.headers.getSetCookie()[0];
  assert.match(rawCookie, /HttpOnly/, 'the cookie is HttpOnly');
  assert.match(rawCookie, /SameSite=Lax/, 'the cookie is SameSite=Lax');
  assert.match(rawCookie, /Path=\//, 'the cookie covers the whole site');
  assert.match(rawCookie, /Max-Age=2592000/, 'the cookie lasts 30 days');
  assert.doesNotMatch(rawCookie, /Secure/, 'a plain-http request gets no Secure flag');

  // ---------------------------------------------------------------- /v1/me
  const me = await json('GET', '/v1/me', { cookie });
  const meBody = await me.json();
  assert.equal(me.status, 200, 'GET /v1/me answers 200 with the session cookie');
  assert.equal(meBody.email, email);
  assert.equal(meBody.account_id, regBody.account_id);
  assert.ok(meBody.key_prefix, 'the account view carries key_prefix');
  assert.ok(meBody.created_at, 'the account view carries created_at');
  assert.equal(meBody.publisher_name, null, 'publisher_name starts empty');
  assert.deepEqual(meBody.submissions, [], 'a fresh account has no submissions');
  assert.equal((await json('GET', '/v1/me')).status, 401, 'GET /v1/me without a cookie is 401');

  // ---------------------------------------------------------------- bad credentials
  const wrong = await json('POST', '/v1/sessions', { body: { email, password: 'wrong horse battery' } });
  assert.equal(wrong.status, 401, 'a wrong password is 401');
  assert.equal((await wrong.json()).error.code, 'bad_credentials', 'a wrong password is bad_credentials');
  const unknown = await json('POST', '/v1/sessions', { body: { email: 'nobody@example.com', password } });
  assert.equal(unknown.status, 401, 'an unknown email is 401 too');
  assert.equal((await unknown.json()).error.code, 'bad_credentials', 'an unknown email is the same code');

  const duplicate = await json('POST', '/v1/accounts', { body: { email, password } });
  assert.equal(duplicate.status, 409, 'a second account on the same email is 409');
  assert.equal((await duplicate.json()).error.code, 'email_taken');

  const shortPassword = await json('POST', '/v1/accounts', { body: { email: 'other@example.com', password: 'short' } });
  assert.equal(shortPassword.status, 400, 'a short password is 400');
  assert.equal((await shortPassword.json()).error.code, 'invalid_password');

  const login = await json('POST', '/v1/sessions', { body: { email, password } });
  assert.equal(login.status, 200, 'sign in answers 200');
  const loginBody = await login.json();
  assert.equal(loginBody.account_id, regBody.account_id);
  assert.equal(loginBody.email, email);
  const loginCookie = cookieFrom(login);

  // ---------------------------------------------------------------- publishing
  const submission = {
    name: 'Example server',
    repo_url: 'https://github.com/example/mcp-server',
    homepage_url: 'https://example.com',
    transport: 'stdio',
    tools: ['lookup', 'resolve'],
    needs_provider_key: false,
    license: 'MIT',
    notes: 'Test entry.',
  };

  const anonymous = await json('POST', '/v1/publish', { body: submission });
  assert.equal(anonymous.status, 401, 'publishing anonymously is 401');
  assert.equal((await anonymous.json()).error.code, 'unauthorized');

  const published = await json('POST', '/v1/publish', { cookie: loginCookie, body: submission });
  const publishedBody = await published.json();
  assert.equal(published.status, 201, 'a signed-in publish is 201');
  assert.ok(publishedBody.submission_id, 'publish returns submission_id');
  assert.equal(publishedBody.status, 'pending', 'publish lands as pending');

  const listed = await (await json('GET', '/v1/me', { cookie: loginCookie })).json();
  assert.equal(listed.submissions.length, 1, 'the submission is listed on /v1/me');
  assert.equal(listed.submissions[0].id, publishedBody.submission_id);
  assert.equal(listed.submissions[0].name, submission.name);
  assert.equal(listed.submissions[0].status, 'pending');

  const mine = await (await json('GET', '/v1/me/submissions', { cookie: loginCookie })).json();
  assert.equal(mine.items.length, 1, 'GET /v1/me/submissions lists the same entry');

  const again = await json('POST', '/v1/publish', { cookie: loginCookie, body: submission });
  assert.equal(again.status, 409, 'the same repo pending twice is 409');
  assert.equal((await again.json()).error.code, 'already_pending');

  const invalid = await json('POST', '/v1/publish', { cookie: loginCookie, body: { ...submission, repo_url: 'http://insecure.example.com' } });
  assert.equal(invalid.status, 400, 'a non-https repo_url is 400');
  const invalidBody = await invalid.json();
  assert.equal(invalidBody.error.code, 'invalid_submission');
  assert.equal(invalidBody.error.details.field, 'repo_url', 'invalid_submission names the field');

  // ---------------------------------------------------------------- CSRF gate
  const plain = await fetch(`${base}/v1/publish`, {
    method: 'POST',
    headers: { cookie: loginCookie, 'content-type': 'text/plain' },
    body: JSON.stringify(submission),
  });
  assert.equal(plain.status, 415, 'a cookie-authenticated write without JSON is refused');

  // ---------------------------------------------------------------- publisher name
  const named = await json('PATCH', '/v1/me', { cookie: loginCookie, body: { publisher_name: 'Example Org' } });
  assert.equal(named.status, 200, 'PATCH /v1/me answers 200');
  assert.equal((await named.json()).publisher_name, 'Example Org');

  // ---------------------------------------------------------------- sign out
  const loggedOut = await json('DELETE', '/v1/sessions', { cookie: loginCookie });
  assert.equal(loggedOut.status, 204, 'sign out is 204');
  assert.match(loggedOut.headers.getSetCookie()[0], /Max-Age=0/, 'sign out clears the cookie');
  assert.equal((await json('GET', '/v1/me', { cookie: loginCookie })).status, 401, 'the revoked cookie no longer resolves');

  // ---------------------------------------------------------------- anonymous use
  const freeRun = await json('POST', '/v1/run', { body: { endpoint: 'compute--uuid', input: {} } });
  const freeBody = await freeRun.json();
  assert.equal(freeRun.status, 200, 'an anonymous $0 run still works');
  assert.equal(freeBody.anonymous, true, 'the anonymous run says so');
  assert.equal(freeBody.cost_micros, 0);

  const key = await json('POST', '/v1/keys', { body: {} });
  const keyBody = await key.json();
  assert.equal(key.status, 201, 'POST /v1/keys stays anonymous');
  assert.ok(String(keyBody.api_key).startsWith('ok_'));
  assert.equal('trial_micros' in keyBody, false, 'the key response has no trial_micros');

  // ---------------------------------------------------------------- routing
  const gone = await fetch(`${base}/mcp`);
  assert.equal(gone.status, 410, '/mcp is gone');
  assert.match(gone.headers.get('content-type') || '', /text\/html/, '/mcp still serves the shell');
  assert.equal((await fetch(`${base}/mcp/anything`)).status, 410, '/mcp/* is gone');
  assert.equal((await fetch(`${base}/runs`)).status, 410, '/runs is gone');
  assert.equal((await fetch(`${base}/dashboard`)).status, 410, '/dashboard is gone');

  const pricing = await fetch(`${base}/pricing`, { redirect: 'manual' });
  assert.equal(pricing.status, 301, '/pricing redirects');
  assert.equal(pricing.headers.get('location'), '/', '/pricing points at the landing page');
  const free = await fetch(`${base}/free`, { redirect: 'manual' });
  assert.equal(free.status, 301, '/free redirects');
  assert.equal(free.headers.get('location'), '/');
  const quickstart = await fetch(`${base}/quickstart`, { redirect: 'manual' });
  assert.equal(quickstart.status, 301, '/quickstart redirects');
  assert.equal(quickstart.headers.get('location'), '/docs');

  for (const path of ['/', '/publish', '/about', '/agents', '/account', '/e/webgraph--page_meta', '/p/webgraph', '/c/compute']) {
    const res = await fetch(`${base}${path}`);
    assert.equal(res.status, 200, `${path} is 200`);
    assert.match(res.headers.get('content-type') || '', /text\/html/, `${path} serves the shell`);
  }

  // /docs is a built static site now (docs-site/, gitignored and produced by the docs
  // job), so this suite cannot require a 200: on a checkout that has not run that build
  // it is a clean 404. What must hold either way is that it never 500s.
  const docsRes = await fetch(`${base}/docs`);
  assert.ok(docsRes.status < 500, `GET /docs does not 500 (got ${docsRes.status})`);
  if (existsSync(join(ROOT, 'docs-site'))) {
    assert.equal(docsRes.status, 200, 'GET /docs serves the built docs-site');
    assert.match(docsRes.headers.get('content-type') || '', /text\/html/, '/docs serves html');
  }

  const missing = await fetch(`${base}/no-such-page`);
  assert.equal(missing.status, 404, 'an unknown extension-less path is 404');
  assert.match(await missing.text(), /<html/i, 'the 404 still serves the shell');

  const removed = ['/v1/wallet', '/public/v1/mcp-servers', '/public/v1/runs'];
  for (const path of removed) {
    const res = await fetch(`${base}${path}`, { headers: { authorization: 'Bearer ok_nope' } });
    assert.ok([401, 404].includes(res.status), `${path} is not served any more (${res.status})`);
  }
  assert.equal((await fetch(`${base}/api/demo/key`)).status, 404, 'the demo key route is gone');

  // ---------------------------------------------------------------- quotas
  // The abuse quotas share one five-hour window; exhausting one must be a 429
  // that says so, not a silent 400. Registrations are the cheapest to drive.
  const redirects = { '/login': '/account', '/signin': '/account', '/signup': '/account' };
  for (const [from, to] of Object.entries(redirects)) {
    const res = await fetch(`${base}${from}`, { redirect: 'manual' });
    assert.equal(res.status, 301, `${from} redirects`);
    assert.equal(res.headers.get('location'), to, `${from} points at ${to}`);
  }
  let quota = null;
  for (let i = 0; i < 25; i += 1) {
    const res = await json('POST', '/v1/accounts', { body: { email: `quota-${i}-${Date.now()}@example.com`, password: 'a long enough password' } });
    if (res.status === 429) { quota = await res.json(); break; }
    assert.equal(res.status, 201, `registration ${i} is a 201 until the quota trips`);
  }
  assert.ok(quota, 'the registration quota trips within 25 attempts');
  assert.equal(quota.error.code, 'rate_limited');
  assert.match(quota.error.message, /five-hour/, 'the 429 names the window');
} finally {
  if (child) {
    child.kill('SIGTERM');
    await Promise.race([once(child, 'exit'), sleep(3000)]);
  }
  rmSync(DIR, { recursive: true, force: true });
}

console.log(`auth ok - register, session, /v1/me, publish, sign out and the routing codes on ${base}`);
