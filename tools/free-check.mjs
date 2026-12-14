import { ALL_FREE_ENDPOINTS as FREE_ENDPOINTS, ALL_FREE_HANDLERS as FREE_HANDLERS } from '../src/free-registry.mjs';
import { validateInput } from '../src/core.mjs';

async function runCheck() {
  const results = [];
  let failCount = 0;

  console.log('Checking', FREE_ENDPOINTS.length, 'free endpoints...\n');

  for (const ep of FREE_ENDPOINTS) {
    const handler = FREE_HANDLERS[ep.handler];
    if (!handler) {
      results.push({ id: ep.id, ok: false, bytes: 0, ms: 0, error: 'missing handler' });
      failCount++;
      continue;
    }

    // Build minimal input, then run it through the same validator the gateway
    // uses: input the API would reject never proves the endpoint works.
    const validation = validateInput(ep.input_schema, buildTestInput(ep.input));
    if (!validation.ok) {
      const error = `invalid test input: ${validation.issues.map((i) => `${i.path} ${i.message}`).join('; ')}`;
      results.push({ id: ep.id, ok: false, bytes: 0, ms: 0, error });
      failCount++;
      continue;
    }

    const start = Date.now();
    let ok = false;
    let bytes = 0;
    let error = '';

    try {
      const result = await handler(validation.value);
      const text = JSON.stringify(result);
      bytes = Buffer.byteLength(text, 'utf8');
      ok = true;
    } catch (err) {
      error = err.message || String(err);
      if (err.code) error = `${err.code}: ${error}`;
    }

    const ms = Date.now() - start;
    results.push({ id: ep.id, ok, bytes, ms, error });

    if (!ok) failCount++;
  }

  // Print table
  console.log('ID                              | OK    | Bytes | ms   | Error');
  console.log('--------------------------------|-------|-------|------|----------------------------------------');
  for (const r of results) {
    const id = r.id.padEnd(32);
    const okStr = r.ok ? 'PASS' : 'FAIL';
    const bytesStr = String(r.bytes).padStart(5);
    const msStr = String(r.ms).padStart(4);
    const errStr = r.error ? r.error.slice(0, 40) : '';
    console.log(`${id} | ${okStr.padEnd(5)} | ${bytesStr} | ${msStr} | ${errStr}`);
  }

  console.log('\n---');
  const passed = results.filter(r => r.ok).length;
  const failed = results.filter(r => !r.ok).length;
  console.log(`Total: ${results.length} | Passed: ${passed} | Failed: ${failed}`);

  if (failCount > 0) {
    console.log('\nSome endpoints failed. This may be due to rate limits, network issues, or API changes.');
    process.exit(1);
  } else {
    console.log('\nAll endpoints passed!');
    process.exit(0);
  }
}

function buildTestInput(schema) {
  const props = schema.properties || {};
  const required = schema.required || [];
  const input = {};

  for (const [key, spec] of Object.entries(props)) {
    const type = spec.type;
    const def = spec.default;

    if (def !== undefined) {
      input[key] = def;
      continue;
    }

    if (!required.includes(key)) continue;

    switch (type) {
      case 'string':
        if (spec.enum && spec.enum.length) {
          input[key] = spec.enum[0];
        } else if (spec.example !== undefined) {
          // A real sample beats an invented one: oEmbed endpoints 404 on example.com.
          input[key] = spec.example;
        } else if (spec.format === 'uri') {
          input[key] = 'https://example.com';
        } else if (key === 'q' || key === 'query' || key === 'word' || key === 'name') {
          input[key] = 'test';
        } else if (key === 'symbol') {
          input[key] = 'BTCUSDT';
        } else if (key === 'ids') {
          input[key] = 'bitcoin';
        } else if (key === 'base') {
          input[key] = 'EUR';
        } else if (key === 'currency') {
          input[key] = 'USD';
        } else if (key === 'owner') {
          input[key] = 'nodejs';
        } else if (key === 'repo') {
          input[key] = 'node';
        } else if (key === 'latitude') {
          input[key] = '52.52';
        } else if (key === 'longitude') {
          input[key] = '13.41';
        } else {
          input[key] = 'test';
        }
        break;
      case 'number':
      case 'integer': {
        // A real number inside the declared bounds. A string here is what made
        // openmeteo--forecast answer 400 upstream.
        const low = spec.minimum ?? 0;
        const high = spec.maximum ?? low;
        input[key] = Math.min(Math.max(0, low), high);
        break;
      }
      case 'boolean':
        input[key] = true;
        break;
      default:
        input[key] = 'test';
    }
  }
  return input;
}

export { buildTestInput };

if (import.meta.url === `file://${process.argv[1]}`) {
  runCheck().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
}