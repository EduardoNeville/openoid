// Shared harness for the free-endpoint audit suites.
//
//   import { suite, runHandler, live } from './harness.mjs';
//   const s = suite('geo');
//   s.case('forecast returns plausible temperature', () => { ... });
//   await s.run();
//
// Design rules:
//  - A case is a function; throwing fails it, returning { skip: 'reason' } skips it.
//  - Network cases are skipped (not failed) when the host is offline.
//  - Handlers are exercised directly. Route-level cases import the server's
//    HTTP layer through `httpCase`.
import assert from 'node:assert/strict';
import { ALL_FREE_ENDPOINTS, ALL_FREE_HANDLERS } from '../../src/free-registry.mjs';
import { validateInput } from '../../src/core.mjs';

export { assert };

const byId = new Map(ALL_FREE_ENDPOINTS.map((e) => [e.id, e]));

export const endpoint = (id) => {
  const e = byId.get(id);
  if (!e) throw new Error(`unknown endpoint ${id} — not in the free registry`);
  return e;
};

/**
 * Run one endpoint the way the gateway does: validate the input against the
 * endpoint's schema first, then call the handler with the coerced value. Calling
 * the handler directly would let every "missing required field" assertion pass
 * by accident, because handlers do not validate.
 */
export async function runHandler(id, input = {}) {
  const e = endpoint(id);
  const handler = ALL_FREE_HANDLERS[e.handler];
  if (typeof handler !== 'function') throw new Error(`endpoint ${id} has no handler`);
  // Free modules declare `input`; database rows expose the same schema as
  // `input_schema`. Reading only one of them silently validates against
  // `undefined`, which accepts every input.
  const schema = e.input || e.input_schema;
  if (!schema || typeof schema !== 'object') throw new Error(`endpoint ${id} has no input schema`);
  const checked = validateInput(schema, input);
  if (!checked.ok) {
    const err = new Error('input does not match the endpoint schema');
    err.code = 'invalid_input';
    err.details = { issues: checked.issues };
    throw err;
  }
  const started = Date.now();
  const out = await handler(checked.value);
  return { out, ms: Date.now() - started };
}

/** Assert a promise rejects with a ToolError-ish code. */
export async function expectCode(fn, code, label = '') {
  try {
    await fn();
  } catch (err) {
    const got = err?.code || '<no code>';
    assert.equal(got, code, `${label}: expected code ${code}, got ${got} (${err?.message})`);
    return err;
  }
  assert.fail(`${label}: expected a ${code} error, but the call succeeded`);
}

/** Retry once on a rate-limit, so a 429 does not fail the audit. */
export async function live(fn, attempts = 2) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const rateLimited = /429|rate|throttl/i.test(String(err?.message || '') + String(err?.code || ''));
      if (!rateLimited || i === attempts - 1) throw err;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  throw lastErr;
}

let online = null;
export async function isOnline() {
  if (online !== null) return online;
  try {
    const res = await fetch('https://api.open-meteo.com/v1/forecast?latitude=1&longitude=1&current=temperature_2m', {
      signal: AbortSignal.timeout(8000),
    });
    online = res.ok;
  } catch {
    online = false;
  }
  return online;
}

// ---------------------------------------------------------------- assertions
export const isString = (v, label) => assert.equal(typeof v, 'string', `${label}: expected string, got ${typeof v}`);
export const isNumber = (v, label) => assert.equal(typeof v, 'number', `${label}: expected number, got ${typeof v}`);
export const notEmpty = (v, label) => {
  assert.ok(v !== null && v !== undefined, `${label}: expected a value, got ${v}`);
  if (typeof v === 'string') assert.ok(v.trim().length > 0, `${label}: expected non-empty string`);
};
export const inRange = (v, min, max, label) => {
  isNumber(v, label);
  assert.ok(v >= min && v <= max, `${label}: ${v} not in [${min}, ${max}]`);
};
export const isArray = (v, label) => assert.ok(Array.isArray(v), `${label}: expected an array`);
export const hasKeys = (obj, keys, label) => {
  for (const k of keys) assert.ok(obj && k in obj, `${label}: missing key "${k}"`);
};
export const isIsoDate = (v, label) => {
  isString(v, label);
  assert.ok(!Number.isNaN(Date.parse(v)), `${label}: not a parseable date (${v})`);
};

// ---------------------------------------------------------------- suite
export function suite(name) {
  const cases = [];
  const s = {
    case(caseName, fn, opts = {}) {
      cases.push({ name: caseName, fn, opts });
      return s;
    },
    async run() {
      const results = [];
      const net = await isOnline();
      if (!net) console.log(`[${name}] OFFLINE — network cases will be skipped\n`);
      for (const c of cases) {
        const started = Date.now();
        if (c.opts.network !== false && !net) {
          results.push({ name: c.name, status: 'skip', ms: 0, reason: 'offline' });
          console.log(`  SKIP  ${c.name} (offline)`);
          continue;
        }
        try {
          const timeout = c.opts.timeoutMs || 30_000;
          const out = await Promise.race([
            c.fn(),
            new Promise((_, rej) => setTimeout(() => rej(new Error(`case timeout after ${timeout}ms`)), timeout)),
          ]);
          if (out && out.skip) {
            const reason = typeof out.skip === 'string' ? out.skip : (out.reason || 'skipped');
            results.push({ name: c.name, status: 'skip', ms: Date.now() - started, reason });
            console.log(`  SKIP  ${c.name} (${reason})`);
          } else {
            results.push({ name: c.name, status: 'pass', ms: Date.now() - started });
            console.log(`  PASS  ${c.name}  ${Date.now() - started}ms`);
          }
        } catch (err) {
          results.push({ name: c.name, status: 'fail', ms: Date.now() - started, error: err.message });
          console.log(`  FAIL  ${c.name}\n        ${String(err.message).split('\n')[0]}`);
        }
      }
      const pass = results.filter((r) => r.status === 'pass').length;
      const fail = results.filter((r) => r.status === 'fail').length;
      const skip = results.filter((r) => r.status === 'skip').length;
      console.log(`\n[${name}] ${pass} pass, ${fail} fail, ${skip} skip`);
      if (process.env.AUDIT_JSON) {
        const { writeFileSync } = await import('node:fs');
        writeFileSync(process.env.AUDIT_JSON, JSON.stringify({ suite: name, results }, null, 2));
      }
      if (fail) process.exitCode = 1;
      return { pass, fail, skip, results };
    },
  };
  return s;
}

/** Inputs that every free text field should survive without crashing. */
export const NASTY_INPUTS = [
  { label: 'empty', value: '' },
  { label: 'whitespace', value: '   ' },
  { label: 'unicode', value: '日本語 café naïve' },
  { label: 'emoji', value: '🔥🧪 test' },
  { label: 'rtl', value: 'مرحبا بالعالم' },
  { label: 'html', value: '<script>alert(1)</script>' },
  { label: 'sql', value: "'; DROP TABLE endpoints; --" },
  { label: 'newlines', value: 'line1\nline2\r\nline3' },
  { label: 'long', value: 'a'.repeat(5000) },
  { label: 'url-ish', value: 'https://example.com/?q=<x>&y=1' },
];
