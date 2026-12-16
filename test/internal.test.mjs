// The token-gated /internal/* contract the gateway relies on: catalog snapshot
// with ETag/304, key lookup, BYOK key retrieval, and run claim/finish audit.
// Offline, real HTTP against a child server on an ephemeral port and a temp DB.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, createAccount, nowIso } from '../src/db.mjs';
import { ingestCatalog, ingestLocal } from '../src/ingest.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIR = mkdtempSync(join(tmpdir(), 'openoid-internal-'));
const DB = join(DIR, 'openoid.db');
const AUX_DB = join(DIR, 'aux.db');
const TOKEN = 'test-token';
const SECRET = 'a'.repeat(64);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const freePort = () => new Promise((res, rej) => {
  const probe = createServer();
  probe.on('error', rej);
  probe.listen(0, '127.0.0.1', () => {
    const { port } = probe.address();
    probe.close(() => res(port));
  });
});

async function startServer(dbPath, envOverrides = {}) {
  const env = { ...process.env, PORT: String(await freePort()), HOST: '127.0.0.1', OPENOID_DB: dbPath };
  delete env.OPENOID_INTERNAL_TOKEN;
  delete env.OPENOID_SECRET;
  Object.assign(env, envOverrides);
  let logs = '';
  const child = spawn(process.execPath, ['src/server.mjs'], {
    cwd: ROOT,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (c) => { logs += c; });
  child.stderr.on('data', (c) => { logs += c; });
  const exited = { value: null };
  child.on('exit', (code, signal) => { exited.value = `exit ${code}/${signal}`; });
  const base = `http://127.0.0.1:${env.PORT}`;
  const deadline = Date.now() + 20_000;
  let up = false;
  while (!up && !exited.value && Date.now() < deadline) {
    try {
      if ((await fetch(`${base}/health`)).ok) up = true;
    } catch { /* still starting */ }
    if (!up) await sleep(150);
  }
  assert.ok(up, `server on ${dbPath} started (${exited.value}):\n${logs.slice(-800)}`);
  const stop = async () => {
    child.kill('SIGTERM');
    await Promise.race([once(child, 'exit'), sleep(3000)]);
  };
  return { base, stop, logs: () => logs };
}

const call = (base, path, { method = 'GET', token = TOKEN, body, rawBody, headers = {} } = {}) => fetch(`${base}${path}`, {
  method,
  headers: {
    ...(method === 'GET' ? {} : { 'content-type': 'application/json' }),
    ...(token === null ? {} : { 'x-openoid-internal': token }),
    ...headers,
  },
  body: rawBody !== undefined ? rawBody : body === undefined ? undefined : JSON.stringify(body),
});

// Seed the main temp DB the way a production boot does, plus the two rows the
// catalog filter must exclude: a retired tombstone and a hosted endpoint.
{
  const seeded = open(DB);
  ingestCatalog(seeded, { path: join(ROOT, 'data/catalog.json') });
  ingestLocal(seeded, { path: join(ROOT, 'data/catalog.local.json') });
  const insert = seeded.prepare(`insert into endpoints
    (id, provider_id, name, description, price_micros, category, tags, input_schema, handler, kind, spec, source, upstream_id, retired, price_type)
    values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  insert.run('internaltest--retired', 'tikhub', 'Retired test endpoint', 'gone', 0, 'test', '[]',
    '{"type":"object"}', 'http', 'http', '{"method":"GET","path":"/gone"}', 'local', 'gone', 1, 'fixed');
  insert.run('internaltest--hosted', 'tikhub', 'Hosted test endpoint', 'hosted', 0, 'test', '[]',
    '{"type":"object"}', 'gateway', 'hosted', null, 'gateway', 'hosted', 0, 'fixed');
  seeded.prepare('insert into providers (id, name, description) values (?,?,?)').run('internaltestempty', '', '');
  insert.run('internaltest--empty', 'internaltestempty', '', '', 0, '', '[]',
    '{"type":"object"}', 'http', 'http', '{"method":"GET","path":"/empty"}', 'local', 'empty', 0, 'fixed');
  seeded.close();
}

// An aux DB with a stored provider key row, for the BYOK-unconfigured route.
const auxAcct = (() => {
  const aux = open(AUX_DB);
  const acct = createAccount(aux, {});
  aux.prepare('insert into provider_keys (account_id, provider_id, sealed, key_last4, created_at) values (?,?,?,?,?)')
    .run(acct.id, 'tikhub', 'v1.dummy.dummy.dummy', 'mmy', nowIso());
  aux.close();
  return acct;
})();

let main;
try {
  main = await startServer(DB, { OPENOID_INTERNAL_TOKEN: TOKEN, OPENOID_SECRET: SECRET });
  const { base } = main;

  // ---------------------------------------------------------------- token gate
  const noToken = await call(base, '/internal/catalog', { token: null });
  assert.equal(noToken.status, 403, 'missing internal token is 403');
  assert.equal((await noToken.json()).error.code, 'forbidden');
  assert.equal(noToken.headers.get('cache-control'), 'no-store');
  const wrongToken = await call(base, '/internal/catalog', { token: 'wrong-token' });
  assert.equal(wrongToken.status, 403, 'wrong internal token is 403');
  const wrongBody = await wrongToken.json();
  assert.equal(wrongBody.error.code, 'forbidden');
  assert.equal(wrongBody.error.message, 'internal token required');

  const auxNoSecret = await startServer(AUX_DB, { OPENOID_INTERNAL_TOKEN: TOKEN });
  const unconfigured = await call(auxNoSecret.base, '/internal/provider-key', {
    method: 'POST', body: { account_id: auxAcct.id, provider: 'tikhub' },
  });
  const unconfiguredBody = await unconfigured.json();
  assert.equal(unconfigured.status, 501, 'provider-key without OPENOID_SECRET is 501');
  assert.equal(unconfiguredBody.error.code, 'byok_unavailable');
  await auxNoSecret.stop();

  const auxNoToken = await startServer(AUX_DB, { OPENOID_SECRET: SECRET });
  const disabled = await call(auxNoToken.base, '/internal/catalog', { token: null });
  const disabledBody = await disabled.json();
  assert.equal(disabled.status, 403, 'internal API without OPENOID_INTERNAL_TOKEN is 403');
  assert.equal(disabledBody.error.code, 'internal_disabled');
  assert.equal(disabledBody.error.message, 'OPENOID_INTERNAL_TOKEN is not set');
  await auxNoToken.stop();
  console.log('✓ token gate: disabled, missing/wrong token 403, right token accepted');

  // ---------------------------------------------------------------- catalog
  const catRes = await call(base, '/internal/catalog');
  assert.equal(catRes.status, 200, 'catalog answers 200 with the token');
  assert.equal(catRes.headers.get('cache-control'), 'no-store');
  assert.equal(catRes.headers.get('access-control-allow-origin'), null, 'no CORS on internal API');
  const catalog = await catRes.json();
  assert.match(catalog.version, /^[0-9a-f]{64}$/, 'catalog carries a sha256 version');
  assert.ok(!Number.isNaN(Date.parse(catalog.generated_at)), 'catalog carries generated_at');
  assert.equal(catRes.headers.get('etag'), `"${catalog.version}"`, 'ETag is the quoted version');
  assert.ok(catalog.endpoints.length >= 4000, `catalog exposes the live endpoints (${catalog.endpoints.length})`);
  assert.ok(catalog.endpoints.every((e) => e.kind === 'http' || e.kind === 'native'), 'only live http/native endpoints are exported');
  assert.ok(!catalog.endpoints.some((e) => e.id === 'internaltest--hosted'), 'hosted endpoints are excluded');
  assert.ok(!catalog.endpoints.some((e) => e.id === 'internaltest--retired'), 'retired endpoints are excluded');

  const exportedProviders = new Set(catalog.endpoints.map((e) => e.provider));
  assert.equal(catalog.providers.length, exportedProviders.size, 'providers are exactly those with exported endpoints');
  for (const p of catalog.providers) assert.ok(exportedProviders.has(p.id), `provider ${p.id} has an endpoint`);
  const tikhub = catalog.providers.find((p) => p.id === 'tikhub');
  assert.ok(tikhub, 'tikhub is in the catalog providers');
  assert.equal(tikhub.base_url, 'https://api.tikhub.io');
  assert.deepEqual(tikhub.auth, { in: 'bearer', env: 'TIKHUB_API_TOKEN' }, 'provider auth is parsed');
  assert.equal(typeof tikhub.name, 'string');
  assert.equal(typeof tikhub.description, 'string');

  const connector = catalog.endpoints.find((e) => e.provider === 'tikhub');
  assert.ok(connector, 'tikhub endpoints are exported');
  assert.equal(connector.kind, 'http');
  assert.equal(typeof connector.spec, 'object');
  assert.equal(typeof connector.spec.method, 'string');
  assert.equal(typeof connector.spec.path, 'string');
  assert.equal(typeof connector.input_schema, 'object');
  assert.ok(Array.isArray(connector.tags));
  assert.equal(connector.price_type, 'fixed');
  assert.equal(connector.free, connector.price_micros === 0);
  assert.ok(Array.isArray(connector.keywords) && connector.keywords.length > 0, 'connector has heuristic keywords');
  assert.ok(Array.isArray(connector.aliases) && connector.aliases.length > 0, 'connector has heuristic aliases');
  const native = catalog.endpoints.find((e) => e.kind === 'native');
  assert.ok(native, 'native endpoints are exported');
  assert.equal(native.spec, null, 'native endpoints carry spec:null');
  assert.ok(Array.isArray(native.keywords), 'native endpoint has keywords array');
  assert.ok(Array.isArray(native.aliases), 'native endpoint has aliases array');
  for (const row of catalog.endpoints) {
    assert.ok(Array.isArray(row.keywords), `${row.id} keywords is an array`);
    assert.ok(Array.isArray(row.aliases), `${row.id} aliases is an array`);
    assert.ok(row.keywords.every((k) => typeof k === 'string' && k.length > 0), `${row.id} keywords are strings`);
    assert.ok(row.aliases.every((a) => typeof a === 'string' && a.length > 0), `${row.id} aliases are strings`);
  }
  const vin = catalog.endpoints.find((e) => e.id === 'bid_cars--get_vehicle_by_vin');
  assert.ok(vin, 'VIN lookup connector endpoint is exported');
  assert.ok(
    [...vin.keywords, ...vin.aliases].some((term) => /vin decode/i.test(term)),
    'VIN decode query matches the vehicle-by-VIN connector row',
  );
  const stockQuote = catalog.endpoints.find((e) => e.id === 'api_strale_io--x402_stock_quote');
  assert.ok(stockQuote, 'stock quote connector endpoint is exported');
  assert.ok(stockQuote.keywords.includes('stock quote'), 'curated connector row carries the stock quote need');
  const secFilings = catalog.endpoints.find((e) => e.id === 'anyapi--v1_run_sec_filings');
  assert.ok(secFilings, 'SEC filings connector endpoint is exported');
  assert.ok(secFilings.keywords.includes('sec filings'), 'curated connector row carries the SEC filings need');
  const domainRank = catalog.endpoints.find((e) => e.id === 'tranco--rank');
  assert.ok(domainRank, 'native domain rank endpoint is exported');
  assert.ok(domainRank.keywords.includes('domain rank'), 'curated native row carries the domain rank need');
  const emptyRow = catalog.endpoints.find((e) => e.id === 'internaltest--empty');
  assert.ok(emptyRow, 'empty endpoint is exported');
  assert.deepEqual(emptyRow.keywords, [], 'unknown/empty row gets empty keywords');
  assert.deepEqual(emptyRow.aliases, [], 'unknown/empty row gets empty aliases');

  const quoted = await call(base, '/internal/catalog', { headers: { 'if-none-match': `"${catalog.version}"` } });
  assert.equal(quoted.status, 304, 'quoted If-None-Match returns 304');
  assert.equal(await quoted.text(), '', '304 body is empty');
  const bare = await call(base, '/internal/catalog', { headers: { 'if-none-match': catalog.version } });
  assert.equal(bare.status, 304, 'bare If-None-Match returns 304');
  const stale = await call(base, '/internal/catalog', { headers: { 'if-none-match': '"deadbeef"' } });
  assert.equal(stale.status, 200, 'a stale If-None-Match returns the body');
  const firstEtag = catRes.headers.get('etag');
  await sleep(2200);
  const afterExpiry = await call(base, '/internal/catalog', { headers: { 'if-none-match': firstEtag } });
  assert.equal(afterExpiry.status, 304, 'etag stays stable after the 2s cache expires');
  assert.equal(afterExpiry.headers.get('etag'), firstEtag, '304 returns the same ETag');
  const rebuilt = await call(base, '/internal/catalog');
  assert.equal(rebuilt.status, 200);
  assert.equal(rebuilt.headers.get('etag'), firstEtag, 'rebuilt catalog keeps the same ETag');
  assert.equal((await rebuilt.json()).version, catalog.version, 'rebuilt catalog keeps the same version');
  const writer = open(DB);
  try {
    writer.prepare('update endpoints set name = ?, description = ? where id = ?')
      .run('Quantum widget lookup', 'Find a quantum widget by identifier.', 'internaltest--empty');
  } finally {
    writer.close();
  }
  await sleep(2200);
  const changedRes = await call(base, '/internal/catalog');
  assert.equal(changedRes.status, 200);
  assert.notEqual(changedRes.headers.get('etag'), firstEtag, 'content change updates the catalog ETag');
  const changedRow = (await changedRes.json()).endpoints.find((e) => e.id === 'internaltest--empty');
  assert.ok(changedRow.keywords.length > 0, 'heuristic keywords update when row content changes');
  const docsRes = await fetch(`${base}/openapi.json`);
  assert.equal(docsRes.status, 404, 'the tool OpenAPI moved to the gateway');
  console.log(`✓ catalog: ${catalog.endpoints.length} endpoints, ${catalog.providers.length} providers, ETag/304`);

  // ---------------------------------------------------------------- auth
  const mintedRes = await fetch(`${base}/v1/keys`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
  });
  assert.equal(mintedRes.status, 201, 'POST /v1/keys mints a key');
  const minted = await mintedRes.json();
  assert.ok(minted.account_id && minted.api_key);

  const authRes = await call(base, '/internal/auth', { method: 'POST', body: { key: minted.api_key } });
  assert.equal(authRes.status, 200, '/internal/auth resolves a valid key');
  assert.deepEqual(await authRes.json(), { account_id: minted.account_id });
  const badKey = await call(base, '/internal/auth', { method: 'POST', body: { key: 'ok_nope' } });
  assert.equal(badKey.status, 401, '/internal/auth rejects a bad key');
  const badKeyBody = await badKey.json();
  assert.equal(badKeyBody.error.code, 'unauthorized');
  assert.equal(badKeyBody.error.message, 'invalid key');
  console.log('✓ auth: valid key resolves, bad key 401');

  // ---------------------------------------------------------------- provider-key
  const secretKey = 'tikhub-test-secret-0123456789';
  const storeRes = await fetch(`${base}/v1/provider-keys`, {
    method: 'POST',
    headers: { authorization: `Bearer ${minted.api_key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ provider: 'tikhub', key: secretKey }),
  });
  assert.equal(storeRes.status, 201, 'public BYOK route stores the sealed key');
  const pkRes = await call(base, '/internal/provider-key', {
    method: 'POST', body: { account_id: minted.account_id, provider: 'tikhub' },
  });
  assert.equal(pkRes.status, 200, '/internal/provider-key returns the stored key');
  assert.deepEqual(await pkRes.json(), { key: secretKey }, 'the stored plaintext comes back');
  const pkMissing = await call(base, '/internal/provider-key', {
    method: 'POST', body: { account_id: minted.account_id, provider: 'no-such-provider' },
  });
  assert.equal(pkMissing.status, 404, 'unknown provider key is 404');
  assert.equal((await pkMissing.json()).error.code, 'no_provider_key');
  console.log('✓ provider-key: plaintext roundtrip, unknown provider 404, unconfigured 501');

  // ---------------------------------------------------------------- runs: keyed claim/finish
  const liveEndpoint = (catalog.endpoints.find((e) => e.kind === 'native') || catalog.endpoints[0]).id;
  const claim = (extra) => call(base, '/internal/runs/claim', {
    method: 'POST',
    body: { account_id: minted.account_id, endpoint: liveEndpoint, input: { q: 'x' }, idem_key: null, ...extra },
  });
  const finish = (extra, opts = {}) => call(base, '/internal/runs/finish', {
    method: 'POST', body: { run_id: 'run_missing', status: 'ok', elapsed_ms: 0, ...extra }, ...opts,
  });
  const getRun = (runId) => fetch(`${base}/v1/runs/${runId}`, { headers: { authorization: `Bearer ${minted.api_key}` } });

  const claimed = await claim({ idem_key: 'idem-ok-1' });
  assert.equal(claimed.status, 200, 'keyed claim is 200');
  const { run_id: runId1 } = await claimed.json();
  assert.match(runId1, /^run_[0-9a-f-]{16}$/, 'run_id has the run_<randomUUID slice> shape');

  const finished = await finish({ run_id: runId1, status: 'ok', elapsed_ms: 123, output: { hello: 'world' } });
  assert.equal(finished.status, 200, 'finish ok is 200');
  assert.deepEqual(await finished.json(), { ok: true });

  const run1 = await getRun(runId1);
  assert.equal(run1.status, 200, 'the finished run is visible on GET /v1/runs/:id');
  const run1Body = await run1.json();
  assert.equal(run1Body.status, 'ok');
  assert.equal(run1Body.elapsed_ms, 123);
  assert.deepEqual(run1Body.output, { hello: 'world' });
  assert.equal(run1Body.error, null);

  const replayed = await claim({ idem_key: 'idem-ok-1' });
  assert.equal(replayed.status, 200, 'repeat claim with the same idem_key is 200');
  const replayedBody = await replayed.json();
  assert.equal(replayedBody.replay.idempotent_replay, true);
  assert.equal(replayedBody.replay.run_id, runId1);
  assert.equal(replayedBody.replay.status, 'ok');
  assert.equal(replayedBody.replay.endpoint, liveEndpoint);
  assert.deepEqual(replayedBody.replay.output, { hello: 'world' });
  assert.equal(replayedBody.replay.elapsed_ms, 123);

  const claimedErr = await claim({ idem_key: 'idem-err-1' });
  const { run_id: runId2 } = await claimedErr.json();
  const finishErr = await finish({ run_id: runId2, status: 'error', elapsed_ms: 50, error: 'upstream_failed: boom' });
  assert.equal(finishErr.status, 200, 'finish error is 200');
  const run2Body = await (await getRun(runId2)).json();
  assert.equal(run2Body.status, 'error');
  assert.equal(run2Body.error, 'upstream_failed: boom');
  assert.equal(run2Body.output, null);
  assert.equal(run2Body.elapsed_ms, 50);
  const replayErr = await claim({ idem_key: 'idem-err-1' });
  const replayErrBody = await replayErr.json();
  assert.equal(replayErrBody.replay.status, 'error');
  assert.equal(replayErrBody.replay.error, 'upstream_failed: boom');
  assert.equal(replayErrBody.replay.output, null);

  // Concurrent claims with the same idem_key must agree on one run; the loser replays.
  const [raceA, raceB] = await Promise.all([
    claim({ idem_key: 'idem-race-1' }),
    claim({ idem_key: 'idem-race-1' }),
  ]);
  const raceABody = await raceA.json();
  const raceBBody = await raceB.json();
  const raceReplays = [raceABody, raceBBody].filter((b) => b.replay);
  assert.equal(raceReplays.length, 1, 'one concurrent claim wins, the other replays');
  const raceRunId = raceABody.run_id || raceABody.replay?.run_id || raceBBody.run_id || raceBBody.replay?.run_id;
  assert.ok(raceRunId, 'the winning run id is reported');
  for (const b of [raceABody, raceBBody]) {
    if (b.replay) assert.equal(b.replay.run_id, raceRunId);
  }
  await finish({ run_id: raceRunId, status: 'ok', elapsed_ms: 7, output: { race: true } });
  const raceReplay = await claim({ idem_key: 'idem-race-1' });
  const raceReplayBody = await raceReplay.json();
  assert.equal(raceReplayBody.replay.idempotent_replay, true);
  assert.equal(raceReplayBody.replay.run_id, raceRunId);
  assert.deepEqual(raceReplayBody.replay.output, { race: true });
  console.log('✓ claim/finish: ok output, error string, idem replay, concurrent claim');

  // ---------------------------------------------------------------- runs: anonymous claim
  const anonClaim = await call(base, '/internal/runs/claim', {
    method: 'POST',
    body: { account_id: null, endpoint: liveEndpoint, input: { free: true }, idem_key: 'ignored-for-anon' },
  });
  assert.equal(anonClaim.status, 200, 'anonymous claim is 200');
  const { run_id: anonRunId } = await anonClaim.json();
  const anonAbsent = await call(base, '/internal/runs/claim', {
    method: 'POST',
    body: { endpoint: liveEndpoint, input: {} },
  });
  assert.equal(anonAbsent.status, 200, 'absent account_id is anonymous too');
  const { run_id: anonRunId2 } = await anonAbsent.json();
  const reader = open(DB);
  try {
    const row = reader.prepare('select account_id, idem_key, status, input from runs where id = ?').get(anonRunId);
    assert.equal(row.account_id, 'acct_anon', 'anonymous run is booked to acct_anon');
    assert.equal(row.idem_key, null, 'anonymous idem_key is forced null');
    assert.equal(row.status, 'running');
    assert.equal(row.input, JSON.stringify({ free: true }));
    const row2 = reader.prepare('select account_id, idem_key from runs where id = ?').get(anonRunId2);
    assert.equal(row2.account_id, 'acct_anon');
    assert.equal(row2.idem_key, null);
  } finally {
    reader.close();
  }
  console.log('✓ anonymous claim books to acct_anon with idem_key null');

  // ---------------------------------------------------------------- runs: rejections
  const unknownEp = await claim({ endpoint: 'nope--missing', idem_key: null });
  assert.equal(unknownEp.status, 404, 'unknown endpoint is 404');
  const unknownEpBody = await unknownEp.json();
  assert.equal(unknownEpBody.error.code, 'endpoint_not_found');
  assert.equal(unknownEpBody.error.message, 'no endpoint nope--missing');
  const retiredEp = await claim({ endpoint: 'internaltest--retired', idem_key: null });
  assert.equal(retiredEp.status, 404, 'retired endpoint is 404');
  assert.equal((await retiredEp.json()).error.code, 'endpoint_not_found');
  const unknownAcct = await claim({ account_id: 'acct_nope', idem_key: null });
  assert.equal(unknownAcct.status, 401, 'unknown account is 401');
  const unknownAcctBody = await unknownAcct.json();
  assert.equal(unknownAcctBody.error.code, 'unauthorized');
  assert.equal(unknownAcctBody.error.message, 'unknown account');
  const unknownRun = await finish({ run_id: 'run_doesnotexist' });
  assert.equal(unknownRun.status, 404, 'finish on an unknown run is 404');
  assert.equal((await unknownRun.json()).error.code, 'run_not_found');
  console.log('✓ claim/finish rejections: unknown/retired endpoint 404, unknown account 401, unknown run 404');

  // ---------------------------------------------------------------- body limits
  const tooBigInternal = await call(base, '/internal/auth', {
    method: 'POST', rawBody: `{"key":"${'x'.repeat(300 * 1024)}"}`,
  });
  assert.equal(tooBigInternal.status, 413, 'internal routes cap bodies at 256 KB');
  assert.equal((await tooBigInternal.json()).error.code, 'payload_too_large');
  const tooBigFinish = await call(base, '/internal/runs/finish', {
    method: 'POST', body: { run_id: runId1, status: 'ok', elapsed_ms: 1, output: 'x'.repeat(8 * 1024 * 1024) },
  });
  assert.equal(tooBigFinish.status, 413, 'runs/finish allows up to 8 MB and rejects beyond');
  assert.equal((await tooBigFinish.json()).error.code, 'payload_too_large');
  console.log('✓ body limits: 256 KB on internal routes, 8 MB on runs/finish');
} finally {
  if (main) await main.stop();
  rmSync(DIR, { recursive: true, force: true });
}

console.log('internal ok - token gate, catalog snapshot, auth, provider-key and run claim/finish');
