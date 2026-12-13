// Audit suite: dev/news group. Run: node test/audit/devnews.test.mjs
// runHandler() validates against the endpoint schema first, then runs the handler.
import { suite, runHandler, expectCode, live, assert, endpoint, isNumber, isString, notEmpty, isArray, NASTY_INPUTS } from './harness.mjs';

const SIZE_CAP = 64 * 1024;
const bytesOf = (v) => Buffer.byteLength(JSON.stringify(v) ?? '');
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
// Errors a well-behaved free endpoint may return for hostile input.
const TYPED = new Set(['invalid_input', 'not_found', 'upstream_error', 'upstream_invalid', 'rate_limited', 'fetch_failure']);
const INPUT_ERR = ['invalid_input', 'not_found', 'upstream_error', 'upstream_invalid'];
const stats = new Map();

async function once(id, input) {
  try {
    return await live(() => runHandler(id, input));
  } catch (err) { // dev.to answers its burst limit with a plain-text "Retry later"
    if (!/retry later|429/i.test(String(err?.message))) throw err;
    await pause(2500);
    return runHandler(id, input);
  }
}

async function call(id, input) {
  const { out, ms } = await once(id, input);
  const s = stats.get(id) || { calls: 0, maxMs: 0, maxBytes: 0 };
  s.calls += 1;
  s.maxMs = Math.max(s.maxMs, ms);
  s.maxBytes = Math.max(s.maxBytes, bytesOf(out));
  stats.set(id, s);
  return { out, ms };
}
const slowCall = async (id, input) => { await pause(1100); return call(id, input); }; // dev.to burst-limits

function scan(id, v, path = '$') {
  if (v === undefined) assert.fail(`${id}: undefined value at ${path}`);
  if (typeof v === 'number') assert.ok(Number.isFinite(v), `${id}: non-finite number at ${path} (${v})`);
  if (Array.isArray(v)) v.forEach((x, i) => scan(id, x, `${path}[${i}]`));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) scan(id, x, `${path}.${k}`);
}
function envelope(id, out, keys) {
  assert.ok(out && typeof out === 'object', `${id}: expected an object result, got ${String(out)}`);
  for (const k of keys) assert.ok(k in out, `${id}: documented key "${k}" missing — got keys ${Object.keys(out).join(',')}`);
  scan(id, out);
}
// Every NASTY_INPUTS value must yield a typed error or a result `accept` approves.
async function abuse(id, build, accept, fn = call) {
  const fails = [];
  for (const { label, value } of NASTY_INPUTS) {
    try {
      accept((await fn(id, build(value))).out);
    } catch (err) {
      const msg = String(err?.message);
      if (err?.code === 'ERR_ASSERTION') { fails.push(`${label}: ${msg.slice(0, 130)}`); continue; }
      if (TYPED.has(err?.code)) {
        if (value.length > 3 && msg.includes(value)) fails.push(`${label}: raw input echoed in the error message`);
        continue;
      }
      if (/retry later|429/i.test(msg)) continue; // upstream rate limit — a skip, not a defect
      fails.push(`${label}: untyped ${err?.name} code=${err?.code ?? 'none'} msg=${msg.slice(0, 90)}`);
    }
  }
  assert.deepEqual(fails, [], `${id}: ${fails.length} text-abuse defect(s) → ${fails.join(' | ')}`);
}
// An endpoint with no declared fields must reject every hostile field, typed.
async function rejectsUndeclared(id) {
  const fails = [];
  for (const { label, value } of NASTY_INPUTS) {
    try {
      await call(id, { q: value });
      fails.push(`${label}: accepted an undeclared field`);
    } catch (err) {
      if (err.code !== 'invalid_input') fails.push(`${label}: ${err.code ?? err.name} instead of invalid_input`);
      else if (value.length > 3 && String(err.message).includes(value)) fails.push(`${label}: raw input echoed`);
    }
  }
  assert.deepEqual(fails, [], `${id}: text abuse → ${fails.join(' | ')}`);
}

// Stub the network to model upstream answers a live audit cannot summon on demand.
const jsonRes = (body, status = 200, type = 'application/json') => new Response(body, { status, headers: { 'content-type': type } });
async function withFetch(stub, fn) {
  const orig = globalThis.fetch;
  globalThis.fetch = stub;
  try { return await fn(); } finally { globalThis.fetch = orig; }
}
async function typedOrFail(id, input, label) {
  let err = null;
  let out;
  try { ({ out } = await call(id, input)); } catch (e) { err = e; }
  if (!err) assert.fail(`${id} ${label}: expected a typed error, got silent success ${JSON.stringify(out).slice(0, 140)}`);
  assert.ok(INPUT_ERR.includes(err.code), `${id} ${label}: wrong code ${err.code} — ${String(err.message).slice(0, 90)}`);
}

// GitHub anonymous quota is 60/h; a 403 body is indistinguishable from data, so skip.
let ghLeft = null;
async function ghRoom(need) {
  if (ghLeft === null) {
    try {
      const r = await fetch('https://api.github.com/rate_limit', { headers: { 'user-agent': 'OpenoidBot/0.1' }, signal: AbortSignal.timeout(8000) });
      ghLeft = (await r.json())?.resources?.core?.remaining ?? 0;
    } catch { ghLeft = 0; }
  }
  return ghLeft >= need;
}

const repoShape = (id, out) => {
  assert.ok(out && typeof out === 'object', `${id}: expected an object, got ${String(out)}`);
  isNumber(out.id, `${id} id`);
  isString(out.name, `${id} name`);
  isString(out.full_name, `${id} full_name`);
  isNumber(out.stargazers_count, `${id} stargazers_count`);
  isNumber(out.forks_count, `${id} forks_count`);
  isArray(out.topics, `${id} topics`);
  assert.ok(String(out.html_url).startsWith('https://github.com/'), `${id} html_url: ${out.html_url}`);
  assert.ok(out.owner && typeof out.owner === 'object', `${id} owner: expected object {login,avatar_url}, got ${typeof out.owner} (${JSON.stringify(out.owner)})`);
  isString(out.owner.login, `${id} owner.login`);
};

const s = suite('devnews');

// ---------------------------------------------------------------- hackernews--topstories
s.case('hackernews--topstories: 20 numeric ids, sized, fast and stable', async () => {
  const { out, ms } = await call('hackernews--topstories', {});
  assert.ok(Array.isArray(out), `hackernews--topstories: expected an array, got ${typeof out}`);
  assert.equal(out.length, 20, `hackernews--topstories: expected 20 ids (description says first 20), got ${out.length}`);
  for (const id of out) {
    isNumber(id, 'hackernews--topstories id');
    assert.ok(Number.isInteger(id) && id > 0, `hackernews--topstories: ${id} is not a positive integer story id`);
  }
  assert.equal(new Set(out).size, out.length, 'hackernews--topstories: duplicate ids');
  const again = (await call('hackernews--topstories', {})).out;
  assert.ok(Array.isArray(again) && again.every(Number.isInteger) && again.length === out.length, 'hackernews--topstories: shape changed on the repeat call');
  assert.ok(ms < 5000, `hackernews--topstories: ${ms}ms exceeds 5s`);
  assert.ok(bytesOf(out) < SIZE_CAP, `hackernews--topstories: payload ${bytesOf(out)}B exceeds 64KB`);
});

s.case('hackernews--topstories: no free-text field, undeclared props rejected', () => rejectsUndeclared('hackernews--topstories'));

// ---------------------------------------------------------------- hackernews--search
s.case('hackernews--search: happy path returns matching, typed hits', async () => {
  const { out, ms } = await call('hackernews--search', { query: 'rust', limit: 3 });
  envelope('hackernews--search', out, ['query', 'total', 'hits']);
  assert.equal(out.query, 'rust', 'hackernews--search: query not echoed faithfully');
  isNumber(out.total, 'hackernews--search total');
  assert.ok(out.total > 0, 'hackernews--search: total is 0 for the word "rust"');
  isArray(out.hits, 'hackernews--search hits');
  assert.equal(out.hits.length, 3, `hackernews--search: limit=3 returned ${out.hits.length} hits`);
  for (const h of out.hits) {
    notEmpty(h.title, 'hackernews--search hit.title');
    assert.notEqual(h.title, 'rust', 'hackernews--search: title is the query echoed back');
    assert.ok(h.url === null || typeof h.url === 'string', `hackernews--search: hit.url type ${typeof h.url}`);
    assert.ok(h.points === null || typeof h.points === 'number', `hackernews--search: hit.points type ${typeof h.points}`);
    isString(h.author, 'hackernews--search hit.author');
    assert.ok(!Number.isNaN(Date.parse(h.created)), `hackernews--search: unparseable created ${h.created}`);
  }
  assert.ok(ms < 5000, `hackernews--search: ${ms}ms exceeds 5s`);
  assert.ok(bytesOf(out) < SIZE_CAP, `hackernews--search: payload ${bytesOf(out)}B exceeds 64KB`);
});

s.case('hackernews--search: required field and types', async () => {
  await expectCode(() => call('hackernews--search', {}), 'invalid_input', 'hackernews--search missing query');
  await expectCode(() => call('hackernews--search', { query: 42 }), 'invalid_input', 'hackernews--search query=42');
  await expectCode(() => call('hackernews--search', { query: 'rust', limit: '5' }), 'invalid_input', "hackernews--search limit='5'");
  await expectCode(() => call('hackernews--search', { query: 'rust', limit: 1.5 }), 'invalid_input', 'hackernews--search limit=1.5');
  await expectCode(() => call('hackernews--search', { query: 'rust', tags: 7 }), 'invalid_input', 'hackernews--search tags=7');
});

s.case('hackernews--search: limit boundaries 0/1/20/21 and enum guard', async () => {
  await expectCode(() => call('hackernews--search', { query: 'rust', limit: 0 }), 'invalid_input', 'hackernews--search limit=0 (min-1)');
  await expectCode(() => call('hackernews--search', { query: 'rust', limit: 21 }), 'invalid_input', 'hackernews--search limit=21 (max+1)');
  await expectCode(() => call('hackernews--search', { query: 'rust', tags: 'poll' }), 'invalid_input', "hackernews--search tags='poll' (outside enum)");
  const one = (await call('hackernews--search', { query: 'rust', limit: 1 })).out;
  assert.equal(one.hits.length, 1, `hackernews--search: limit=1 returned ${one.hits.length} hits`);
  const max = (await call('hackernews--search', { query: 'rust', limit: 20 })).out;
  assert.ok(max.hits.length > 0 && max.hits.length <= 20, `hackernews--search: limit=20 returned ${max.hits.length}`);
  const comments = (await call('hackernews--search', { query: 'rust', tags: 'comment', limit: 3 })).out;
  assert.ok(Array.isArray(comments.hits), 'hackernews--search: tags=comment did not return hits');
});

s.case('hackernews--search: text abuse yields typed error or sane hits', async () => {
  await abuse('hackernews--search', (v) => ({ query: v, limit: 2 }), (out) => {
    assert.ok(out && typeof out === 'object', 'hackernews--search: non-object result');
    isNumber(out.total, 'hackernews--search total');
    isArray(out.hits, 'hackernews--search hits');
  });
});

s.case('hackernews--search: same input twice → same shape, no state leak', async () => {
  const a = (await call('hackernews--search', { query: 'rust', limit: 2 })).out;
  const b = (await call('hackernews--search', { query: 'rust', limit: 2 })).out;
  assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort(), 'hackernews--search: top-level keys differ between identical calls');
  assert.deepEqual(Object.keys(a.hits[0] || {}).sort(), Object.keys(b.hits[0] || {}).sort(), 'hackernews--search: hit keys differ between identical calls');
  assert.equal(a.query, b.query, 'hackernews--search: query echo differs between identical calls');
});

// ---------------------------------------------------------------- github--repo
s.case('github--repo: happy path, owner object, plausible counts', async () => {
  if (!(await ghRoom(5))) return { skip: true, reason: 'github anonymous quota low' };
  const { out, ms } = await call('github--repo', { owner: 'sindresorhus', repo: 'got' });
  repoShape('github--repo', out);
  assert.equal(out.full_name, 'sindresorhus/got', `github--repo: wrong repo ${out.full_name}`);
  assert.ok(out.stargazers_count > 1000, `github--repo: implausible stars ${out.stargazers_count}`);
  assert.equal(out.cached, false, 'github--repo: first call claims cached:true');
  assert.ok(ms < 5000, `github--repo: ${ms}ms exceeds 5s`);
  assert.ok(bytesOf(out) < SIZE_CAP, `github--repo: payload ${bytesOf(out)}B exceeds 64KB`);
});

s.case('github--repo: second call inside 10 min is cached, faster and same shape', async () => {
  if (!(await ghRoom(5))) return { skip: true, reason: 'github anonymous quota low' };
  const first = await call('github--repo', { owner: 'expressjs', repo: 'express' });
  const second = await call('github--repo', { owner: 'expressjs', repo: 'express' });
  assert.equal(first.out.cached, false, 'github--repo: warm-up call already cached');
  assert.equal(second.out.cached, true, 'github--repo: repeat call inside 10 min did not hit the cache');
  assert.ok(second.ms <= first.ms, `github--repo: cached call was slower (${first.ms}ms → ${second.ms}ms)`);
  assert.equal(second.out.id, first.out.id, 'github--repo: cached payload has a different repo id');
  assert.deepEqual(Object.keys(second.out).sort(), Object.keys(first.out).sort(),
    `github--repo: cached payload keys differ from fresh (fresh=${Object.keys(first.out).sort().join(',')} cached=${Object.keys(second.out).sort().join(',')})`);
  repoShape('github--repo (cached)', second.out);
  const other = (await call('github--repo', { owner: 'sindresorhus', repo: 'got' })).out;
  assert.equal(other.full_name, 'sindresorhus/got', `github--repo: cross-repo cache leak, got ${other.full_name}`);
});

s.case('github--repo: required fields, types and unknown props', async () => {
  await expectCode(() => call('github--repo', { owner: 'nodejs' }), 'invalid_input', 'github--repo missing repo');
  await expectCode(() => call('github--repo', {}), 'invalid_input', 'github--repo missing owner+repo');
  await expectCode(() => call('github--repo', { owner: 1, repo: 'node' }), 'invalid_input', 'github--repo owner=1');
  await expectCode(() => call('github--repo', { owner: 'nodejs', repo: 2 }), 'invalid_input', 'github--repo repo=2');
  await expectCode(() => call('github--repo', { owner: 'nodejs', repo: 'node', extra: 1 }), 'invalid_input', 'github--repo undeclared extra field');
});

s.case('github--repo: unmatched upstream answers must be typed errors, not empty data', async () => {
  const scenarios = [
    ['404 json', '{"message":"Not Found","status":"404"}', 404, 'application/json'],
    ['500 html', '<html><body>500 Internal Server Error</body></html>', 500, 'text/html'],
  ];
  for (const [label, body, status, type] of scenarios) {
    await withFetch(async () => jsonRes(body, status, type), () =>
      typedOrFail('github--repo', { owner: 'nope-nope-xyz-9f', repo: 'nope' }, label));
  }
});

s.case('github--repo: license present as string or null for a repo without one', async () => {
  const body = JSON.stringify({ id: 7, name: 'x', full_name: 'octocat/x', description: 'd', stargazers_count: 1, forks_count: 0, open_issues_count: 0, topics: [], html_url: 'https://github.com/octocat/x', owner: { login: 'octocat', avatar_url: 'https://avatars.example/u/1' } });
  const { out } = await withFetch(async () => jsonRes(body), () => call('github--repo', { owner: 'octocat', repo: 'x' }));
  assert.ok('license' in out, `github--repo octocat/x: documented key "license" dropped instead of null (keys: ${Object.keys(out).join(',')})`);
  assert.ok(out.license === null || typeof out.license === 'string', `github--repo: license type ${typeof out.license}`);
});

s.case('github--repo: text abuse in owner → typed error, never raw in the URL', async () => {
  const seen = [];
  const stub = async (url) => { seen.push(String(url)); return jsonRes('{"message":"Not Found"}', 404); };
  await withFetch(stub, async () => {
    await abuse('github--repo', (v) => ({ owner: v, repo: 'nope' }), (out) => {
      assert.fail(`silent empty success ${JSON.stringify(out)}`);
    });
    for (const u of seen) assert.ok(!/[\s<>'"]/.test(u), `github--repo: unescaped input in built URL ${u.slice(0, 90)}`);
  });
});

s.case('github--repo: owner ".." must not escape /repos/ (path traversal)', async () => {
  let url = '';
  const stub = async (u) => { url = String(u); return jsonRes('{"message":"Not Found"}', 404); };
  const err = await withFetch(stub, () => call('github--repo', { owner: '..', repo: 'search' }).catch((e) => e));
  assert.ok(url.startsWith('https://api.github.com/repos/'), `github--repo owner="..": built URL escaped /repos/ → ${url}`);
  assert.ok(err?.code && INPUT_ERR.includes(err.code), `github--repo owner="..": expected a typed error, got ${err?.code ?? 'silent success'}`);
});

// ---------------------------------------------------------------- devto--articles
const articleShape = (id, out) => {
  isArray(out, `${id} result`);
  for (const a of out) {
    isNumber(a.id, `${id} article.id`);
    notEmpty(a.title, `${id} article.title`);
    assert.ok(String(a.url).startsWith('https://dev.to/'), `${id}: article.url ${a.url}`);
    isArray(a.tags, `${id} article.tags`);
    assert.ok(a.published_at === null || !Number.isNaN(Date.parse(a.published_at)), `${id}: unparseable published_at ${a.published_at}`);
  }
};

s.case('devto--articles: tag filter returns tagged articles, stable shape', async () => {
  const { out, ms } = await slowCall('devto--articles', { tag: 'javascript', per_page: 3 });
  articleShape('devto--articles', out);
  assert.ok(out.length > 0 && out.length <= 3, `devto--articles: per_page=3 returned ${out.length} articles`);
  assert.ok(out.every((a) => a.tags.includes('javascript')), `devto--articles: tag filter ignored — tags ${JSON.stringify(out.map((a) => a.tags))}`);
  for (const a of out) assert.notEqual(a.title, 'javascript', 'devto--articles: title is the tag echoed back');
  articleShape('devto--articles (repeat)', (await slowCall('devto--articles', { tag: 'javascript', per_page: 3 })).out);
  assert.ok(ms < 5000, `devto--articles: ${ms}ms exceeds 5s`);
});

s.case('devto--articles: per_page boundaries honour the documented maximum', async () => {
  await expectCode(() => call('devto--articles', { per_page: 0 }), 'invalid_input', 'devto--articles per_page=0 (min-1)');
  await expectCode(() => call('devto--articles', { per_page: 101 }), 'invalid_input', 'devto--articles per_page=101 (max+1)');
  const one = (await slowCall('devto--articles', { per_page: 1 })).out;
  assert.equal(one.length, 1, `devto--articles: per_page=1 returned ${one.length}`);
  const max = (await slowCall('devto--articles', { per_page: 100 })).out;
  assert.ok(max.length > 20, `devto--articles: per_page=100 silently truncated to ${max.length} (schema maximum is 100, parser slices 20)`);
  assert.ok(max.length <= 100, `devto--articles: ${max.length} exceeds per_page=100`);
  assert.ok(bytesOf(max) < SIZE_CAP, `devto--articles: payload ${bytesOf(max)}B exceeds 64KB`);
});

s.case('devto--articles: wrong types and null tag', async () => {
  await expectCode(() => call('devto--articles', { per_page: '3' }), 'invalid_input', "devto--articles per_page='3'");
  await expectCode(() => call('devto--articles', { tag: 5 }), 'invalid_input', 'devto--articles tag=5');
  await expectCode(() => call('devto--articles', { tag: null }), 'invalid_input', 'devto--articles tag=null');
  await expectCode(() => call('devto--articles', { per_page: 2.5 }), 'invalid_input', 'devto--articles per_page=2.5');
});

s.case('devto--articles: text abuse in tag yields typed error or an article array', async () => {
  await abuse('devto--articles', (v) => ({ tag: v, per_page: 3 }), (out) => isArray(out, 'devto--articles abuse'), slowCall);
}, { timeoutMs: 45000 });

s.case('devto--articles: non-array upstream bodies must be typed errors', async () => {
  for (const [label, body, status, type] of [['404 json', '{"error":"Not Found","status":404}', 404, 'application/json'], ['429 text', 'Retry later', 429, 'text/plain'], ['200 object', '{"status":200}', 200, 'application/json']]) {
    await withFetch(async () => jsonRes(body, status, type), () => typedOrFail('devto--articles', { tag: 'javascript', per_page: 3 }, label));
  }
});

// ---------------------------------------------------------------- httpbin--get
s.case('httpbin--get: echo envelope with real types, stable on repeat', async () => {
  const { out, ms } = await call('httpbin--get', {});
  envelope('httpbin--get', out, ['origin', 'url', 'headers', 'args']);
  isString(out.origin, 'httpbin--get origin');
  assert.ok(out.url.startsWith('https://httpbin.org/'), `httpbin--get url: ${out.url}`);
  assert.ok(out.headers && typeof out.headers === 'object', 'httpbin--get: headers is not an object');
  assert.deepEqual(out.args, {}, `httpbin--get: args should be empty, got ${JSON.stringify(out.args)}`);
  const again = (await call('httpbin--get', {})).out;
  assert.deepEqual(Object.keys(again).sort(), Object.keys(out).sort(), 'httpbin--get: keys differ between identical calls');
  assert.ok(ms < 5000, `httpbin--get: ${ms}ms exceeds 5s`);
  assert.ok(bytesOf(out) < SIZE_CAP, `httpbin--get: payload ${bytesOf(out)}B exceeds 64KB`);
});

s.case('httpbin--get: no credentials or auth headers echoed', async () => {
  const { out } = await call('httpbin--get', {});
  const names = Object.keys(out.headers).map((h) => h.toLowerCase());
  assert.deepEqual(names.filter((h) => /authorization|cookie|api-key|token|secret/.test(h)), [],
    `httpbin--get: echoes sensitive header names ${names.join(',')}`);
  assert.ok(!/ok_[a-z0-9]{8,}|bearer\s+[a-z0-9]{10,}/i.test(JSON.stringify(out)), 'httpbin--get: response contains a key/token-shaped secret');
});

s.case('httpbin--get: no free-text field, undeclared props rejected', () => rejectsUndeclared('httpbin--get'));

await s.run();

console.log('\nper-endpoint (worst case observed)');
for (const [id, st] of stats) {
  console.log(`  ${id.padEnd(26)} calls=${String(st.calls).padEnd(3)} max=${String(st.maxMs).padEnd(6)}ms maxPayload=${(st.maxBytes / 1024).toFixed(1)}KB`);
  if (st.maxMs > 5000) console.log(`  SLOW ${id}: ${st.maxMs}ms > 5s`);
  if (st.maxBytes > SIZE_CAP) console.log(`  BIG  ${id}: ${(st.maxBytes / 1024).toFixed(1)}KB > 64KB`);
}
