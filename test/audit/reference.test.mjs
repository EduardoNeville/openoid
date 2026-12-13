// Audit: reference / academic endpoints
//   wikipedia--search, openalex--works-search, crossref--works-search, openlibrary--search
//
//   node test/audit/reference.test.mjs
//
// Handlers run through `call()`, which mirrors src/core.mjs run(): validateInput
// first, then the handler — the only way a direct handler call yields the typed
// 'invalid_input' the API emits.
import {
  suite, runHandler, expectCode, live, assert, endpoint, hasKeys,
  isString, isNumber, isArray, NASTY_INPUTS,
} from './harness.mjs';
import { validateInput } from '../../src/core.mjs';
import { ToolError } from '../../src/tools.mjs';

const MAX_MS = 5_000;
const MAX_BYTES = 64 * 1024;
const stats = new Map();
const note = (id, ms, out) => {
  const s = stats.get(id) || { maxMs: 0, maxBytes: 0 };
  s.maxMs = Math.max(s.maxMs, ms);
  s.maxBytes = Math.max(s.maxBytes, JSON.stringify(out ?? null).length);
  stats.set(id, s);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(id, input) {
  const e = endpoint(id);
  const v = validateInput(e.input, input);
  if (!v.ok) throw new ToolError('invalid_input', `${id}: ` + v.issues.map((i) => `${i.path || '<root>'} ${i.message}`).join('; '));
  const r = await runHandler(id, v.value);
  note(id, r.ms, r.out);
  return r;
}

// An upstream 429 is a skip, not a failure. Handlers hide it as a JSON.parse
// SyntaxError, 'upstream_invalid' or an {"error":...} envelope depending on host,
// so recognise all three shapes as throttling.
const throttled = (err) =>
  /429|rate.?limit|throttl|too many requests|You are ma|non-JSON body/i.test(`${err?.message || ''} ${err?.code || ''}`);

async function attempt(fn) {
  for (let i = 0; i < 3; i++) {
    try {
      await sleep(800);
      return await live(fn);
    } catch (err) {
      if (!throttled(err)) throw err;
      if (i === 2) return { skip: true, reason: `upstream throttled (surfaced as ${err.code || err.name})` };
      await sleep(3000 * (i + 1));
    }
  }
}
const invalid = (id, input, label) => expectCode(() => call(id, input), 'invalid_input', `${id} ${label}`);

// A garbage query may legitimately be refused upstream; the refusal must be typed
// and must not leak the input or an unreadable summary of it.
function assertTypedFailure(id, label, err) {
  assert.ok(['invalid_input', 'upstream_error', 'upstream_invalid', 'rate_limited'].includes(err.code),
    `${id} q=${label}: untyped failure ${err.name}: ${err.message}`);
  assert.ok(!/\[object Object\]|SyntaxError|TypeError|\n\s+at /.test(err.message),
    `${id} q=${label}: unreadable error message: ${err.message}`);
}

// ------------------------------------------------------------- shape checks
const CR_ITEM = (r, i, label) => {
  hasKeys(r, ['title', 'authors', 'year', 'type', 'doi', 'url'], `${label} item ${i}`);
  assert.ok(r.title === null || typeof r.title === 'string', `${label} item ${i}.title must be string|null, got ${typeof r.title}`);
  isArray(r.authors, `${label} item ${i}.authors`);
  assert.ok(r.year === null || Number.isInteger(r.year), `${label} item ${i}.year must be integer|null, got ${r.year}`);
  assert.ok(r.type === null || typeof r.type === 'string', `${label} item ${i}.type must be string|null`);
  isString(r.doi, `${label} item ${i}.doi`);
  isString(r.url, `${label} item ${i}.url`);
};

const ITEM = {
  'wikipedia--search': (r, i) => {
    hasKeys(r, ['pageid', 'title', 'snippet', 'wordcount'], `wikipedia item ${i}`);
    isNumber(r.pageid, `wikipedia item ${i}.pageid`);
    assert.ok(r.pageid > 0, `wikipedia item ${i}.pageid must be positive, got ${r.pageid}`);
    isString(r.title, `wikipedia item ${i}.title`);
    assert.ok(r.title.trim().length > 0, `wikipedia item ${i}.title must be non-empty`);
    if (r.snippet !== undefined) isString(r.snippet, `wikipedia item ${i}.snippet`);
    isNumber(r.wordcount, `wikipedia item ${i}.wordcount`);
    assert.ok(r.wordcount >= 0, `wikipedia item ${i}.wordcount negative`);
  },
  'openalex--works-search': (r, i) => {
    hasKeys(r, ['id', 'title', 'authors', 'publication_year', 'cited_by_count', 'open_access', 'primary_location', 'doi'], `openalex item ${i}`);
    assert.match(r.id, /^https?:\/\/openalex\.org\/W\d+$/, `openalex item ${i}.id is not a work id (${r.id})`);
    isString(r.title, `openalex item ${i}.title`);
    isArray(r.authors, `openalex item ${i}.authors`);
    assert.ok(Number.isInteger(r.publication_year) && r.publication_year > 1500 && r.publication_year < 2100, `openalex item ${i}.publication_year ${r.publication_year} implausible`);
    assert.ok(Number.isInteger(r.cited_by_count) && r.cited_by_count >= 0, `openalex item ${i}.cited_by_count ${r.cited_by_count} implausible`);
    assert.equal(typeof r.open_access, 'object', `openalex item ${i}.open_access must be an object, got ${typeof r.open_access}`);
  },
  'openlibrary--search': (r, i) => {
    hasKeys(r, ['key', 'title'], `openlibrary item ${i}`);
    assert.match(r.key, /^\/works\/OL\d+W$/, `openlibrary item ${i}.key is not a work key (${r.key})`);
    isString(r.title, `openlibrary item ${i}.title`);
    assert.ok(r.title.trim().length > 0, `openlibrary item ${i}.title must be non-empty`);
    if (r.author_name !== undefined) isArray(r.author_name, `openlibrary item ${i}.author_name`);
    for (const k of ['first_publish_year', 'cover_i', 'edition_count']) if (r[k] !== undefined) isNumber(r[k], `openlibrary item ${i}.${k}`);
  },
  'crossref--works-search': CR_ITEM,
};

// No non-finite numbers, no undefined leaves, no secrets in the payload.
function walk(id, value, path = '$') {
  if (value === undefined) assert.fail(`${id}: undefined value at ${path}`);
  if (typeof value === 'number') assert.ok(Number.isFinite(value), `${id}: non-finite number at ${path} (${value})`);
  if (Array.isArray(value)) value.forEach((v, i) => walk(id, v, `${path}[${i}]`));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(id, v, `${path}.${k}`);
  else if (typeof value === 'string') assert.ok(!/api[_-]?key|bearer\s|password|BEGIN [A-Z ]*PRIVATE KEY/i.test(value), `${id}: secret-looking string at ${path}`);
}

// ------------------------------------------------------------------ config
const GROUPS = [
  {
    id: 'wikipedia--search', field: 'limit', max: 50, query: 'quantum computing',
    happyQuery: 'quantum computing timeline', limit: 5, nonsenseFloor: 3,
    async happy(r, label) {
      isArray(r.out, `${label} output must be an array`);
      assert.ok(r.out.length >= 5, `${label}: expected >=5 results, got ${r.out.length}`);
      r.out.forEach((it, i) => ITEM[this.id](it, i));
      assert.ok(r.out.every((it) => it.title.toLowerCase() !== this.happyQuery), `${label}: a title echoed the query verbatim`);
      assert.ok(r.out[0].title.toLowerCase().includes('quantum'), `${label}: top title unrelated to query: ${r.out[0].title}`);
      assert.ok(r.out[0].wordcount > 1000, `${label}: wordcount ${r.out[0].wordcount} implausible for a top Wikipedia hit`);
      walk(this.id, r.out);
    },
  },
  {
    id: 'openalex--works-search', field: 'per_page', max: 50, query: 'machine learning',
    happyQuery: 'deep learning survey', limit: 5, nonsenseFloor: 3,
    async happy(r, label) {
      isArray(r.out, `${label} output must be an array`);
      assert.equal(r.out.length, 5, `${label}: per_page=5 returned ${r.out.length}`);
      r.out.forEach((it, i) => ITEM[this.id](it, i));
      assert.ok(r.out.every((it) => it.title.toLowerCase() !== this.happyQuery), `${label}: a title echoed the query verbatim`);
      assert.ok(r.out.some((it) => /deep learning|survey/i.test(it.title)), `${label}: no title relates to the query: ${JSON.stringify(r.out.map((x) => x.title))}`);
      walk(this.id, r.out);
    },
  },
  {
    // Crossref matches junk tokens loosely, so a nonsense query still returns rows.
    id: 'crossref--works-search', field: 'max_results', max: 30, query: 'transformer architecture',
    happyQuery: 'attention is all you need', limit: 10, nonsenseFloor: 10,
    async happy(r, label) {
      const o = r.out;
      hasKeys(o, ['query', 'total', 'count', 'items'], `${label} envelope`);
      assert.ok(o.total === null || Number.isInteger(o.total), `${label}: total must be integer|null, got ${typeof o.total}`);
      assert.equal(o.count, o.items.length, `${label}: count ${o.count} != items.length ${o.items.length}`);
      assert.equal(o.query, this.happyQuery, `${label}: envelope.query must echo q`);
      assert.ok(o.count >= 5, `${label}: expected >=5 items, got ${o.count}`);
      assert.ok(!o.items.every((it) => (it.title || '').toLowerCase() === this.happyQuery), `${label}: every title echoed the query verbatim`);
      assert.equal(o.items.filter((it) => typeof it.title === 'string' && it.title.trim()).length, o.count, `${label}: some items carry no title`);
      assert.ok(o.items.every((it) => /^10\./.test(it.doi)), `${label}: item without a DOI-prefixed doi`);
      o.items.forEach((it, i) => CR_ITEM(it, i, label));
      walk(this.id, o);
    },
  },
  {
    id: 'openlibrary--search', field: 'limit', max: 100, query: 'dune',
    happyQuery: 'harry potter stone', limit: 5, nonsenseFloor: 3,
    async happy(r, label) {
      isArray(r.out, `${label} output must be an array`);
      assert.equal(r.out.length, 5, `${label}: limit=5 returned ${r.out.length}`);
      r.out.forEach((it, i) => ITEM[this.id](it, i));
      assert.ok(r.out.every((it) => it.title.toLowerCase() !== this.happyQuery), `${label}: a title echoed the query verbatim`);
      const y = r.out[0].first_publish_year ?? 0;
      assert.ok(y > 1900 && y < 2100, `${label}: implausible first_publish_year ${y}`);
      walk(this.id, r.out);
    },
  },
];

const rows = (out) => (Array.isArray(out) ? out : out.items);

// --------------------------------------------------------------------- suite
const s = suite('reference');
const bursts = [];

for (const g of GROUPS) {
  const { id, field, max, query } = g;

  s.case(`${id} happy path: real records, plausible values, query not echoed`, async () => {
    const r = await attempt(() => call(id, { q: g.happyQuery, [field]: g.limit }));
    if (r.skip) return r;
    await g.happy.call(g, r, id);
  });

  s.case(`${id} missing required field q → invalid_input`, () => invalid(id, {}, 'missing q'));

  s.case(`${id} wrong types → invalid_input`, async () => {
    await invalid(id, { q: 42 }, 'q as number');
    await invalid(id, { q: 'x', [field]: '5' }, `${field} as string`);
    await invalid(id, { q: 'x', [field]: 2.5 }, `${field} as float`);
    await invalid(id, { q: 'x', nonsense_param: 1 }, 'undeclared field');
  });

  s.case(`${id} ${field} boundaries: 0, -1 and ${max + 1} rejected; 1 accepted`, async () => {
    await invalid(id, { q: 'x', [field]: 0 }, `${field}=0 (min-1)`);
    await invalid(id, { q: 'x', [field]: -1 }, `${field}=-1`);
    await invalid(id, { q: 'x', [field]: max + 1 }, `${field}=${max + 1} (max+1)`);
    const one = await attempt(() => call(id, { q: query, [field]: 1 }));
    if (one.skip) return one;
    assert.ok(rows(one.out).length >= 1, `${id}: ${field}=1 returned an empty result for a query with matches`);
    rows(one.out).forEach((it, i) => ITEM[id](it, i));
  });

  s.case(`${id} caps honoured: ${field}=1 and ${field}=${max} (schema max)`, async () => {
    const one = await attempt(() => call(id, { q: query, [field]: 1 }));
    if (one.skip) return one;
    assert.equal(rows(one.out).length, 1, `${id}: ${field}=1 returned ${rows(one.out).length} rows`);
    const full = await attempt(() => call(id, { q: query, [field]: max }));
    if (full.skip) return full;
    assert.equal(rows(full.out).length, max, `${id}: ${field}=${max} returned ${rows(full.out).length} rows, expected ${max}`);
  });

  s.case(`${id} nonsense query → valid envelope, no error`, async () => {
    const r = await attempt(() => call(id, { q: 'zzzqqqxxyy nonexistent gibberish 12345', [field]: 3 }));
    if (r.skip) return r;
    assert.ok(rows(r.out).length <= Math.max(3, g.nonsenseFloor), `${id}: nonsense query returned ${rows(r.out).length} rows`);
    rows(r.out).forEach((it, i) => ITEM[id](it, i));
    walk(id, r.out);
  });

  s.case(`${id} NASTY_INPUTS → typed error or sane result, never a crash`, async () => {
    for (const n of NASTY_INPUTS) {
      let r;
      try {
        r = await attempt(() => call(id, { q: n.value, [field]: 2 }));
      } catch (err) {
        assertTypedFailure(id, n.label, err);
        assert.ok(!String(err.message).includes(n.value), `${id} q=${n.label}: raw input leaked into the error message`);
        continue;
      }
      if (r.skip) return r;
      const items = rows(r.out);
      assert.ok(Array.isArray(items), `${id} q=${n.label}: no item array in the result`);
      assert.ok(items.length <= 10, `${id} q=${n.label}: ${items.length} rows exceed the requested cap`);
      assert.ok(JSON.stringify(r.out).length < MAX_BYTES, `${id} q=${n.label}: payload > 64 KB`);
      assert.ok(!/<html|<!doctype/i.test(JSON.stringify(r.out)), `${id} q=${n.label}: an HTML page was parsed as data`);
      items.forEach((it, i) => ITEM[id](it, i));
    }
  });

  s.case(`${id} query injection: "&${field}=${max}&format=xml" cannot break the parse or the cap`, async () => {
    const r = await attempt(() => call(id, { q: `x&${field}=${max}&format=xml&rows=0&per-page=${max}`, [field]: 2 }));
    if (r.skip) return r;
    const items = rows(r.out);
    assert.ok(Array.isArray(items), `${id}: unencoded query broke the upstream call (got ${typeof r.out})`);
    assert.ok(items.length <= 20, `${id}: injected parameters won (${items.length} rows > 20)`);
    items.forEach((it, i) => ITEM[id](it, i));
  });

  s.case(`${id} determinism: identical calls, same count and field set`, async () => {
    const a = await attempt(() => call(id, { q: query, [field]: 3 }));
    if (a.skip) return a;
    const b = await attempt(() => call(id, { q: query, [field]: 3 }));
    if (b.skip) return b;
    const [ia, ib] = [rows(a.out), rows(b.out)];
    assert.equal(ia.length, ib.length, `${id}: result count changed between identical calls`);
    assert.deepEqual(Object.keys(ia[0] || {}), Object.keys(ib[0] || {}), `${id}: field set changed between identical calls`);
  });

  s.case(`${id} no undefined/NaN leaves; every documented key has a value`, async () => {
    for (const q of [query, '🔥🧪 test', '日本語 café']) {
      const r = await attempt(() => call(id, { q, [field]: 20 }));
      if (r.skip) return r;
      try {
        walk(id, r.out);
      } catch (err) {
        err.message = `q=${JSON.stringify(q)}: ${err.message}`;
        throw err;
      }
    }
  });

  s.case(`${id} latency < 5s and payload < 64 KB at ${field}=${max}`, async () => {
    const r = await attempt(() => call(id, { q: query, [field]: max }));
    if (r.skip) return r;
    assert.ok(r.ms < MAX_MS, `${id}: ${r.ms}ms > ${MAX_MS}ms`);
    assert.ok(JSON.stringify(r.out).length < MAX_BYTES, `${id}: payload ${JSON.stringify(r.out).length}B > 64 KB`);
  });

  bursts.push({ id, field, query });
}

// Wikipedia-only: snippets must be plain text, not entity-laden HTML.
s.case('wikipedia--search snippets are text, not HTML entities', async () => {
  const r = await attempt(() => call('wikipedia--search', { q: 'Alan Turing', limit: 10 }));
  if (r.skip) return r;
  const dirty = r.out.filter((it) => /&(quot|amp|lt|gt|#\d+);/.test(it.snippet || ''));
  assert.equal(dirty.length, 0, `wikipedia--search: ${dirty.length}/${r.out.length} snippets still contain HTML entities, e.g. ${JSON.stringify(dirty[0]?.snippet?.slice(0, 90))}`);
});

// Wikipedia-only: a blank query is schema-legal and refused upstream; the refusal
// must stay readable (MediaWiki returns {error:{code,info}}, not a string).
s.case('wikipedia--search empty q → invalid_input, or a readable upstream error', async () => {
  let err;
  try {
    await call('wikipedia--search', { q: '', limit: 2 });
  } catch (e) {
    err = e;
  }
  if (!err) return;
  assert.notEqual(err.code, 'internal_error', `wikipedia--search q="": raw ${err.name} escaped as internal_error`);
  assert.ok(!/\[object Object\]/.test(err.message), `wikipedia--search q="": error message is "${err.message}" — MediaWiki's {error:{code,info}} object is stringified blindly`);
  assert.equal(err.code, 'invalid_input', `wikipedia--search q="": blank query surfaced as '${err.code}' instead of invalid_input`);
});

// Crossref-only: the schema's cap field must reach the handler (it also rejects
// the handler's own name, 'rows', as undeclared).
s.case('crossref--works-search schema field name must match the handler', async () => {
  const err = await expectCode(() => call('crossref--works-search', { q: 'dune', rows: 3 }), 'invalid_input', 'crossref rows');
  assert.match(err.message, /rows/, 'crossref--works-search: schema rejects the handler\'s own field "rows"');
});

// Last: burst each host so a real upstream 429 is observable, then check it is
// typed. A host that never throttles this run is a skip, not a pass.
for (const { id, field, query } of bursts) {
  s.case(`${id} upstream 429 → typed rate_limited, never a raw SyntaxError`, async () => {
    const outcomes = [];
    for (let i = 0; i < 8; i++) {
      try {
        await call(id, { q: query, [field]: 2 });
        outcomes.push({ ok: true });
      } catch (err) {
        outcomes.push({ ok: false, code: err.code, name: err.name, msg: String(err.message).slice(0, 120) });
      }
    }
    const failed = outcomes.filter((o) => !o.ok);
    if (!failed.length) return { skip: true, reason: 'upstream did not rate limit this run' };
    const untyped = failed.filter((o) => !o.code);
    assert.equal(untyped.length, 0, `${id}: ${untyped.length}/${failed.length} upstream failures were untyped (${untyped[0]?.name}: ${untyped[0]?.msg})`);
    const wrong = failed.filter((o) => o.code !== 'rate_limited');
    assert.equal(wrong.length, 0, `${id}: upstream 429 surfaced as '${wrong[0]?.code}' (${wrong[0]?.msg}) instead of 'rate_limited'`);
  });
}

// ---------------------------------------------------------------------- run
const summary = await s.run();
if (process.env.AUDIT_STATS) console.log('\nper-endpoint max latency / payload:', JSON.stringify(Object.fromEntries(stats), null, 1));
if (process.env.AUDIT_SUMMARY) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(process.env.AUDIT_SUMMARY, JSON.stringify({ ...summary, stats: Object.fromEntries(stats) }, null, 2));
}
