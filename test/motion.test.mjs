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

// Every application of it is gated behind no-preference and is either the arrival
// (scoped to the un-entered document) or the empty state, which enters after
// navigation by design. Everything else is a replay path and fails.
const heroScope = (selector) => /html:not\(\[data-entered\]\)/.test(selector)
  || selector.split(',').pop().trim() === '.empty';
assert.equal(heroScope('.empty'), true, 'the empty state may reuse hero-in');
assert.equal(heroScope('header.top'), false, 'header.top { animation: hero-in } still fails the scope check');
const heroRefs = [...css.matchAll(/animation:\s*hero-in\b/g)].map((m) => m.index);
assert.ok(heroRefs.length >= 1, 'style.css applies @keyframes hero-in with animation: hero-in');
for (const i of heroRefs) {
  gateNoPref(css, i, 'style.css animation: hero-in');
  const rule = ruleAt(i);
  assert.ok(heroScope(rule.selector), `animation: hero-in is scoped to html:not([data-entered]) or .empty, got ${JSON.stringify(rule.selector)}`);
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

// --------------------------------------------------- P2: the registry's motion
// Every P2 hook is an attribute on <html>, so the CSS stays one selector deep and the
// JS never measures layout. Source-level, like P0 and P1.

// The arguments of the call whose "(" sits at `open`, by counting parentheses, so a
// listener's options are read as part of its registration even after a reformat.
function callArgs(src, open, where) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '(') depth++;
    else if (src[i] === ')' && --depth === 0) return src.slice(open + 1, i);
  }
  assert.fail(`${where}: parentheses close around offset ${open}`);
}

// 1. Masthead condensation: one scroll listener, registered passive, plus one load
// stamp so a reload that starts at 400 px already shows the condensed rule.
const scrolls = [...app.matchAll(/addEventListener\(\s*['"]scroll['"]/g)].map((m) => m.index);
assert.equal(scrolls.length, 1, `app.js registers one scroll listener, found ${scrolls.length}: a second one races data-scrolled`);
const scrollArgs = callArgs(app, at(app, '(', scrolls[0], 'app.js scroll listener'), 'app.js scroll listener');
assert.match(scrollArgs, /toggleAttribute\(\s*['"]data-scrolled['"]/, 'the scroll listener toggles data-scrolled');
assert.match(scrollArgs, /passive:\s*true\b/, 'the scroll listener is registered { passive: true }: the hairline is not worth a blocked scroll');
assert.match(app, /documentElement\.toggleAttribute\(\s*['"]data-scrolled['"]/, 'app.js stamps data-scrolled on load, before any scroll');
// Two, not one: the shipped code stamps the state on load and again in that single
// listener. A third reference is a second writer (another listener, or a render path).
const scrolledRefs = app.match(/data-scrolled/g) || [];
assert.equal(scrolledRefs.length, 2, `app.js names data-scrolled twice (the load stamp and that one listener), found ${scrolledRefs.length}: a third is a second writer`);

// 2. The copy shutter resets: the label returns after 1.6 s and the attribute that
// drives the flash is removed with it.
at(app, '_copyTimer', 0, 'app.js');
at(app, '1600', 0, 'app.js');
assert.match(app, /removeAttribute\(\s*['"]data-copied['"]/, 'app.js removes data-copied when the copy timer fires (a copy label that never resets)');
const copiedTouches = app.match(/data-copied|dataset\.copied/g) || [];
assert.equal(copiedTouches.length, 2, `app.js touches data-copied twice (the set on copy and the remove in the timer), found ${copiedTouches.length}: one alone leaves the label stuck on "Copied"`);

// 3. The pulse pauses in a hidden tab. Two references are correct, not one: the load
// stamp plus the listener's toggle (each `toggleAttribute('data-hidden', ...)` is a
// whole reference). One visibilitychange registration, or a second one re-toggles at
// random.
const hiddenRefs = app.match(/data-hidden/g) || [];
assert.equal(hiddenRefs.length, 2, `app.js names data-hidden twice (the load stamp and the visibilitychange toggle), found ${hiddenRefs.length}`);
assert.equal((app.match(/visibilitychange/g) || []).length, 1, 'app.js registers one visibilitychange listener');

// 4. The rule draws by scaleY inside the pseudo-element's own 1 px box, never by a box
// property: a growing masthead rule reflows band B, which P2 must not do.
const condensed = rules.filter((r) => /html\[data-scrolled\]/.test(r.selector) && /header\.top::after/.test(r.selector));
assert.equal(condensed.length, 1, `style.css has one html[data-scrolled] header.top::after rule, found ${condensed.length}`);
assert.match(condensed[0].body, /scaleY\(/, 'the condensed rule draws the hairline with scaleY()');
for (const prop of ['height', 'width', 'margin', 'padding']) {
  assert.ok(!condensed[0].body.includes(prop), `the condensed rule declares no ${prop}: changing the masthead box reflows band B`);
}
const hairline = rules.filter((r) => /header\.top::after/.test(r.selector));
const hairlineTransitions = hairline.flatMap((r) => [...r.body.matchAll(/transition\s*:\s*([^;}]+)/g)].map((m) => m[1]));
assert.equal(hairlineTransitions.length, 1, `header.top::after declares its transition once, found ${hairlineTransitions.length}: a second declaration silently wins`);
const hairlineProps = hairlineTransitions[0].split(',').map((part) => part.trim().split(/\s+/)[0]).filter(Boolean);
assert.ok(hairlineProps.length >= 1, 'header.top::after transitions something');
for (const prop of hairlineProps) {
  assert.ok(['transform', 'opacity'].includes(prop), `header.top::after transitions transform and opacity only, got ${JSON.stringify(prop)}: anything else repaints the sticky masthead while scrolling`);
}

// 5. A hidden tab freezes the pulse instead of blinking it at nobody.
const pausedPulse = rules.filter((r) => /html\[data-hidden\]/.test(r.selector) && /\.pulse\b/.test(r.selector));
assert.equal(pausedPulse.length, 1, `style.css has one html[data-hidden] .pulse rule, found ${pausedPulse.length}`);
assert.match(pausedPulse[0].body, /animation-play-state:\s*paused/, 'the hidden-tab rule pauses the pulse with animation-play-state: paused');

// 6. The empty state enters on the hero rung, under the gate, reusing @keyframes
// hero-in: a second keyframe would be a second arrival clock for the same move.
const emptyEnter = rules.filter((r) => r.selector.split(',').map((s) => s.trim()).includes('.empty')
  && /animation(-name)?\s*:\s*hero-in\b/.test(r.body));
assert.equal(emptyEnter.length, 1, `style.css gives .empty an animation that names hero-in, found ${emptyEnter.length}`);
gateNoPref(css, emptyEnter[0].start, 'style.css .empty');
assert.equal((css.match(/@keyframes hero-in\b/g) || []).length, 1, 'style.css defines @keyframes hero-in once (a copy for .empty is a duplicate arrival clock)');

// 7. The copy shutter in CSS: the attribute drives ink and a short flash, gated so
// reduce keeps the label change and drops the flash.
const copiedRules = rules.filter((r) => /\.ghost\[data-copied\]/.test(r.selector));
assert.ok(copiedRules.length >= 1, 'style.css styles .ghost[data-copied]');
const copiedAnimation = copiedRules.filter((r) => /animation\s*:/.test(r.body));
assert.equal(copiedAnimation.length, 1, `one .ghost[data-copied] rule animates the shutter, found ${copiedAnimation.length}`);
gateNoPref(css, copiedAnimation[0].start, 'style.css .ghost[data-copied]');

// -------------------------------------------- P3: the wire and the count answer
// P3 is the registry speaking: one strip of real provider names, and a total that
// ticks only when the number it counts actually changed. Source-level, like P0-P2.
const REDUCE = '@media (prefers-reduced-motion: reduce)';

// 1. One strip, home only, duplicated in the template rather than in the render
// path: two tracks of the same 40 names, so -50% lands on the same glyphs.
const wireDecl = at(app, 'const wire =', 0, 'app.js');
const wireStart = at(app, '<div class="wire"', wireDecl, 'app.js builds the wire');
// Nested templates end at `: '';`, not at the first backtick: pull the whole literal.
const wireEnd = at(app, ": '';", wireStart, 'app.js closes the wire with the empty fallback');
const wireBody = app.slice(wireStart, wireEnd);
const wireSrc = app.slice(wireDecl, wireEnd);
assert.equal((wireSrc.match(/aria-hidden="true"/g) || []).length, 1, `the wire is aria-hidden exactly once (found ${(wireSrc.match(/aria-hidden="true"/g) || []).length}): a hidden copy plus an announced copy reads the names twice`);
assert.equal((wireSrc.match(/\[0, 1\]\.map\(/g) || []).length, 1, 'the two tracks come from one [0, 1].map( over the same names');
assert.equal((wireBody.match(/class="wire-track"/g) || []).length, 1, `the mapped body is one .wire-track in source (found ${(wireBody.match(/class="wire-track"/g) || []).length}), cloned into two by [0, 1]`);
assert.match(wireSrc, /slice\(0, 40\)/, 'the strip slices the provider list (slice(0, 40)) instead of shipping all 152 names');
assert.match(wireSrc, /mode === 'marketplace'/, 'the wire is home-only: the mode === \'marketplace\' guard sits in the same expression');
assert.ok(at(app, "mode === 'marketplace'", wireDecl, 'app.js') < wireStart, 'the home-only guard is decided before the template it guards');
assert.doesNotMatch(wireSrc, /;/, 'guard, slice and template are one expression, so neither can be dropped alone');

// 2. Nothing in the strip can take focus: aria-hidden content that is keyboard
// reachable is a trap, and the duplicate track would double every stop.
assert.doesNotMatch(wireBody, /<a |<button/, 'the wire templates text only: no <a and no <button inside aria-hidden="true"');

// 3. The count answer: one writer of lastTotal, one emitter of the tick, and the
// write ordered after the string it compares against.
assert.equal((app.match(/\blet lastTotal\b/g) || []).length, 1, 'app.js declares lastTotal once (a second declaration is a second writer)');
// The brief guessed two `data-tick` references; the shipped code emits it from the
// single ternary below, so one is the correct count. A second is a second flash.
const tickRefs = app.match(/data-tick/g) || [];
assert.equal(tickRefs.length, 1, `app.js names data-tick once (the one ternary that emits it), found ${tickRefs.length}`);
const tickAssign = at(app, 'const tick =', 0, 'app.js');
assert.match(app.slice(tickAssign, at(app, ';', tickAssign, 'app.js tick ternary')), /lastTotal !== null && lastTotal !== total/, 'the tick fires only when the total actually changed: not on first paint, not on a page turn');
const headTpl = at(app, 'const resultsHead =', 0, 'app.js');
const totalWrite = at(app, 'lastTotal = total', headTpl, 'app.js records lastTotal = total after the resultsHead template');
assert.equal((app.match(/lastTotal = total/g) || []).length, 1, 'app.js assigns lastTotal = total once');
assert.ok(headTpl < totalWrite, `lastTotal = total (offset ${totalWrite}) runs after the resultsHead template (offset ${headTpl}): a flash decided before the string is built would be off by one render`);

// 4. The wire's CSS: one paused clock, one running rule, transform-only keyframes,
// and a reduce branch that removes the motion and the duplicate rather than hiding it.
// Scoped to .wire-inner: P2's hidden-tab pulse declares paused too, and that one
// is a different clock.
const wireRules = rules.filter((r) => /\.wire-inner\b/.test(r.selector));
const pausedWire = wireRules.filter((r) => /animation-play-state:\s*paused/.test(r.body));
assert.equal(pausedWire.length, 1, `one .wire-inner rule declares animation-play-state: paused, found ${pausedWire.length}`);
assert.equal(pausedWire[0].selector, '.wire-inner', `the paused clock is .wire-inner, got ${JSON.stringify(pausedWire[0].selector)}`);
const runningWire = wireRules.filter((r) => /animation-play-state:\s*running/.test(r.body));
assert.equal(runningWire.length, 1, `exactly one later rule sets animation-play-state: running, found ${runningWire.length}: a second one drifts at the wrong moment`);
assert.ok(runningWire[0].start > pausedWire[0].start, 'the running rule comes after the paused one, so it wins the cascade');
assert.match(runningWire[0].selector, /:hover/, 'the wire runs on :hover');
assert.match(runningWire[0].selector, /:focus-within/, 'the wire also runs on :focus-within: the keyboard gets the same affordance as the pointer');

const driftAt = at(css, '@keyframes wire-drift', 0, 'style.css');
const driftBody = braced(css, at(css, '{', driftAt, 'style.css @keyframes wire-drift'), 'style.css @keyframes wire-drift');
assert.match(driftBody, /transform/, '@keyframes wire-drift drifts with transform');
for (const prop of ['left', 'margin', 'width']) {
  assert.ok(!driftBody.includes(prop), `@keyframes wire-drift never animates ${prop}: a box property on the strip reflows the catalog below it`);
}

const dedupe = at(css, '.wire-track + .wire-track', 0, 'style.css hides the duplicate track under reduce');
const wireGateOpen = css.lastIndexOf('@media', dedupe);
const wireGate = gateAt(css, dedupe, 'style.css .wire-track + .wire-track');
assert.equal(wireGate.prelude, REDUCE, `the wire's static branch is the ${REDUCE} gate, not the no-preference one; got ${JSON.stringify(wireGate.prelude)}`);
assert.ok(dedupe < wireGate.close, 'the duplicate-track rule sits inside that gate');
const wireReduceRules = rules.filter((r) => r.start > wireGateOpen && r.end <= wireGate.close);
const stopped = wireReduceRules.filter((r) => r.selector === '.wire-inner' && /animation:\s*none/.test(r.body));
assert.equal(stopped.length, 1, `reduce sets .wire-inner { animation: none } once, found ${stopped.length}`);
assert.equal(wireReduceRules.filter((r) => /\.wire-track \+ \.wire-track/.test(r.selector) && /display:\s*none/.test(r.body)).length, 1, 'reduce hides the duplicate track with .wire-track + .wire-track { display: none }');

// 5. The count flash is colour only, and only when motion is welcome.
const tickRule = rules.filter((r) => /strong\[data-tick\]/.test(r.selector) && /animation\s*:/.test(r.body));
assert.equal(tickRule.length, 1, `one rule flashes strong[data-tick], found ${tickRule.length}`);
gateNoPref(css, tickRule[0].start, 'style.css strong[data-tick]');
const countAt = at(css, '@keyframes count-tick', 0, 'style.css');
const countBody = braced(css, at(css, '{', countAt, 'style.css @keyframes count-tick'), 'style.css @keyframes count-tick');
assert.match(countBody, /color/, '@keyframes count-tick ticks the ink');
for (const prop of ['transform', 'opacity', 'background', 'width', 'height', 'filter']) {
  assert.ok(!countBody.includes(prop), `@keyframes count-tick animates colour only, never ${prop}: the number must not move while it is being read`);
}

// Budget: P1 costs ~0.6 KB gz; the cap leaves room for P2-P3 before the 60 KB ceiling.
const cssGz = gzipSync(readFileSync(join(ROOT, 'public/style.css')), { level: 9 }).length;
assert.ok(cssGz < 9200, `public/style.css gzips to ${cssGz} B, under the 9200 B P1 cap`);

// ---------------------------------------- P4: one title travels from card to page
// P4 is the shared element: at the click the card's own <h3> takes the page title's
// view-transition-name, so the two snapshots morph in place instead of crossfading.
// Source-level, like P0-P3.

// 1. One name, declared once, on the selector that carries it on every route. The
// name is the contract with the JS below: two spellings morph nothing, silently.
const p4Decl = rules.filter((r) => /view-transition-name\s*:/.test(r.body));
assert.equal(p4Decl.length, 1, `style.css has one rule declaring view-transition-name, found ${p4Decl.length}: a second selector names a second element for the same move`);
assert.match(p4Decl[0].selector, /\.page-title$/, `the shared element is .page-title, got ${JSON.stringify(p4Decl[0].selector)}`);
const p4CssName = /view-transition-name:\s*([\w-]+)\s*;/.exec(p4Decl[0].body);
assert.ok(p4CssName, '.page-title declares view-transition-name: <name>; with a semicolon');
assert.equal((css.match(/view-transition-name/g) || []).length, 1, `style.css names view-transition-name once in the whole file, found ${(css.match(/view-transition-name/g) || []).length}`);
gateNoPref(css, p4Decl[0].start, 'style.css .page-title');

// 2. The tag is set at click time by the one listener, never shipped on every card:
// a name on 40 cards at once would morph whichever the browser picked.
const p4Count = (needle) => app.split(needle).length - 1;
assert.equal(p4Count("closest('.card')"), 1, `app.js calls closest('.card') once, found ${p4Count("closest('.card')")}`);
assert.equal(p4Count(`closest('a[href^="/e/"]')`), 1, `app.js calls closest('a[href^="/e/"]') once, found ${p4Count(`closest('a[href^="/e/"]')`)}: only the endpoint link starts the morph, not the provider or open links`);
assert.equal(p4Count('view-transition-name'), 1, `app.js names view-transition-name once, found ${p4Count('view-transition-name')}`);
const p4Click = at(app, "app.addEventListener('click'", 0, 'app.js');
const p4Body = callArgs(app, at(app, '(', p4Click, "app.js P4 click listener"), 'app.js P4 click listener');
const p4Set = /querySelector\(\s*['"]h3['"]\s*\)[\s\S]{0,12}?setProperty\(\s*['"]view-transition-name['"]\s*,\s*['"]([\w-]+)['"]/.exec(p4Body);
assert.ok(p4Set, "the listener sets the name with setProperty( on the card's own querySelector('h3'), so the tagged element is the title and not the card box");
assert.equal(p4Set[1], p4CssName[1], `app.js tags ${JSON.stringify(p4Set[1])} but style.css names ${JSON.stringify(p4CssName[1])}: the two spellings must match or nothing morphs`);
const p4CardFn = at(app, 'function card(', 0, 'app.js');
const p4CardBody = app.slice(p4CardFn, at(app, '\nfunction ', p4CardFn, 'app.js the function after card()'));
assert.doesNotMatch(p4CardBody, /view-transition-name/, "card()'s template ships no view-transition-name: the name is set on click, not on every rendered card");

// 3. On #app, not on document: the event bubbles through #app before the router
// below reads it, so the tag exists before navigate() starts the transition.
assert.equal(p4Count("app.addEventListener('click'"), 1, `app.js registers one app-scoped click listener, found ${p4Count("app.addEventListener('click'")}`);
const p4Line = app.slice(app.lastIndexOf('\n', p4Click) + 1, at(app, '\n', p4Click, 'app.js P4 click listener line'));
assert.match(p4Line, /^\s*app\.addEventListener\('click'/, `the listener is registered on app, got ${JSON.stringify(p4Line.trim())}`);
assert.doesNotMatch(p4Line, /document\./, 'the tagging listener is not registered on document: nothing else may tag a card title');
assert.equal(p4Count("document.addEventListener('click'"), 1, 'the document click router stays as it was, one registration');
assert.ok(p4Click < at(app, "document.addEventListener('click'", 0, 'app.js'), 'the #app listener is registered before the document router, so it runs first');

// Budget: P4 spends one CSS declaration and one listener; the caps still hold.
const appGz = gzipSync(readFileSync(join(ROOT, 'public/app.js')), { level: 9 }).length;
assert.ok(cssGz < 9200, `public/style.css gzips to ${cssGz} B after P4, under the 9200 B cap`);
assert.ok(appGz < 20000, `public/app.js gzips to ${appGz} B after P4, under the 20000 B cap`);
console.log(`p4 gz: css ${cssGz} B, app ${appGz} B`);

// shortcut: source-level assertions only, upgrade to a headless click-through when a browser is guaranteed in CI
const check = spawnSync(process.execPath, ['--check', 'public/app.js'], { cwd: ROOT, encoding: 'utf8' });
assert.equal(check.status, 0, `node --check public/app.js parses: ${check.stderr || check.error?.message || `status ${check.status}`}`);

console.log('motion ok');
