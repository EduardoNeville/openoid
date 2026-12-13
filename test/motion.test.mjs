// Phase P0: the route swap is one View Transition, guarded and skippable. Asserted
// against the shipped source (no browser here), so a dropped guard, a reordered
// swap or an ungated CSS clock fails in CI instead of on a phone.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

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

// ------------------------------------------------------- P1: the typesetting
const NO_PREF = '@media (prefers-reduced-motion: no-preference)';

// One token block, one declaration each: a second copy means the old hand-rolled
// values survived and the two clocks drift apart.
for (const token of ['--t-quick: 160ms', '--t-base: 240ms', '--ease-house:', '--ease-snap:', '--ease-enter:']) {
  const n = css.split(token).length - 1;
  assert.equal(n, 1, `style.css declares ${token} once (found ${n}); zero is a missing token, two a stale block left behind`);
}

// Every `selector { body }` pair, so a rule is inspected as a rule and not as a
// substring that happens to sit nearby.
function blocks(src) {
  return [...src.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: m[1].trim(), body: m[2], start: m.index, end: m.index + m[0].length,
  }));
}
const rules = blocks(css);
const ruleAt = (i) => {
  const rule = rules.find((r) => r.start <= i && i < r.end);
  assert.ok(rule, `offset ${i} of style.css sits inside one rule block`);
  return rule;
};
// The text between the braces that open at `open`, by counting depth.
function braced(src, open, where) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return src.slice(open + 1, i);
  }
  assert.fail(`${where}: braces close around offset ${open}`);
}
// The gate above an offset, plus the offset of its closing brace, so a rule written
// after the gate is not mistaken for one inside it.
function gateAt(src, i, where) {
  const open = src.lastIndexOf('@media', i);
  assert.notEqual(open, -1, `${where}: an @media gate precedes offset ${i}`);
  const brace = at(src, '{', open, `${where} @media gate`);
  return { prelude: src.slice(open, brace).replace(/\s+/g, ' ').trim(), close: brace + braced(src, brace, where).length + 2 };
}
function gateNoPref(src, i, where) {
  const gate = gateAt(src, i, where);
  assert.equal(gate.prelude, NO_PREF, `${where}: offset ${i} is gated by ${JSON.stringify(gate.prelude)}, not ${NO_PREF}`);
  assert.ok(i < gate.close, `${where}: offset ${i} is inside that gate, not after it`);
}

// The hero moves type with opacity and transform only: anything that touches the box
// reflows the first card, which is the one number P1 must not move.
const heroAt = at(css, '@keyframes hero-in', 0, 'style.css');
const heroBody = braced(css, at(css, '{', heroAt, 'style.css @keyframes hero-in'), 'style.css @keyframes hero-in');
for (const prop of ['width', 'height', 'top:', 'left:', 'margin', 'padding']) {
  assert.ok(!heroBody.includes(prop), `@keyframes hero-in animates opacity and transform only, never ${prop}`);
}
assert.match(heroBody, /opacity/, '@keyframes hero-in animates opacity');
assert.match(heroBody, /transform/, '@keyframes hero-in animates transform');

// Every application of it is gated behind no-preference and scoped to the un-entered
// document, so JS-off and reduce both paint the final frame.
const heroRefs = [...css.matchAll(/animation:\s*hero-in\b/g)].map((m) => m.index);
assert.ok(heroRefs.length >= 1, 'style.css applies @keyframes hero-in with animation: hero-in');
for (const i of heroRefs) {
  gateNoPref(css, i, 'style.css animation: hero-in');
  const rule = ruleAt(i);
  assert.match(rule.selector, /html:not\(\[data-entered\]\)/, `animation: hero-in is scoped to html:not([data-entered]), got ${JSON.stringify(rule.selector)}`);
}

// The first-page cascade: one stagger clock, capped in card() and gated the same way.
at(css, '@keyframes card-in', 0, 'style.css');
const cascade = rules.filter((r) => /\.grid\s*>\s*\.card\b/.test(r.selector) && /\bcard-in\b/.test(r.body));
assert.ok(cascade.length >= 1, '.grid > .card runs the card-in cascade');
assert.ok(cascade.every((r) => /calc\(var\(--i/.test(r.body)), '.grid > .card staggers rows on calc(var(--i ...))');
gateNoPref(css, cascade[0].start, 'style.css .grid > .card');

// Press scale, and no block that declares transition: twice — the later one silently wins.
const press = rules.filter((r) => /\.landing-btn:active\b/.test(r.selector) && /scale\(\s*0?\.97\s*\)/.test(r.body));
assert.ok(press.length >= 1, '.landing-btn:active presses to scale(.97)');
for (const rule of rules) {
  const declared = (rule.body.match(/transition\s*:/g) || []).length;
  assert.ok(declared <= 1, `${JSON.stringify(rule.selector)} declares transition: ${declared} times`);
}

// The entrance switch: set once on first paint and never removed — a removal would
// replay the hero on every navigation.
assert.equal((app.match(/data-entered/g) || []).length, 1, 'app.js sets data-entered exactly once (a second reference is a replay path)');
assert.doesNotMatch(app, /removeAttribute\(\s*['"`]data-entered/, 'app.js never removes data-entered');
const guard = at(app, 'if (lastPath === null)', 0, 'app.js');
const entered = at(app, 'data-entered', 0, 'app.js');
assert.ok(guard < entered, 'the if (lastPath === null) guard runs before data-entered is set');
const swapFn = at(app, 'const swap = () => {', 0, 'app.js');
assert.ok(swapFn < guard && guard < swapped, 'the data-entered guard sits inside the swap() closure, on first paint only');
const cardFn = at(app, 'function card(', 0, 'app.js');
const template = app.slice(at(app, '<article class="card"', cardFn, "card()'s article template"));
const openTag = template.slice(0, at(template, '>', 0, "card()'s <article> open tag"));
assert.match(openTag, /--i:\$\{Math\.min\(/, 'card() caps the cascade index with --i:${Math.min(index, ...)}');

// Budget: P1 costs ~0.6 KB gz; the cap leaves room for P2-P3 before the 60 KB ceiling.
const cssGz = gzipSync(readFileSync(join(ROOT, 'public/style.css')), { level: 9 }).length;
assert.ok(cssGz < 9200, `public/style.css gzips to ${cssGz} B, under the 9200 B P1 cap`);

// shortcut: source-level assertions only, upgrade to a headless click-through when a browser is guaranteed in CI
const check = spawnSync(process.execPath, ['--check', 'public/app.js'], { cwd: ROOT, encoding: 'utf8' });
assert.equal(check.status, 0, `node --check public/app.js parses: ${check.stderr || check.error?.message || `status ${check.status}`}`);

console.log('motion ok');
