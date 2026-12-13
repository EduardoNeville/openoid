// Audit: AI/compute — pollinations--image, openrouter-models--list, compute--hash, compute--uuid.
// Run: node test/audit/ai.test.mjs
import { createHash } from 'node:crypto';
import {
  suite, runHandler, expectCode, live, assert, endpoint,
  isNumber, isString, isArray, inRange, NASTY_INPUTS,
} from './harness.mjs';
import { validateInput } from '../../src/core.mjs';
import { ENDPOINTS } from '../../src/catalog.mjs';
import { HANDLERS, ToolError } from '../../src/tools.mjs';

const s = suite('ai');
const NATIVE = new Map(ENDPOINTS.filter((e) => ['compute--hash', 'compute--uuid'].includes(e.id)).map((e) => [e.id, e]));
assert.equal(NATIVE.size, 2, 'compute--hash / compute--uuid missing from src/catalog.mjs');
const schemaOf = (id) => (NATIVE.get(id)?.input ?? endpoint(id).input);
const RATE = /429|too many requests|rate.?limit|throttl/i;

// Route-level call: validate with the endpoint's own schema, then run the handler
// (mirrors core.mjs runEndpoint; harness.runHandler bypasses validation).
async function invoke(id, input = {}) {
  const native = NATIVE.get(id);
  const v = validateInput(schemaOf(id), input);
  if (!v.ok) throw new ToolError('invalid_input', 'input does not match the endpoint schema', { issues: v.issues });
  if (!native) return runHandler(id, v.value);
  const started = Date.now();
  return { out: await HANDLERS[native.handler](v.value), ms: Date.now() - started };
}
const reject = (id, input, label) => expectCode(() => invoke(id, input), 'invalid_input', `${id} ${label}`);
const accepts = (id, input, label) => assert.ok(validateInput(schemaOf(id), input).ok, `${id} ${label}: wrongly rejected`);
async function liveOut(id, input) {
  try { return await live(() => invoke(id, input)); }
  catch (err) { if (RATE.test(`${err.code} ${err.message}`)) return { skip: `rate limited via ${id}` }; throw err; }
}
const MS = new Map(); const SLOW = [];
const note = (id, ms) => { MS.set(id, Math.max(MS.get(id) || 0, ms)); if (ms > 5000) SLOW.push(`${id} ${ms}ms`); };
const assertPayload = (out, label) => { const b = Buffer.byteLength(JSON.stringify(out) ?? ''); assert.ok(b <= 64 * 1024, `${label}: payload ${b}B exceeds 64KB`); };
function assertClean(v, label, path = 'out') {
  if (v === undefined) assert.fail(`${label}: ${path} is undefined`);
  if (typeof v === 'number') assert.ok(Number.isFinite(v), `${label}: ${path} is ${v}`);
  if (Array.isArray(v)) v.forEach((x, i) => assertClean(x, label, `${path}[${i}]`));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) assertClean(x, label, `${path}.${k}`);
}
const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// ------------------------------------------------------- pollinations--image
s.case('pollinations--image happy: real image bytes, sane envelope', async () => {
  const r = await liveOut('pollinations--image', { prompt: 'a red cube on a white table', width: 128, height: 128 });
  if (r.skip) return r;
  const { out, ms } = r;
  note('pollinations--image', ms);
  assertClean(out, 'pollinations image');
  assertPayload(out, 'pollinations image');
  isString(out.prompt, 'prompt');
  assert.ok(out.prompt.includes('red cube'), `prompt not the requested text: ${JSON.stringify(out.prompt)}`);
  isString(out.url, 'url');
  const u = new URL(out.url);
  assert.equal(u.hostname, 'image.pollinations.ai');
  assert.equal(u.searchParams.get('width'), '128');
  isString(out.image?.content_type, 'image.content_type');
  assert.match(out.image.content_type, /^image\//, `content_type ${out.image.content_type} is not an image`);
  isNumber(out.image.bytes, 'image.bytes');
  assert.ok(out.image.bytes > 1000, `expected >1000 image bytes, got ${out.image.bytes}`);
  inRange(out.image.elapsed_ms, 0, 120_000, 'image.elapsed_ms');
  assert.equal(out.image.width, 128, 'image.width');
  assert.equal(out.image.height, 128, 'image.height');
  isString(out.note, 'note');
}, { timeoutMs: 90_000 });

s.case('pollinations--image: blank / non-ASCII prompts are not silently emptied', async () => {
  const bad = [];
  for (const prompt of ['', '   ', 'مرحبا بالعالم', '🔥🧪 test', '日本語 café naïve']) {
    const label = JSON.stringify(prompt).slice(0, 32);
    let out;
    try {
      const r = await liveOut('pollinations--image', { prompt, width: 128, height: 128 });
      if (r.skip) return r;
      out = r.out;
    } catch (err) {
      if (RATE.test(`${err.code} ${err.message}`)) return { skip: 'rate limited' };
      if (err.code !== 'invalid_input') bad.push(`${label}: expected invalid_input, got ${err.code} (${err.message})`);
      continue;
    }
    if (!out.prompt.trim()) bad.push(`${label}: served an image (${out.image?.bytes}B) with an empty prompt echo — a generic image is returned as if it matched the prompt`);
    else if (/[^\x00-\x7F]/.test(prompt) && !/[^\x00-\x7F]/.test(out.prompt)) bad.push(`${label}: prompt mangled to ${JSON.stringify(out.prompt)}; non-ASCII stripped`);
  }
  assert.equal(bad.length, 0, bad.join(' | '));
}, { timeoutMs: 120_000 });

s.case('pollinations--image: schema rejects an empty prompt', () => {
  const v = validateInput(schemaOf('pollinations--image'), { prompt: '' });
  assert.equal(v.ok, false, 'empty prompt validates; handler fetches https://image.pollinations.ai/prompt/ and returns a generic image');
}, { network: false });

s.case('pollinations--image: missing prompt is invalid_input', async () => {
  await reject('pollinations--image', {}, 'missing prompt');
}, { network: false });

s.case('pollinations--image: wrong types and extra fields are invalid_input', async () => {
  for (const [input, label] of [
    [{ prompt: 123 }, 'prompt number'], [{ prompt: { a: 1 } }, 'prompt object'],
    [{ prompt: 'ok', width: '512' }, 'width string'], [{ prompt: 'ok', height: '512' }, 'height string'],
    [{ prompt: 'ok', width: null }, 'width null'], [{ prompt: 'ok', model: 42 }, 'model number'],
    [{ prompt: 'ok', extra: 1 }, 'undocumented field'],
  ]) await reject('pollinations--image', input, label);
}, { network: false });

s.case('pollinations--image: width/height boundaries 127/128/1024/1025', () => {
  for (const [field, v] of [['width', 127], ['width', 1025], ['height', 127], ['height', 1025]]) {
    assert.equal(validateInput(schemaOf('pollinations--image'), { prompt: 'x', [field]: v }).ok, false, `${field}=${v} accepted (allowed 128..1024)`);
  }
  for (const [field, v] of [['width', 128], ['width', 1024], ['height', 128], ['height', 1024]]) accepts('pollinations--image', { prompt: 'x', [field]: v }, `${field}=${v}`);
}, { network: false });

s.case('pollinations--image: quotes/newlines/angles cannot inject URL or error', async () => {
  const bad = [];
  for (const [input, label] of [
    [{ prompt: 'a "quoted"\n<cat>', width: 128, height: 128, model: 'flux' }, 'prompt'],
    [{ prompt: 'cat', width: 128, height: 128, model: 'flux"&width=9999<svg>' }, 'model'],
  ]) {
    try {
      const r = await liveOut('pollinations--image', input);
      if (r.skip) return r;
      for (const ch of ["'", '"', '<', '>', '\n']) if (r.out.url.includes(ch)) bad.push(`${label}: raw ${JSON.stringify(ch)} in URL ${r.out.url}`);
      const u = new URL(r.out.url);
      if (u.searchParams.get('width') !== '128') bad.push(`${label}: width became ${u.searchParams.get('width')} (injected)`);
      if (r.out.image.width !== 128) bad.push(`${label}: image.width ${r.out.image.width}`);
    } catch (err) {
      if (RATE.test(`${err.code} ${err.message}`)) return { skip: 'rate limited' };
      if (!['upstream_invalid', 'fetch_failure'].includes(err.code)) bad.push(`${label}: unexpected ${err.code}: ${err.message}`);
      for (const ch of ['"', '<', '>', '\n']) if (String(err.message).includes(ch)) bad.push(`${label}: raw ${JSON.stringify(ch)} echoed in error: ${err.message}`);
    }
  }
  assert.equal(bad.length, 0, bad.join(' | '));
}, { timeoutMs: 90_000 });

s.case('pollinations--image: 5000-char prompt does not crash', async () => {
  try {
    const r = await liveOut('pollinations--image', { prompt: 'a'.repeat(5000), width: 128, height: 128 });
    if (r.skip) return r;
    assertClean(r.out, 'long prompt image');
    assertPayload(r.out, 'long prompt image');
    assert.ok(r.out.image.bytes > 1000, `bytes ${r.out.image.bytes}`);
    assert.equal(r.out.prompt.length, 5000, 'prompt truncated');
  } catch (err) {
    assert.ok(['invalid_input', 'upstream_invalid', 'fetch_failure'].includes(err.code), `unexpected ${err.code}: ${err.message}`);
    assert.ok(!/(^|\n)\s+at |<html/i.test(err.message), `error leaks stack/HTML: ${err.message.slice(0, 120)}`);
  }
}, { timeoutMs: 90_000 });

s.case('pollinations--image: same input twice gives the same URL and shape', async () => {
  const a = await liveOut('pollinations--image', { prompt: 'audit determinism cube', width: 128, height: 128 });
  if (a.skip) return a;
  const b = await liveOut('pollinations--image', { prompt: 'audit determinism cube', width: 128, height: 128 });
  if (b.skip) return b;
  assert.equal(a.out.url, b.out.url, 'same prompt produced different URLs');
  assert.equal(a.out.image.content_type, b.out.image.content_type);
  assert.deepEqual(Object.keys(a.out).sort(), Object.keys(b.out).sort());
  assert.deepEqual(Object.keys(a.out.image).sort(), Object.keys(b.out.image).sort());
}, { timeoutMs: 120_000 });

// --------------------------------------------------- openrouter-models--list
s.case('openrouter-models--list happy: clean free catalogue, default limit 20', async () => {
  const r = await liveOut('openrouter-models--list', {});
  if (r.skip) return r;
  const { out, ms } = r;
  note('openrouter-models--list', ms);
  assertClean(out, 'openrouter');
  assertPayload(out, 'openrouter');
  isNumber(out.total_models, 'total_models');
  isNumber(out.free_models, 'free_models');
  assert.ok(out.total_models >= 1 && out.free_models >= 1, `total=${out.total_models} free=${out.free_models}`);
  assert.ok(out.free_models <= out.total_models, 'free_models exceeds total_models');
  isArray(out.models, 'models');
  assert.equal(out.models.length, Math.min(20, out.free_models), 'default limit is 20 free models');
  for (const m of out.models) {
    isString(m.id, 'model.id');
    isString(m.name, `model.name of ${m.id}`);
    assert.ok(Number.isInteger(m.context_length) && m.context_length > 0, `context_length of ${m.id}: ${m.context_length}`);
    assert.ok(m.modality === null || typeof m.modality === 'string', `modality of ${m.id}: ${typeof m.modality}`);
    assert.ok(m.pricing && 'prompt' in m.pricing && 'completion' in m.pricing, `pricing missing for ${m.id}`);
    assert.equal(Number(m.pricing.prompt), 0, `${m.id} prompt price ${m.pricing.prompt} but free_only=true`);
    assert.equal(Number(m.pricing.completion), 0, `${m.id} completion price ${m.pricing.completion} but free_only=true`);
  }
}, { timeoutMs: 45_000 });

s.case('openrouter-models--list: free_only=true with limit 50 returns only free models', async () => {
  const r = await liveOut('openrouter-models--list', { free_only: true, limit: 50 });
  if (r.skip) return r;
  note('openrouter-models--list', r.ms);
  assertPayload(r.out, 'openrouter free50');
  assertClean(r.out, 'openrouter free50');
  assert.equal(r.out.models.length, r.out.free_models, `expected ${r.out.free_models} free rows under limit 50, got ${r.out.models.length}`);
  const paid = r.out.models.filter((m) => Number(m.pricing?.prompt) !== 0 || Number(m.pricing?.completion) !== 0);
  assert.equal(paid.length, 0, `paid model leaked into free_only: ${paid[0]?.id} prompt=${paid[0]?.pricing?.prompt}`);
}, { timeoutMs: 45_000 });

s.case('openrouter-models--list: free_only=false honours limit 50 and shape', async () => {
  const r = await liveOut('openrouter-models--list', { free_only: false, limit: 50 });
  if (r.skip) return r;
  note('openrouter-models--list', r.ms);
  assertPayload(r.out, 'openrouter all50');
  assertClean(r.out, 'openrouter all50');
  assert.equal(r.out.models.length, Math.min(50, r.out.total_models), `expected ${Math.min(50, r.out.total_models)} rows, got ${r.out.models.length}`);
  const ids = r.out.models.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate model ids in one page');
  for (const m of r.out.models) {
    isString(m.id, 'model.id');
    isString(m.name, `model.name of ${m.id}`);
    assert.ok(m.pricing && 'prompt' in m.pricing && 'completion' in m.pricing, `pricing missing for ${m.id}`);
  }
}, { timeoutMs: 45_000 });

s.case('openrouter-models--list: pricing values are finite numbers', async () => {
  const r = await liveOut('openrouter-models--list', { free_only: false, limit: 50 });
  if (r.skip) return r;
  const bad = r.out.models.filter((m) => typeof m.pricing?.prompt !== 'number' || !Number.isFinite(m.pricing.prompt)
    || typeof m.pricing?.completion !== 'number' || !Number.isFinite(m.pricing.completion));
  assert.equal(bad.length, 0, `${bad.length}/${r.out.models.length} models expose string prices, e.g. ${bad[0]?.id}: prompt=${JSON.stringify(bad[0]?.pricing?.prompt)} (expected number)`);
}, { timeoutMs: 45_000 });

s.case('openrouter-models--list: limit=1 returns exactly one model', async () => {
  const r = await liveOut('openrouter-models--list', { limit: 1 });
  if (r.skip) return r;
  assert.equal(r.out.models.length, 1, `limit=1 returned ${r.out.models.length} rows`);
  assertClean(r.out, 'openrouter limit1');
}, { timeoutMs: 45_000 });

s.case('openrouter-models--list: limit boundaries, bad types, extra fields', async () => {
  for (const input of [{ limit: 0 }, { limit: 51 }, { limit: -1 }, { limit: 1.5 }, { free_only: 'true' }, { limit: '20' }, { free_only: true, foo: 1 }]) {
    await reject('openrouter-models--list', input, JSON.stringify(input));
  }
  for (const input of [{ limit: 1 }, { limit: 50 }, { free_only: false }]) accepts('openrouter-models--list', input, JSON.stringify(input));
}, { network: false });

s.case('openrouter-models--list: repeat call keeps shape and types', async () => {
  const a = await liveOut('openrouter-models--list', { free_only: true, limit: 1 });
  if (a.skip) return a;
  const b = await liveOut('openrouter-models--list', { free_only: true, limit: 1 });
  if (b.skip) return b;
  assert.deepEqual(Object.keys(a.out).sort(), Object.keys(b.out).sort());
  assert.equal(typeof a.out.total_models, typeof b.out.total_models);
  assert.equal(typeof a.out.free_models, typeof b.out.free_models);
  assert.deepEqual(Object.keys(a.out.models[0] || {}).sort(), Object.keys(b.out.models[0] || {}).sort());
}, { timeoutMs: 45_000 });

// ------------------------------------------------------------ compute--hash
s.case('compute--hash happy: known preimages digest correctly', async () => {
  const { out, ms } = await invoke('compute--hash', { text: 'hello' });
  note('compute--hash', ms);
  assert.deepEqual(Object.keys(out).sort(), ['algorithm', 'digest', 'input_chars']);
  assertClean(out, 'hash');
  assertPayload(out, 'hash');
  assert.equal(out.algorithm, 'sha256');
  assert.equal(out.input_chars, 5);
  assert.equal(out.digest, '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824', 'sha256("hello") vector');
  for (const [algorithm, preimage, expected] of [['sha1', 'abc', 'a9993e364706816aba3e25717850c26c9cd0d89d'], ['md5', 'abc', '900150983cd24fb0d6963f7d28e17f72']]) {
    const r = await invoke('compute--hash', { text: preimage, algorithm });
    assert.equal(r.out.digest, expected, `${algorithm}(${preimage}) vector`);
    assert.equal(r.out.algorithm, algorithm);
  }
  const sha512 = await invoke('compute--hash', { text: 'abc', algorithm: 'sha512' });
  assert.match(sha512.out.digest, /^[0-9a-f]{128}$/, 'sha512 is 128 hex chars');
  assert.equal(sha512.out.digest, createHash('sha512').update('abc').digest('hex'));
}, { network: false, timeoutMs: 10_000 });

s.case('compute--hash: missing text is invalid_input', async () => {
  await reject('compute--hash', {}, 'missing text');
}, { network: false });

s.case('compute--hash: wrong types, enum misses, extra field are invalid_input', async () => {
  for (const [input, label] of [
    [{ text: 123 }, 'text number'], [{ text: null }, 'text null'],
    [{ text: 'x', algorithm: 5 }, 'algorithm number'], [{ text: 'x', algorithm: 'sha3' }, 'algorithm outside enum'],
    [{ text: 'x', algorithm: 'SHA256' }, 'algorithm not in enum (case-sensitive)'], [{ text: 'x', extra: 1 }, 'undocumented field'],
  ]) await reject('compute--hash', input, label);
}, { network: false });

s.case('compute--hash: empty and NASTY texts hash exactly and deterministically', async () => {
  const empty = await invoke('compute--hash', { text: '' });
  assert.equal(empty.out.digest, 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'sha256("") vector');
  assert.equal(empty.out.input_chars, 0);
  const bad = [];
  for (const { label, value } of NASTY_INPUTS) {
    const a = await invoke('compute--hash', { text: value });
    assertClean(a.out, `hash ${label}`);
    assertPayload(a.out, `hash ${label}`);
    const expected = createHash('sha256').update(value).digest('hex');
    if (a.out.digest !== expected) bad.push(`${label}: digest ${a.out.digest} != ${expected}`);
    if (a.out.input_chars !== value.length) bad.push(`${label}: input_chars ${a.out.input_chars} != ${value.length}`);
    const b = await invoke('compute--hash', { text: value });
    if (b.out.digest !== a.out.digest) bad.push(`${label}: non-deterministic across calls`);
  }
  assert.equal(bad.length, 0, bad.join(' | '));
}, { network: false, timeoutMs: 20_000 });

// ------------------------------------------------------------ compute--uuid
s.case('compute--uuid happy: one v4 uuid by default', async () => {
  const { out, ms } = await invoke('compute--uuid', {});
  note('compute--uuid', ms);
  assert.deepEqual(Object.keys(out).sort(), ['count', 'uuids']);
  assertClean(out, 'uuid');
  assertPayload(out, 'uuid');
  assert.equal(out.count, 1);
  isArray(out.uuids, 'uuids');
  assert.equal(out.uuids.length, 1);
  isString(out.uuids[0], 'uuids[0]');
  assert.match(out.uuids[0], V4, `not a v4 uuid: ${out.uuids[0]}`);
}, { network: false, timeoutMs: 10_000 });

s.case('compute--uuid: count=100 returns 100 unique v4 uuids', async () => {
  const { out, ms } = await invoke('compute--uuid', { count: 100 });
  note('compute--uuid', ms);
  assert.equal(out.count, 100);
  assert.equal(out.uuids.length, 100);
  for (const id of out.uuids) assert.match(id, V4, `not a v4 uuid: ${id}`);
  assert.equal(new Set(out.uuids).size, 100, 'duplicate uuid generated');
  assertPayload(out, 'uuid 100');
}, { network: false, timeoutMs: 10_000 });

s.case('compute--uuid: count boundaries and bad types', async () => {
  for (const n of [1, 100]) {
    const r = await invoke('compute--uuid', { count: n });
    assert.equal(r.out.count, n, `count=${n} echoed ${r.out.count}`);
    assert.equal(r.out.uuids.length, n, `count=${n} returned ${r.out.uuids.length} uuids`);
  }
  for (const input of [{ count: 0 }, { count: 101 }, { count: -1 }, { count: 1.5 }, { count: '5' }, { count: null }, { foo: 1 }]) {
    await reject('compute--uuid', input, JSON.stringify(input));
  }
}, { network: false, timeoutMs: 10_000 });

s.case('compute--uuid: calls are independent and never repeat', async () => {
  const a = await invoke('compute--uuid', { count: 50 });
  const b = await invoke('compute--uuid', { count: 50 });
  assert.equal(a.out.uuids.length, 50);
  assert.equal(b.out.uuids.length, 50);
  const overlap = a.out.uuids.filter((id) => b.out.uuids.includes(id));
  assert.equal(overlap.length, 0, `uuid repeated across calls: ${overlap[0]}`);
  assert.equal(new Set([...a.out.uuids, ...b.out.uuids]).size, 100, 'duplicate uuid across calls');
  for (const id of b.out.uuids) assert.match(id, V4, `not a v4 uuid: ${id}`);
}, { network: false, timeoutMs: 10_000 });

const summary = await s.run();
if (MS.size) console.log(`\n[ai] max handler ms: ${[...MS].map(([k, v]) => `${k}=${v}`).join(', ')}`);
if (SLOW.length) console.log(`[ai] flagged >5s: ${SLOW.join(', ')}`);
console.log(`[ai] ${summary.pass} pass, ${summary.fail} fail, ${summary.skip} skip`);
