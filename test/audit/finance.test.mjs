// Audit suite: credential-free crypto/finance endpoints.
//   node test/audit/finance.test.mjs
// Validation goes through src/core.mjs validateInput, the gate core.run() uses,
// so schema rejections are asserted as 'invalid_input'.
import { suite, runHandler, expectCode, assert, endpoint, isNumber, isString, isArray, NASTY_INPUTS } from './harness.mjs';
import { validateInput } from '../../src/core.mjs';

const s = suite('finance');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MAX_MS = 5000, MAX_BYTES = 64 * 1024;
const NET = { timeoutMs: 90_000 }, RATE = /429|rate limit|too many requests/i;
const DOWN = new Set(['upstream_invalid', 'fetch_failure', 'timeout', 'upstream_error', 'abort']);
const CRASH = /node:internal|\/home\/|at [A-Z]\w*\s+\(|<html|<!doctype|unexpected token '<'/i;
// ---------------------------------------------------------------- helpers
const shape = (v) => {
  if (v === null) return 'null';
  if (Array.isArray(v)) return `array(${v.length ? shape(v[0]) : 'empty'})`;
  if (typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${k}:${shape(v[k])}`).join(',')}}`;
  return typeof v;
};

function assertSane(v, label, path = '$') {
  if (v === undefined) assert.fail(`${label}: ${path} is undefined`);
  if (typeof v === 'number') assert.ok(Number.isFinite(v), `${label}: ${path} is not finite (${v})`);
  if (typeof v === 'string') {
    assert.ok(!/<script|<!doctype|<html/i.test(v), `${label}: ${path} carries markup: ${v.slice(0, 80)}`);
    assert.ok(v.length < 20_000, `${label}: ${path} is ${v.length} chars long`);
  }
  if (Array.isArray(v)) v.forEach((x, i) => assertSane(x, label, `${path}[${i}]`));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) assertSane(x, label, `${path}.${k}`);
}

function assertEnvelope(out, label, keys = []) {
  assert.ok(out && typeof out === 'object' && !Array.isArray(out), `${label}: expected an object payload, got ${Array.isArray(out) ? 'array' : typeof out}`);
  const raw = JSON.stringify(out);
  assert.ok(!CRASH.test(raw), `${label}: payload looks like an upstream HTML/stack-trace artefact: ${raw.slice(0, 120)}`);
  assert.ok(!/"(api[_-]?key|secret[_-]?key|access[_-]?token|authorization)"\s*:/i.test(raw), `${label}: secret-shaped field in payload`);
  assertSane(out, label);
  for (const k of keys) {
    assert.ok(k in out, `${label}: envelope key "${k}" missing (got: ${Object.keys(out).join(',') || 'none'})`);
    assert.notEqual(out[k], undefined, `${label}: envelope key "${k}" is undefined — an error body was parsed as success`);
  }
}

/** Run one handler, enforcing the 5 s latency and 64 KB payload caps. */
async function call(id, input) {
  const { out, ms } = await runHandler(id, input);
  const label = `${id} ${JSON.stringify(input)}`;
  const bytes = Buffer.byteLength(JSON.stringify(out ?? null));
  assert.ok(ms < MAX_MS, `${label}: took ${ms}ms (> ${MAX_MS}ms cap)`);
  assert.ok(bytes < MAX_BYTES, `${label}: payload ${bytes}B (> 64KB cap)`);
  return { out, ms, bytes, rateLimited: RATE.test(JSON.stringify(out ?? '')) };
}

/** Same, but backs off and retries when the upstream answers 429-ish. */
async function callRetry(id, input) {
  const backoff = id.startsWith('coingecko') ? [3000, 10000, 20000, 25000] : [1500, 3000];
  let r = await call(id, input);
  for (let i = 0; r.rateLimited && i < backoff.length; i++) {
    await sleep(backoff[i]);
    r = await call(id, input);
  }
  return r;
}

/** callRetry, but an upstream outage becomes a skip instead of a failure. */
async function guarded(id, input) {
  try { return await callRetry(id, input); } catch (err) {
    if (!DOWN.has(err?.code)) throw err;
    return { skip: `upstream unavailable for ${id} (${err.code}: ${String(err.message).slice(0, 70)})` };
  }
}

/** core.run()'s validation half: a schema failure must surface as invalid_input. */
async function runValidated(id, input, retry = true) {
  const v = validateInput(endpoint(id).input_schema || endpoint(id).input, input);
  if (v.ok) return retry ? callRetry(id, v.value) : call(id, v.value);
  const err = new Error(`input does not match the endpoint schema: ${v.issues.map((i) => `${i.path || '$'} ${i.message}`).join('; ')}`);
  err.code = 'invalid_input';
  throw err;
}

const invalidCase = (label, id, input) =>
  s.case(`${id}: ${label} → invalid_input`, () => expectCode(() => runValidated(id, input), 'invalid_input', `${id} ${label} ${JSON.stringify(input)}`), { network: false });

function typedError(err, label) {
  assert.ok(typeof err?.code === 'string' && err.code.length > 0, `${label}: expected a typed ToolError code, got ${err?.name || 'Error'} — ${String(err?.message).slice(0, 160)}`);
  const msg = String(err.message);
  assert.ok(!CRASH.test(msg), `${label}: error message leaks HTML/stack trace: ${msg.slice(0, 160)}`);
  assert.ok(msg.length < 300, `${label}: error message is ${msg.length} chars — input echoed unbounded`);
}

const failedWith = (p, label) => p.then((r) => r.out).catch((e) => e).then((res) => { assert.ok(res instanceof Error, `${label}: expected a typed error, got success ${JSON.stringify(res)}`); typedError(res, label); return res; });
// ---------------------------------------------------- coingecko--ping
s.case('coingecko--ping: happy path returns the V3 health string', async () => {
  const r = await guarded('coingecko--ping', {});
  if (r.skip || r.rateLimited) return { skip: r.skip || 'upstream 429 (CoinGecko demo tier)' };
  const label = 'coingecko--ping {}';
  assertEnvelope(r.out, label, ['gecko_says']);
  isString(r.out.gecko_says, `${label} gecko_says`);
  assert.ok(r.out.gecko_says.trim().length > 0, `${label}: health message is blank`);
  assert.ok(/v3|moon/i.test(r.out.gecko_says), `${label}: unexpected health text ${JSON.stringify(r.out.gecko_says)}`);
  assert.deepEqual(Object.keys(r.out), ['gecko_says'], `${label}: unexpected extra envelope keys`);
}, NET);
invalidCase('undeclared property', 'coingecko--ping', { foo: 1 });
// ---------------------------------------------------- coingecko--simple-price
s.case('coingecko--simple-price: bitcoin/usd is a positive, plausible number', async () => {
  const r = await guarded('coingecko--simple-price', { ids: 'bitcoin', vs_currencies: 'usd' });
  if (r.skip || r.rateLimited) return { skip: r.skip || 'upstream 429 (CoinGecko demo tier)' };
  const label = 'coingecko--simple-price ids=bitcoin vs=usd';
  assertEnvelope(r.out, label, ['bitcoin']);
  isNumber(r.out.bitcoin?.usd, `${label} bitcoin.usd`);
  assert.ok(r.out.bitcoin.usd > 1000 && r.out.bitcoin.usd < 1_000_000, `${label}: bitcoin.usd=${r.out.bitcoin.usd} outside [1000, 1e6]`);
}, NET);

s.case('coingecko--simple-price: multiple ids and currencies stay keyed correctly', async () => {
  const r = await guarded('coingecko--simple-price', { ids: 'bitcoin,ethereum', vs_currencies: 'usd,eur' });
  if (r.skip || r.rateLimited) return { skip: r.skip || 'upstream 429 (CoinGecko demo tier)' };
  const label = 'coingecko--simple-price ids=bitcoin,ethereum vs=usd,eur';
  assertEnvelope(r.out, label, ['bitcoin', 'ethereum']);
  for (const [coin, floor] of [['bitcoin', 1000], ['ethereum', 10]]) {
    for (const cur of ['usd', 'eur']) {
      isNumber(r.out[coin]?.[cur], `${label} ${coin}.${cur}`);
      assert.ok(r.out[coin][cur] > floor, `${label}: ${coin}.${cur}=${r.out[coin][cur]} implausibly low (expected > ${floor})`);
    }
  }
  assert.ok(r.out.ethereum.usd < r.out.bitcoin.usd, `${label}: ethereum (${r.out.ethereum.usd}) >= bitcoin (${r.out.bitcoin.usd})`);
  assert.ok(r.out.bitcoin.eur < r.out.bitcoin.usd * 1.5, `${label}: EUR ${r.out.bitcoin.eur} inconsistent with USD ${r.out.bitcoin.usd}`);
}, NET);

s.case('coingecko--simple-price: unknown id yields a typed error, not {}', async () => {
  const input = { ids: 'not-a-real-coin-xyz', vs_currencies: 'usd' };
  const r = await guarded('coingecko--simple-price', input);
  if (r.skip || r.rateLimited) return { skip: r.skip || 'upstream 429 (CoinGecko demo tier)' };
  assert.fail(`coingecko--simple-price ${JSON.stringify(input)}: expected code not_found, got success ${JSON.stringify(r.out)}`);
}, NET);
invalidCase('missing required ids', 'coingecko--simple-price', {});
invalidCase('ids as number', 'coingecko--simple-price', { ids: 42 });
invalidCase('vs_currencies as number', 'coingecko--simple-price', { ids: 'bitcoin', vs_currencies: 1 });
// ---------------------------------------------------- binance--ticker-price
s.case('binance--ticker-price: happy path price is a positive number for the requested pair', async () => {
  const r = await guarded('binance--ticker-price', { symbol: 'BTCUSDT' });
  if (r.skip) return { skip: r.skip };
  const label = 'binance--ticker-price symbol=BTCUSDT';
  assertEnvelope(r.out, label, ['symbol', 'price']);
  assert.equal(r.out.symbol, 'BTCUSDT', `${label}: symbol echoed as ${JSON.stringify(r.out.symbol)}`);
  const price = Number(r.out.price);
  assert.ok(Number.isFinite(price) && price > 100 && price < 10_000_000, `${label}: price ${JSON.stringify(r.out.price)} outside a plausible BTC band`);
  isNumber(r.out.price, `${label} price`); // upstream sends a string; the contract is a number
}, NET);

s.case('binance--ticker-price: default symbol applies', async () => {
  const r = await guarded('binance--ticker-price', {});
  if (r.skip) return { skip: r.skip };
  assert.equal(r.out.symbol, 'BTCUSDT', `binance--ticker-price {}: default symbol not applied (got ${JSON.stringify(r.out.symbol)})`);
}, NET);

s.case('binance--ticker-price: bogus symbol yields a typed not_found, not {}', async () => {
  const input = { symbol: 'NOSUCHPAIR' };
  const label = `binance--ticker-price ${JSON.stringify(input)}`;
  const err = await failedWith(runValidated('binance--ticker-price', input), label);
  assert.ok(['not_found', 'upstream_error'].includes(err.code), `${label}: expected not_found/upstream_error, got ${err.code} (${err.message})`);
}, NET);
invalidCase('symbol as number', 'binance--ticker-price', { symbol: 123 });
invalidCase('symbol as array', 'binance--ticker-price', { symbol: ['BTCUSDT'] });
invalidCase('undeclared property', 'binance--ticker-price', { symbol: 'BTCUSDT', pair: 'ETHUSDT' });
// ---------------------------------------------------- coinbase--spot-price
s.case('coinbase--spot-price: happy path amount is a positive number for the requested pair', async () => {
  const r = await guarded('coinbase--spot-price', { base: 'BTC', currency: 'USD' });
  if (r.skip) return { skip: r.skip };
  const label = 'coinbase--spot-price base=BTC currency=USD';
  assertEnvelope(r.out, label, ['base', 'currency', 'amount']);
  assert.equal(r.out.base, 'BTC', `${label}: base echoed as ${JSON.stringify(r.out.base)}`);
  assert.equal(r.out.currency, 'USD', `${label}: currency echoed as ${JSON.stringify(r.out.currency)}`);
  const amount = Number(r.out.amount);
  assert.ok(Number.isFinite(amount) && amount > 100 && amount < 10_000_000, `${label}: amount ${JSON.stringify(r.out.amount)} outside a plausible BTC band`);
  isNumber(r.out.amount, `${label} amount`); // upstream sends a string; the contract is a number
}, NET);

s.case('coinbase--spot-price: lowercase pair is accepted and normalised', async () => {
  const r = await guarded('coinbase--spot-price', { base: 'btc', currency: 'usd' });
  if (r.skip) return { skip: r.skip };
  const label = 'coinbase--spot-price base=btc currency=usd';
  assert.equal(r.out.base, 'BTC', `${label}: base not normalised (got ${JSON.stringify(r.out.base)})`);
  assert.equal(r.out.currency, 'USD', `${label}: currency not normalised (got ${JSON.stringify(r.out.currency)})`);
}, NET);

s.case('coinbase--spot-price: bogus pair yields a typed error, not a raw TypeError', async () => {
  const input = { base: 'ZZZ', currency: 'USD' };
  const label = `coinbase--spot-price ${JSON.stringify(input)}`;
  const err = await failedWith(runValidated('coinbase--spot-price', input), label);
  assert.ok(['not_found', 'upstream_error'].includes(err.code), `${label}: expected not_found/upstream_error, got ${err.code} (${err.message})`);
}, NET);
invalidCase('base as number', 'coinbase--spot-price', { base: 123 });
invalidCase('currency as array', 'coinbase--spot-price', { currency: ['USD'] });
// ---------------------------------------------------- frankfurter--latest
s.case('frankfurter--latest: EUR→USD rate is numeric, dated and plausible', async () => {
  const r = await guarded('frankfurter--latest', { base: 'EUR', symbols: 'USD' });
  if (r.skip) return { skip: r.skip };
  const label = 'frankfurter--latest base=EUR symbols=USD';
  assertEnvelope(r.out, label, ['base', 'date', 'rates']);
  assert.equal(r.out.base, 'EUR', `${label}: base echoed as ${JSON.stringify(r.out.base)}`);
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(r.out.date) && !Number.isNaN(Date.parse(r.out.date)), `${label}: date ${JSON.stringify(r.out.date)} is not a YYYY-MM-DD date`);
  isNumber(r.out.rates?.USD, `${label} rates.USD`);
  assert.ok(r.out.rates.USD > 0.5 && r.out.rates.USD < 2, `${label}: EUR/USD ${r.out.rates.USD} outside [0.5, 2]`);
  assert.deepEqual(Object.keys(r.out.rates), ['USD'], `${label}: symbols filter not honoured (got ${Object.keys(r.out.rates).join(',')})`);
}, NET);

s.case('frankfurter--latest: default call returns EUR and numeric rates', async () => {
  const r = await guarded('frankfurter--latest', {});
  if (r.skip) return { skip: r.skip };
  const label = 'frankfurter--latest {}';
  assertEnvelope(r.out, label, ['base', 'date', 'rates']);
  assert.equal(r.out.base, 'EUR', `${label}: default base not EUR (got ${JSON.stringify(r.out.base)})`);
  const rates = r.out.rates || {};
  assert.ok(Object.keys(rates).length > 20, `${label}: only ${Object.keys(rates).length} rates returned`);
  for (const [code, rate] of Object.entries(rates)) assert.ok(Number.isFinite(rate) && rate > 0, `${label}: rate ${code}=${JSON.stringify(rate)} is not a positive number`);
}, NET);

s.case('frankfurter--latest: nonsense base or symbol yields a typed error, not {}', async () => {
  for (const input of [{ base: 'XYZ' }, { base: 'EUR', symbols: 'ZZZ' }]) {
    const label = `frankfurter--latest ${JSON.stringify(input)}`;
    const err = await failedWith(runValidated('frankfurter--latest', input), label);
    assert.ok(['not_found', 'upstream_error'].includes(err.code), `${label}: expected not_found/upstream_error, got ${err.code} (${err.message})`);
  }
}, NET);
invalidCase('base as number', 'frankfurter--latest', { base: 123 });
invalidCase('symbols as array', 'frankfurter--latest', { symbols: ['USD'] });
// ---------------------------------------------------- defillama-free--protocols
s.case('defillama-free--protocols: top 20 protocols, positive numeric TVL, sorted', async () => {
  const r = await guarded('defillama-free--protocols', {});
  if (r.skip) return { skip: r.skip };
  const label = 'defillama-free--protocols {}';
  assertEnvelope(r.out, label, ['count', 'top']);
  isNumber(r.out.count, `${label} count`);
  assert.ok(r.out.count > 100, `${label}: count ${r.out.count} is implausibly small`);
  isArray(r.out.top, `${label} top`);
  assert.equal(r.out.top.length, 20, `${label}: expected the documented top 20, got ${r.out.top.length}`);
  for (const [i, p] of r.out.top.entries()) {
    isString(p.name, `${label} top[${i}].name`);
    assert.ok(p.name.trim().length > 0, `${label}: top[${i}].name is blank`);
    isNumber(p.tvl, `${label} top[${i}].tvl (${p.name})`);
    assert.ok(p.tvl > 0, `${label}: top[${i}] ${p.name} TVL ${p.tvl} is not positive`);
    if (i) assert.ok(r.out.top[i - 1].tvl >= p.tvl, `${label}: not sorted by TVL at ${i} (${r.out.top[i - 1].tvl} < ${p.tvl})`);
  }
}, NET);
invalidCase('undeclared property', 'defillama-free--protocols', { limit: 5 });
// ---------------------------------------------------- yahoo-finance-free--chart
s.case('yahoo-finance-free--chart: AAPL 1mo closes are numeric and dated', async () => {
  const r = await guarded('yahoo-finance-free--chart', { symbol: 'AAPL', range: '1mo' });
  if (r.skip) return { skip: r.skip };
  const label = 'yahoo-finance-free--chart symbol=AAPL range=1mo';
  assertEnvelope(r.out, label, ['symbol', 'currency', 'points']);
  assert.equal(r.out.symbol, 'AAPL', `${label}: symbol echoed as ${JSON.stringify(r.out.symbol)}`);
  isString(r.out.currency, `${label} currency`);
  isArray(r.out.points, `${label} points`);
  assert.ok(r.out.points.length > 0 && r.out.points.length <= 25, `${label}: ${r.out.points.length} points for a 1-month range`);
  for (const [i, p] of r.out.points.entries()) {
    isNumber(p.close, `${label} points[${i}].close`);
    assert.ok(p.close > 0, `${label}: points[${i}].close=${p.close} not positive`);
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(p.date) && !Number.isNaN(Date.parse(p.date)), `${label}: points[${i}].date=${JSON.stringify(p.date)} not YYYY-MM-DD`);
    if (i) assert.ok(r.out.points[i - 1].date <= p.date, `${label}: dates not ascending at ${i}`);
  }
}, NET);

s.case('yahoo-finance-free--chart: 1y range returns more points than 1mo', async () => {
  const short = await guarded('yahoo-finance-free--chart', { symbol: 'AAPL', range: '1mo' });
  const long = await guarded('yahoo-finance-free--chart', { symbol: 'AAPL', range: '1y' });
  if (short.skip || long.skip) return { skip: short.skip || long.skip };
  assert.ok(long.out.points.length > short.out.points.length, `yahoo-finance-free--chart: 1y returned ${long.out.points.length} points, 1mo returned ${short.out.points.length}`);
  assert.ok(long.out.points.length <= 260, `yahoo-finance-free--chart: 1y returned ${long.out.points.length} points (> 260 trading days)`);
}, NET);

s.case('yahoo-finance-free--chart: bogus ticker yields a typed not_found', async () => {
  const input = { symbol: 'NOSUCHTICKERXYZ', range: '1mo' };
  const err = await failedWith(runValidated('yahoo-finance-free--chart', input), `yahoo-finance-free--chart ${JSON.stringify(input)}`);
  if (DOWN.has(err.code)) return { skip: `Yahoo throttles this host (${err.code})` };
  assert.equal(err.code, 'not_found', `yahoo-finance-free--chart ${JSON.stringify(input)}: expected not_found, got ${err.code} (${err.message})`);
}, NET);
invalidCase('missing required symbol', 'yahoo-finance-free--chart', {});
invalidCase('range outside the enum', 'yahoo-finance-free--chart', { symbol: 'AAPL', range: 'garbage' });
invalidCase('symbol as number', 'yahoo-finance-free--chart', { symbol: 42 });
invalidCase('undeclared property', 'yahoo-finance-free--chart', { symbol: 'AAPL', interval: '1wk' });
// ---------------------------------------------------- cross-source consistency
s.case('cross-source: BTC-USD within 5% across Binance, Coinbase, CoinGecko', async () => {
  const b = await guarded('binance--ticker-price', { symbol: 'BTCUSDT' });
  const c = await guarded('coinbase--spot-price', { base: 'BTC', currency: 'USD' });
  const g = await guarded('coingecko--simple-price', { ids: 'bitcoin', vs_currencies: 'usd' });
  if (b.skip || c.skip || g.skip || b.rateLimited || c.rateLimited || g.rateLimited) return { skip: 'a source is rate limited or down' };
  const vals = { binance: Number(b.out?.price), coinbase: Number(c.out?.amount), coingecko: Number(g.out?.bitcoin?.usd) };
  for (const [src, v] of Object.entries(vals)) {
    assert.ok(Number.isFinite(v) && v > 0, `cross-source: ${src} returned no usable BTC price (${JSON.stringify(b.out)} / ${JSON.stringify(c.out)} / ${JSON.stringify(g.out)})`);
  }
  const max = Math.max(...Object.values(vals));
  const min = Math.min(...Object.values(vals));
  assert.ok((max - min) / min <= 0.05, `cross-source: BTC-USD spread ${(((max - min) / min) * 100).toFixed(2)}% > 5% → ${JSON.stringify(vals)}`);
}, NET);
// ---------------------------------------------------- determinism
for (const [id, input] of [
  ['coingecko--ping', {}],
  ['binance--ticker-price', { symbol: 'ETHUSDT' }],
  ['frankfurter--latest', { base: 'EUR', symbols: 'USD,GBP' }],
  ['defillama-free--protocols', {}],
]) {
  s.case(`${id}: determinism — same input twice keeps the shape`, async () => {
    const a = await guarded(id, input);
    const b = await guarded(id, input);
    if (a.skip || b.skip || a.rateLimited || b.rateLimited) return { skip: a.skip || b.skip || 'upstream rate limited' };
    assert.equal(shape(a.out), shape(b.out), `${id} ${JSON.stringify(input)}: shape changed between two identical calls (${shape(a.out)} vs ${shape(b.out)})`);
  }, NET);
}
// ---------------------------------------------------- NASTY_INPUTS matrix
function abuseCase(spec) {
  s.case(`${spec.id}: NASTY_INPUTS on "${spec.field}"`, async () => {
    const bad = [];
    let ok = 0;
    for (const n of NASTY_INPUTS) {
      const input = { ...(spec.extra || {}), [spec.field]: n.value };
      const where = `${spec.id} ${spec.field}=${n.label}(${JSON.stringify(n.value).slice(0, 30)})`;
      let out;
      try {
        const r = await runValidated(spec.id, input, false);
        if (r.rateLimited) continue;
        out = r.out;
      } catch (err) {
        if (err.code === 'invalid_input') { ok++; continue; } // clean schema rejection is acceptable
        try { typedError(err, where); ok++; } catch (e) { bad.push(e.message); }
        continue;
      }
      if (spec.sane?.(out)) { ok++; continue; } // a degraded-but-sane result is acceptable
      bad.push(`${where}: silent success ${JSON.stringify(out).slice(0, 90)} — expected a typed not_found/upstream_error`);
    }
    assert.equal(bad.length, 0, `${spec.id}: ${bad.length}/${NASTY_INPUTS.length} nasty inputs mishandled → ${bad.slice(0, 3).join(' || ')}`);
    if (!ok) return { skip: 'upstream rate limited for every probe' };
  }, NET);
}

for (const spec of [
  { id: 'coingecko--simple-price', field: 'ids', extra: { vs_currencies: 'usd' } },
  { id: 'binance--ticker-price', field: 'symbol' },
  { id: 'coinbase--spot-price', field: 'base', extra: { currency: 'USD' } },
  { id: 'coinbase--spot-price', field: 'currency', extra: { base: 'BTC' } },
  { id: 'frankfurter--latest', field: 'base', extra: { symbols: 'USD' } },
  // An empty/blank symbols filter legitimately means "all rates", so accept that shape.
  { id: 'frankfurter--latest', field: 'symbols', extra: { base: 'EUR' }, sane: (o) => !!o?.rates && Object.values(o.rates).length > 0 && Object.values(o.rates).every(Number.isFinite) },
  { id: 'yahoo-finance-free--chart', field: 'symbol', extra: { range: '1mo' } },
]) abuseCase(spec);

await s.run();
