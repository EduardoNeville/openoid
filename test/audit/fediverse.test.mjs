// Audit: fediverse/media free endpoints — mastodon, lemmy, peertube, openverse.
// Run: node test/audit/fediverse.test.mjs
//
// Handlers are exercised the way the server does it: core.validateInput against
// the endpoint schema, then the handler. Every failure names endpoint + input.
import {
  suite, runHandler, expectCode, live, assert, endpoint,
  isNumber, isString, isArray, inRange, isIsoDate, hasKeys, NASTY_INPUTS,
} from './harness.mjs';
import { validateInput } from '../../src/core.mjs';

const MAX_MS = 5_000;
const MAX_BYTES = 64 * 1024;
// Error codes a caller can act on. An untyped TypeError / a silent empty success
// is not one of them.
const TYPED = ['invalid_input', 'not_found', 'upstream_error', 'upstream_invalid', 'dns_failure', 'fetch_failure', 'blocked_target', 'rate_limited', 'http_error'];
const stats = [];
const s = suite('fediverse');

async function call(id, input) {
  const ep = endpoint(id);
  const v = validateInput(ep.input, input);
  if (!v.ok) {
    const err = new Error(`invalid_input: ${v.issues.map((i) => `${i.path} ${i.message}`).join('; ')}`);
    err.code = 'invalid_input';
    throw err;
  }
  const { out, ms } = await runHandler(id, v.value);
  const bytes = Buffer.byteLength(JSON.stringify(out) ?? '');
  stats.push({ endpoint: id, ms, bytes });
  const label = `${id} ${JSON.stringify(input)}`;
  assert.ok(ms <= MAX_MS, `${label}: ${ms}ms exceeds the ${MAX_MS}ms latency cap`);
  assert.ok(bytes <= MAX_BYTES, `${label}: ${bytes}B payload exceeds the ${MAX_BYTES}B cap`);
  return out;
}

// Openverse WAFs / late-limits bursts with an HTML page (the handler reports a
// generic upstream_invalid, status is dropped — see D1 in the report). Retry,
// then skip: a rate limit is not a defect.
async function ovCall(input, attempts = 3) {
  for (let i = 1; ; i++) {
    try { return await call('openverse--images', input); }
    catch (err) {
      if (!/non-JSON body/.test(err.message) || i === attempts) return { skip: 'openverse upstream non-JSON (WAF/429)' };
      await new Promise((r) => setTimeout(r, 2_000));
    }
  }
}

const expectInvalid = (id, input, what) =>
  expectCode(() => call(id, input), 'invalid_input', `${id} ${what} ${JSON.stringify(input)}`);

/** A typed error only. No crash, no TypeError, no empty-success swallow. */
async function typedError(id, input, allow = TYPED) {
  try {
    const out = await call(id, input);
    assert.fail(`${id} ${JSON.stringify(input)}: expected a typed error, got success ${JSON.stringify(out).slice(0, 200)}`);
  } catch (err) {
    if (err.name === 'AssertionError') throw err;
    assert.ok(typeof err.code === 'string' && err.code.length, `${id} ${JSON.stringify(input)}: UNTYPED ${err.name}: ${err.message}`);
    assert.ok(allow.includes(err.code), `${id} ${JSON.stringify(input)}: code "${err.code}" not one of ${allow.join('|')} — ${err.message}`);
    return err;
  }
}

/** Envelope must not carry undefined (JSON drops the key) or NaN. */
function noHoles(out, label) {
  const holes = [];
  JSON.stringify(out, (k, v) => { if (v === undefined) holes.push(`undefined:${k}`); if (typeof v === 'number' && !Number.isFinite(v)) holes.push(`nonFinite:${k}`); return v; });
  assert.deepEqual(holes, [], `${label}: envelope holes ${holes.join(', ')}`);
}

/** Shape fingerprint for determinism: keys, value kinds, row keys. */
const shape = (o) => JSON.stringify([Object.keys(o).sort(),
  Object.entries(o).map(([k, v]) => `${k}:${Array.isArray(v) ? 'array' : typeof v}`).sort(),
  Object.values(o).filter(Array.isArray).flatMap((a) => a.slice(0, 1).map((r) => (r && typeof r === 'object' ? Object.keys(r).sort() : typeof r)))]);

// Hosts that must never be fetched. 'localhost', raw IPs and the numeric/hex
// spellings that WHATWG URL normalises to 127.0.0.1 are the ones worth trying.
const INSTANCE_ABUSE = ['https://evil.com/', 'localhost', '127.0.0.1', 'evil.com@internal', '169.254.169.254', '0x7f000001'];
// A public host that answers 200/404 with a JSON *error object* (GitHub API):
// proves an upstream error body is not mistaken for a result list.
const JSON_ERROR_HOST = 'api.github.com';

async function instanceRejects(id, field, extra = {}) {
  for (const value of INSTANCE_ABUSE) {
    const err = await typedError(id, { ...extra, [field]: value });
    assert.ok(
      ['invalid_input', 'blocked_target'].includes(err.code),
      `${id} ${field}=${value}: ${err.code}; expected invalid_input or blocked_target`,
    );
  }
}

function boundary(suiteRef, id, field, base, { ok = [], bad = [], rowsKey = 'count', run } = {}) {
  const go = run || ((input) => call(id, input));
  for (const v of ok) {
    suiteRef.case(`${id} ${field}=${v} is accepted`, async () => {
      const out = await live(() => go({ ...base, [field]: v })); if (out && out.skip) return out;
      noHoles(out, `${id} ${field}=${v}`);
      const rows = Array.isArray(out[rowsKey]) ? out[rowsKey].length : out[rowsKey];
      assert.ok(rows <= v, `${id} ${field}=${v}: ${rowsKey} ${rows} exceeds the requested size`);
    });
  }
  for (const v of bad) {
    suiteRef.case(`${id} ${field}=${v} is rejected`, () => expectInvalid(id, { ...base, [field]: v }, `${field}=${v}`));
  }
}

// --------------------------------------------------------- mastodon timeline
s.case('mastodon--tag-timeline happy path: posts, authors, dates, counters', async () => {
  const out = await live(() => call('mastodon--tag-timeline', { tag: 'ai', limit: 3 }));
  assert.deepEqual(Object.keys(out).sort(), ['count', 'instance', 'posts', 'tag']);
  assert.equal(out.instance, 'mastodon.social', 'default instance must be mastodon.social');
  assert.equal(out.tag, 'ai');
  isArray(out.posts, 'posts');
  assert.equal(out.count, out.posts.length, 'count must equal posts.length');
  assert.ok(out.posts.length > 0, 'a busy tag must return at least one post');
  assert.ok(out.posts.length <= 3, 'limit=3 must cap the result set');
  for (const p of out.posts) {
    hasKeys(p, ['id', 'url', 'author', 'created', 'text', 'boosts', 'favourites'], 'post');
    isString(p.id, 'post.id');
    isString(p.url, 'post.url');
    assert.ok(/^https?:\/\//.test(p.url), `post.url not an http URL: ${p.url}`);
    isString(p.author, 'post.author');
    isIsoDate(p.created, 'post.created');
    isString(p.text, 'post.text');
    assert.ok(p.text.length <= 280, `post.text longer than the 280-char trim: ${p.text.length}`);
    inRange(p.boosts, 0, 10_000_000, 'post.boosts');
    inRange(p.favourites, 0, 10_000_000, 'post.favourites');
  }
  noHoles(out, 'mastodon happy');
});

s.case('mastodon--tag-timeline tag is required', () => expectInvalid('mastodon--tag-timeline', { limit: 3 }, 'missing tag'));
s.case('mastodon--tag-timeline tag must be a string', () => expectInvalid('mastodon--tag-timeline', { tag: 42 }, 'tag=42'));
s.case('mastodon--tag-timeline limit must be an integer', () => expectInvalid('mastodon--tag-timeline', { tag: 'ai', limit: '10' }, 'limit="10"'));
boundary(s, 'mastodon--tag-timeline', 'limit', { tag: 'ai' }, { ok: [1, 20], bad: [0, 21], rowsKey: 'posts' });
s.case('mastodon--tag-timeline tag of 60 chars is accepted', async () => {
  const out = await call('mastodon--tag-timeline', { tag: 'a'.repeat(60), limit: 1 });
  assert.equal(out.tag, 'a'.repeat(60));
  isArray(out.posts, 'posts');
});
s.case('mastodon--tag-timeline tag of 61 chars is rejected', () => expectInvalid('mastodon--tag-timeline', { tag: 'a'.repeat(61) }, 'tag=61 chars'));
s.case('mastodon--tag-timeline tag with an emoji is rejected by the schema pattern', () => expectInvalid('mastodon--tag-timeline', { tag: '🔥' }, 'tag emoji'));
s.case('mastodon--tag-timeline rejects SSRF-shaped and non-hostname instances', () => instanceRejects('mastodon--tag-timeline', 'instance', { tag: 'ai', limit: 1 }));
s.case('mastodon--tag-timeline nonexistent domain fails typed', () => typedError('mastodon--tag-timeline', { tag: 'ai', instance: 'nope-zzz.invalid', limit: 1 }));
s.case('mastodon--tag-timeline non-fediverse host (JSON 404 body) fails typed', async () => {
  // api.github.com answers 404 {"message":"Not Found"} — an object, not a list.
  const err = await typedError('mastodon--tag-timeline', { tag: 'ai', instance: JSON_ERROR_HOST, limit: 1 });
  assert.notEqual(err.name, 'TypeError', 'upstream JSON error must not crash the handler');
});
s.case('mastodon--tag-timeline unknown tag is an empty, well-formed result', async () => {
  const out = await call('mastodon--tag-timeline', { tag: 'zzzzzzzznonexistenttag', limit: 3 });
  assert.equal(out.count, 0); isArray(out.posts, 'posts'); assert.deepEqual(out.posts, []);
});
for (const nasty of NASTY_INPUTS) {
  s.case(`mastodon--tag-timeline tag abuse (${nasty.label})`, async () => {
    try {
      const out = await call('mastodon--tag-timeline', { tag: nasty.value, limit: 1 });
      assert.equal(out.tag, nasty.value, 'tag echoed back without corruption');
      isArray(out.posts, 'posts');
    } catch (err) {
      assert.equal(err.code, 'invalid_input', `nasty tag ${nasty.label}: ${err.name}: ${err.message}`);
      assert.ok(!nasty.value || !err.message.includes(nasty.value), `nasty tag ${nasty.label} echoed into the error message`);
    }
  });
}
s.case('mastodon--tag-timeline same input twice has the same shape', async () => {
  const a = await call('mastodon--tag-timeline', { tag: 'ai', limit: 2 });
  const b = await call('mastodon--tag-timeline', { tag: 'ai', limit: 2 });
  assert.equal(shape(a), shape(b), 'shape changed between identical calls');
});
s.case('mastodon--tag-timeline a failed call does not poison the next one', async () => {
  await typedError('mastodon--tag-timeline', { tag: 'ai', instance: 'nope-zzz.invalid' });
  const out = await call('mastodon--tag-timeline', { tag: 'ai', limit: 2 });
  assert.equal(out.instance, 'mastodon.social');
  assert.equal(shape(out), shape(await call('mastodon--tag-timeline', { tag: 'ai', limit: 2 })));
});
// ------------------------------------------------------------ lemmy communities
s.case('lemmy--communities happy path: names, titles, subscribers, posts', async () => {
  const out = await live(() => call('lemmy--communities', { limit: 5 }));
  assert.deepEqual(Object.keys(out).sort(), ['communities', 'count', 'instance']);
  assert.equal(out.instance, 'lemmy.world', 'default instance must be lemmy.world');
  isArray(out.communities, 'communities');
  assert.equal(out.count, out.communities.length, 'count must equal communities.length');
  assert.ok(out.communities.length > 0, 'lemmy.world must return communities');
  assert.ok(out.communities.length <= 5, 'limit=5 must cap the result set');
  for (const c of out.communities) {
    hasKeys(c, ['name', 'title', 'url', 'subscribers', 'posts'], 'community');
    isString(c.name, 'community.name');
    isString(c.title, 'community.title');
    isString(c.url, 'community.url');
    assert.ok(/^https?:\/\//.test(c.url), `community.url not an http URL: ${c.url}`);
    inRange(c.subscribers, 0, 100_000_000, 'community.subscribers');
    inRange(c.posts, 0, 100_000_000, 'community.posts');
  }
  noHoles(out, 'lemmy happy');
});
s.case('lemmy--communities no input at all uses the defaults', async () => {
  const out = await call('lemmy--communities', {});
  assert.equal(out.instance, 'lemmy.world');
  isArray(out.communities, 'communities');
  assert.ok(out.count === out.communities.length);
});
s.case('lemmy--communities limit must be an integer', () => expectInvalid('lemmy--communities', { limit: '10' }, 'limit="10"'));
boundary(s, 'lemmy--communities', 'limit', {}, { ok: [1, 20], bad: [0, 21], rowsKey: 'communities' });
s.case('lemmy--communities rejects SSRF-shaped and non-hostname instances', () => instanceRejects('lemmy--communities', 'instance', { limit: 1 }));
s.case('lemmy--communities nonexistent domain fails typed', () => typedError('lemmy--communities', { instance: 'nope-zzz.invalid', limit: 1 }));
s.case('lemmy--communities non-instance host (JSON 404 body) fails typed', async () => {
  // Currently returns {count:0,communities:[]}: a 404 JSON error read as an empty list.
  await typedError('lemmy--communities', { instance: 'mastodon.social', limit: 1 });
});
s.case('lemmy--communities host with JSON error object fails typed', () => typedError('lemmy--communities', { instance: JSON_ERROR_HOST, limit: 1 }));
for (const nasty of NASTY_INPUTS) {
  s.case(`lemmy--communities instance abuse (${nasty.label})`, async () => {
    const err = await typedError('lemmy--communities', { instance: nasty.value, limit: 1 }, ['invalid_input', 'blocked_target', 'dns_failure']);
    // A 5000-char "hostname" passes the handler regex and reaches the resolver.
    if (nasty.value.length <= 253) assert.equal(err.code, 'invalid_input', `nasty instance ${nasty.label}: ${err.code} — expected a bare-hostname rejection`);
    if (/[<>"'\r\n]/.test(nasty.value)) assert.ok(!err.message.includes(nasty.value), `nasty instance ${nasty.label} echoed into the error message`);
  });
}
s.case('lemmy--communities same input twice has the same shape', async () => {
  assert.equal(shape(await call('lemmy--communities', { limit: 3 })), shape(await call('lemmy--communities', { limit: 3 })));
});

// ---------------------------------------------------------------- peertube videos
s.case('peertube--videos happy path: names, durations, views, channel, published', async () => {
  const out = await live(() => call('peertube--videos', { count: 5 }));
  assert.deepEqual(Object.keys(out).sort(), ['count', 'instance', 'videos']);
  assert.equal(out.instance, 'framatube.org', 'default instance must be framatube.org');
  isArray(out.videos, 'videos');
  assert.equal(out.count, out.videos.length, 'count must equal videos.length');
  assert.ok(out.videos.length > 0, 'framatube.org must return videos');
  assert.ok(out.videos.length <= 5, 'count=5 must cap the result set');
  for (const v of out.videos) {
    hasKeys(v, ['name', 'url', 'duration_s', 'views', 'channel', 'published'], 'video');
    isString(v.name, 'video.name');
    isString(v.url, 'video.url');
    assert.ok(/^https?:\/\//.test(v.url), `video.url not an http URL: ${v.url}`);
    isNumber(v.duration_s, 'video.duration_s');
    assert.ok(v.duration_s >= 0, `video.duration_s negative: ${v.duration_s}`);
    isNumber(v.views, 'video.views');
    assert.ok(v.views >= 0, `video.views negative: ${v.views}`);
    isString(v.channel, 'video.channel'); // PeerTube sends displayName, not display_name
    assert.ok(v.channel.trim().length > 0, 'video.channel must not be empty');
    isIsoDate(v.published, 'video.published');
  }
  noHoles(out, 'peertube happy');
});
s.case('peertube--videos count must be an integer', () => expectInvalid('peertube--videos', { count: '10' }, 'count="10"'));
boundary(s, 'peertube--videos', 'count', {}, { ok: [1, 20], bad: [0, 21], rowsKey: 'videos' });
s.case('peertube--videos rejects SSRF-shaped and non-hostname instances', () => instanceRejects('peertube--videos', 'instance', { count: 1 }));
s.case('peertube--videos nonexistent domain fails typed', () => typedError('peertube--videos', { instance: 'nope-zzz.invalid', count: 1 }));
s.case('peertube--videos non-instance host (JSON 404 body) fails typed', () => typedError('peertube--videos', { instance: 'mastodon.social', count: 1 }));
s.case('peertube--videos host with JSON error object fails typed', () => typedError('peertube--videos', { instance: JSON_ERROR_HOST, count: 1 }));
for (const nasty of NASTY_INPUTS) {
  s.case(`peertube--videos instance abuse (${nasty.label})`, async () => {
    const err = await typedError('peertube--videos', { instance: nasty.value, count: 1 }, ['invalid_input', 'blocked_target', 'dns_failure']);
    if (nasty.value.length <= 253) assert.equal(err.code, 'invalid_input', `nasty instance ${nasty.label}: ${err.code} — expected a bare-hostname rejection`);
  });
}
s.case('peertube--videos same input twice has the same shape', async () => {
  assert.equal(shape(await call('peertube--videos', { count: 3 })), shape(await call('peertube--videos', { count: 3 })));
});

// --------------------------------------------------------------- openverse images
s.case('openverse--images happy path: licence, creator, dimensions, full-size url', async () => {
  const out = await live(() => ovCall({ q: 'cat', page_size: 10 }));
  if (out && out.skip) return out;
  assert.deepEqual(Object.keys(out).sort(), ['images', 'query', 'total']);
  assert.equal(out.query, 'cat');
  isNumber(out.total, 'total');
  assert.ok(out.total > 0, 'a common query must report a positive result_count');
  isArray(out.images, 'images');
  assert.ok(out.images.length > 0, 'a common query must return images');
  assert.ok(out.images.length <= 10, 'page_size=10 must cap the result set');
  let withCreator = 0;
  for (const i of out.images) {
    hasKeys(i, ['title', 'creator', 'licence', 'url', 'thumbnail', 'width', 'height'], 'image');
    isString(i.title, 'image.title');
    assert.ok(i.title.trim().length > 1, 'image.title must be real text, not the raw query');
    isString(i.licence, 'image.licence');
    assert.ok(/^[a-z0-9. -]{2,}$/i.test(i.licence), `image.licence not a licence id: ${JSON.stringify(i.licence)}`);
    if (typeof i.creator === 'string' && i.creator.trim()) withCreator++;
    isString(i.url, 'image.url');
    assert.ok(/^https?:\/\//.test(i.url), `image.url not an http URL: ${i.url}`);
    inRange(i.width, 1, 200_000, 'image.width');
    inRange(i.height, 1, 200_000, 'image.height');
  }
  assert.ok(withCreator / out.images.length >= 0.8, `only ${withCreator}/${out.images.length} results carry a creator`);
  assert.ok(out.images.some((i) => i.title.trim().toLowerCase() !== 'cat'), 'every title equals the query — the query is being echoed back as data');
  noHoles(out, 'openverse happy');
});
s.case('openverse--images q is required', () => expectInvalid('openverse--images', { page_size: 3 }, 'missing q'));
s.case('openverse--images q must be a string', () => expectInvalid('openverse--images', { q: 7 }, 'q=7'));
s.case('openverse--images page_size must be an integer', () => expectInvalid('openverse--images', { q: 'cat', page_size: '5' }, 'page_size="5"'));
s.case('openverse--images rejects undeclared fields', () => expectInvalid('openverse--images', { q: 'cat', page_size: 1, extra: true }, 'extra field'));
boundary(s, 'openverse--images', 'page_size', { q: 'cat' }, { ok: [1, 20], bad: [0, 21], rowsKey: 'images', run: ovCall });
s.case('openverse--images blank query is a typed error, not null totals', async () => {
  // Upstream answers 400 {"detail":{"q":["This field may not be blank."]}}; the
  // handler turns that into a success with total:null (D4). Probe first so a
  // rate-limited upstream skips instead of masking the defect.
  const probe = await ovCall({ q: 'cat', page_size: 1 });
  if (probe && probe.skip) return probe;
  await typedError('openverse--images', { q: '   ', page_size: 2 });
});
s.case('openverse--images nonsense query is an empty, well-formed result', async () => {
  const out = await ovCall({ q: 'zzzznonsensequeryzzz', page_size: 5 });
  if (out && out.skip) return out;
  assert.equal(out.total, 0);
  assert.deepEqual(out.images, []);
});
for (const nasty of NASTY_INPUTS) {
  s.case(`openverse--images query abuse (${nasty.label})`, async () => {
    let out;
    try {
      out = await call('openverse--images', { q: nasty.value, page_size: 2 });
    } catch (err) {
      assert.ok(TYPED.includes(err.code), `nasty q ${nasty.label}: UNTYPED ${err.name}: ${err.message}`);
      assert.ok(!/<html|<!doctype/i.test(err.message), `nasty q ${nasty.label}: HTML page leaked into the error`);
      return;
    }
    assert.equal(out.query, nasty.value, 'query echoed back without corruption');
    isArray(out.images, 'images');
    for (const i of out.images) {
      isString(i.title, 'image.title');
      assert.ok(!/<html|<!doctype/i.test(i.title), `nasty q ${nasty.label}: HTML parsed as image data`);
    }
  });
}
s.case('openverse--images same input twice has the same shape', async () => {
  const a = await ovCall({ q: 'cat', page_size: 2 });
  const b = await ovCall({ q: 'cat', page_size: 2 });
  if (a.skip || b.skip) return a.skip || b.skip;
  assert.equal(shape(a), shape(b), 'shape changed between identical calls');
});
s.case('openverse--images a failed call does not poison the next one', async () => {
  await expectInvalid('openverse--images', { page_size: 2 }, 'missing q');
  const out = await ovCall({ q: 'cat', page_size: 2 });
  if (out && out.skip) return out;
  assert.equal(out.query, 'cat');
  assert.ok(out.images.length > 0);
});

const result = await s.run();
const per = {};
for (const r of stats) { const m = (per[r.endpoint] ||= { calls: 0, maxMs: 0, maxBytes: 0 }); m.calls += 1; m.maxMs = Math.max(m.maxMs, r.ms); m.maxBytes = Math.max(m.maxBytes, r.bytes); }
console.log(Object.entries(per).map(([id, m]) => `  ${id} calls=${m.calls} max=${m.maxMs}ms maxBytes=${m.maxBytes}`).join('\n'));
