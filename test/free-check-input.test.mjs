import assert from 'node:assert/strict';
import { ALL_FREE_ENDPOINTS as FREE_ENDPOINTS } from '../src/free-registry.mjs';
import { validateInput } from '../src/core.mjs';
import { buildTestInput } from '../tools/free-check.mjs';

const objectSchema = (properties, required = []) => ({ type: 'object', properties, required });

// Test 1: number and integer fields become real numbers inside their bounds, never
// the string 'test' that made openmeteo--forecast answer 400 upstream.
const built = buildTestInput(objectSchema({
  latitude: { type: 'number', minimum: -90, maximum: 90 },
  longitude: { type: 'number', minimum: -180, maximum: 180 },
  limit: { type: 'integer', minimum: 0, maximum: 20 },
  floor: { type: 'integer', minimum: 5 },
  ceiling: { type: 'number', maximum: -5 },
  plain: { type: 'number' },
}, ['latitude', 'longitude', 'limit', 'floor', 'ceiling', 'plain']));

assert.deepEqual(built, { latitude: 0, longitude: 0, limit: 0, floor: 5, ceiling: -5, plain: 0 });

// Test 2: every free endpoint's generated input passes the gateway validator.
for (const ep of FREE_ENDPOINTS) {
  const validation = validateInput(ep.input_schema, buildTestInput(ep.input));
  assert.ok(
    validation.ok,
    `${ep.id}: generated input is invalid: ${validation.issues.map((i) => `${i.path} ${i.message}`).join('; ')}`
  );
}

console.log('All free-check-input.test.mjs assertions passed!');
console.log(`- ${FREE_ENDPOINTS.length} endpoints build valid input`);
