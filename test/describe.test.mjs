/**
 * Assertion-based tests for describe.mjs — no network, no I/O.
 */
import { readFileSync } from 'node:fs';
import {
  cleanText,
  humanName,
  paramSummary,
  summarize,
  providerDescription,
  describeCatalog,
} from '../src/describe.mjs';

function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`Assertion failed: ${message}\n  Expected: ${JSON.stringify(expected)}\n  Actual: ${JSON.stringify(actual)}`);
  }
}

// Load a sample of catalog rows for integration tests
const catalog = JSON.parse(readFileSync('data/catalog.json', 'utf8'));
const sampleEndpoints = catalog.endpoints.slice(0, 50);

console.log('Running tests...\n');

// ===== cleanText tests =====
console.log('Testing cleanText...');

assertEqual(
  cleanText('### Purpose:\n- Do something\n### Parameters:\n- param1\n### Return:\n- result'),
  'Do something param1 result',
  'cleanText strips boilerplate headings'
);

assertEqual(
  cleanText('**Bold** and *italic* with `code`'),
  'Bold and italic with code',
  'cleanText strips markdown bold/italic/code'
);

assertEqual(
  cleanText('| Header | Value |\n|--------|-------|\n| A | 1 |'),
  'Header Value A 1',
  'cleanText strips tables/pipes'
);

assertEqual(
  cleanText('<p>HTML <b>tags</b></p>'),
  'HTML tags',
  'cleanText strips HTML tags'
);

assertEqual(
  cleanText('Normal text with   multiple    spaces.'),
  'Normal text with multiple spaces.',
  'cleanText collapses whitespace'
);

assertEqual(
  cleanText('First sentence. Second sentence. Third sentence.'),
  'First sentence.  Second sentence.',
  'cleanText keeps at most 2 sentences'
);

const longText = 'A '.repeat(200); // ~400 chars
const cleaned = cleanText(longText);
assert(cleaned.length <= 280, 'cleanText hard caps at 280 chars');
assert(!cleaned.endsWith(' '), 'cleanText does not end mid-word (no trailing space)');
// With realistic words, should not end mid-word
const longText2 = 'This is a very long sentence with many words that should be capped properly. ';
const cleaned2 = cleanText(longText2.repeat(20));
assert(cleaned2.length <= 280, 'cleanText hard caps at 280 chars (real words)');
assert(!cleaned2.match(/\w+$/), 'cleanText does not end mid-word (real words)');

console.log('  cleanText tests passed\n');

// ===== humanName tests =====
console.log('Testing humanName...');

const ep1 = { path: '/api/v1/users/{id}', method: 'GET', name: '/api/v1/users/{id}', category: 'users' };
assert(!humanName(ep1).includes('/'), 'humanName never returns /');
assert(!humanName(ep1).includes('_'), 'humanName never returns _');
assertEqual(humanName(ep1), 'Read Users', 'humanName from path with placeholder');

const ep2 = { path: '/api/v1/billing/invoices', method: 'POST', name: '/api/v1/billing/invoices', category: 'billing' };
assertEqual(humanName(ep2), 'Create Billing Invoices', 'humanName from path POST');

const ep3 = { path: '/v2/products/list', method: 'GET', name: 'List Products', category: 'products' };
assertEqual(humanName(ep3), 'List Products', 'humanName uses existing human name');

const ep4 = { path: '/cfg/settings', method: 'PATCH', name: '/cfg/settings', category: 'config' };
assert(humanName(ep4).includes('Config'), 'humanName expands cfg abbreviation');

const ep5 = { path: '/del/item/{id}', method: 'DELETE', name: '/del/item/{id}', category: 'items' };
assert(humanName(ep5).includes('Delete'), 'humanName expands del abbreviation');

const ep6 = { path: '/api/v1/info', method: 'GET', name: '/api/v1/info', category: 'info' };
assert(humanName(ep6).includes('Information'), 'humanName expands info abbreviation');

const ep7 = { path: '/', method: 'GET', name: '/', category: 'root' };
assert(!humanName(ep7).includes('/'), 'humanName fallback no path');
assert(!humanName(ep7).includes('_'), 'humanName fallback no underscore');

const ep8 = { path: '/api/v1/search', method: 'GET', name: 'search_api', category: 'search' };
assert(!humanName(ep8).includes('_'), 'humanName strips underscores from name');
assert(!humanName(ep8).includes('/'), 'humanName strips slashes from name');

console.log('  humanName tests passed\n');

// ===== paramSummary tests =====
console.log('Testing paramSummary...');

const epNoInput = { input: {} };
assertEqual(paramSummary(epNoInput), 'No input.', 'paramSummary no input');

const epWithInput = {
  input: {
    queryParams: {
      type: 'object',
      properties: {
        username: { type: 'string', description: 'User name' },
        limit: { type: 'integer', description: 'Max results' },
      },
      required: ['username'],
    },
  },
};
const ps = paramSummary(epWithInput);
assert(ps.includes('username'), 'paramSummary includes param name');
assert(ps.includes('required'), 'paramSummary marks required');
assert(ps.includes('limit'), 'paramSummary includes optional param');
assert(ps.length <= 90, 'paramSummary capped at 90 chars');

console.log('  paramSummary tests passed\n');

// ===== summarize tests =====
console.log('Testing summarize...');

for (const e of sampleEndpoints) {
  const provider = catalog.providers.find(p => p.id === e.provider_id) || { name: e.provider_id };
  const s = summarize(e, provider.name);
  assert(s.length > 0, `summarize non-empty for ${e.name}`);
  assert(s.length < 320, `summarize < 320 chars for ${e.name} (got ${s.length})`);
  assert(!s.includes('###'), `summarize no boilerplate for ${e.name}`);
  assert(!s.includes('**'), `summarize no markdown for ${e.name}`);
}
console.log('  summarize tests passed on 50 samples\n');

// ===== providerDescription tests =====
console.log('Testing providerDescription...');

const providerShort = { id: 'test', name: 'Test', description: 'API' };
const epsForProvider = [
  { provider_id: 'test', category: 'users', path: '/users' },
  { provider_id: 'test', category: 'users', path: '/users/{id}' },
  { provider_id: 'test', category: 'posts', path: '/posts' },
];
const pd = providerDescription(providerShort, epsForProvider);
assert(pd.length > 30, 'providerDescription synthesizes when short');
assert(pd.includes('Test'), 'providerDescription includes provider name');
assert(pd.includes('3'), 'providerDescription includes endpoint count');
assert(pd.includes('Users') && pd.includes('Posts'), 'providerDescription includes top categories');

const providerGood = { id: 'test2', name: 'Test2', description: 'This is a perfectly good description that is long enough.' };
const pd2 = providerDescription(providerGood, []);
assertEqual(pd2, providerGood.description, 'providerDescription keeps good description');

console.log('  providerDescription tests passed\n');

// ===== describeCatalog tests =====
console.log('Testing describeCatalog...');

const described = describeCatalog(catalog);

// Check all endpoints have description_source
for (const e of described.endpoints) {
  assert(e.description_source, `endpoint ${e.name} has description_source`);
  assert(['upstream', 'cleaned', 'derived'].includes(e.description_source), `endpoint ${e.name} has valid source`);
}

// Check path-like names reduced
const pathLikeBefore = catalog.endpoints.filter(e => e.name && e.name.startsWith('/')).length;
const pathLikeAfter = described.endpoints.filter(e => e.name && e.name.startsWith('/')).length;
console.log(`  Path-like names: ${pathLikeBefore} → ${pathLikeAfter}`);
assert(pathLikeAfter < pathLikeBefore, 'Path-like names reduced');
assert(pathLikeAfter <= 10, 'Path-like names near zero');

// Check markdown leakage reduced (###|**|\|)
const mdBefore = catalog.endpoints.filter(e => e.description && /###|\*\*|\|/.test(e.description)).length;
const mdAfter = described.endpoints.filter(e => e.description && /###|\*\*|\|/.test(e.description)).length;
console.log(`  Markdown leakage (###|**|\|): ${mdBefore} → ${mdAfter}`);
assert(mdAfter <= 20, 'Markdown leakage near zero');

// Check boilerplate reduced
const bpBefore = catalog.endpoints.filter(e => e.description && /###\s*(Purpose|Parameters|Return)/i.test(e.description)).length;
const bpAfter = described.endpoints.filter(e => e.description && /###\s*(Purpose|Parameters|Return)/i.test(e.description)).length;
console.log(`  Boilerplate (### Purpose/Parameters/Return): ${bpBefore} → ${bpAfter}`);
assert(bpAfter === 0, 'Boilerplate eliminated');

// Check duplicates reduced
const descCountsBefore = new Map();
for (const e of catalog.endpoints) {
  const d = (e.description || '').toLowerCase().trim();
  descCountsBefore.set(d, (descCountsBefore.get(d) || 0) + 1);
}
const dupGroupsBefore = [...descCountsBefore.values()].filter(c => c > 1).length;

const descCountsAfter = new Map();
for (const e of described.endpoints) {
  const d = (e.description || '').toLowerCase().trim();
  descCountsAfter.set(d, (descCountsAfter.get(d) || 0) + 1);
}
const dupGroupsAfter = [...descCountsAfter.values()].filter(c => c > 1).length;
console.log(`  Duplicate groups: ${dupGroupsBefore} → ${dupGroupsAfter}`);
assert(dupGroupsAfter < dupGroupsBefore, 'Duplicate groups reduced');

// Check p90 length
const lengthsAfter = described.endpoints.map(e => (e.description || '').length).sort((a, b) => a - b);
const p90After = lengthsAfter[Math.floor(lengthsAfter.length * 0.9)];
console.log(`  p90 length: ${p90After}`);
assert(p90After < 320, `p90 length under 320 (got ${p90After})`);

// Check no description exceeds 320 chars
const maxLen = Math.max(...described.endpoints.map(e => (e.description || '').length));
console.log(`  max length: ${maxLen}`);
assert(maxLen <= 320, `max length under 320 (got ${maxLen})`);

console.log('\n✅ All tests passed!');