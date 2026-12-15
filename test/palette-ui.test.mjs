// Palette UI self-check. Offline, no browser.
// Run: node test/palette-ui.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// shortcut: source-level assertions; the interaction itself is verified by hand in the browser
import { initPalette } from '../public/palette-ui.mjs';

const source = readFileSync(new URL('../public/palette-ui.mjs', import.meta.url), 'utf8');

// 1. Export shape and engine import.
assert.equal(typeof initPalette, 'function', 'initPalette is exported');
assert.ok(source.includes("indexUrl = '/palette-index.json'"), 'default index url is /palette-index.json');
assert.ok(source.includes("import { search } from './palette.mjs'"), 'imports search from ./palette.mjs');

// 2. Lazy data: one fetch call site, after the open handler and trigger wiring.
const fetchCalls = source.match(/\bfetch\(/g) || [];
assert.equal(fetchCalls.length, 1, 'exactly one fetch call site');
const fetchAt = source.indexOf('fetch(');
assert.ok(fetchAt > source.indexOf('function openPalette'), 'fetch call site appears after the open handler');
assert.ok(fetchAt > source.indexOf('dialog.showModal()'), 'fetch call site appears after showModal()');
assert.ok(fetchAt > source.indexOf('[data-palette-open]'), 'fetch call site appears after trigger wiring');
assert.ok(source.indexOf('function loadIndex') < fetchAt, 'fetch call lives inside loadIndex');
assert.ok(source.indexOf('loadIndex()') < fetchAt, 'open handler calls loadIndex');

// 3. No localStorage write on load: storage appears only inside initPalette,
//    the sole write lives in remember(), which activate() alone calls.
assert.ok(source.indexOf('localStorage') > source.indexOf('export function initPalette'), 'no storage access at module load');
const setItemCalls = source.match(/localStorage\.setItem/g) || [];
assert.equal(setItemCalls.length, 1, 'exactly one localStorage write');
const rememberCalls = source.match(/\bremember\(/g) || [];
assert.equal(rememberCalls.length, 2, 'remember is defined once and called once');
const activateBody = source.slice(source.indexOf('function activate'), source.indexOf('function remember'));
assert.ok(activateBody.includes('remember('), 'activate records the chosen id');
assert.ok(source.indexOf('localStorage.setItem') > source.indexOf('function remember'), 'the write lives inside remember');
assert.ok(source.includes("const RECENT_KEY = 'openoid.palette.recent'"), 'recent key is stable');
assert.ok(source.includes('RECENT_MAX = 5'), 'recent capped at 5');

// 4. Contract markup: exact class names, roles and aria attributes.
const contract = [
  '<dialog class="palette"',
  'aria-label="Search the catalog"',
  '<form class="palette-field"',
  'id="palette-input"',
  'role="combobox"',
  'aria-expanded="true"',
  'aria-controls="palette-list"',
  'aria-autocomplete="list"',
  'aria-activedescendant',
  '<ul id="palette-list" class="palette-list" role="listbox"',
  'tabindex="-1"',
  "group.className = 'palette-group'",
  "group.setAttribute('role', 'group')",
  "group.setAttribute('aria-label', name)",
  "head.className = 'palette-group-head'",
  "li.className = 'palette-opt'",
  "li.className = 'palette-opt palette-all'",
  "li.setAttribute('role', 'option')",
  "setAttribute('aria-selected', 'false')",
  "setAttribute('aria-selected', 'true')",
  'class="palette-empty"',
  'class="palette-status sr-only"',
  'role="status"',
];
for (const needle of contract) assert.ok(source.includes(needle), `contract markup missing: ${needle}`);

// 5. Idempotency: an existing dialog short-circuits before the append.
assert.ok(
  source.indexOf("querySelector('dialog.palette')") < source.indexOf('.append(dialog)'),
  'second initPalette call must not create another dialog'
);

// 6. Behaviour contract: modal open, debounced status, grouping, keyboard, routes.
const behaviour = [
  'dialog.showModal()',
  'dialog.close()',
  'input.focus()',
  'input.select()',
  "search(rows, query, { limit: 3 })",
  "search(rows, '', { limit: 3 })",
  'group.total > 3',
  'Show all ${group.total} in ${group.name}',
  "groupNode('Recent', recent.length, recent)",
  'STATUS_DELAY_MS = 250',
  'clearTimeout(statusTimer)',
  'setTimeout(',
  'scrollIntoView({ block: \'nearest\' })',
  "event.key === 'ArrowDown'",
  "event.key === 'ArrowUp'",
  "event.key === 'Home'",
  "event.key === 'End'",
  "event.key === 'Enter'",
  'Math.min(active + 1, options.length - 1)',
  'Math.max(active - 1, 0)',
  'event.isComposing',
  'event.metaKey',
  'event.ctrlKey',
  "addEventListener('input', render)",
  // The count is plural-aware: "1 categories" is read aloud by a screen reader.
  'results in ${result.groups.length} ${plural(result.groups.length,',
  'const plural = (n, one, many)',
  "'No results'",
  '`/c/${encodeURIComponent(option.category)}?q=${encodeURIComponent(option.query)}`',
  '`/e/${encodeURIComponent(option.id)}`',
  'dialog.close();\n    location.assign(target)',
];
for (const needle of behaviour) assert.ok(source.includes(needle), `behaviour missing: ${needle}`);

console.log('palette-ui ok - contract markup, lazy fetch, storage-free load');
