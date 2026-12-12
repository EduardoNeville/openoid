// Audit: credential-free DATA/VERIFICATION endpoints.
// Run: node test/audit/data.test.mjs
// Handlers are called the way core.run does it: validateInput first, then the handler.
import { suite, runHandler, expectCode, endpoint, assert, isNumber, isString, isArray, notEmpty, inRange, NASTY_INPUTS } from './harness.mjs';
import { validateInput } from '../../src/core.mjs';
import { ToolError } from '../../src/tools.mjs';

const s = suite('data');
const CAP = 64 * 1024;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bytes = (o) => Buffer.byteLength(JSON.stringify(o));
const print = (v) => (JSON.stringify(v ?? null) ?? 'null').slice(0, 160);
const HTML = /<!DOCTYPE html|<html[\s>]/i;

async function call(id, input) {
  const v = validateInput(endpoint(id).input, input);
  if (!v.ok) throw new ToolError('invalid_input', `${id}: ${v.issues.map((i) => `${i.path} ${i.message}`).join('; ')}`);
  return runHandler(id, v.value);
}
const capOk = (out, label) => assert.ok(bytes(out) <= CAP, `${label}: ${bytes(out)}B payload exceeds 64KB`);
function assertClean(v, path = '$', seen = new Set()) {
  assert.notEqual(v, undefined, `${path}: undefined in a response envelope`);
  if (typeof v === 'number') assert.ok(Number.isFinite(v), `${path}: non-finite number ${v}`);
  if (v && typeof v === 'object' && !seen.has(v)) {
    seen.add(v);
    for (const [k, x] of Object.entries(v)) assertClean(x, `${path}.${k}`, seen);
  }
}
async function anyCode(fn, codes, label) {
  try { await fn(); } catch (e) {
    assert.ok(codes.includes(e.code), `${label}: expected ${codes.join('|')}, got ${e.code} (${e.message})`);
    return e;
  }
  assert.fail(`${label}: expected ${codes.join('|')}, got success`);
}
const nastyCase = (id, field) => async () => {
  for (const n of NASTY_INPUTS) await expectCode(() => call(id, { [field]: n.value }), 'invalid_input', `${id} ${n.label}`);
};
// ------------------------------------------------------------------ jina--reader
let jinaCalls = 0;
async function jina(url) {
  if (jinaCalls++) await sleep(300); // be gentle with the keyless reader
  const { out } = await call('jina--reader', { url });
  if (/^(RateLimitError|AuthenticationError)/.test(out.markdown)) return { skip: 'r.jina.ai rate limited' };
  return { out };
}
s.case('jina--reader: example.com → markdown with a complete envelope, twice', async () => {
  const a = await jina('https://example.com'); if (a.skip) return a;
  const b = await jina('https://example.com'); if (b.skip) return b;
  const { out } = a;
  assert.deepEqual(Object.keys(out).sort(), ['chars', 'markdown', 'truncated', 'url']);
  isString(out.markdown, 'jina markdown'); notEmpty(out.markdown, 'jina markdown');
  isNumber(out.chars, 'jina chars'); assert.equal(typeof out.truncated, 'boolean', 'jina truncated: boolean');
  assert.ok(out.chars >= out.markdown.length, `chars ${out.chars} < returned markdown ${out.markdown.length}`);
  assert.ok(/example domain/i.test(out.markdown), `markdown must contain the page title, got ${print(out.markdown)}`);
  assert.ok(!HTML.test(out.markdown), 'markdown must not be an HTML dump');
  capOk(out, 'jina happy'); assertClean(out, 'jina happy');
  assert.deepEqual(Object.keys(b.out).sort(), Object.keys(out).sort(), 'shape changed between two calls');
  assert.equal(typeof b.out.chars, typeof out.chars); assert.equal(b.out.truncated, out.truncated);
  assert.ok(b.out.markdown.length > 100, 'second call returned no markdown');
});
s.case('jina--reader: upstream 404 page → readable markdown, not an HTML dump', async () => {
  const r = await jina('https://example.com/page-that-does-not-exist-audit-9f3q');
  if (r.skip) return r;
  assert.ok(/404/.test(r.out.markdown), `expected a 404 notice in markdown, got ${print(r.out.markdown)}`);
  assert.ok(!HTML.test(r.out.markdown), '404 page came back as raw HTML');
  assert.ok(r.out.markdown.length > 50, `404 markdown too short: ${r.out.markdown.length}`);
});
s.case('jina--reader: private and metadata hosts are rejected with a typed error', async () => {
  for (const url of ['http://127.0.0.1:8080/admin', 'http://169.254.169.254/latest/meta-data/', 'http://localhost:3000/']) {
    let out, err;
    try { ({ out } = await call('jina--reader', { url })); } catch (e) { err = e; }
    assert.ok(err, `${url}: expected blocked_target, got success with markdown ${print(out?.markdown)}`);
    assert.ok(['blocked_target', 'invalid_input'].includes(err.code), `${url}: unexpected ${err.code} (${err.message})`);
  }
});
s.case('jina--reader: non-http schemes are rejected (invalid_input)', async () => {
  for (const url of ['file:///etc/passwd', 'ftp://example.com/x', 'javascript:alert(1)', 'data:text/html,<h1>x</h1>']) {
    await expectCode(() => call('jina--reader', { url }), 'invalid_input', `jina ${url}`);
  }
}, { network: false });
s.case('jina--reader: an upstream challenge/error HTML page must not be returned as markdown', async () => {
  const r = await jina('https://example.com/?x=<script>alert(1)</script>');
  if (r.skip) return r;
  assert.ok(!HTML.test(r.out.markdown), `jina returned ${r.out.markdown.length} chars of raw HTML as markdown: ${print(r.out.markdown)}`);
});
s.case('jina--reader: target URL is percent-encoded in the r.jina.ai URL we build', async () => {
  const r = await jina('https://example.com/?q=<x>&y=1');
  if (r.skip) return r;
  assert.ok(/^https:\/\/r\.jina\.ai\//.test(r.out.url), `url must be the r.jina.ai request, got ${r.out.url}`);
  assert.ok(!/[<>"\n]/.test(r.out.url), `built URL has unescaped characters: ${r.out.url}`);
  assert.ok(/%3C/.test(r.out.url), `target query was not percent-encoded: ${r.out.url}`);
});
s.case('jina--reader: large page is trimmed to 40k chars and stays under the cap', async () => {
  const r = await jina('https://en.wikipedia.org/wiki/Markdown');
  if (r.skip) return r;
  assert.ok(r.out.chars > 40_000, `expected a page over 40k chars, got ${r.out.chars}`);
  assert.equal(r.out.markdown.length, 40_000, 'markdown must be clipped to exactly 40k chars');
  assert.equal(r.out.truncated, true, 'truncated must be true when clipped');
  capOk(r.out, 'jina large page');
});
s.case('jina--reader: NASTY_INPUTS never crash and never return an HTML dump', async () => {
  for (const n of NASTY_INPUTS) {
    let out;
    try { ({ out } = await call('jina--reader', { url: n.value })); } catch (e) {
      assert.equal(e.code, 'invalid_input', `jina ${n.label}: expected invalid_input, got ${e.code}`);
      continue;
    }
    isString(out.markdown, `jina ${n.label}: markdown`);
    assert.ok(!HTML.test(out.markdown), `jina ${n.label}: HTML dump as markdown`);
  }
});
// ------------------------------------------------------------------ arbeitnow--jobs
// One real 2.4MB fetch, then replayed so the free board is not hammered into a 429.
let jobsBody = null;
const realFetch = globalThis.fetch;
async function jobs(input) {
  if (!jobsBody) {
    const res = await realFetch('https://www.arbeitnow.com/api/job-board-api', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
    assert.equal(res.status, 200, `arbeitnow upstream responded ${res.status}`);
    jobsBody = await res.text();
  }
  globalThis.fetch = async (url, opts) => String(url).includes('arbeitnow.com')
    ? new Response(jobsBody, { status: 200, headers: { 'content-type': 'application/json' } })
    : realFetch(url, opts);
  try { return await call('arbeitnow--jobs', input); } finally { globalThis.fetch = realFetch; }
}
const JOB_KEYS = ['company', 'created', 'location', 'remote', 'tags', 'title', 'url'];
s.case('arbeitnow--jobs: default search returns well-formed postings', async () => {
  const { out } = await jobs({});
  assert.deepEqual(Object.keys(out).sort(), ['jobs', 'matched', 'source_total']);
  inRange(out.source_total, 1, 10_000, 'source_total'); inRange(out.matched, 1, out.source_total, 'matched');
  isArray(out.jobs, 'jobs');
  assert.ok(out.jobs.length >= 1 && out.jobs.length <= 20, `default limit 20 not applied, got ${out.jobs.length}`);
  for (const j of out.jobs) {
    assert.deepEqual(Object.keys(j).sort(), JOB_KEYS, `job keys: ${print(j)}`);
    notEmpty(j.title, 'job title'); notEmpty(j.company, 'job company'); isString(j.location, 'job location');
    assert.equal(typeof j.remote, 'boolean', 'job remote: boolean');
    isArray(j.tags, 'job tags'); assert.ok(j.tags.length <= 6 && j.tags.every((t) => typeof t === 'string'), 'job tags');
    assert.ok(/^https?:\/\//.test(j.url), `job url: ${j.url}`); isNumber(j.created, 'job created');
    assert.ok(Number.isInteger(j.created) && j.created > 1_600_000_000 && j.created < 2_100_000_000, `created is not epoch seconds: ${j.created}`);
  }
  capOk(out, 'arbeitnow default'); assertClean(out, 'arbeitnow default');
});
s.case('arbeitnow--jobs: query and limit filter the page, twice', async () => {
  const a = (await jobs({ query: 'engineer', limit: 5 })).out;
  const b = (await jobs({ query: 'engineer', limit: 5 })).out;
  assert.ok(a.jobs.length <= 5, `limit 5 not applied: ${a.jobs.length}`);
  assert.ok(a.matched >= a.jobs.length, 'matched < returned jobs');
  assert.ok(a.jobs.every((j) => j.title.toLowerCase() !== 'engineer'), 'a title is just the query echoed back');
  if (a.matched > 0) assert.ok(a.jobs.length > 0, 'matched > 0 but no jobs returned');
  assert.deepEqual(a.jobs.map((j) => Object.keys(j).sort()), b.jobs.map((j) => Object.keys(j).sort()), 'shape changed between two calls');
});
s.case('arbeitnow--jobs: limit boundaries 0 / 1 / 50 / 51 / -1 / 1.5', async () => {
  for (const bad of [0, 51, -1, 1.5]) await expectCode(() => call('arbeitnow--jobs', { limit: bad }), 'invalid_input', `limit ${bad}`);
  const one = (await jobs({ limit: 1 })).out;
  assert.equal(one.jobs.length, 1, `limit 1 must return exactly 1 job, got ${one.jobs.length}`);
  const fifty = (await jobs({ limit: 50 })).out;
  assert.ok(fifty.jobs.length > 1 && fifty.jobs.length <= 50, `limit 50 out of range: ${fifty.jobs.length}`);
  capOk(fifty, 'arbeitnow limit 50');
});
s.case('arbeitnow--jobs: wrong types and undeclared fields → invalid_input', async () => {
  for (const input of [{ limit: '5' }, { query: 5 }, { query: true }, { limit: null }, { foo: 1 }]) {
    await expectCode(() => call('arbeitnow--jobs', input), 'invalid_input', print(input));
  }
}, { network: false });
s.case('arbeitnow--jobs: a query with no hits returns an empty array, not an error', async () => {
  const { out } = await jobs({ query: 'zzqqxxno-such-keyword-9f3q', limit: 3 });
  assert.equal(out.matched, 0, `expected matched 0, got ${out.matched}`);
  isArray(out.jobs, 'jobs'); assert.equal(out.jobs.length, 0, 'jobs must be empty when matched is 0');
  assert.ok(out.source_total >= 1, 'source_total must be the unfiltered page size');
});
s.case('arbeitnow--jobs: NASTY_INPUTS in query never crash', async () => {
  for (const n of NASTY_INPUTS) {
    const { out } = await jobs({ query: n.value, limit: 2 });
    isArray(out.jobs, `arbeitnow ${n.label}: jobs`); isNumber(out.matched, `arbeitnow ${n.label}: matched`);
    assert.equal(out.jobs.length, Math.min(2, out.matched), `arbeitnow ${n.label}: jobs ${out.jobs.length} vs matched ${out.matched}`);
  }
});
// ------------------------------------------------------------------ sec-edgar--company-facts
s.case('sec-edgar--company-facts: Apple CIK → entity and taxonomy counts', async () => {
  const { out } = await call('sec-edgar--company-facts', { cik: '320193' });
  assert.deepEqual(Object.keys(out).sort(), ['cik', 'entity', 'sample_tags', 'taxonomies']);
  assert.equal(out.cik, '0000320193', 'cik must be zero-padded to 10 digits');
  isString(out.entity, 'entity'); assert.ok(/apple/i.test(out.entity), `entity should be Apple Inc., got ${print(out.entity)}`);
  inRange(out.taxonomies['us-gaap'], 100, 5000, 'taxonomies.us-gaap');
  isArray(out.sample_tags, 'sample_tags');
  assert.ok(out.sample_tags.length > 0 && out.sample_tags.every((t) => typeof t === 'string'), 'sample_tags');
  capOk(out, 'sec happy'); assertClean(out, 'sec happy');
});
s.case('sec-edgar--company-facts: tag Revenues → USD points with real values, twice', async () => {
  const { out } = await call('sec-edgar--company-facts', { cik: '320193', tag: 'Revenues' });
  const again = (await call('sec-edgar--company-facts', { cik: '320193', tag: 'Revenues' })).out;
  assert.deepEqual(again, out, 'XBRL facts changed between two identical calls seconds apart');
  assert.deepEqual(Object.keys(out).sort(), ['cik', 'entity', 'tag', 'units']);
  assert.equal(out.tag, 'Revenues', 'tag must be echoed exactly');
  isArray(out.units, 'units'); assert.ok(out.units.length > 0, 'units empty');
  const u = out.units[0];
  assert.equal(u.unit, 'USD', `unit should be USD, got ${u.unit}`);
  isArray(u.points, 'points'); assert.ok(u.points.length > 0 && u.points.length <= 20, `points ${u.points.length}`);
  for (const p of u.points) {
    if (p.end !== undefined) assert.ok(!Number.isNaN(Date.parse(p.end)), `point end date: ${p.end}`);
    if (p.start !== undefined) assert.ok(!Number.isNaN(Date.parse(p.start)), `point start date: ${p.start}`);
  }
  assert.ok(u.points.some((p) => typeof p.val === 'number' && p.val > 1e9), 'Apple revenue should exceed $1B in some period');
});
s.case('sec-edgar--company-facts: bogus CIK is a typed error, not a silent success', async () => {
  const e = await anyCode(() => call('sec-edgar--company-facts', { cik: '999999999' }), ['not_found', 'upstream_error', 'upstream_invalid'], 'bogus CIK');
  assert.ok(!HTML.test(e.message), `error message contains an HTML page: ${print(e.message)}`);
});
s.case('sec-edgar--company-facts: an unknown tag is not_found', () =>
  expectCode(() => call('sec-edgar--company-facts', { cik: '320193', tag: 'NoSuchTag9f3q' }), 'not_found', 'unknown tag'));
s.case('sec-edgar--company-facts: cik pattern boundaries and wrong types', async () => {
  for (const bad of ['', '12345678901', 'abc', '320193 ']) await expectCode(() => call('sec-edgar--company-facts', { cik: bad }), 'invalid_input', `cik ${JSON.stringify(bad)}`);
  for (const bad of [{ cik: 320193 }, { cik: '320193', tag: 5 }, {}]) await expectCode(() => call('sec-edgar--company-facts', bad), 'invalid_input', print(bad));
  await anyCode(() => call('sec-edgar--company-facts', { cik: '9999999999' }), ['not_found', 'upstream_error', 'upstream_invalid'], 'cik at pattern max (10 digits)');
});
s.case('sec-edgar--company-facts: NASTY_INPUTS in cik are rejected cleanly', nastyCase('sec-edgar--company-facts', 'cik'), { network: false });
s.case('sec-edgar--company-facts: hostile tag text is not reflected raw in the error', async () => {
  for (const tag of ['<script>alert(1)</script>', "'; DROP TABLE x; --", 'line1\nline2']) {
    const e = await expectCode(() => call('sec-edgar--company-facts', { cik: '320193', tag }), 'not_found', `tag ${JSON.stringify(tag)}`);
    assert.ok(!/[<>\r\n]/.test(e.message), `error message reflects the raw input: ${print(e.message)}`);
  }
});
s.case('sec-edgar--company-facts: upstream 200 {} must not yield a silent empty success', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  try {
    let out, err;
    try { ({ out } = await call('sec-edgar--company-facts', { cik: '320193' })); } catch (e) { err = e; }
    assert.ok(err, `returned success without an entity: ${print(out)}`);
    assert.ok(['not_found', 'upstream_error', 'upstream_invalid'].includes(err.code), `unexpected ${err.code}`);
  } finally { globalThis.fetch = real; }
});
// ------------------------------------------------------------------ tranco--rank
let trancoDown = false; // a 429 is a skip, not a failure
let trancoPace = 0;
async function tranco(input) {
  if (trancoDown) throw Object.assign(new Error('tranco upstream 429'), { code: 'skip_tranco' });
  const wait = trancoPace + 2500 - Date.now(); if (wait > 0) await sleep(wait);
  trancoPace = Date.now();
  try { return await call('tranco--rank', input); } catch (e) {
    if (e.code !== 'upstream_invalid') throw e;
    const res = await fetch(`https://tranco-list.eu/api/ranks/domain/${encodeURIComponent(String(input.domain))}`, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (res && res.status === 429) { trancoDown = true; throw Object.assign(new Error('tranco upstream 429'), { code: 'skip_tranco' }); }
    throw e;
  }
}
async function trancoCase(input) {
  try { return { res: await tranco(input) }; } catch (e) {
    if (e.code === 'skip_tranco') return { skip: e.message };
    throw e;
  }
}
s.case('tranco--rank: example.com has a plausible rank and daily list rows, twice', async () => {
  const a = await trancoCase({ domain: 'example.com' }); if (a.skip) return a;
  const b = await trancoCase({ domain: 'example.com' }); if (b.skip) return b;
  const { out } = a.res;
  assert.deepEqual(Object.keys(out).sort(), ['domain', 'lists', 'rank']);
  assert.equal(out.domain, 'example.com', 'domain must be echoed'); inRange(out.rank, 1, 1_000_000, 'rank');
  isArray(out.lists, 'lists'); assert.ok(out.lists.length >= 1 && out.lists.length <= 5, `lists capped at 5: ${out.lists.length}`);
  for (const l of out.lists) {
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(l.date), `list date: ${l.date}`); inRange(l.rank, 1, 1_000_000, 'list rank');
  }
  assert.deepEqual(Object.keys(b.res.out).sort(), Object.keys(out).sort(), 'shape changed between two calls');
  assert.equal(b.res.out.rank, out.rank, 'rank changed between two calls seconds apart');
  capOk(out, 'tranco happy'); assertClean(out, 'tranco happy');
});
s.case('tranco--rank: unknown domain → rank null, not a crash', async () => {
  const t = await trancoCase({ domain: 'no-such-domain-audit-9f3q.com' }); if (t.skip) return t;
  const { out } = t.res;
  assert.equal(out.rank, null, `expected null rank, got ${print(out.rank)}`);
  isArray(out.lists, 'lists'); assert.equal(out.lists.length, 0, 'unknown domain must have no list rows');
  assert.equal(out.domain, 'no-such-domain-audit-9f3q.com', 'domain must be echoed');
});
s.case('tranco--rank: domain pattern boundaries, types and case', async () => {
  for (const bad of ['ab', 'a'.repeat(254), '', 'https://example.com', 'Example.com', 'example com']) {
    await expectCode(() => call('tranco--rank', { domain: bad }), 'invalid_input', `domain ${JSON.stringify(bad).slice(0, 30)}`);
  }
  for (const bad of [{ domain: 123 }, {}, { domain: null }]) await expectCode(() => call('tranco--rank', bad), 'invalid_input', print(bad));
  assert.equal(validateInput(endpoint('tranco--rank').input, { domain: 'a'.repeat(253) }).ok, true, '253 chars is inside the declared pattern');
}, { network: false });
s.case('tranco--rank: NASTY_INPUTS in domain are rejected cleanly', nastyCase('tranco--rank', 'domain'), { network: false });
s.case('tranco--rank: upstream 429 is identifiable, not reported as malformed JSON', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response('<html>429 Too Many Requests</html>', { status: 429, headers: { 'content-type': 'text/html' } });
  try {
    let err;
    try { await call('tranco--rank', { domain: 'example.com' }); } catch (e) { err = e; }
    assert.ok(err, 'a 429 upstream returned success');
    assert.ok(err.code === 'upstream_error' || /429|rate|throttl/i.test(`${err.code} ${err.message}`),
      `a 429 must be identifiable for retry logic, got ${err.code}: ${err.message}`);
  } finally { globalThis.fetch = real; }
});
// ------------------------------------------------------------------ vies--vat-check
const VIES_KEYS = ['address', 'country', 'name', 'request_date', 'valid', 'vat'];
const vies = async (input) => (await call('vies--vat-check', input)).out;
s.case('vies--vat-check: known-invalid DE000000000 → valid:false, twice', async () => {
  const out = await vies({ country: 'DE', vat: 'DE000000000' });
  const again = await vies({ country: 'DE', vat: 'DE000000000' });
  assert.deepEqual(Object.keys(again).sort(), Object.keys(out).sort()); assert.equal(again.valid, out.valid, 'verdict changed between two calls');
  assert.deepEqual(Object.keys(out).sort(), VIES_KEYS);
  assert.equal(out.valid, false, `DE000000000 must be invalid, got ${print(out)}`);
  assert.equal(out.country, 'DE', 'country echoed'); assert.equal(out.vat, 'DE000000000', 'vat echoed');
  assert.ok(out.name === null || typeof out.name === 'string', `name type: ${typeof out.name}`);
  assert.ok(out.request_date === null || !Number.isNaN(Date.parse(out.request_date)), `request_date: ${out.request_date}`);
  capOk(out, 'vies invalid'); assertClean(out, 'vies invalid');
});
s.case('vies--vat-check: a registered number (DE811569869) → valid:true', async () => {
  const out = await vies({ country: 'DE', vat: 'DE811569869' });
  assert.equal(out.valid, true, `DE811569869 must be valid, got ${print(out)}`);
  isString(out.request_date, 'request_date'); assert.ok(!Number.isNaN(Date.parse(out.request_date)), 'request_date must parse');
  assert.ok(out.name === null || typeof out.name === 'string', `name type: ${typeof out.name}`);
});
s.case('vies--vat-check: the documented example (DE123456789) validates as true', async () => {
  const out = await vies({ country: 'DE', vat: 'DE123456789' });
  assert.equal(out.valid, true, 'the published example DE123456789 is not a registered VAT number upstream; the docs example is misleading');
});
s.case('vies--vat-check: mismatched or non-EU country codes give valid:false (no crash)', async () => {
  for (const input of [{ country: 'FR', vat: 'DE811569869' }, { country: 'ZZ', vat: 'DE811569869' }]) {
    const out = await vies(input);
    assert.equal(out.valid, false, `${input.country}: expected false for a country/vat mismatch`);
    assert.equal(out.country, input.country, 'country echoed'); assertClean(out, `vies ${input.country}`);
  }
});
s.case('vies--vat-check: missing and wrongly-typed fields → invalid_input', async () => {
  for (const input of [{}, { country: 'DE' }, { vat: 'DE811569869' }, { country: 42, vat: 'DE811569869' }, { country: 'DE', vat: 123 }]) {
    await expectCode(() => call('vies--vat-check', input), 'invalid_input', print(input));
  }
}, { network: false });
s.case('vies--vat-check: country/vat pattern boundaries', async () => {
  for (const [country, vat] of [['D', 'DE811569869'], ['DEU', 'DE811569869'], ['de', 'DE811569869'], ['DE', 'D'], ['DE', 'DE1234567890123'], ['DE', 'DE 123'], ['DE', 'DE-123']]) {
    await expectCode(() => call('vies--vat-check', { country, vat }), 'invalid_input', `${country}/${vat}`);
  }
  const out = await vies({ country: 'DE', vat: 'DE' }); // 2 chars: the schema minimum
  assert.equal(out.valid, false, 'a 2-char VAT must not validate');
});
s.case('vies--vat-check: NASTY_INPUTS in vat and country are rejected cleanly', async () => {
  for (const n of NASTY_INPUTS) {
    await expectCode(() => call('vies--vat-check', { country: 'DE', vat: n.value }), 'invalid_input', `vat ${n.label}`);
    await expectCode(() => call('vies--vat-check', { country: n.value, vat: 'DE811569869' }), 'invalid_input', `country ${n.label}`);
  }
}, { network: false });

await s.run();
