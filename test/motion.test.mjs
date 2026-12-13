// Phase P0: the route swap is one View Transition, guarded and skippable. Asserted
// against the shipped source (no browser here), so a dropped guard, a reordered
// swap or an ungated CSS clock fails in CI instead of on a phone.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const app = readFileSync(join(ROOT, 'public/app.js'), 'utf8');
const css = readFileSync(join(ROOT, 'public/style.css'), 'utf8');

// indexOf that names the missing literal in the failure message.
function at(src, needle, from = 0, where = 'file') {
  return after(src, needle, from, `${where} contains ${JSON.stringify(needle)}`);
}
function after(src, needle, from, message) {
  const i = src.indexOf(needle, from);
  assert.notEqual(i, -1, message);
  return i;
}

// The swap is a named closure so the animated and the plain path share one payload.
const swapStart = at(app, 'app.innerHTML = html', 0, 'app.js');
const painted = after(app, 'paintAccountLink()', swapStart, 'paintAccountLink() runs after app.innerHTML = html, not before it');
const scrolled = at(app, 'window.scrollTo(0, 0)', swapStart, 'app.js');
assert.ok(painted < scrolled, 'window.scrollTo(0, 0) runs after paintAccountLink()');
const swapped = at(app, 'lastPath = path', scrolled, 'app.js');
assert.doesNotMatch(app.slice(swapStart, swapped), /}/, 'the swap stays one block');

// The plain path survives outside the transition: the no-transition call plus the
// error view both assign app.innerHTML without a View Transition.
assert.match(app, /app\.innerHTML\s*=\s*html\b/, 'app.js keeps the direct app.innerHTML = html assignment');
assert.ok(app.match(/app\.innerHTML/g).length >= 2, 'app.js has another app.innerHTML assignment outside the transition');

// The transition takes that swap as its payload, and only behind both guards.
const transition = at(app, 'startViewTransition(swap)', scrolled, 'app.js swaps the block it just built');
const featureCheck = at(app, "typeof document.startViewTransition === 'function'", scrolled, 'app.js');
const reduceQuery = at(app, '(prefers-reduced-motion: reduce)', scrolled, 'app.js');
assert.ok(featureCheck > scrolled && featureCheck < transition, 'the startViewTransition feature check guards the call');
assert.ok(reduceQuery > scrolled && reduceQuery < transition, 'the reduce-motion query guards the call');
const fallback = at(app, 'swap();', scrolled, 'app.js keeps swap() as the instant fallback');
assert.ok(fallback < transition, 'the plain swap() fallback runs on the non-animated path');

assert.doesNotMatch(app, /<<<<<<</, 'app.js carries no conflict markers');

// The crossfade clock: one rule for both snapshots, 220 ms, under no-preference only.
const oldSnapshot = at(css, '::view-transition-old(root)', 0, 'style.css');
const newSnapshot = at(css, '::view-transition-new(root)', oldSnapshot, 'style.css');
assert.doesNotMatch(css.slice(oldSnapshot, newSnapshot), /[{}]/, 'both view-transition pseudo-elements are one rule');
const bodyStart = at(css, '{', newSnapshot, 'style.css');
const rule = css.slice(bodyStart, at(css, '}', bodyStart, 'style.css'));
assert.match(rule, /220ms/, 'the route crossfade runs 220ms');

const gate = css.lastIndexOf('@media (prefers-reduced-motion: no-preference)', oldSnapshot);
assert.notEqual(gate, -1, 'style.css gates the crossfade behind prefers-reduced-motion: no-preference');
assert.doesNotMatch(css.slice(gate, oldSnapshot), /}/, 'the view-transition rule sits inside that gate');

assert.equal(css.match(/{/g).length, css.match(/}/g).length, 'style.css braces balance');

// shortcut: source-level assertions only, upgrade to a headless click-through when a browser is guaranteed in CI
const check = spawnSync(process.execPath, ['--check', 'public/app.js'], { cwd: ROOT, encoding: 'utf8' });
assert.equal(check.status, 0, `node --check public/app.js parses: ${check.stderr || check.error?.message || `status ${check.status}`}`);

console.log('motion ok');
