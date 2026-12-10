// Assert-based self-check for the HTTP connector executor. No network: fetch is stubbed.
import assert from 'node:assert/strict';
import { executeHttp } from '../src/executor.mjs';
import { PROVIDER_CONFIG, DEFAULT_PROVIDER_CONFIG } from '../src/providers.config.mjs';

// 93.184.216.34 is a public literal, so assertPublicUrl passes without DNS.
const BASE = 'https://93.184.216.34';
let calls = [];
let reply = { status: 200, headers: { 'content-type': 'application/json' }, body: '{"ok":true}' };

globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), init });
  const { status = 200, headers = {}, body = '' } = reply;
  return new Response(body, { status, headers });
};

const provider = (over = {}) => ({ id: 'test', base_url: BASE, auth: { in: 'none' }, ...over });
const input = (over = {}) => ({ q: 'duck', tags: ['a', 'b'], id: 'abc/def', city: 'Paris', limit: 5, ...over });
const spec = (over = {}) => ({ method: 'GET', path: '/search', query: ['q', 'tags'], body: [], pathParams: [], ...over });
const reset = () => { calls = []; };

const rejects = async (promise, code, check) => {
  await assert.rejects(promise, (err) => {
    assert.equal(err.code, code, `expected ${code}, got ${err.code}: ${err.message}`);
    if (check) check(err);
    return true;
  });
};

process.env.TEST_HEADER_KEY = 'hdr-secret';
process.env.TEST_BEARER_KEY = 'bear-secret';
process.env.TEST_QUERY_KEY = 'qry-secret';

// --- unconfigured providers never reach the network
reset();
await rejects(
  executeHttp({ spec: spec(), provider: { id: 'nobody', base_url: null, auth: null }, input: input() }),
  'provider_not_configured',
  (err) => assert.equal(err.details.reason, 'no_base_url')
);
assert.equal(calls.length, 0, 'no fetch for an unconfigured provider');
assert.equal(DEFAULT_PROVIDER_CONFIG, null, 'unknown providers have no default config');

await rejects(
  executeHttp({ spec: spec(), provider: { id: 'noauth', base_url: BASE, auth: null }, input: input() }),
  'provider_not_configured',
  (err) => assert.equal(err.details.reason, 'no_auth')
);
await rejects(
  executeHttp({ spec: spec(), provider: { id: 'noenv', base_url: BASE, auth: { in: 'bearer', env: 'NOT_SET_ANYWHERE' } }, input: input() }),
  'provider_not_configured',
  (err) => {
    assert.equal(err.details.reason, 'missing_credential');
    assert.equal(err.details.env, 'NOT_SET_ANYWHERE');
  }
);
assert.equal(calls.length, 0, 'still no fetch');

// --- auth styles
reset();
reply = { status: 200, body: '{"ok":true}' };
await executeHttp({ spec: spec(), provider: provider({ auth: { in: 'header', name: 'x-api-key', env: 'TEST_HEADER_KEY' } }), input: input() });
assert.equal(calls[0].init.headers['x-api-key'], 'hdr-secret', 'header auth sets the named header');
assert.equal(calls[0].init.headers.authorization, undefined, 'header auth does not add Authorization');

reset();
await executeHttp({ spec: spec(), provider: provider({ auth: { in: 'bearer', env: 'TEST_BEARER_KEY' } }), input: input() });
assert.equal(calls[0].init.headers.authorization, 'Bearer bear-secret', 'bearer auth sets Authorization: Bearer');

reset();
await executeHttp({ spec: spec(), provider: provider({ auth: { in: 'query', name: 'api_key', env: 'TEST_QUERY_KEY' } }), input: input() });
assert.equal(new URL(calls[0].url).searchParams.get('api_key'), 'qry-secret', 'query auth sets the named query param');

// --- URL building: pathParams + query, body vs query separation
reset();
const got = await executeHttp({
  spec: { method: 'POST', path: '/v1/items/{id}/:city', query: ['q'], body: ['limit', 'tags'], pathParams: ['id', 'city'] },
  provider: provider({ auth: { in: 'bearer', env: 'TEST_BEARER_KEY' } }),
  input: input(),
});
const sent = new URL(calls[0].url);
assert.equal(sent.pathname, '/v1/items/abc%2Fdef/Paris', 'pathParams substitute and URL-encode');
assert.equal(sent.searchParams.get('q'), 'duck', 'query param in the URL');
assert.equal(sent.searchParams.get('limit'), null, 'body param stays out of the URL');
assert.equal(calls[0].init.method, 'POST');
assert.deepEqual(JSON.parse(calls[0].init.body), { limit: 5, tags: ['a', 'b'] }, 'body params go in the JSON body');
assert.equal(calls[0].init.headers['content-type'], 'application/json');
assert.equal(got.status, 200);
assert.deepEqual(got.body, { ok: true });

// repeated array query params
reset();
await executeHttp({ spec: spec({ query: ['tags'] }), provider: provider(), input: input() });
assert.deepEqual(new URL(calls[0].url).searchParams.getAll('tags'), ['a', 'b'], 'arrays repeat the query key');

// a missing path parameter is a spec error, not a bad request
reset();
await rejects(
  executeHttp({ spec: spec({ path: '/v1/{id}', pathParams: ['id'] }), provider: provider(), input: {} }),
  'invalid_spec',
  (err) => assert.equal(err.details.param, 'id')
);
assert.equal(calls.length, 0);

// --- upstream failures
reset();
reply = { status: 500, body: 'boom: upstream exploded' };
await rejects(
  executeHttp({ spec: spec(), provider: provider(), input: input() }),
  'upstream_error',
  (err) => {
    assert.equal(err.details.status, 500);
    assert.equal(err.details.body, 'boom: upstream exploded');
  }
);
reply = { status: 200, body: '{"ok":true}' };

// --- credential never travels in clear text
reset();
await rejects(
  executeHttp({
    spec: spec(),
    provider: provider({ base_url: 'http://93.184.216.34', auth: { in: 'query', name: 'api_key', env: 'TEST_QUERY_KEY' } }),
    input: input(),
  }),
  'provider_not_configured',
  (err) => assert.equal(err.details.reason, 'insecure_query_auth')
);
assert.equal(calls.length, 0, 'no fetch with a cleartext query credential');

// --- SSRF guard
reset();
await rejects(
  executeHttp({ spec: spec(), provider: provider({ base_url: 'http://127.0.0.1:8890' }), input: input() }),
  'blocked_target'
);
assert.equal(calls.length, 0, 'loopback is refused before the request');

// --- JSON detection without a JSON content type, and the 1 MB cap
reset();
reply = { status: 200, headers: { 'content-type': 'text/plain' }, body: '{"still":"json"}' };
const loose = await executeHttp({ spec: spec(), provider: provider(), input: input() });
assert.deepEqual(loose.body, { still: 'json' }, 'sniffs JSON even when the content type is text/plain');

reset();
reply = { status: 200, headers: { 'content-type': 'text/plain' }, body: 'x'.repeat(1_200_000) };
const big = await executeHttp({ spec: spec(), provider: provider(), input: input() });
assert.equal(typeof big.body, 'string');
assert.equal(big.body.length, 1_000_000, 'response body is capped at 1 MB');

// --- query credentials are redacted from the returned URL
reset();
reply = { status: 200, body: '{}' };
const q = await executeHttp({ spec: spec(), provider: provider({ auth: { in: 'query', name: 'api_key', env: 'TEST_QUERY_KEY' } }), input: input() });
assert.equal(q.url.includes('qry-secret'), false, 'the returned url hides the credential');
assert.equal(new URL(calls[0].url).searchParams.get('api_key'), 'qry-secret', 'upstream still received it');

// --- config table sanity: every configured provider is complete
for (const [id, conf] of Object.entries(PROVIDER_CONFIG)) {
  assert.match(conf.base_url, /^https:\/\//, `${id} base_url is https`);
  assert.match(conf.docs_url, /^https:\/\//, `${id} docs_url is https`);
  assert.ok(['header', 'query', 'bearer', 'none'].includes(conf.auth.in), `${id} auth style is known`);
  if (conf.auth.in !== 'none') assert.ok(conf.auth.env, `${id} auth names an env var`);
}

console.log(`executor ok — ${Object.keys(PROVIDER_CONFIG).length} providers configured, fetch stubbed`);
