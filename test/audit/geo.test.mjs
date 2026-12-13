// Audit: geo/weather — openmeteo--forecast, openmeteo--geocoding, nominatim--search.
import {
  suite, runHandler, expectCode, live, assert, endpoint,
  isNumber, isString, notEmpty, isArray, inRange, hasKeys, isIsoDate, NASTY_INPUTS,
} from './harness.mjs';
import { validateInput } from '../../src/core.mjs';

const s = suite('geo');
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const show = (input) => JSON.stringify(input).slice(0, 90);

// Validation boundary: emulate the gateway's typed rejection so expectCode can assert the code.
function validateOrThrow(id, input) {
  const r = validateInput(endpoint(id).input, input);
  const err = new Error(`${id} ${show(input)}: ${r.ok ? 'unexpectedly VALID' : r.issues.map((i) => `${i.path} ${i.message}`).join('; ')}`);
  err.code = r.ok ? 'accepted' : 'invalid_input';
  throw err;
}
const bad = (id, input, field, label) => expectCode(() => validateOrThrow(id, input), 'invalid_input', `${label || id} ${show(input)}${field ? ` [${field}]` : ''}`);
const good = (id, input, label) => {
  const r = validateInput(endpoint(id).input, input);
  assert.ok(r.ok, `${label || id}: expected valid input ${show(input)}, got ${JSON.stringify(r.issues)}`);
  return r.value;
};

// Sane result: success with the right shape, or a typed ToolError. Never an untyped crash.
// Only the handler call is wrapped: an assertion must fail the case, not be caught here.
async function sane(fn, good, label) {
  let out, err;
  try {
    out = (await fn()).out;
  } catch (e) {
    err = e;
  }
  if (err) {
    assert.ok(typeof err.code === 'string' && err.code, `${label}: untyped error ${err.constructor.name}: ${String(err.message).slice(0, 120)}`);
    return { code: err.code, message: String(err.message) };
  }
  assert.ok(good(out), `${label}: success but shape is not sane: ${JSON.stringify(out).slice(0, 160)}`);
  return { out };
}

function envelope(out, label) {
  const walk = (v, path) => {
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      assert.ok(typeof x !== 'number' || Number.isFinite(x), `${path}.${k}: non-finite number ${x}`);
      walk(x, `${path}.${k}`);
    }
  };
  walk(out, label);
  const b = Buffer.byteLength(JSON.stringify(out) ?? '');
  assert.ok(b <= 65536, `${label}: payload ${b}B exceeds 64KB`);
}
function shape(out) {
  const type = (v) => (Array.isArray(v) ? `[${v.length ? shape(v[0]) : ''}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().join(',')}}` : typeof v);
  return type(out);
}

// Stub upstream: the handler must map a broken upstream to a typed error, not a SyntaxError.
async function stubFetch(status, body, ct, fn) {
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response(body, { status, headers: { 'content-type': ct } });
  try {
    return await fn();
  } finally {
    globalThis.fetch = real;
  }
}
const HTML_500 = '<html><body><h1>500 Internal Server Error</h1></body></html>';

// Nominatim allows 1 req/s; keep its cases spaced or the limiter itself throws.
const nom = async (fn) => {
  await pause(1100);
  return fn();
};

const forecastSane = (out) => !!out && typeof out === 'object' && !!out.current && typeof out.current.temperature_2m === 'number';

// ============================================================ openmeteo--forecast
s.case('forecast happy path 52.52/13.41 → plausible temperature, documented keys, units', async () => {
  const { out, ms } = await live(() => runHandler('openmeteo--forecast', { latitude: 52.52, longitude: 13.41 }));
  assert.ok(ms < 5000, `forecast took ${ms}ms (>5s)`);
  hasKeys(out, ['latitude', 'longitude', 'generationtime_ms', 'utc_offset_seconds', 'timezone', 'current', 'current_units'], 'forecast envelope');
  inRange(out.current.temperature_2m, -90, 60, 'forecast.current.temperature_2m');
  isNumber(out.current.relative_humidity_2m, 'forecast.current.relative_humidity_2m');
  inRange(out.current.relative_humidity_2m, 0, 100, 'forecast.current.relative_humidity_2m');
  isNumber(out.current.wind_speed_10m, 'forecast.current.wind_speed_10m');
  isString(out.current_units.temperature_2m, 'forecast.current_units.temperature_2m');
  assert.equal(out.current_units.temperature_2m, '°C', 'forecast units should be °C');
  isString(out.current.time, 'forecast.current.time');
  isIsoDate(out.current.time, 'forecast.current.time');
  inRange(out.latitude, -90, 90, 'forecast.latitude');
  inRange(out.longitude, -180, 180, 'forecast.longitude');
  isString(out.timezone, 'forecast.timezone');
  notEmpty(out.timezone, 'forecast.timezone');
  envelope(out, 'forecast');
});
s.case('forecast missing required field → invalid_input', async () => {
  await bad('openmeteo--forecast', { longitude: 1 }, 'latitude', 'forecast no latitude');
  await bad('openmeteo--forecast', { latitude: 1 }, 'longitude', 'forecast no longitude');
});
s.case('forecast wrong types → invalid_input', async () => {
  await bad('openmeteo--forecast', { latitude: '52.52', longitude: 13.41 }, 'latitude', 'forecast latitude string');
  await bad('openmeteo--forecast', { latitude: 52.52, longitude: '13.41' }, 'longitude', 'forecast longitude string');
  await bad('openmeteo--forecast', { latitude: 52.52, longitude: 13.41, current: 42 }, 'current', 'forecast current number');
});
s.case('forecast numeric boundaries −90/90 and −180/180 accepted, ±0.0001 rejected', async () => {
  good('openmeteo--forecast', { latitude: -90, longitude: -180 }, 'forecast lat -90');
  good('openmeteo--forecast', { latitude: 90, longitude: 180 }, 'forecast lat 90');
  await bad('openmeteo--forecast', { latitude: -90.0001, longitude: 0 }, 'latitude', 'forecast lat below min');
  await bad('openmeteo--forecast', { latitude: 90.0001, longitude: 0 }, 'latitude', 'forecast lat above max');
  await bad('openmeteo--forecast', { latitude: 0, longitude: -180.0001 }, 'longitude', 'forecast lon below min');
  await bad('openmeteo--forecast', { latitude: 0, longitude: 180.0001 }, 'longitude', 'forecast lon above max');
  const { out } = await live(() => runHandler('openmeteo--forecast', { latitude: 90, longitude: 180 }));
  inRange(out.latitude, -90, 90, 'forecast lat=90 out.latitude');
  inRange(out.longitude, -180, 180, 'forecast lon=180 out.longitude');
});
s.case('forecast unknown field, NaN, Infinity → invalid_input', async () => {
  await bad('openmeteo--forecast', { latitude: 1, longitude: 1, altitude: 5 }, 'altitude', 'forecast unknown field');
  await bad('openmeteo--forecast', { latitude: NaN, longitude: 1 }, 'latitude', 'forecast NaN latitude');
  await bad('openmeteo--forecast', { latitude: 1, longitude: Infinity }, 'longitude', 'forecast Infinity longitude');
});
s.case('forecast invalid current variable → typed upstream error, not empty object', async () => {
  // Open-Meteo answers HTTP 400 {"error":true,"reason":...} for an unknown variable.
  const r = await sane(
    () => live(() => runHandler('openmeteo--forecast', { latitude: 0, longitude: 0, current: 'bogus_var_xyz' })),
    forecastSane,
    'forecast current=bogus_var_xyz',
  );
  assert.ok(r.code, `forecast current=bogus_var_xyz: expected a typed error, got silent success ${JSON.stringify(r.out)}`);
});
s.case('forecast current abuse (NASTY_INPUTS) → typed error or usable weather data', async () => {
  for (const { label, value } of NASTY_INPUTS) {
    const r = await sane(() => live(() => runHandler('openmeteo--forecast', { latitude: 48.85, longitude: 2.35, current: value })), forecastSane, `forecast current=${label}`);
    assert.ok(r.code, `forecast current=${label}: expected typed error or data with current.temperature_2m, got ${JSON.stringify(r.out)}`);
  }
});
s.case('forecast upstream 500 HTML / 429 → typed error, not SyntaxError or {}', async () => {
  await expectCode(
    () => stubFetch(500, HTML_500, 'text/html', () => runHandler('openmeteo--forecast', { latitude: 1, longitude: 1 })),
    'upstream_error', 'forecast 500 html',
  );
  const r = await sane(
    () => stubFetch(429, '{"error":"slow down"}', 'application/json', () => runHandler('openmeteo--forecast', { latitude: 1, longitude: 1 })),
    forecastSane, 'forecast 429',
  );
  assert.ok(r.code, 'forecast 429: expected a typed error, got silent success');
});
s.case('forecast determinism: same input twice → same keys and types', async () => {
  const a = await live(() => runHandler('openmeteo--forecast', { latitude: 35.68, longitude: 139.69 }));
  const b = await live(() => runHandler('openmeteo--forecast', { latitude: 35.68, longitude: 139.69 }));
  assert.equal(shape(a.out), shape(b.out), 'forecast: shape changed between identical calls');
  assert.equal(JSON.stringify(a.out.current).length > 0, true, 'forecast: empty current on repeat call');
});
s.case('forecast injection in current → no crash, no raw input in error text', async () => {
  const payload = 'temperature_2m"\'><script>\nDROP TABLE';
  const r = await sane(() => live(() => runHandler('openmeteo--forecast', { latitude: 1, longitude: 1, current: payload })), forecastSane, 'forecast current injection');
  if (r.message) {
    assert.ok(!r.message.includes('<script>'), `forecast: raw <script> echoed in error: ${r.message}`);
    assert.ok(!r.message.includes('\n'), `forecast: raw newline echoed in error: ${r.message}`);
  }
});

// ============================================================ openmeteo--geocoding
const geoItemKeys = ['id', 'name', 'latitude', 'longitude', 'country', 'country_code', 'admin1', 'timezone', 'population', 'postcodes'];

s.case('geocoding happy path "berlin" → results with in-bounds coordinates', async () => {
  const { out, ms } = await live(() => runHandler('openmeteo--geocoding', { name: 'berlin' }));
  assert.ok(ms < 5000, `geocoding took ${ms}ms (>5s)`);
  isArray(out, 'geocoding');
  assert.ok(out.length > 0, 'geocoding "berlin": expected at least one result');
  for (const r of out) {
    for (const k of geoItemKeys) assert.ok(k in r, `geocoding item: missing key "${k}"`);
    isString(r.name, 'geocoding item.name');
    notEmpty(r.name, 'geocoding item.name');
    inRange(r.latitude, -90, 90, `geocoding item.latitude (${r.name})`);
    inRange(r.longitude, -180, 180, `geocoding item.longitude (${r.name})`);
    isString(r.country_code, 'geocoding item.country_code');
    assert.match(r.country_code, /^[A-Z]{2}$/, `geocoding country_code not ISO-3166 alpha-2: ${r.country_code}`);
    if (r.population !== undefined) isNumber(r.population, 'geocoding item.population');
  }
  envelope(out, 'geocoding');
});
s.case('geocoding missing name / wrong types → invalid_input', async () => {
  await bad('openmeteo--geocoding', {}, 'name', 'geocoding no name');
  await bad('openmeteo--geocoding', { name: 123 }, 'name', 'geocoding name number');
  await bad('openmeteo--geocoding', { name: 'berlin', count: '5' }, 'count', 'geocoding count string');
  await bad('openmeteo--geocoding', { name: 'berlin', count: 1.5 }, 'count', 'geocoding count float');
  await bad('openmeteo--geocoding', { name: 'berlin', country: 'DE' }, 'country', 'geocoding unknown field');
});
s.case('geocoding count boundaries 1 / 20 accepted, 0 / 21 rejected', async () => {
  good('openmeteo--geocoding', { name: 'lima', count: 1 }, 'geocoding count 1');
  good('openmeteo--geocoding', { name: 'lima', count: 20 }, 'geocoding count 20');
  await bad('openmeteo--geocoding', { name: 'lima', count: 0 }, 'count', 'geocoding count 0');
  await bad('openmeteo--geocoding', { name: 'lima', count: 21 }, 'count', 'geocoding count 21');
  const { out } = await live(() => runHandler('openmeteo--geocoding', { name: 'lima', count: 1 }));
  assert.ok(out.length <= 1, `geocoding count=1 returned ${out.length} results`);
});
s.case('geocoding unsupported format xml/protobuf → typed error, not [] or SyntaxError', async () => {
  for (const format of ['xml', 'protobuf']) {
    const r = await sane(
      () => live(() => runHandler('openmeteo--geocoding', { name: 'berlin', format })),
      (o) => Array.isArray(o) && o.length > 0, `geocoding format=${format}`,
    );
    assert.ok(['invalid_input', 'upstream_error'].includes(r.code), `geocoding format=${format}: expected a typed error, got ${r.code || JSON.stringify(r.out ?? null).slice(0, 60)}`);
  }
});
s.case('geocoding impossible place name → array (no silent object/crash)', async () => {
  const { out } = await live(() => runHandler('openmeteo--geocoding', { name: 'zzzzqqqxxnotaplace' }));
  isArray(out, 'geocoding nonsense');
  assert.equal(out.length, 0, 'geocoding nonsense name should return no results');
});
s.case('geocoding name abuse (NASTY_INPUTS) → array or typed error', async () => {
  for (const { label, value } of NASTY_INPUTS) {
    const r = await sane(() => live(() => runHandler('openmeteo--geocoding', { name: value })), Array.isArray, `geocoding name=${label}`);
    assert.ok(r.out || r.code, `geocoding name=${label}: neither array nor typed error`);
  }
});
s.case('geocoding upstream 500 HTML / 429 → typed error, not SyntaxError or []', async () => {
  await expectCode(
    () => stubFetch(500, HTML_500, 'text/html', () => runHandler('openmeteo--geocoding', { name: 'berlin' })),
    'upstream_error', 'geocoding 500 html',
  );
  const r = await sane(
    () => stubFetch(429, '{"error":"slow down"}', 'application/json', () => runHandler('openmeteo--geocoding', { name: 'berlin' })),
    Array.isArray, 'geocoding 429',
  );
  assert.ok(r.code, 'geocoding 429: upstream error swallowed into an empty result set');
});
s.case('geocoding determinism: same input twice → identical shape', async () => {
  const a = await live(() => runHandler('openmeteo--geocoding', { name: 'tokyo', count: 3 }));
  const b = await live(() => runHandler('openmeteo--geocoding', { name: 'tokyo', count: 3 }));
  assert.equal(shape(a.out), shape(b.out), 'geocoding: shape changed between identical calls');
});
s.case('geocoding injection in name → array or typed error, no raw echo', async () => {
  const r = await sane(
    () => live(() => runHandler('openmeteo--geocoding', { name: 'berlin"></script>\nDROP TABLE' })),
    Array.isArray, 'geocoding name injection',
  );
  if (r.message) assert.ok(!/<\/script>/.test(r.message), `geocoding: raw payload echoed in error: ${r.message}`);
});

// ============================================================ nominatim--search
const nomItemKeys = ['place_id', 'licence', 'osm_type', 'osm_id', 'lat', 'lon', 'display_name', 'class', 'type', 'importance'];
const coord = (v) => {
  const n = Number(v);
  assert.ok(Number.isFinite(n), `nominatim coordinate not numeric: ${JSON.stringify(v)}`);
  return n;
};

s.case('nominatim happy path "lima" → in-bounds coordinates, real display_name', async () => {
  const { out, ms } = await nom(() => live(() => runHandler('nominatim--search', { q: 'lima' })));
  assert.ok(ms < 5000, `nominatim took ${ms}ms (>5s)`);
  isArray(out, 'nominatim');
  assert.ok(out.length > 0, 'nominatim "lima": expected at least one result');
  for (const r of out) {
    for (const k of nomItemKeys) assert.ok(k in r, `nominatim item: missing key "${k}"`);
    isString(r.display_name, 'nominatim item.display_name');
    notEmpty(r.display_name, 'nominatim item.display_name');
    assert.notEqual(r.display_name.trim().toLowerCase(), 'lima', 'nominatim display_name should be a full address, not the query echoed');
    isString(r.licence, 'nominatim item.licence');
    assert.match(r.licence, /OpenStreetMap/i, 'nominatim licence attribution missing');
    inRange(coord(r.lat), -90, 90, `nominatim item.lat (${r.display_name})`);
    inRange(coord(r.lon), -180, 180, `nominatim item.lon (${r.display_name})`);
    isNumber(r.place_id, 'nominatim item.place_id');
    if (r.importance !== undefined) isNumber(r.importance, 'nominatim item.importance');
  }
  envelope(out, 'nominatim');
});
s.case('nominatim missing q / wrong types → invalid_input', async () => {
  await bad('nominatim--search', {}, 'q', 'nominatim no q');
  await bad('nominatim--search', { q: 123 }, 'q', 'nominatim q number');
  await bad('nominatim--search', { q: 'lima', limit: 1.5 }, 'limit', 'nominatim limit float');
  await bad('nominatim--search', { q: 'lima', addressdetails: '1' }, 'addressdetails', 'nominatim addressdetails string');
  await bad('nominatim--search', { q: 'lima', countrycodes: 'pe' }, 'countrycodes', 'nominatim unknown field');
});
s.case('nominatim limit boundaries 1 / 50 accepted, 0 / 51 rejected', async () => {
  good('nominatim--search', { q: 'lima', limit: 1 }, 'nominatim limit 1');
  good('nominatim--search', { q: 'a', limit: 50 }, 'nominatim limit 50');
  await bad('nominatim--search', { q: 'lima', limit: 0 }, 'limit', 'nominatim limit 0');
  await bad('nominatim--search', { q: 'lima', limit: 51 }, 'limit', 'nominatim limit 51');
  const one = await nom(() => live(() => runHandler('nominatim--search', { q: 'lima', limit: 1 })));
  assert.ok(one.out.length <= 1, `nominatim limit=1 returned ${one.out.length} results`);
});
s.case('nominatim format=geojson / xml → typed error, not TypeError or XML parsed as data', async () => {
  for (const format of ['geojson', 'xml']) {
    const r = await nom(() => sane(
      () => live(() => runHandler('nominatim--search', { q: 'lima', format })),
      Array.isArray, `nominatim format=${format}`,
    ));
    assert.ok(['invalid_input', 'upstream_error'].includes(r.code), `nominatim format=${format}: expected a typed error, got ${r.code || JSON.stringify(r.out ?? null).slice(0, 60)}`);
  }
});
s.case('nominatim impossible query → empty array, not object', async () => {
  const { out } = await nom(() => live(() => runHandler('nominatim--search', { q: 'zzzzqqqxxnotaplace' })));
  isArray(out, 'nominatim nonsense');
  assert.equal(out.length, 0, 'nominatim nonsense query should return no results');
});
s.case('nominatim q abuse (NASTY_INPUTS) → array or typed error', async () => {
  for (const { label, value } of NASTY_INPUTS) {
    const r = await nom(() => sane(() => live(() => runHandler('nominatim--search', { q: value })), Array.isArray, `nominatim q=${label}`));
    assert.ok(r.out || r.code, `nominatim q=${label}: neither array nor typed error`);
  }
});
s.case('nominatim 1 req/s limiter → second immediate call returns rate_limited', async () => {
  await pause(1100);
  const first = await runHandler('nominatim--search', { q: 'lima' });
  assert.ok(Array.isArray(first.out), 'nominatim limiter: first call should succeed');
  const err = await expectCode(() => runHandler('nominatim--search', { q: 'lima' }), 'rate_limited', 'nominatim limiter');
  assert.match(String(err.message), /1 request per second/i, 'nominatim limiter: message should state the limit');
});
s.case('nominatim upstream 500 HTML / 429 object → typed error, not SyntaxError or TypeError', async () => {
  await nom(() => expectCode(
    () => stubFetch(500, HTML_500, 'text/html', () => runHandler('nominatim--search', { q: 'lima' })),
    'upstream_error', 'nominatim 500 html',
  ));
  const r = await nom(() => sane(
    () => stubFetch(429, '{"error":"rate limit exceeded"}', 'application/json', () => runHandler('nominatim--search', { q: 'lima' })),
    Array.isArray, 'nominatim 429',
  ));
  assert.ok(r.code, 'nominatim 429: expected typed error, got a result array');
});
s.case('nominatim determinism: same input twice (1.1s apart) → identical shape', async () => {
  const a = await nom(() => live(() => runHandler('nominatim--search', { q: 'quito', limit: 3 })));
  const b = await nom(() => live(() => runHandler('nominatim--search', { q: 'quito', limit: 3 })));
  assert.equal(shape(a.out), shape(b.out), 'nominatim: shape changed between identical calls');
});
s.case('nominatim injection in q → array or typed error, no raw echo', async () => {
  const r = await nom(() => sane(
    () => live(() => runHandler('nominatim--search', { q: 'lima"\'><script>alert(1)</script>\n; DROP TABLE x --' })),
    Array.isArray, 'nominatim q injection',
  ));
  if (r.message) assert.ok(!r.message.includes('<script>'), `nominatim: raw <script> echoed in error: ${r.message}`);
});

const result = await s.run();
export default result;
