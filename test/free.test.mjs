import assert from 'node:assert/strict';
import { ALL_FREE_PROVIDERS as FREE_PROVIDERS, ALL_FREE_ENDPOINTS as FREE_ENDPOINTS, ALL_FREE_HANDLERS as FREE_HANDLERS } from '../src/free-registry.mjs';
import { PROVIDERS, ENDPOINTS } from '../src/catalog.mjs';

const providerIds = new Set(FREE_PROVIDERS.map(p => p.id));
const handlerIds = new Set(Object.keys(FREE_HANDLERS));
const endpointIds = new Set();
const catalogProviderIds = new Set(PROVIDERS.map(p => p.id));
const catalogEndpointIds = new Set(ENDPOINTS.map(e => e.id));

// Test 1: Every FREE_ENDPOINTS entry has a handler in FREE_HANDLERS
for (const ep of FREE_ENDPOINTS) {
  assert.ok(
    handlerIds.has(ep.handler),
    `Endpoint ${ep.id} references missing handler ${ep.handler}`
  );
}

// Test 2: price_micros === 0
for (const ep of FREE_ENDPOINTS) {
  assert.equal(
    ep.price_micros,
    0,
    `Endpoint ${ep.id} must have price_micros === 0, got ${ep.price_micros}`
  );
}

// Test 3: unique id
for (const ep of FREE_ENDPOINTS) {
  assert.ok(
    !endpointIds.has(ep.id),
    `Duplicate endpoint id: ${ep.id}`
  );
  endpointIds.add(ep.id);
}

// Test 4: non-empty human name with no '/' or '_'
for (const ep of FREE_ENDPOINTS) {
  assert.ok(
    ep.name && ep.name.length > 0,
    `Endpoint ${ep.id} must have non-empty name`
  );
  assert.ok(
    !ep.name.includes('/') && !ep.name.includes('_'),
    `Endpoint ${ep.id} name "${ep.name}" must not contain '/' or '_'`
  );
  // Title Case check - first letter of each word capitalized
  const words = ep.name.split(' ');
  for (const w of words) {
    assert.ok(
      w[0] === w[0].toUpperCase(),
      `Endpoint ${ep.id} name "${ep.name}" must be Title Case`
    );
  }
}

// Test 5: description ending in a period and 30-200 chars
for (const ep of FREE_ENDPOINTS) {
  assert.ok(
    ep.description && ep.description.length >= 30 && ep.description.length <= 200,
    `Endpoint ${ep.id} description length ${ep.description?.length} must be 30-200 chars`
  );
  assert.ok(
    ep.description.endsWith('.'),
    `Endpoint ${ep.id} description must end with a period`
  );
}

// Test 6: input schema shaped {type:'object'}
for (const ep of FREE_ENDPOINTS) {
  assert.ok(
    ep.input && ep.input.type === 'object',
    `Endpoint ${ep.id} input must have type 'object'`
  );
  assert.ok(
    ep.input.properties && typeof ep.input.properties === 'object',
    `Endpoint ${ep.id} input must have properties object`
  );
  assert.ok(
    ep.input.additionalProperties === false,
    `Endpoint ${ep.id} input must have additionalProperties: false`
  );
}

// Test 7: every provider id referenced exists in FREE_PROVIDERS
for (const ep of FREE_ENDPOINTS) {
  assert.ok(
    providerIds.has(ep.provider),
    `Endpoint ${ep.id} references unknown provider ${ep.provider}`
  );
}

// Test 8: catalog exports include free providers after edit
for (const p of FREE_PROVIDERS) {
  assert.ok(
    catalogProviderIds.has(p.id),
    `Catalog missing free provider ${p.id}`
  );
}

// Test 9: catalog exports include free endpoints after edit
for (const ep of FREE_ENDPOINTS) {
  assert.ok(
    catalogEndpointIds.has(ep.id),
    `Catalog missing free endpoint ${ep.id}`
  );
}

// Test 10: FREE_PROVIDERS have required fields
for (const p of FREE_PROVIDERS) {
  assert.ok(p.id && p.id.length > 0, 'Provider must have id');
  assert.ok(p.name && p.name.length > 0, 'Provider must have name');
  assert.ok(p.description && p.description.length >= 60 && p.description.length <= 160,
    `Provider ${p.id} description must be 60-160 chars, got ${p.description?.length}`);
  assert.ok(p.url && p.url.startsWith('https://'), 'Provider must have https url');
  assert.ok(p.docs_url && p.docs_url.startsWith('https://'), 'Provider must have https docs_url');
}

// Test 11: at least 15 endpoints
assert.ok(
  FREE_ENDPOINTS.length >= 15,
  `Expected at least 15 free endpoints, got ${FREE_ENDPOINTS.length}`
);

// Test 12: specific provider ids as specified
const requiredProviderIds = [
  'openmeteo', 'wikipedia', 'openalex', 'crossref', 'openlibrary',
  'hackernews', 'github', 'devto', 'frankfurter', 'coingecko',
  'binance', 'coinbase', 'nominatim', 'httpbin', 'dictionaryapi',
  'genderize', 'nationalize', 'defillama-free'
];
for (const id of requiredProviderIds) {
  assert.ok(
    providerIds.has(id),
    `Required provider ${id} missing from FREE_PROVIDERS`
  );
}

console.log('All free.test.mjs assertions passed!');
console.log(`- ${FREE_PROVIDERS.length} providers`);
console.log(`- ${FREE_ENDPOINTS.length} endpoints`);
console.log(`- ${Object.keys(FREE_HANDLERS).length} handlers`);