# 12 — Techniques: what the platform actually ships

Measured 2026-12-13 against real data, not recall: `caniuse/data.json` (4,897,952 B, 554 features, updated 2026-12-11),
`mdn/browser-compat-data` (`__compat.support.*.version_added`), and `api.webstatus.dev/v1/features/{id}` (Baseline + dates).
Every version number below is a literal field from those files. Ours for scale: `style.css` 6,888 B gzip, `app.js` 18,064 B gzip.

## Personality verdict

The reference set has no personality of its own — MDN animates nothing, caniuse is a static support matrix, CSS-Tricks is
content-first with a nav that fades — so the only personality in play is ours, and the platform hands us its limit in one
number: scroll-driven animations land in Chrome 115 (2023-07-18), Safari **26** (2025-09-15) and Firefox **159**
(2026-10-27), i.e. *not* in the Safari 18 / Firefox 128 floor. A printed exchange ledger stays a ledger because its
liveliness is compositor-only, progressive, and still readable when every animation is deleted; the "tier-one liveliness"
we want is choreography, not effects, and choreography costs 0 KB of JS.

## 1 · Browser baseline for our floor (Chrome 115+ / Safari 18+ / Firefox 128+)

| Feature | Chrome | Safari | Firefox | Baseline | caniuse global | Fallback we write | Verdict for us |
|---|---|---|---|---|---|---|---|
| `animation-timeline: view()` / `scroll()` | 115 | **26** | **159** | newly 2026-10-27 | n/a (untracked) | `IntersectionObserver` + 4-line class | **Enhancement only.** Below floor in 2 of 3 |
| same-doc View Transitions (`view-transition-name`) | 111 | 18 | 144 | newly 2025-10-14 | 93.33% | plain re-render; 120 ms fade | **Use once** (route change) |
| cross-document VT | 126 | 18.2 | 162 | newly 2026-12-08 | 88.36% | none needed (same-doc only) | Avoid — MPA only |
| `@starting-style` | 117 | 17.5 | 129 | newly 2024-08-06 | n/a | first-frame class toggle | **Use** — enter transitions w/o JS |
| `transition-behavior: allow-discrete` | 117 | 17.4 | 129 | newly 2024-08-06 | n/a | instant hide + 0 ms | **Use** — exit fades on `display`/`popover` |
| `:has()` | 105 | 15.4 | 121 | widely 2023-12-19 | **96.04%** | sibling class from JS | **Use freely** |
| container queries (`@container`) | 105 | 16 | 110 | widely 2023-02-14 | 95.96% | media queries | **Use** — one sidebar→drawer switch |
| subgrid | 117 | 16 | 71 | widely 2023-09-15 | 94.74% | nested explicit tracks | Use in the row grid |
| `text-wrap: balance` | 114 | 17.5 | 121 | widely 2024-05-13 | 89.54% (+4.4 partial) | none | **Use** on h1 only |
| `text-wrap: pretty` | 117 | **26** | **no** | not Baseline | n/a | none | Avoid |
| `interpolate-size: allow-keywords` | 129 | **no** | **no** | limited | n/a | `grid-template-rows: 0fr→1fr` | **Avoid** |
| `@property` | 85 | 16.4 | 128 | not Baseline-tagged | n/a | static value | **Use** (color/angle only) |
| `linear()` easing | 113 | 17.2 | 112 | not Baseline-tagged | n/a | `cubic-bezier()` | Use, 1–2 curves |
| `anchor-positioning` | 125 → 157 (full) | 27 | 162 | newly 2026-12-08 | **5.55% full / 82.4% partial** | absolute + transform | **Avoid** |
| `popover` | 116 | 17 | 125 | newly 2025-01-27 | n/a | `<dialog>` (widely 2022-03-14) | **Use**, dialog fallback |
| `dialog` | 37 | 15.4 | 98 | widely 2022-03-14 | 97.24% | anchor block | Safe |
| `font-variant-numeric` | 52 | 9.1 | 34 | widely 2020-01-15 | **97.35%** | `font-feature-settings` (we ship both) | **Use always** |
| `color-mix()` | 111 | 16.2 | 113 | widely 2023-11-09 | n/a | precomputed hex | Use — we already do |
| `oklch()` | 111 | 15.4 | 113 | not tagged | n/a | hex | Only if we need perceptual ramps |
| `prefers-reduced-motion` | — | — | — | — | 97.32% | — | Mandatory on every effect |

Consequences for the build: (a) every scroll effect must be `@supports (animation-timeline: view())`-gated and degrade to
"already visible"; (b) `@starting-style` is the only enter-transition primitive that is fully inside the floor, so it carries
the load choreography; (c) View Transitions is the only modern primitive that sits *inside* the floor (Safari 18), which is
why it is the one effect worth ceremony.

## 2 · Twenty-four techniques by job

Each block is runnable as-is. Cost = the property that actually moves. Every snippet assumes reduced motion is handled by the
global block in §9 (or its own guard where it is listed).

### Entrance choreography

**1 · Enter-rise** — `job` entrance · `cost` composite · **use**
```css
.row { transition: opacity .24s ease-out, transform .24s cubic-bezier(.2,.8,.2,1); }
@starting-style { .row { opacity: 0; transform: translateY(6px); } }
```

**2 · Stagger without JS** — `job` entrance · `cost` composite · **use on ≤30 rows**
```css
.row { animation: rise .32s cubic-bezier(.2,.8,.2,1) backwards; animation-delay: calc(var(--i, 0) * 35ms); }
@keyframes rise { from { opacity: 0; transform: translateY(8px); } }
```
`--i` set inline at render; `backwards` holds the start state during the delay. 30 rows = 1.05 s tail, keep the cap.

**3 · Route morph (View Transition)** — `job` entrance/state · `cost` composite snapshot · **use once**
```css
::view-transition-old(root) { animation: vt-out .16s ease-in both; }
::view-transition-new(root) { animation: vt-in .22s ease-out both; }
@keyframes vt-out { to { opacity: 0; } }
@keyframes vt-in { from { opacity: 0; } }
```
```js
if (document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches)
  document.startViewTransition(() => render());
else render();
```

### Scroll-linked storytelling

**4 · Reveal on entry (progressive)** — `job` reveal · `cost` composite · **enhancement only**
```css
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .rev { animation: reveal-rise linear both; animation-duration: 1ms; animation-timeline: view();
           animation-range: entry 10% cover 28%; }
  }
}
@keyframes reveal-rise { from { opacity: 0; transform: translateY(10px); } }
```
Firefox 159 / Safari 26 only. `animation-duration: 1ms` is the cross-engine requirement for progress-based timelines
(CSS-Tricks states it verbatim for named timelines: *"animation-duration: 1ms; /* Firefox requires this */"*).
Below that, `.rev` is simply visible — never gate content on it.

**5 · Scroll progress hairline** — `job` progress · `cost` composite · **use**
```css
.prog { position: fixed; inset: 0 0 auto; height: 2px; background: var(--accent);
        transform-origin: 0 50%; animation: grow linear both; animation-duration: 1ms;
        animation-timeline: scroll(root block); }
@keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
```
Chrome-only as written; add the 6-line `scrollY / (scrollHeight - innerHeight)` fallback guarded by `CSS.supports`.

**6 · Pinned chapter rail** — `job` storytelling · `cost` none (layout) · **use once**
```css
.chapter { position: sticky; top: 64px; height: calc(100vh - 64px); }
.spread { min-height: 120vh; }
```

**7 · CSS ticker (no JS, no duplication of markup per frame)** — `job` data drift · `cost` composite · **use once**
```css
.tick { display: flex; overflow: hidden; --gap: 32px; }
.tick-track { display: flex; gap: var(--gap); flex: none; animation: slide 42s linear infinite; }
.tick:hover .tick-track { animation-play-state: paused; }
@keyframes slide { to { transform: translateX(-100%); } }
```
Needs the track rendered twice and `aria-hidden` on the clone; `translateX(-100%)` of one track is seamless only if the gap
is inside the track (`padding-inline-end: var(--gap)`).

### Hover / press / focus

**8 · Rule that draws** — `job` affordance · `cost` composite · **use**
```css
a.rule { position: relative; }
a.rule::after { content: ""; position: absolute; inset: auto 0 -1px; height: 1px; background: currentColor;
                transform: scaleX(0); transform-origin: 0 50%; transition: transform .18s ease-out; }
a.rule:hover::after, a.rule:focus-visible::after { transform: scaleX(1); }
```

**9 · Card lift** — `job` affordance · `cost` paint (shadow) · **use on ≤12 visible cards, never in the row list**
```css
.card:hover { transform: translateY(-1px); box-shadow: 0 1px 0 var(--ink), 0 10px 24px -20px #161a21aa; }
```

**10 · Focus ring that never shifts layout** — `job` focus · `cost` paint · **use, mandatory**
```css
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
```

**11 · Magnetic pull** — `job` delight · `cost` JS per `pointermove` + transform · **avoid**
```js
el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect();
  el.style.transform = `translate(${(e.clientX - r.x - r.width/2)*.12}px, ${(e.clientY - r.y - r.height/2)*.12}px)`; });
```
Two layout reads per move, and it fights the one thing the ledger needs: predictability.

### Data aliveness

**12 · Odometer digit column** — `job` number change · `cost` composite · **use once**
```css
.dig { display: inline-block; height: 1em; line-height: 1; overflow: hidden; font-variant-numeric: tabular-nums; }
.dig > b { display: block; transition: transform .35s cubic-bezier(.2,.8,.2,1); }
```
```js
dig.querySelector('b').style.transform = `translateY(${-digit}em)`;
```

**13 · Count-up (rAF, tabular)** — `job` first paint · `cost` main thread 600 ms · **use once**
```js
const t0 = performance.now(), dur = 600, v = +el.dataset.n;
requestAnimationFrame(function f(t){ const p = Math.min(1, (t - t0) / dur);
  el.textContent = Math.round(v * (1 - (1 - p) ** 3)).toLocaleString('en-US');
  if (p < 1) requestAnimationFrame(f); });
```
Width is stable because `.stat .n` is already `lining-nums tabular-nums` (style.css:231).

**14 · Liveness pulse** — `job` status · `cost` composite · **keep existing**
Our `.pulse` is `animation: pulse 2.4s infinite` on `opacity` only (style.css:141) — correct as-is; nothing to add.

**15 · Value flash on change** — `job` number change · `cost` paint, one element · **use**
```css
@property --flash { syntax: "<color>"; inherits: false; initial-value: #223f8a00; }
.n { background-color: var(--flash); transition: --flash .6s ease-out; }
.n[data-changed] { --flash: #223f8a1f; }
```
Registered custom property = animatable color; no layout, no extra element.

### Texture / atmosphere

**16 · Grain layer** — `job` texture · `cost` one fixed blended layer · **use once, test on SwiftShader**
```css
body::before { content: ""; position: fixed; inset: 0; pointer-events: none; opacity: .035;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)'/%3E%3C/svg%3E"); }
```
No `mix-blend-mode` — blend forces the whole page into one stacking context and re-composites every scroll frame.

**17 · Gradient drift** — `job` atmosphere · `cost` **paint of the full element every frame** · **avoid**
```css
@property --a { syntax: "<angle>"; inherits: false; initial-value: 0deg; }
.mesh { background: conic-gradient(from var(--a), #f3efe5, #e9e3d6, #f3efe5);
        animation: drift 18s linear infinite; }
@keyframes drift { to { --a: 360deg; } }
```
A repainting 1440×400 band costs more than every transform in this document combined; a 2-stop static gradient plus grain
reads the same.

**18 · Rule draws on load** — `job` entrance punctuation · `cost` composite · **use**
```css
.hr { height: 1px; background: var(--ink); transform-origin: 0 50%;
      animation: rule-draw .28s cubic-bezier(.2,.8,.2,1) .12s backwards; }
@keyframes rule-draw { from { transform: scaleX(0); } }
```

### Navigation / state

**19 · Row expands in place** — `job` state · `cost` **layout every frame** · **use on one row, never in a list loop**
```css
.body { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .24s cubic-bezier(.2,.8,.2,1); }
.row[open] .body { grid-template-rows: 1fr; }
.body > div { overflow: hidden; }
```
`interpolate-size` is Chrome 129 only, so keywords are out; `0fr→1fr` is the portable route.

**20 · Command palette as popover** — `job` navigation · `cost` composite · **use**
```css
[popover] { inset: 0; margin: 12vh auto auto; width: min(560px, 92vw); padding: 0;
            border: 1px solid var(--ink); background: var(--paper); color: var(--ink);
            transition: opacity .18s ease-out, transform .18s cubic-bezier(.2,.8,.2,1),
                        display .18s allow-discrete, overlay .18s allow-discrete; }
@starting-style { [popover]:popover-open { opacity: 0; transform: translateY(-4px); } }
[popover]:not(:popover-open) { opacity: 0; }
[popover]::backdrop { background: #161a2126; }
```

**21 · `:has()` state, no JS class** — `job` state · `cost` paint · **use**
```css
.card:has(a:hover) { background: var(--paper-2); }
.panel:has(input:focus-visible) { border-color: var(--accent); }
```

### Feedback

**22 · Copy confirm** — `job` feedback · `cost` text only · **use**
```js
btn.addEventListener('click', async () => { await navigator.clipboard.writeText(code);
  btn.textContent = 'copied'; btn.dataset.done = '1';
  setTimeout(() => { btn.textContent = 'copy'; delete btn.dataset.done; }, 1200); });
```
Pair with `aria-live="polite"` on the button's label, not a toast.

**23 · Exit that fades (allow-discrete)** — `job` feedback · `cost` composite · **use**
```css
.toast { opacity: 1; transition: opacity .18s ease-in, display .18s, overlay .18s;
         transition-behavior: allow-discrete; }
.toast[hidden] { opacity: 0; display: none; }
```

**24 · Success tick draws** — `job` feedback · `cost` composite · **use once**
```css
.tick-mark path { stroke-dasharray: 14; stroke-dashoffset: 14;
                  animation: tick-draw .26s ease-out .05s forwards; }
@keyframes tick-draw { to { stroke-dashoffset: 0; } }
```

## 3 · Cost on a 4,500-row list

| Technique | Animates | Per-row safe? | 4,500 rows |
|---|---|---|---|
| 1 enter-rise, 2 stagger | transform, opacity | yes | 4,500 concurrent transitions ≈ 90 MB of layers — cap the window at 30 rows |
| 4 `view()` reveal | transform | yes, but 4,500 timelines | avoid on rows; fine on ≤20 sections |
| 5 progress hairline | transform (fixed el) | — | free |
| 7 ticker | transform | — | free (one element) |
| 8 rule draw | transform on `::after` | yes | free |
| 9 card lift | box-shadow + transform | no | one shadow paint per hover, but 4,500 shadowed nodes cost paint memory at rest; hover-only, or restrict to `.card:hover` |
| 12 odometer, 13 count-up | transform / text | no | one live figure, never in the list |
| 15 value flash | background-color | yes | 1 paint per changed node |
| 16 grain | static bitmap layer | yes | one 120 px tile, no per-row cost |
| 17 gradient drift | conic repaint | — | kills scroll on SwiftShader |
| 19 row expand | **grid-template-rows** | one row | layout of that row + following rows; acceptable for one |
| 20 popover | transform, opacity | — | free |
| backdrop-filter | — | — | absent here on purpose: full-screen blur = per-frame readback |

Rule: anything that animates `width/height/top/left/grid-template-rows` is allowed on **one** element the user is actively
manipulating (19) and nowhere else; everything ambient is `transform`/`opacity` only.

## 4 · Motion tokens

| Token | Value | Feels like |
|---|---|---|
| `--t-micro` | 90 ms | key click, chip press |
| `--t-quick` | 160 ms | hover, focus, underline |
| `--t-base` | 240 ms | row enter, panel swap |
| `--t-slow` | 420 ms | section reveal, route fade |
| `--t-ceremonial` | 700 ms | hero sequence total (last paint ≈ 760 ms; never one property) |

| Easing | Value | Use |
|---|---|---|
| snap | `cubic-bezier(.2,.8,.2,1)` | press, chip, digit roll |
| enter | `cubic-bezier(.16,.84,.44,1)` | anything arriving |
| exit | `cubic-bezier(.4,0,1,1)` | anything leaving |
| settle | `cubic-bezier(.34,1.16,.64,1)` | the one overshoot, hero rule |
| drift | `linear` | ticker, progress |
| reveal | `linear(0, .12 18%, .52 46%, .86 72%, 1)` | view()-driven opacity |

| Semantic pair | Animation | Reads as |
|---|---|---|
| enter | `opacity 0→1`, `translateY(6px→0)`, 240 ms enter | "this is new" |
| exit | `opacity 1→0`, 160 ms exit, no movement | "gone, no ceremony" |
| settle | `scaleX(0→1)`, 280 ms settle | "a rule is being typeset" |
| snap | `translateY` 90 ms snap | "the key bottomed out" |
| drift | `translateX(-100%)` 42 s linear | "the wire is live" |
| reveal | `view()` + `linear()` | "the page continues below" |

## 5 · Choreography cookbook

Hero, ≈760 ms to last paint, zero CLS (all transform/opacity; heights reserved by the static layout):

| t (ms) | Element | Motion | Ends |
|---|---|---|---|
| 0 | `.eyebrow` | opacity 0→1, 150 ms | 150 |
| 40 | `h1#landing-title` | opacity + `translateY(8px)`, 280 ms enter | 320 |
| 110 | rule above statement | `scaleX(0→1)`, 240 ms settle | 350 |
| 190 | `.landing-statement` | opacity 0→1, 220 ms | 410 |
| 300 | `.landing-cta` | opacity + 4 px rise, 180 ms | 480 |
| 420 | `.desk` search | opacity only (input tappable at t=420) | 540 |
| 560 | first `.card` row | enter-rise 200 ms; **last paint at 760 ms** | 760 |

Cap: everything after the fold uses technique 4's reveal, never the hero timings. Fonts: none loaded (system serif/mono), so no FOUT
to schedule around — the whole sequence is safe to start at first paint.

Alternatives and their feel:
- **Ledger-first** — first data row at t=0, copy fades in behind it. Reads as "the index exists, the manifesto is secondary";
  best for a returning audience, worst for a first-time reader.
- **Print-then-ink** — rules draw first (0–280), text appears 120 ms later. Most literal to the printed-exchange idea, slowest
  to legible copy; use only on `/about`.
- **No stagger** — one 160 ms fade for the whole hero block. Reads as confidence; a single transition is cheaper than seven
  and looks intentional, but loses the "typesetting" metaphor.

## 6 · Aliveness without animation

1. **Age stamps that are true.** One 30 s timer re-renders text only.
```js
setInterval(() => document.querySelectorAll('[data-ts]').forEach(n =>
  n.textContent = rel(Date.now() - +n.dataset.ts)), 30000);
```
2. **A figure that is always "as of".** `1,247 indexed · 12:04 UTC` in the results head — static text, updated per fetch.
3. **Bars that are values, not animations.** Width computed once: `<i style="width:62%">` — no transition, still a chart.
4. **One rotating line.** Swap `textContent` every 4 s in a fixed-height slot: `now indexing: vercel/mcp`.
5. **`content-visibility: auto` on the list** — off-screen rows cost nothing; scrolling past 4,500 rows measures like 200.
```css
.card { content-visibility: auto; contain-intrinsic-size: auto 72px; }
```
6. **Pinned gutter preview.** `position: sticky` field list beside the row list updates via `:has(a:hover)` — motionless
   reaction to the pointer, and it is the one affordance that makes a printed index feel handled.

## 7 · Steal these six, on our page

1. Enter-rise (technique 1) — first `.card` row, 560 ms in.
2. Route morph (3) — `/` → `/e/:id`, the only ceremonial motion.
3. Rule-draw (18) — the `border-bottom: 2px` under `.results-head`, on load and on search.
4. Count-up (13) — `.stat .n` on the landing page, once.
5. Popover palette (20) — `/` key, replaces nothing, sits over the list.
6. Grain (16) — one layer on `body::before`, 3.5% opacity.

## 8 · Do not copy

- **Gradient drift / mesh (17)** — full-band repaint per frame; we ship no GPU, and a static 2-stop gradient is
  indistinguishable at our contrast levels.
- **`anchor-positioning`** for tooltips — 5.55% full support; absolute + transform is 4 lines and always works.
- **`interpolate-size` / `text-wrap: pretty` / `view()` as the only reveal** — Chrome-only or two-of-three; each would make
  Safari 18 a different, deader site.

## 9 · Reduced motion + perf

We keep the blunt global guard (style.css:616) and add one rule: anything whose *meaning* is motion must also have a
non-motion state, because the guard sets duration to `.01ms` rather than removing the effect.
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important;
    transition-duration: .01ms !important; }
  .tick-track { animation: none; transform: none; }
  .prog { transform: scaleX(1); }
}
```
Budget after this document: no new assets, no new dependency, ~40 lines CSS + ~15 lines JS. Allocation of note: one
full-page snapshot texture per View Transition, and one fixed 120 px grain tile.
