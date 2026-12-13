// Audit suite: video / oEmbed cluster (youtube metadata + channel uploads,
// tiktok oembed, vimeo oembed, dailymotion search).
// Run: node test/audit/video.test.mjs   Findings: reports/audit/video.md
// Calls go through the same gate the gateway uses (core.mjs:258), so a schema
// rejection surfaces as the served `invalid_input` throw.
import { suite, runHandler, expectCode, live, assert, endpoint, isNumber, isString, isArray, inRange, NASTY_INPUTS } from './harness.mjs';
import { validateInput } from '../../src/core.mjs';
import { ToolError } from '../../src/tools.mjs';

const s = suite('video');
const MAX_MS = 5000, MAX_BYTES = 64 * 1024;
const UPSTREAM = ['not_found', 'upstream_error'];

async function invoke(id, input) {
  const v = validateInput(endpoint(id).input, input);
  if (!v.ok) throw new ToolError('invalid_input', 'input does not match the endpoint schema', { issues: v.issues });
  return runHandler(id, v.value);
}
const schema = (id, input) => validateInput(endpoint(id).input, input);

/** Pure call: no assertions, returns latency and payload size. */
async function call(id, input) {
  const { out, ms } = await live(() => invoke(id, input));
  return { out, ms, bytes: Buffer.byteLength(JSON.stringify(out) ?? '') };
}

/** No undefined/NaN/functions, no HTML page parsed as data, no credential-shaped values. */
function hygiene(v, id, label, path = 'out') {
  assert.notEqual(v, undefined, `${id} [${label}] ${path}: undefined leaked`);
  assert.ok(!(typeof v === 'number' && Number.isNaN(v)), `${id} [${label}] ${path}: NaN leaked`);
  assert.ok(typeof v !== 'function' && typeof v !== 'symbol', `${id} [${label}] ${path}: ${typeof v} leaked`);
  if (typeof v === 'string') {
    assert.ok(!/^<!doctype html/i.test(v) && !/<html[\s>]/i.test(v), `${id} [${label}] ${path}: upstream HTML page parsed as data (${v.slice(0, 60)})`);
    assert.ok(!/-----BEGIN |Bearer [A-Za-z0-9._-]{10,}/.test(v), `${id} [${label}] ${path}: credential-shaped string`);
  } else if (Array.isArray(v)) {
    v.forEach((x, i) => hygiene(x, id, label, `${path}[${i}]`));
  } else if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) {
      assert.ok(!/^(api[_-]?key|secret|password|token|authorization|set-cookie)$/i.test(k), `${id} [${label}] ${path}.${k}: credential field echoed`);
      hygiene(v[k], id, label, `${path}.${k}`);
    }
  }
}

/** Call + envelope/latency/size invariants; returns the output. */
async function ok(id, input, label) {
  const r = await call(id, input);
  const shown = JSON.stringify(input).slice(0, 80);
  assert.ok(r.ms < MAX_MS, `${id} [${label}] input=${shown}: ${r.ms}ms > ${MAX_MS}ms`);
  assert.ok(r.bytes < MAX_BYTES, `${id} [${label}] input=${shown}: ${r.bytes}B > 64KB cap`);
  hygiene(r.out, id, label);
  return r.out;
}

/** Expect a typed (not thrown-raw) rejection with one of `allowed`. */
async function rejectsWith(id, input, allowed, label) {
  let res, err;
  try { res = await call(id, input); } catch (e) { err = e; }
  const shown = JSON.stringify(input).slice(0, 90);
  assert.ok(!res, `${id} [${label}] input=${shown}: expected ${allowed.join('|')}, got success ${JSON.stringify(res?.out ?? null).slice(0, 180)}`);
  assert.ok(err && typeof err.code === 'string' && err.code, `${id} [${label}] input=${shown}: untyped crash (${err && err.message})`);
  assert.ok(allowed.includes(err.code), `${id} [${label}] input=${shown}: expected ${allowed.join('|')}, got ${err.code} (${err.message})`);
  assert.ok(!/\n\s+at .*\.mjs:\d+/.test(String(err.message)), `${id} [${label}]: stack trace in error message`);
  return err;
}

const shape = (v) => v === null ? 'null' : Array.isArray(v) ? `[${v.length ? shape(v[0]) : ''}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().join(',')}}` : typeof v;

async function attempt(id, input) {
  try { return { out: (await call(id, input)).out }; } catch (err) { return { err }; }
}

// ---------------------------------------------------------------- oEmbed group
const OEMBED = [
  { id: 'youtube--video-metadata', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', provider: 'YouTube',
    dead: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', nonVideo: 'https://www.youtube.com/channel/UCBa659QWEk1AI4Tg--mrJ2A', needsAuthor: true },
  { id: 'tiktok--oembed', url: 'https://www.tiktok.com/@scout2015/video/6718335390845095173', provider: 'TikTok',
    dead: 'https://www.tiktok.com/@scout2015/video/1', nonVideo: 'https://www.tiktok.com/@scout2015', needsAuthor: false },
  { id: 'vimeo--oembed', url: 'https://vimeo.com/76979871', provider: 'Vimeo',
    dead: 'https://vimeo.com/999999999999', nonVideo: 'https://vimeo.com/about', needsAuthor: true },
];

for (const ep of OEMBED) {
  const { id, url } = ep;
  s.case(`${id}: happy path returns the real video, not the URL echoed back`, async () => {
    const out = await ok(id, { url }, 'happy');
    assert.notEqual(out.title, null, `${id}: title is null — the endpoint returned no video content`);
    isString(out.title, `${id}: title`);
    assert.ok(out.title.trim().length > 3, `${id}: title "${out.title}" is too short to be a real title`);
    assert.notEqual(out.title, url, `${id}: title is the query URL echoed back`);
    assert.ok(!/oembed|^https?:/i.test(out.title), `${id}: title looks like a URL/endpoint (${out.title})`);
    assert.ok(!out.title.includes('dQw4w9WgXcQ') && !out.title.includes('76979871'), `${id}: title is the video id`);
    if (ep.needsAuthor) {
      assert.notEqual(out.author, null, `${id}: author is null`);
      assert.ok(typeof out.author === 'string' && out.author.trim().length > 0, `${id}: author is not a non-empty string (${JSON.stringify(out.author)})`);
    }
    assert.equal(out.provider, ep.provider, `${id}: provider name`);
    assert.equal(out.url, url, `${id}: url must be the input URL`);
    assert.notEqual(out.thumbnail, null, `${id}: thumbnail is null`);
    assert.ok(/^https?:\/\//.test(out.thumbnail), `${id}: thumbnail is not a URL (${out.thumbnail})`);
  });
  s.case(`${id}: envelope has every documented key with the documented type`, async () => {
    const out = await ok(id, { url }, 'envelope');
    for (const k of ['url', 'title', 'author', 'author_url', 'thumbnail', 'width', 'height', 'provider']) assert.ok(k in out, `${id}: missing key "${k}" (got ${Object.keys(out).join(',')})`);
    for (const k of ['author_url', 'thumbnail']) {
      if (out[k] === null) continue;
      isString(out[k], `${id}: ${k}`);
      assert.ok(/^https?:\/\//.test(out[k]), `${id}: ${k} is not a URL (${out[k]})`);
    }
    // width/height are integers in the oEmbed spec; a string breaks typed clients.
    for (const k of ['width', 'height']) if (out[k] !== null) inRange(out[k], 16, 10_000, `${id}: ${k}`);
  });
  s.case(`${id}: missing required url / wrong type -> invalid_input`, async () => {
    await expectCode(() => invoke(id, {}), 'invalid_input', `${id}: no url`);
    for (const bad of [undefined, 123, 1.5, true, null, ['https://example.com/'], { url }]) {
      await expectCode(() => invoke(id, { url: bad }), 'invalid_input', `${id}: url=${JSON.stringify(bad)}`);
    }
  });
  s.case(`${id}: non-URL strings -> invalid_input (no network)`, async () => {
    const bad = ['', 'www.youtube.com/watch?v=1', 'not-a-url', '/videos/1',
      'ftp://example.com/x.mp4', 'file:///etc/passwd', 'javascript:alert(1)', 'data:text/html,<b>x'];
    for (const value of bad) {
      await expectCode(() => invoke(id, { url: value }), 'invalid_input', `${id}: url=${JSON.stringify(value)}`);
    }
  });
  s.case(`${id}: NASTY_INPUTS -> typed error or sane result, never a crash`, async () => {
    for (const { label, value } of NASTY_INPUTS) {
      let out;
      try {
        out = await ok(id, { url: value }, `nasty:${label}`);
      } catch (err) {
        if (/input=|undefined leaked|NaN leaked|HTML page/.test(String(err.message))) throw err;
        assert.ok(typeof err.code === 'string' && err.code, `${id} [nasty:${label}]: untyped crash (${err.message})`);
        assert.ok(!String(err.message).includes(value.slice(0, Math.min(20, value.length))) || value.length < 4,
          `${id} [nasty:${label}]: raw input echoed in the error message (${err.message})`);
        continue;
      }
      assert.notEqual(out.title, value, `${id} [nasty:${label}]: title is the input echoed back`);
    }
  });
  s.case(`${id}: deleted/unknown video -> typed ${UPSTREAM.join('/')}, never an all-null success`, async () => {
    await rejectsWith(id, { url: ep.dead }, UPSTREAM, 'deleted video');
  });
  s.case(`${id}: a well-formed but non-video URL is rejected as invalid_input`, async () => {
    await expectCode(() => invoke(id, { url: ep.nonVideo }), 'invalid_input', `${id}: non-video url ${ep.nonVideo}`);
  });
  s.case(`${id}: a padded URL is trimmed before use`, async () => {
    const value = `  ${url}  `;
    const { out, err } = await attempt(id, { url: value });
    if (err) return assert.ok(['invalid_input', ...UPSTREAM].includes(err.code), `${id}: padded url -> unexpected ${err.code} (${err.message})`);
    assert.equal(out.url, url, `${id}: padded url echoed back untrimmed (${JSON.stringify(out.url)})`);
  });
  s.case(`${id}: determinism -> same shape and types across two calls`, async () => {
    const a = await ok(id, { url }, 'det#1');
    const b = await ok(id, { url }, 'det#2');
    assert.equal(shape(a), shape(b), `${id}: shape changed between identical calls (${shape(a)} vs ${shape(b)})`);
    assert.equal(a.provider, b.provider, `${id}: provider drifted`);
  });
  s.case(`${id}: injection payload is not echoed raw and does not reach results`, async () => {
    const evil = `${url}"><script>alert(1)</script>&x='\n<iframe>`;
    const { out, err } = await attempt(id, { url: evil });
    if (err) {
      assert.ok(typeof err.code === 'string' && err.code, `${id}: untyped crash on injection input (${err.message})`);
      assert.ok(!err.message.includes('<script>') && !err.message.includes('"><'), `${id}: injection payload echoed raw in error (${err.message})`);
      return;
    }
    const json = JSON.stringify(out);
    assert.ok(!json.includes('<script>') && !json.includes('<iframe>'), `${id}: injection payload appeared in the payload (${json.slice(0, 160)})`);
    assert.ok(!json.includes('\n'), `${id}: raw newline from the input kept in the payload`);
  });
}

// ------------------------------------------------------- youtube--channel-uploads
const YT_CHANNEL = 'UCBa659QWEk1AI4Tg--mrJ2A';
s.case('youtube--channel-uploads: happy path returns real, ordered uploads', async () => {
  const out = await ok('youtube--channel-uploads', { channel_id: YT_CHANNEL }, 'happy');
  assert.equal(out.channel_id, YT_CHANNEL, 'channel_id echoed');
  isNumber(out.count, 'count');
  isArray(out.videos, 'videos');
  assert.ok(out.count >= 1 && out.count <= 20, `count ${out.count} not in [1,20]`);
  assert.equal(out.count, out.videos.length, `count ${out.count} !== videos.length ${out.videos.length}`);
  for (const v of out.videos) {
    for (const k of ['title', 'url', 'published', 'views']) assert.ok(k in v, `video is missing the documented key "${k}" (got ${Object.keys(v).join(',')})`);
    isString(v.title, 'video.title');
    assert.ok(v.title.trim().length > 0, 'video.title is empty');
    assert.notEqual(v.title, YT_CHANNEL, 'video.title is the channel id echoed back');
    assert.ok(!/<[a-z/]/i.test(v.title), `video.title still holds markup: ${v.title}`);
    isString(v.url, 'video.url');
    assert.ok(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(v.url), `video.url is not a watch URL: ${v.url}`);
    isString(v.published, 'video.published');
    assert.ok(!Number.isNaN(Date.parse(v.published)), `video.published is not a date: ${v.published}`);
    assert.ok(Date.parse(v.published) < Date.now() + 36 * 3600e3, `video.published is in the future: ${v.published}`);
    assert.ok(v.views === null || (Number.isInteger(v.views) && v.views >= 0), `video.views is not a count: ${v.views}`);
  }
  const ts = out.videos.map((v) => Date.parse(v.published));
  assert.deepEqual(ts, [...ts].sort((a, b) => b - a), 'videos are not newest-first');
});
s.case('youtube--channel-uploads: channel_id pattern is enforced (UC… only)', async () => {
  const table = [
    ['UC' + 'a'.repeat(20), true, 'min length (UC+20)'],
    ['UC' + 'a'.repeat(24), true, 'max length (UC+24)'],
    ['UC' + '_'.repeat(22), true, 'underscore is allowed'],
    ['UC' + 'a'.repeat(19), false, 'min-1 length (UC+19)'],
    ['UC' + 'a'.repeat(25), false, 'max+1 length (UC+25)'],
    ['AB' + 'a'.repeat(22), false, 'wrong prefix'],
    ['uc' + 'a'.repeat(22), false, 'lowercase prefix'],
    ['UC123', false, 'too short'],
    ['UC' + 'a'.repeat(22) + '!', false, 'illegal character'],
    [' UC' + 'a'.repeat(21), false, 'leading space'],
  ];
  for (const [value, good, label] of table) {
    const r = schema('youtube--channel-uploads', { channel_id: value });
    assert.equal(r.ok, good, `channel_id ${label} (${JSON.stringify(value)}) -> schema ${r.ok ? 'accepted' : 'rejected'}, expected ${good ? 'accepted' : 'rejected'}`);
    if (!good) await expectCode(() => invoke('youtube--channel-uploads', { channel_id: value }), 'invalid_input', label);
  }
});
s.case('youtube--channel-uploads: missing / wrong-typed channel_id -> invalid_input', async () => {
  await expectCode(() => invoke('youtube--channel-uploads', {}), 'invalid_input', 'missing channel_id');
  for (const bad of [12345, true, null, ['UCBa659QWEk1AI4Tg--mrJ2A'], { id: 1 }, '']) {
    await expectCode(() => invoke('youtube--channel-uploads', { channel_id: bad }), 'invalid_input', `channel_id=${JSON.stringify(bad)}`);
  }
});
s.case('youtube--channel-uploads: NASTY_INPUTS -> invalid_input, never a silent empty feed', async () => {
  for (const { label, value } of NASTY_INPUTS) {
    const { out, err } = await attempt('youtube--channel-uploads', { channel_id: value });
    assert.ok(!out, `[nasty:${label}] input=${JSON.stringify(value.slice(0, 40))}: accepted a non-UC channel id and returned ${JSON.stringify(out ?? null).slice(0, 120)}`);
    assert.equal(err.code, 'invalid_input', `[nasty:${label}]: expected invalid_input, got ${err.code} (${err.message})`);
  }
});
s.case('youtube--channel-uploads: unknown but well-formed channel -> typed not_found', async () => {
  await rejectsWith('youtube--channel-uploads', { channel_id: 'UC' + 'z'.repeat(22) }, UPSTREAM, 'unknown channel');
});
s.case('youtube--channel-uploads: determinism -> same shape, same newest video', async () => {
  const a = await ok('youtube--channel-uploads', { channel_id: YT_CHANNEL }, 'det#1');
  const b = await ok('youtube--channel-uploads', { channel_id: YT_CHANNEL }, 'det#2');
  assert.equal(shape(a), shape(b), `shape changed between calls (${shape(a)} vs ${shape(b)})`);
  assert.ok(Math.abs(a.count - b.count) <= 1, `count jumped ${a.count} -> ${b.count} seconds apart`);
  assert.equal(a.videos[0].url, b.videos[0].url, 'newest video changed between two immediate calls');
});
s.case('youtube--channel-uploads: injection in channel_id is rejected before it reaches the feed URL', async () => {
  await expectCode(() => invoke('youtube--channel-uploads', { channel_id: `UC${'a'.repeat(20)}"><script>alert(1)</script>` }), 'invalid_input', 'injection channel_id');
});

// ------------------------------------------------------------ dailymotion--videos
const DM = 'dailymotion--videos';
s.case(`${DM}: happy path returns real matching videos`, async () => {
  const out = await ok(DM, { search: 'cats', limit: 3 }, 'happy');
  assert.equal(out.count, 3, `count ${out.count} !== requested limit 3`);
  assert.equal(out.count, out.videos.length, 'count !== videos.length');
  const now = Date.now() / 1000;
  for (const v of out.videos) {
    for (const k of ['id', 'title', 'url', 'duration_s', 'views', 'created']) assert.ok(k in v, `video is missing key "${k}" (got ${Object.keys(v).join(',')})`);
    isString(v.id, 'video.id');
    isString(v.title, 'video.title');
    assert.ok(v.title.trim().length > 1, `video.title is empty (${v.title})`);
    assert.notEqual(v.title.toLowerCase().trim(), 'cats', 'video.title is the query echoed back');
    assert.ok(!/<[a-z/]/i.test(v.title), `video.title holds markup: ${v.title}`);
    isString(v.url, 'video.url');
    assert.ok(/^https:\/\/www\.dailymotion\.com\/video\/[\w]+$/.test(v.url), `video.url is not a video URL: ${v.url}`);
    inRange(v.duration_s, 0, 86_400, 'video.duration_s');
    assert.ok(Number.isInteger(v.views) && v.views >= 0, `video.views is not a count: ${v.views}`);
    inRange(v.created, 1_104_537_600, now + 86_400, 'video.created (unix seconds)');
  }
});
s.case(`${DM}: omitted search lists the front page with the default limit`, async () => {
  const out = await ok(DM, {}, 'front page');
  assert.equal(out.count, 10, `default limit should be 10, got ${out.count}`);
  assert.equal(out.count, out.videos.length, 'count !== videos.length');
});
s.case(`${DM}: limit boundaries and wrong types`, async () => {
  const table = [
    [{ search: 'cats', limit: 1 }, true, 'minimum'],
    [{ search: 'cats', limit: 20 }, true, 'maximum'],
    [{ search: 'cats', limit: 0 }, false, 'minimum-1'],
    [{ search: 'cats', limit: 21 }, false, 'maximum+1'],
    [{ search: 'cats', limit: -1 }, false, 'negative'],
    [{ search: 'cats', limit: 1.5 }, false, 'non-integer'],
    [{ search: 'cats', limit: '5' }, false, 'string for a number'],
    [{ search: 'cats', limit: 1e9 }, false, 'absurd'],
  ];
  for (const [input, good, label] of table) {
    const r = schema(DM, input);
    assert.equal(r.ok, good, `limit ${label} (${input.limit}) -> schema ${r.ok ? 'accepted' : 'rejected'}, expected ${good ? 'accepted' : 'rejected'}`);
    if (!good) { await expectCode(() => invoke(DM, input), 'invalid_input', `limit ${label}`); continue; }
    const out = await ok(DM, input, `limit ${label}`);
    assert.equal(out.count, input.limit, `limit ${label}: asked ${input.limit}, got ${out.count}`);
  }
});
s.case(`${DM}: wrong type / undeclared fields -> invalid_input`, async () => {
  await expectCode(() => invoke(DM, { search: 42 }), 'invalid_input', 'numeric search');
  await expectCode(() => invoke(DM, { search: null }), 'invalid_input', 'null search');
  await expectCode(() => invoke(DM, { search: ['cats'] }), 'invalid_input', 'array search');
  await expectCode(() => invoke(DM, { search: 'cats', limit: 2, fields: 'x' }), 'invalid_input', 'undeclared field');
});
s.case(`${DM}: NASTY_INPUTS in search -> typed error or sane results, never echoed as a title`, async () => {
  for (const { label, value } of NASTY_INPUTS) {
    let out;
    try {
      out = await ok(DM, { search: value, limit: 2 }, `nasty:${label}`);
    } catch (err) {
      if (/input=|undefined leaked|NaN leaked|HTML page|exceeds/.test(String(err.message))) throw err;
      assert.ok(typeof err.code === 'string' && err.code, `[nasty:${label}]: untyped crash (${err.message})`);
      continue;
    }
    isArray(out.videos, `[nasty:${label}] videos`);
    assert.equal(out.count, out.videos.length, `[nasty:${label}] count !== videos.length`);
    for (const v of out.videos) {
      assert.notEqual(String(v.title).trim(), value.trim(), `[nasty:${label}] title is the search echoed back`);
      assert.notEqual(String(v.title), 'null', `[nasty:${label}] title is the literal string "null"`);
    }
  }
}, { timeoutMs: 120_000 });
s.case(`${DM}: a no-match query yields well-formed rows or a clean empty list`, async () => {
  // Dailymotion's search is fuzzy: it may return rows for nonsense. Either way
  // the rows must be real videos, never the query echoed as a title.
  const q = 'zzzzqqqqxxxx-no-such-video-987654321';
  const out = await ok(DM, { search: q, limit: 5 }, 'no hits');
  isArray(out.videos, 'videos');
  assert.equal(out.count, out.videos.length, 'count !== videos.length');
  assert.ok(out.count <= 5, `count ${out.count} exceeds the requested limit 5`);
  for (const v of out.videos) {
    isString(v.id, 'video.id');
    assert.notEqual(v.title, q, 'title is the query echoed back');
    assert.ok(/^https:\/\/www\.dailymotion\.com\/video\//.test(v.url), `video.url is not a video URL: ${v.url}`);
  }
});
s.case(`${DM}: determinism -> same shape and same first hit`, async () => {
  const a = await ok(DM, { search: 'cats', limit: 5 }, 'det#1');
  const b = await ok(DM, { search: 'cats', limit: 5 }, 'det#2');
  assert.equal(shape(a), shape(b), `shape changed between calls (${shape(a)} vs ${shape(b)})`);
  assert.equal(a.count, b.count, `count drifted ${a.count} -> ${b.count}`);
  assert.equal(a.videos[0].id, b.videos[0].id, 'first hit changed between two immediate calls');
});
s.case(`${DM}: injection in search stays encoded`, async () => {
  const evil = `cats"><script>alert(1)</script>'\n&limit=99`;
  const { out, err } = await attempt(DM, { search: evil, limit: 1 });
  if (err) {
    assert.ok(typeof err.code === 'string' && err.code, `untyped crash on injection (${err.message})`);
    assert.ok(!err.message.includes('<script>'), `injection echoed raw in error (${err.message})`);
    return;
  }
  const json = JSON.stringify(out);
  assert.ok(!json.includes('<script>') && !json.includes('&limit=99'), `injection payload reached the result (${json.slice(0, 160)})`);
  assert.ok(out.count <= 1, `limit was overridden by the injection: count ${out.count}`);
});

await s.run();
