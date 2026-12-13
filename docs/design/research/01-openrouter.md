# 01 — OpenRouter (openrouter.ai, /models)

Fetched 2026-12-13: `curl -sSL --compressed -A 'Mozilla/5.0 … Chrome/131.0'`, then driven in real Chromium 1255 headless at 1440×900 over CDP (`/tmp/r-openrouter/`). Next.js App Router + Turbopack, Tailwind v4 + StyleX atomic hashes (`x10im51j`), Radix/shadcn primitives (`data-slot`, `data-state`), Clerk auth, Statsig, Datadog RUM.

| Metric | Measured |
|---|---|
| HTML `/` | 421,001 B raw / **61,662 B gzip** · 69 `<img>`, 36 inline `<svg>` |
| HTML `/models` | 572,556 B raw / **56,765 B gzip** |
| CSS | 6 files, 692,584 B raw / **115,474 B brotli on the wire** (authoritative, per-file `curl`; largest chunk `3j71vjle6x982.css` = 591,289 → **89,807 B**) |
| JS | 50 chunks referenced across both pages, 3,584,477 B raw. DevTools totals: **239 KB script on `/`**, **274 KB on `/models`** |
| Page weight | `/` 157 requests, **635 KB** (img 332, script 239, css 23\*, font 9) · `/models` 108 requests, **402 KB** |
| Fonts | 2 preloaded: `gordita_bold` **51,188 B**, `PlusJakartaSans_VariableFont` **29,136 B**; 3 families live (`gordita` 700-only, Jakarta 200–800, geistMono 100–900) |
| Motion libs | **none.** 0 Rive, 0 Three.js, 0 Lottie, 0 `.riv/.glb/.gltf/.mp4/.webm`, 0 `<video>` |
| Tokens | **275** custom properties in `:root`, 472 `--color-*` aliases |
| Keyframes | **31** (16 of them are StyleX-hashed `x…-B` for third-party widgets) |

\* CSS in the CDP sum is undercounted (cached/chunked responses); use the 115,474 B brotli figure.

---

## Personality verdict

OpenRouter is a **developer infrastructure brand that wants to look like a quiet research lab**, and its motion says "the machine is already running, you just walked in." The palette is near-white `#fcfcfe` with a 0.031-alpha ink muted, a single acid accent `#7624f4` (grape), and a use-it-once-per-screen highlight; type is Gordita 700 at −0.04em for display and Plus Jakarta Sans 450 for everything else — heavy statement, feather body. All the liveliness is concentrated in exactly two places: a catalog-driven 2D canvas "Galaxy" in the hero that redraws at 30–60 fps and pauses when offscreen, and a scroll-reveal of `translateY(24px)` / 600 ms on every section below it. Everything else is deliberately dead-flat: rows hover with an instant, transition-less 2 %-ink wash, tab underlines are a swapped 2 px border, numbers don't count up. It is the opposite of tier-one marketing motion — one expensive ambient object, then silence.

---

## Structure above the fold

DOM order: `nav#main-nav` (56 px) → announcement strip (40 px, "State of AI 2026 — A study of 3.1 quadrillion tokens") → `main#app-shell` → `section` hero (y 101, h 676) → `section` "Teams that build on OpenRouter" (y 857) → `section` "One API for every model" (y 939) → `#cost` → `#reliability` → `#observability` → `#control` → testimonials → final CTA → footer.

1. `<h1 id="home-hero-heading" class="x10im51j …">The future is multi-model</h1>`
2. Sub: *"Run all your AI workloads securely on one neutral platform, with the best model at the best intelligence per dollar."* (20 words)
3. CTAs: `Get API key` (primary, purple) + `Use your agent` (secondary, with a copy-to-clipboard glyph). One interaction offered: **get a key**.
4. Evidence strip: `monthly tokens 1000T+ · users 15M+ · models 700+` — three `<dt>/<dd>` pairs, no animation.
5. Hero artwork: `<canvas class="x10l6tqk x10a8y8t xh8yej3 x5yr21d …">` **1425×676 at y 101** — the "Galaxy".

| Fold element | y (px) | Height |
|---|---|---|
| nav | 0 | 56 |
| announcement bar | 56 | 40 |
| `h1` (72 px / 79.2 lh, 2 lines) | 240 | 158 |
| sub (16 px / 27.2 lh, max-w 512) | 419 | 54 |
| primary CTA | 493 | 44 |
| stat strip | 557 | 41 |
| section ends | — | 777 |
| logo strip (8 customer SVGs) | 857 | 26 |

**Copy vs product evidence at 900 px:** ~100 % copy + one product-driven canvas. The canvas is not decorative — it is generated from the live catalog (`Galaxy({catalog, copySelector})`, seeded with `Math.floor(Date.now()/1e3)`) and paints provider favicons as orbit nodes. But there is **no catalog row, no price, no code sample in the fold** — the first model list is one click away at `/models`. Their fold is a brand statement, not a marketplace.

`/models` at 1440×900: `h1` "Models" at y 55, `sticky` left filter rail (`width: 66`, 844 px tall), toolbar, modality tabs, then a white card table whose header row sits at **y ≈ 235** and whose **first data row is at y ≈ 303** — i.e. well inside the fold, 44 px tall rows, 8 numeric columns.

---

## Tokens

```css
:root{
  --or-ink:#03080a; --or-cloud:#fcfcfe; --or-grape:#7624f4;
  --or-volt:#c8ff00; --or-coral:#ff6849; --or-royal:#035ade;
  --background:240 50% 99.2%;  --foreground:197.1 53.8% 2.5%;
  --primary:263.7 90.4% 54.9%; --link:263.7 90.4% 54.9%;
  --border:197.1 53.8% 2.5% / .078;  --muted:197.1 53.8% 2.5% / .031;
  --card-hover:#03080a05;  --selected-bg:#03080a08;  --chip-bg:#03080a08;
  --accent-subtle:#7624f408; --text-faint:#8f9193;  --focus-border:#03080a4d;
  --positive-text:#007544;
  --font-weight-normal:450;  /* non-standard body weight */
  --radius:.5rem; --radius-sm:4px; --radius-md:6px; --radius-lg:8px; --radius-xl:12px;
  --focus-shadow:0 0 0 3px #03080a0f;
}
```

| Scale | Values (computed at 1440) |
|---|---|
| Display | `gordita` 700 · 72 px / 79.2 px (1.1) / −2.88 px (−0.04 em); section H2s in Gordita ~44 px |
| Heading | Plus Jakarta Sans 600, 20 px / 24 px |
| Body | Plus Jakarta Sans **450**, 16 px / **27.2 px (1.7)** |
| Micro | 12 px / 19.5 / 500 (stat labels), 10 px (`--text-micro`), 9 px (`--text-3xs:.5625rem`) |
| Numerics | `font-variant-numeric: tabular-nums` on **almost everything**, including the `h1`; table figures in `geistMono` |
| Spacing | `--spacing:.25rem`; section rhythm `py-14 md:py-20` (56/80 px) |
| Container | `max-w-7xl` = **1280 px** measured, `px-4 md:px-6` |
| Radii | 4 / 6 / 8 / 12 / 16 / 24 / 32 px (`--radius-2xl:1rem` … `--radius-4xl:2rem`) |
| Duration ladder | `--duration-micro:80ms` · `quick:.15` · `arrive:.2` · `popover:.22` · `fast:.25` · `swap:.25` · `expand:.3` · `medium:.35` · `slow:.4` · `sheet:.45` · `very-slow:.5` · `bloom:.62` · `blink:5.6s` · `float:6s` |
| Ease ladder | `--ease-smooth-out:.22,1,.36,1` · `--ease-standard:.2,.8,.2,1` · `--ease-drawer:.32,.72,0,1` · `--ease-bounce:.34,1.36,.64,1` · `--ease-bounce-strong:.34,3.85,.64,1` · `--ease-in-out-strong:.77,0,.175,1` · `--ease-spring:.34,1.45,.5,1` |
| Stagger | `--duration-stagger:40ms` · `--duration-bloom-stagger:45ms` |
| Distances | `--distance-micro:4px` · `small:6` · `base:8` · `medium:12` · `large:30`; `--scale-tiny:.99` … `--scale-large:.96` |
| Blur | `--blur-small:2px` · `medium:3` · `large:8` |
| Z | `--z-index-sticky:49` · `overlay:50` · `fixed:60` · `modal:100` · `popover:1000` |

---

## Motion inventory

| Element | Property | Duration | Easing (exact) | Trigger | Communicates | Quoted source |
|---|---|---|---|---|---|---|
| Hero Galaxy canvas | 2D canvas redraw | rAF, **60 fps while moving, 30 fps idle** | n/a (numeric) | load + pointer | "the catalog is live" | `Math.abs(ed)>.001\|\|…\|\|J.tZoom-J.zoom)>.001\|\|H>0&&y.labs>0?60:30`; `let l=Math.min((t-e1)/1e3,.05)` |
| Section reveal | `opacity`,`transform` | **600 ms** | **`cubic-bezier(0.21, 0.6, 0.35, 1)`** | in-view (`rootMargin:"-80px"`) | arrival, one block at a time | `` let i=`600ms cubic-bezier(0.21, 0.6, 0.35, 1) ${n}s`; return{...x,transition:`opacity ${i}, transform ${i}`} `` |
| Reveal start state | `translateY(24px)`, `opacity:0` | — | — | before reveal | nothing (hidden) | inline `style="opacity:0;transform:translateY(24px)"` ×11 |
| Table row hover | `background-color` | **0 ms** | none | hover | "this row is selectable" | `.or-table__body .or-table__row:hover{background-color:var(--or-table-row-hover)}` with `--or-table-row-hover:var(--card-hover)` = `#03080a05` |
| List-row hover | `background-color` | 0.15 s | `cubic-bezier(0.4,0,0.2,1)` | hover | same | `.hover\:bg-card-hover:hover{background-color:var(--card-hover)}` + `.transition-colors` |
| Sticky table header | `border-top-width` 1→2 px, `border-radius` 0→8 px, corner-cap `display:none→block` | **0 ms** | none | scroll (`data-table-header-stuck=true`) | "the header has detached" | `.or-table-page-scroll[data-table-header-stuck=true] :where(.or-table-page-scroll__header){border-top-width:calc(1px + …);border-top-left-radius:var(--radius-lg,8px);…}` |
| Sticky chrome follow | **`top`** (layout!) | var `--duration-fast` = 250 ms | `--ease-smooth-out` = `cubic-bezier(.22,1,.36,1)` | scroll | smooth pinning | `[data-models-scroll-region] :is([data-models-sticky-controls],.or-table-page-scroll__header,.or-table-page-scroll__corner-cap){transition:top var(--duration-fast) var(--ease-smooth-out)}` |
| Scroll-hint wash | `box-shadow` | 0 ms | none | `data-scroll-end=true` | "more columns right" | `.or-table-page-scroll__header[data-scroll-end=true] :where(.or-table__sticky-end){box-shadow:inset -8px 0 8px -8px hsl(var(--foreground) / .18)}` |
| Pin (★) press | `transform` scale `.8→1.35→1` | var `--duration-very-slow` = 500 ms | `--ease-bounce` = **`cubic-bezier(.34,1.36,.64,1)`** | click (`data-[celebrating=true]`) | "saved" | `.animate-pop{animation:pop var(--duration-very-slow) var(--ease-bounce) 1}` / `@keyframes pop{0%{transform:scale(.8)}40%{transform:scale(1.35)}to{transform:scale(1)}}` |
| Pin burst ring | `::after` scale `.6→2.2`, opacity `.8→0` | 500 ms | `--ease-smooth-out` | same click | impact echo | `…data-[celebrating=true]:after:animate-burst-ring` / `@keyframes burst-ring{0%{opacity:.8;transform:scale(.6)}to{opacity:0;transform:scale(2.2)}}` |
| Copy-to-clipboard icon swap | `opacity, translate, filter: blur()` | `--duration-fast` 250 ms | **`--ease-in-out-strong` = `cubic-bezier(.77,0,.175,1)`** | click | "copied" | `transition-[opacity,translate,filter] duration-fast ease-in-out-strong … data-[active=false]:-translate-y-(--distance-micro) … data-[active=false]:blur-(--blur-small)` |
| Link arrow | `color`, `translate` | **80 ms** | `cubic-bezier(.22,1,.36,1)` | hover | affordance | `transition:color .08s cubic-bezier(.22,1,.36,1), translate .08s …` (computed) |
| Modality tab underline | `border-b-2` color swap | 150 ms | `cubic-bezier(0.4,0,0.2,1)` | click | active tab | `…transition:color .15s cubic-bezier(0.4,0,0.2,1), background-color .15s …` |
| Empty state line | `opacity` | 250 ms | `enter` keyframes (translate3d+scale+blur vars) | filter change | "results replaced" | `class="duration-fast lg:order-last animate-in fade-in"` → `animation:0.25s enter` |
| Logo marquee | `transform: translate(-50%)` | **45 s linear infinite** | `linear` | `data-running` only | "many customers" | `.ent-marquee{animation:45s linear infinite paused ent-marquee}` · `.ent-marquee[data-running]{animation-play-state:running}` |
| Marquee edge fade | `mask-image` | — | — | always | crops, doesn't cut | `mask-image:linear-gradient(90deg,#0000,#000 16% 84%,#0000)` |
| Marquee hover | `animation-play-state` | — | — | hover/active | "you can read it" | `.ent-marquee-mask:hover .ent-marquee,.ent-marquee-mask:active .ent-marquee{animation-play-state:paused}` |
| Built-on cards | `scale:1.03` | — | — | hover (RM-safe) | lift | `@media (prefers-reduced-motion:no-preference) and (hover:hover){.x1t955pk…{scale:1.03}}` |
| Card glare | `opacity` | 0.4 s | — | hover | catch-light | `.spawn-pick-glare{opacity:0;background:radial-gradient(circle at 50% 30%,#ffffff1a 0%,#ffffff0a 30%,#0000 70%);transition:opacity .4s}` |
| Spawn stagger (design system, not on these pages) | `opacity`,`translateY(8px)` | 0.5 s, delay `.1/.15/.2/.3/.4 s` | `ease-out` | mount | list assembly | `.animate-\[spawn-fade-in_0\.5s_ease-out_0\.3s_both\]{animation:.5s ease-out .3s both spawn-fade-in}` |
| Row pulse (defined, **unused** on `/` and `/models`) | `box-shadow` inset 9999px | 2 s | `ease-in-out` | idle | "this row just changed" | `@keyframes row-pulse{0%{box-shadow:inset 0 0 0 0 hsl(var(--primary)/0%)}50%{box-shadow:inset 0 0 0 9999px hsl(var(--primary)/6%)}to{…0}}` |

**Rive / Three hits: there are none.** A case-insensitive `rive` grep returns 45 hits across the 50 JS chunks and **every one is a substring**: `getDerivedStateFromProps`, `getDerivedStateFromError`, `navigator.webdriver`, and `River` (a provider in the slug map, `{id:"river",name:"River",treatment:"mono"}`). `three`, `THREE`, `WebGLRenderer`, `BufferGeometry`, `ShaderMaterial`, `@rive-app`, `rive-wasm`, `.riv`, `.glb`, `.gltf`, `lottie` → **0 hits each**. The only "3D-looking" thing on the site is the chrome OpenRouter mark inside the 2D Galaxy, and the two `filter: blur()` + `mix-blend-mode` values (`multiply`, `screen`) used on decorative washes.

---

## Load + scroll choreography

- **Nothing above the fold animates in.** No stagger, no fade for `h1`/sub/CTA/stats — they render at full opacity in the SSR HTML. Measured: 11 `[data-marketing-reveal]` nodes exist, all at `y ≥ 1043`, i.e. every one is **below** the fold.
- **Reveal primitive** (`chunk 3c35hjj9d28g0.js`, module `824620`):
  ```js
  function({reduced, revealed, delay, y}){
    if(reduced) return {opacity:1,transform:'none'};
    if(!revealed) return {opacity:0,transform:`translateY(${y}px)`};
    let i=`600ms cubic-bezier(0.21, 0.6, 0.35, 1) ${delay}s`;
    return {...x,transition:`opacity ${i}, transform ${i}`};
  }
  ```
  Trigger is `IntersectionObserver` with `rootMargin:"-80px"`, `disconnect()` after first hit — **fires once, never re-plays on scroll back**. Distance `y` is inline `24px` on the home page. Per-element `delay` exists but measured `transitionDelay` is `0s` on all 11 — the stagger is authored per block, not per child.
- **Failsafe, and it is good:** a server-rendered `<style>` ships `@keyframes marketing-reveal-fallback{to{opacity:1;transform:none}}` applied as `[data-marketing-reveal]:not([data-marketing-hydrated]){animation:marketing-reveal-fallback 1ms linear 3000ms forwards}`. If hydration never happens, content self-heals at 3 s. A `<noscript>` block hard-overrides to `opacity:1!important;transform:none!important`.
- **Measured reveal order** after a synthesized scroll to y=1300: blocks at y 1043, 1539, 1539, 2001, 2001 → all `opacity:1` within ~1.2 s; blocks at y ≥ 2499 stay `0`. So the page is "alive" progressively, ~600 ms per band, gated by scroll rather than time.
- **Galaxy boot** is multi-phase, each phase its own clamp: `Math.min(9, y.boot + t)`, `Math.min(1, y.labs + t/.9)`, `Math.min(1, 2*t)`, `Math.min(1, 4*t)`, `Math.min(1, 14*t)`, `Math.min(1, Math.max(.55,(d-.7)/.6))`. Six simultaneously-running progress values — nodes, labels and orbit tracks arrive at different speeds, not one global tween.
- No sticky scenes, no scroll-driven progress bar, no parallax, no marquees running, no counters, no scroll-scrubbed video, no `animation-timeline` (0 hits for `scroll-timeline`/`view-timeline`/`animation-timeline`).

---

## Micro-interactions

- **Row hover = an instantaneous 2 %-ink wash.** `--card-hover:#03080a05` (alpha 0.0196). No transition on the table row at all; the list-view row does carry `transition-colors` at `0.15s cubic-bezier(.4,0,.2,1)`. This is the entire "the table feels alive" budget on the row itself.
- **Row affordance on hover**: the copy button is `opacity-0 … group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100` with `transition-opacity`. Keyboard and touch get it permanently; mouse users only see it under the pointer.
- **Pin celebration** is the only playful motion on the catalog: `animate-pop` on the button + `animate-burst-ring` on its `::after`, both 500 ms, both gated `motion-safe:` and both driven by a single `data-[celebrating=true]` attribute rather than a class swap.
- **Copy swap is two stacked icons**, not one swap: `<span class="inline-grid shrink-0 *:[grid-area:1/1]">` holding two spans whose `data-active` toggles `opacity-0`, `±translate-y-(--distance-micro)` (4 px) and `blur-(--blur-small)` (2 px) at 250 ms `cubic-bezier(.77,0,.175,1)`. The incoming glyph resolves out of a blur while the outgoing one blurs away — reads as a mechanical shutter.
- **No magnets, no cursor follow, no odometers.** `clientX` appears 37× but only in popover/tooltip collision positioning. The savings figure (`$48,213.40` vs `$48,238.18` on two loads) **does not count up** — sampled 3× over 1.4 s it is byte-identical, `animationName: none`; the number differs between loads because it is computed from live catalog prices, not because it is animating.
- **Keyboard/focus**: `--focus-shadow:0 0 0 3px #03080a0f` — a 3 px 6 %-ink ring, no colour change. `focus-visible` only, never `:focus`.
- **Skeletons**: `shimmer-text` (a `background-position 200%→0` loop) and `preview-shimmer`/`file-shimmer` (`translate(-150%)→translate(350%)`) exist in the design system but appear **0 times** on `/` or `/models` — the catalog renders from SSR data plus one client fetch, so there is no skeleton phase.

---

## Background liveliness

| Layer | What it is | Motion |
|---|---|---|
| 1 | `body` = `#fcfcfe` (one flat colour, no image, no noise, no grain) | none |
| 2 | Hero "Galaxy" — a single `<canvas>` 1425×676, `position:absolute`, DPR-scaled, `will-change:auto` | 2D redraw loop, adaptive 30/60 fps |
| 3 | `radial-gradient(40% 40% at 68% 50%, rgba(3,8,10,0.07), rgba(0,0,0,0))` overlay div on the hero | static (a lit falloff, not a drifting mesh) |
| 4 | `mask-image` fades on marquees (116 `mask-image` declarations site-wide) | static |
| 5 | `filter: blur()` (13 uses, values 1/2/8 px) and `mix-blend-mode: multiply\|screen` (2 uses) on decorative washes | static |

The Galaxy is a hand-rolled 2D renderer (~48 KB chunk `1q6-goxpxrtx2.js`, component literally exported as `"Galaxy"`): `getContext("2d")` ×10, `createRadialGradient` ×5, `drawImage` ×14 (the provider favicons), `globalAlpha` ×17, `Math.sin` ×14. It computes node layout from the catalog with `Math.floor(Date.now()/1e3)` as a seed, so **the constellation is different on every load**. It is pointer-interactive (`pointerdown/pointermove/pointerup/pointercancel/pointerleave` on the canvas + document touch listeners) and it self-throttles: 60 fps only while a transform delta exceeds `Math.abs(ed)>.001` etc., otherwise 30 fps, with a frame delta clamp of `.05 s`. It pauses on `!isVisible`, `isCovered` and `document.visibilityState !== "visible"`.

Layers: **1 bitmap surface + 1 static gradient + 1 CSS mask.** No WebGL, no particle field, no video loop, no lit borders. A `prefers-reduced-motion` path exists and works — see below.

---

## Reduced motion + perf

Verbatim, the blocks that matter:

```css
/* global nullifier for every Tailwind enter/exit animation */
@media (prefers-reduced-motion:reduce){*{--tw-enter-scale:1!important;--tw-enter-translate-x:0!important;--tw-enter-translate-y:0!important;--tw-enter-rotate:0!important;--tw-enter-blur:0!important;--tw-exit-scale:1!important;--tw-exit-translate-x:0!important;--tw-exit-translate-y:0!important;--tw-exit-rotate:0!important;--tw-exit-blur:0!important}}

@media (prefers-reduced-motion:reduce){.ent-marquee{animation:none}}
@media (prefers-reduced-motion:reduce){.x1h8v5zj.x1h8v5zj{display:none}}          /* the marquee wrapper — removed entirely */
@media (prefers-reduced-motion:reduce){.animate-logo-scroll{animation:none}}
@media (prefers-reduced-motion:reduce){.shimmer-text{color:inherit;-webkit-text-fill-color:inherit;background-image:none;animation:none}}
@media (prefers-reduced-motion:reduce){[data-models-scroll-region] :is([data-models-sticky-controls],.or-table-page-scroll__header,.or-table-page-scroll__corner-cap){transition:none}}
@media (prefers-reduced-motion:reduce){[data-disclosure-panel],[data-disclosure-panel][data-ending-style]{transition-property:opacity;transition-duration:var(--duration-quick)}[data-disclosure-panel]:is([data-starting-style],[data-ending-style]){height:auto}}
@media (prefers-reduced-motion:reduce){.x1jg9njs.x1jg9njs{transition-property:color,background-color,border-color,outline-color,text-decoration-color,fill,stroke,--tw-gradient-from,--tw-gradient-via,--tw-gradient-to}.x4wkmsb.x4wkmsb{transition-property:none}.x1ympp8d.x1ympp8d{transition-property:opacity}}
@media (prefers-reduced-motion:no-preference) and (hover:hover){.x1t955pk.x1t955pk.x1t955pk:where([data-built-on-card]:hover *){scale:1.03}}
```

21 `prefers-reduced-motion` occurrences; the strategy is threefold: (a) one `*` rule that zeroes every enter/exit variable so all Tailwind `animate-in` collapses, (b) per-component downgrade to `opacity`-only transitions, (c) outright removal of the marquee.

**Canvas under RM — measured, not assumed.** Same viewport, two runs, sampling the canvas `getImageData` hash every 400 ms:

| Mode | t0 | t1 | t2 | Verdict |
|---|---|---|---|---|
| normal | `1273928229` | `1090484231` | `62851978` | redrawing continuously |
| `prefers-reduced-motion:reduce` | `934380638` | `934380638` | `934380638` | **frozen — frozen frame, pixels identical** |

The JS gate is `!n.isReducedMotion || n.needsDraw || n.isReducedAnimating`, i.e. under RM it draws once and then only when state actually changes. The artwork is *kept*, not deleted — the right call.

**Compositor vs layout:** almost everything is `transform`/`opacity`. The two exceptions: `transition: top …` on the sticky chrome (250 ms `cubic-bezier(.22,1,.36,1)`) and `transition: height` via `--ease-height` on disclosure panels. `will-change` appears only **2×** in the whole site (`will-change:transform` on two carousel tracks).

**Perf facts worth stealing wholesale:** CSS is 6 files and 115 KB brotli for a 275-token design system — **12× our 60 KB budget**, and 89.8 KB of that is a single atomic-CSS chunk. 157 requests and 635 KB on `/`, of which **332 KB is images** (per-provider brand SVGs at ~5 KB each, dozens of them). Fonts are metric-matched fallbacks (`gordita Fallback`, `jakarta Fallback`) generated by `next/font`, so there is no FOUT reflow. Total document height on `/models` in list view is **128,386 px** with only **15** rows in the DOM — the catalog is virtualized; table view is **31,659 px** with **24** rows.

---

## Steal these 6

1. **Sticky-header detachment.** 1 px top border + 0 radius while flush; on `[data-table-header-stuck=true]` it becomes a 2 px border with `border-radius: 8px 8px 0 0`, and a 1×1 `.or-table-page-scroll__corner-cap` sentinel flips to `display:block`. No transform, no shadow, no JS tween — just a border-width and radius swap. → **Our catalog table header**, switching on when the first row scrolls under it. This is the single cheapest "the page is aware of you" on the whole site.

2. **Reveal primitive with a 3-second self-heal.** `translateY(24px) → 0` + opacity, 600 ms `cubic-bezier(0.21, 0.6, 0.35, 1)`, `IntersectionObserver` with `rootMargin:"-80px"`, fires once, `disconnect()`; plus the server-rendered `@keyframes marketing-reveal-fallback … 3000ms forwards` failsafe and a `<noscript>` hard override. → **Every section below our first catalog row** (provider prose blocks, pricing explainer). Ship the failsafe with it; that's the part everyone forgets.

3. **Instant 2 %-ink row hover with zero transition.** `--card-hover:#03080a05`, applied by `.or-table__row:hover` with no `transition` property at all. It reads as ink soaking into paper, not as UI chrome reacting. → **Our catalog rows on parchment #f3efe5** — swap to `ink @ 3%` and *remove* any transition we already have. Do not animate this one; the sub-100 ms feel is the whole point.

4. **Two-icon blur shutter for copy.** Two glyphs stacked in `inline-grid` with `*:[grid-area:1/1]`; active one at `translate-y:0`, inactive at `±4px` with `opacity:0` and `blur(2px)`; `transition:[opacity,translate,filter] 250ms cubic-bezier(.77,0,.175,1)`. → **Our per-row endpoint-ID copy button** (4,500 rows ⇒ this is the most-touched control on the site) and the free-anonymous-key block in our hero.

5. **Pin celebration as two chained keyframes on one attribute.** `pop` (scale .8→1.35→1, 500 ms, `cubic-bezier(.34,1.36,.64,1)`) plus a `::after` `burst-ring` (scale .6→2.2, opacity .8→0, 500 ms, `ease-out`), both gated behind `motion-safe:` and `data-[celebrating=true]`. → **Favouriting an endpoint / saving a filter preset.** Cost: 2 keyframes, 0 JS beyond setting one attribute.

6. **Marquee that only runs when told.** `animation:45s linear infinite paused` by default; `[data-running]` starts it; `:hover/:active` pauses it; `mask-image:linear-gradient(90deg,#0000,#000 16% 84%,#0000)` so logos dissolve instead of clipping; under RM the whole wrapper goes `display:none`. → **Our 152-provider ribbon**, with `data-running` set by an IntersectionObserver. Honest caveat: on the live home page at 1440×900 the marquee renders **`animation-play-state: paused` with no `data-running` 9 s after load**, and the visible "Teams that build on OpenRouter" strip is a static flex row of 8 SVG logos at y 857 (the `.ent-marquee` node is a 0×0 duplicate). The mechanism is good; their wiring is not live.

---

## Do not copy 3

1. **The weight.** 112.8 KB of brotli CSS (691 KB raw, one chunk of 89.8 KB), ~239–274 KB of script across 50 chunks, 157 requests and 635 KB per page — to render a table of text and one canvas. Our 60 KB CSS / one 60 KB `app.js` / no build step is the product difference; any effect here that costs a bundle is not a candidate.
2. **`transition: top` on the sticky chrome.** `[data-models-scroll-region] :is(…) { transition: top var(--duration-fast) var(--ease-smooth-out) }` animates a layout property on every scroll frame of the densest page on the site (and then has to be disabled entirely under reduced motion). Use `transform: translateY()` on a composited layer, or make the change instant like their own header-detachment effect.
3. **A silent empty state.** Typing a nonsense query on `/models` yields `0` rows and the single string *"No matching models found for your search."* — plain text, one 250 ms `animate-in fade-in`, no suggestions, no clear-filter affordance, no illustration, no recovery path. With 4,500 endpoints and 152 providers our empty state will be hit constantly by filter combinations; it deserves a real designed state, and that is a place where being *less* minimal than OpenRouter is correct.

<!-- evidence: /tmp/r-openrouter/{index.html,models.html,css/,js/}, CDP probes ctx.mjs reveal.mjs canvas.mjs table.mjs models.mjs net.mjs -->
