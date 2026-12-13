# Aave.com — motion + presentation teardown

Fetched 2026-12-13 from `https://aave.com` (SSR HTML + 7 CSS + 27 initial JS chunks saved). Measured in headless Chrome 159 at 1440×900, DPR 1, WebGL2 via SwiftShader. Values below are quoted from the fetched CSS/JS or from DOM measurements, not inferred.

Stack: Next.js 16.4.6 App Router/RSC + Turbopack (27 initial chunks, 35 JS requests by full load), React 19.3.0, Framer Motion, NumberFlow (`number-flow-react`), Radix primitives, Vaul drawer. No GSAP, Three.js, Lenis, ScrollTrigger, Lottie, video, or `.glb`. Media: 3 WebP phone renders, PNG icons, one 1.06MB SVG interface mockup, `noise.png`; no `.riv`, Lottie JSON, `.mp4`, `.webm`, or 3D model.

## Personality verdict

Aave is a private-bank lobby in a market full of neon casinos. The page is white, one lavender accent (`#978eff`), 72px/550 display type with -3.6px tracking, and almost no ornament: 97 transitions but 47 of them are 200ms and 36 are 150ms; at rest only **2 CSS animations run**, both on one green dot (~7px). There is no scroll-jacking, no pinned scene, no parallax, no marquee, no video, no skeleton on the home page. Motion is used to stage proof — the hero phones settle, the protocol stats roll once, the chart line draws once — then stops. The single continuous spectacle is a WebGL fluid gradient rendered at **0.1 scale** and blurred 2px, so it reads as light on paper, not as a demo reel. The message is: this is infrastructure; the numbers move only when they mean something.

## Structure above the fold

Measured at 1440×900 (document height 8193px). Header is fixed; hero panel is inset 24px with a 32px radius.

DOM order above the fold:

1. `<header data-site-header>` — fixed, 82px, logo left / nav / “Use Aave” right.
2. `<main id="main-content">` → `<div class="MSPERW_container" data-theme="purple" data-product="Aave App">`.
3. `<section class="sfVDkG_section MSPERW_section MSPERW_flushBottom">` → `.sfVDkG_inner` → `.MSPERW_content`.
4. `.MSPERW_product` → `.MSPERW_headingGroup` (`h1` + `p`) → `.MSPERW_buttons` → `.hNLGEW_heroImagesSection`.
5. Below the fold in the same container: `<section class="j-j2YW_stats">` + newsletter `.Jnt9va_card`.

| y | Element | Detail |
|---:|---|---|
| 0–82 | Fixed header | 1082px max width, 48px side padding, 94×16 logo left, 4 nav buttons, 32px dark pill “Use Aave” right |
| 82–232 | Top air | 150px, no content |
| 192–220 | Eyebrow | 28px app icon + “Aave App”, 20px/450, -0.5px |
| 232–311 | `<h1>` | “The World's Savings App”, 72px/79.2, weight 550, -3.6px, one line, 986px box |
| 323–350 | Subhead | “Get paid every second with global rates and Balance Protection.”, 20px/27.2, weight 400, -0.2px |
| 390–438 | CTAs | “Download Now” solid purple, “Learn More” soft purple; both 48px high, 17px/500 |
| 458–476 | Availability | “Available on iOS and Android.”, 14px/450, color `--fp-6` |
| 492–1094 | Product evidence | 3 iPhone mockups, center 323×553, sides 637×1021 clipped; 986px wrapper |
| 900 | Fold cut | Phones are clipped mid-screen; first data (stats) is at y=1165 |
| 1165–1311 | First data | `$25.3B` / `2.5M+` / `2017` in a 596px strip |

First 40 words of hero copy (23 words): “The World's Savings App Get paid every second with global rates and Balance Protection. Download Now Learn More Available on iOS and Android.”

First interaction offered: “Download Now” at y=390 (opens the app-download modal), plus header “Use Aave” at y≈25. No search, no input, no catalog.

Fold budget: header 9.1% / top air 16.7% / copy+CTA 27.1% / gap 1.8% / product imagery 45.3%. **0% catalog or protocol rows.** Aave buys liveliness with a product render, not with data density.

Section order and measured tops:

1. Hero + stats/newsletter panel, `0–1607` (hero 0–1093, stats/newsletter 1117–1607)
2. Aave Pro dark panel, `1607–3376` (SVG mockup 2073–2664; market cards start 2950)
3. Aave Kit purple panel, `3376–4640` (build illustration + partner carousel 4349)
4. Trust panel, `4641–6533` (“Trusted by Default”, 6 stat cards 5187+, chart 5904–6452)
5. FAQs, `6533–7102`
6. Newsletter, `7102–7496`
7. Footer, `7496–8193`

## Tokens

Core custom properties, quoted from `:root`:

```css
--bg-1:#fff; --bg-2:#fff; --bg-3:#fafaf9; --bg-4:#f7f6f6; --bg-panel:#fbfbfb;
--border-1:#f1f1f0; --border-2:#e1e1e0;
--fg-1:#211d1d; --fg-2:#636161; --fg-3:#8f8e8e; --fg-4:#bcbbbb;
--fp-0:#252228; --fp-1:#272228; --fp-2:#272228e6; --fp-3:#272228a6;
--fp-4:#27222880; --fp-5:#27222866; --fp-6:#2722284d;
--fr-1:#f24900; --purple-1:#9896ff; --purple-3:#978eff; --purple-8:#e5e5ff;
--gho-1:#28d358; --earned-green:#01d062; --deep-purple:#4c1f5e;
--duration-snappy:.75s; --ease-snappy:cubic-bezier(.175,.885,.32,1.1);
--duration-swift:1.8s; --ease-swift:cubic-bezier(.19,1,.22,1);
```

| Role | Exact value |
|---|---|
| Page background | `#fff`; panel fallbacks `#fafaf9`, `#f7f6f6`; dark panel `#0f0f10` |
| Ink | `#272228` headline at 90% (`--fp-2`); body `#211d1d`; muted `#272228a6` (65%); faint `#2722284d` (30%) |
| Accent | Ultramarine-violet `#978eff`; pale `#e5e5ff`; deep `#8075ff`; orange `#f24900` |
| Dark panel gradient | `linear-gradient(193deg,#030303 13.08%,#531b61 59.47%,#8275ff 87.95%,#a3a1ff 98.41%)` over `#111113`, overlaid `linear-gradient(#0f0f10d9,#1f1f21d9)` |
| Hero gradient stops | Aave App `#e9e5ff → #c7bcff → #b9aafd`; Aave Kit `#dad8f4 → #c1baef → #b4b2ff`; Aave Pro `#211a28 → #2e2540 → #322b43` |
| Display face | “Aave Repro”, variable, `font-feature-settings:"ss07" on`; body fallback `ui-sans-serif` |
| App face | “Inter Variable” for 14px token chips only (`--font-app:"Inter Variable","Inter",sans-serif`) |
| Type scale | 72/110%/550/-3.6px · 56/110%/500/-2.24px · 48/110%/500/-1.92px · 40/120%/550/-1.2px · 32/135%/500/-0.64px · 24/135%/450/-0.72px · 20/135%/450/-0.2px · 18/136%/450/-0.18px · 16/136%/400/-0.16px · 14/110%/450/+0.14px |
| Numeric treatment | `font-variant-numeric:tabular-nums` in 6 rules sitewide, 2 in home DOM (phone overlay, chart tooltip); chart tooltip adds `font-feature-settings:"tnum" 1,"zero" 1` |
| Content widths | Header 1082; section inner 986; stats 596; chart 986; panel inset 24; panel radius 32 |
| Spacing rhythm | 4/8/12/16/24/32/40/48/56/64/72/80; card gap 24; grid gap 24; column gap 64 |
| Radii | 24px ×43 declarations (dominant card), 16, 32 panel, 99 pill, 50 circle |
| Shadows | Card `0 0 0 1px #2522280d,0 1px 2px #00000008`; panel `0 0 0 1px #2522280d,0 2px 20px #00000005`; no colored glow |
| Tracking rhythm | Large type negative (-0.2 to -3.6px); 14px labels positive (+0.14px); body -0.16px |

## Motion inventory

CSS counts: **29 `@keyframes`**, **97 `transition:`**, **44 `animation:`**, **12 `cubic-bezier()` calls / 8 unique curves**, **0 `linear()` / `steps()` in CSS** (one `linear(...)` easing lives in JS), **0 scroll-timeline / view-timeline / `@supports (animation-timeline)`**, **28 `will-change`**, **47 `filter:blur`**, **49 `backdrop-filter`**, **13 `mix-blend-mode`**, **104 gradients**, **21 `mask-image`**, **6 `font-variant-numeric`**, **4 `position:sticky`** (none on home). Keyframe names: `_3WlOhG_statusPing _4EQHlW_slide _4HFz9W_loading _4xhdHG_idleSpin _6S14ja_loading _8XlHia_requote-sweep ABCMsG_caret-blink dQ9OHa_earn-digit-roll dQ9OHa_earn-pulse-opacity dQ9OHa_earn-pulse-scale ErYmCq_ring-pulse fGdK3W_counterOrbitStocks fGdK3W_driftStocks fGdK3W_orbitStocks GvkGCG_platformSpin hNLGEW_fade-up-centre hNLGEW_fade-up-side IS1m8a_blink n7LJPa_capabilities-scroll plHbyq_allocation-shine R6Oqkq_spin root-enter rXzgQq_fadeIn scrim-enter uGwUWW_tipPing uYC-qW_blink view-fade-in view-fade-out xxXKpa_fadeIn`.

| Element | Property | Duration | Easing | Trigger | What it communicates | Quoted line |
|---|---|---|---|---|---|---|
| Hero H1, per word | opacity 0→1, `rotateX(-45deg→0)`, `y(50%→0)` | 937ms | `cubic-bezier(.19,1,.22,1)` | in-view once + `.05s` per word | Words arrive as typeset lines, not a block | `{duration:.937,ease:[.19,1,.22,1]}`; `delay:r+.05*a` |
| Hero eyebrow | opacity, y 8→0 | 350ms, delay 500ms | framer default | section in-view | Product identity first | `initial:{y:8,opacity:0} ... transition:{duration:.35,delay:.5}` |
| Hero subhead | opacity, y 16→0 | 350ms, delay 1000ms | framer default | section in-view | Supporting claim after the title | `transition:{duration:.35,delay:1}` |
| Hero CTAs | opacity, y 8→0 | 200ms, delay 1250ms | framer default | section in-view | Action last, once context is set | `transition:{duration:.2,delay:1.25}` |
| Hero phones | opacity 0→1, scale 1.04→1 | 700ms | `cubic-bezier(.19,1,.22,1)` | 3 images loaded, target 1.5s absolute | Product proof rises into the fold | `{hidden:{opacity:0,scale:1.04},shown:{opacity:1,scale:1},transition:{duration:.7,ease:t}}`; `delay:Math.max(0,1.5-(performance.now()-d)/1e3)` |
| Phone APY `6.25%` / `7.25%` | **none** | — | — | static server data | Stillness is the trust signal: the rate does not jitter | `data-phone-apy="true"`; overlay `font-variant-numeric:tabular-nums` |
| Phone “Earned” integer | **static text** | — | — | mount | Integer part never moves; only cents are live | `.dQ9OHa_odometerStatic` holds `$16.` |
| Phone “Earned” decimal wheels | `translateY` per wheel | 350ms | `cubic-bezier(.33,1,.68,1)` | every 1,022ms after a 1,500ms delay | Money accrues continuously; digits roll like an odometer | `animation:.35s cubic-bezier(.33,1,.68,1) dQ9OHa_earn-digit-roll`; `setInterval(...,1022)` |
| Green liveness dot | opacity 1→.25→1; scale 1→.85→1 | 1.6s | `ease-in-out`; `cubic-bezier(.455,.03,.515,.955)` | infinite; paused offscreen | “This is live right now” | `1.6s ease-in-out infinite dQ9OHa_earn-pulse-opacity,1.6s cubic-bezier(.455,.03,.515,.955) infinite dQ9OHa_earn-pulse-scale` |
| Protocol stat values | digit `translateY` + width compensation `scaleX` | 750ms transform, 375ms opacity | `linear(0,0.0039 0.87%, … 0.9997 99.87%)` | in-view 80%, once | Count-up without text reflow or width jitter | `transformTiming:{duration:750,easing:t},opacityTiming:{duration:375,easing:t}` |
| Stat accessible value | plain text | — | — | render | Screen readers get `$25.3B`, not the wheel DOM | `.j-j2YW_srOnly` + `aria-hidden` NumberFlow |
| Stablecoin chart lines | `clip-path: inset(0 100% 0 44px) → inset(0 0 0 44px)` | 1.4s | `cubic-bezier(.19,1,.22,1)` | in-view 30%, once | The evidence draws itself left-to-right | `initial:{clipPath:C},animate:{clipPath:l?B:C},transition:{duration:1.4,ease:[.19,1,.22,1]}` |
| Chart end pills | opacity 0→1 | 300ms, delay 1.3s | framer default | after line | Final values land after the line | `transition:{duration:.3,delay:1.3}` |
| Chart tooltip | `left/top/y/scale/opacity` | spring (stiffness 350, damping 30) | spring | pointer move | Precise inspection feels physical, not floaty | `transition:{type:"spring",stiffness:350,damping:30}` |
| Chart tooltip year | number tween | 400ms | `cubic-bezier(0.19,1,0.22,1)` | pointer move | Readout changes without a hard cut | `ease:"cubic-bezier(0.19, 1, 0.22, 1)",duration:400` |
| Market token chips | opacity, y 4→0, blur 4→0 | 350ms, stagger 50ms + 100ms | `cubic-bezier(.25,.1,.25,1)` | in-view, margin -40px | Catalog detail resolves from soft to sharp | `{duration:.35,ease:[.25,.1,.25,1]}`; `{staggerChildren:.05,delayChildren:.1}` |
| CTA buttons | background/transform | 150ms | default | hover/press | Immediate, quiet acknowledgement | `transition-property:transform,background-color,color,opacity;transition-duration:.15s`; `:active{transform:scale(.99)}` |
| Header height | 82px→64px + shadow `--glass` 0→1 | spring `.45` visual duration, bounce 0 | spring | scroll > 0 | The chrome recedes when reading | `ea={type:"spring",visualDuration:.45,bounce:0}`; `calc(var(--header-full) - (var(--header-full) - 64px) * e)` |
| FAQ accordion | height | 100ms | `cubic-bezier(0.19,1,0.22,1)` | click | Predictable disclosure, no bounce | `transitionDuration:"100ms"; transitionTimingFunction:"cubic-bezier(0.19, 1, 0.22, 1)"` |
| Partner-card arrow | opacity, x -1→0, y 1→0 | 150ms | default | hover | Affordance appears only under the cursor | `hidden:{opacity:0,x:-1,y:1};hover:{opacity:1,x:0,y:0};transition:{duration:.15}` |
| Download modal platform | `rotateY` 0→180°, holds | 6s | `cubic-bezier(.645,.045,.355,1)` | infinite | Two stores cycle in one slot | `0%,43%{transform:rotateY(0)}50%,93%{transform:rotateY(180deg)}` |

## Load + scroll choreography

Load order (code-defined; measured FCP 680ms, DOMContentLoaded 590ms, load 986ms):

| t | Event |
|---:|---|
| 0 | SSR HTML paints header + H1 + hero inline `opacity:0` shells |
| ~300ms | Hydration; hero section `useInView` fires; product/desc/buttons start |
| 300ms | H1 word 1 starts; words at 300/350/400/450ms |
| 500ms | Eyebrow starts; done 850ms |
| 1000ms | Subhead starts; done 1350ms |
| 1250ms | CTAs start; done 1450ms |
| 1500ms | Phones start (if 3 images loaded); done 2200ms |
| 1500ms | Odometer delay ends; first tick at 2522ms |
| ~2200–2522ms | Page is fully “alive”; after that only the green dot pulses |

Observed under SwiftShader and a background tab: phone fade did not start until ~4.7s, because the image-load gate is absolute-time-based (`1.5s - elapsed`), not a fixed delay. On a real connection with cached images the code target is 2.2s.

No-JS behavior, measured with `setScriptExecutionDisabled`: H1 visible; eyebrow, subhead, CTAs and phones remain at `opacity:0` (inline `transform:translateY(8/16px)`, `scale(1.04)`). The fold collapses to a headline on white. Stats still show their fallback text (`$25.3B`) because NumberFlow is server-rendered.

Scroll choreography:

- No scroll-timeline, no view-timeline, no pinned scene, no parallax, no scrub, no progress bar, no scroll-snap. Sections simply stack with 24px panel gaps.
- Header is the only scroll response: 82→64px on first scroll, spring 450ms, plus a 5%-alpha hairline shadow; `will-change:height`.
- Stats use `useInView({amount:.8,once:true})`; values go `0→value` once, then never move.
- Chart uses `useInView({amount:.3,once:true})`; line draws 1.4s, pills at +1.3s, then static.
- Market token chips use `whileInView` with `margin:"-40px"`; 100ms lead + 50ms per chip, only once.
- All section H2s use the same per-word reveal as the H1, but only when their section enters view. There is no global scroll listener beyond the header.

## Micro-interactions

| Interaction | Behavior | Quoted detail |
|---|---|---|
| CTA hover | background tint only; no scale-up | `background-color` transition 150ms; no hover transform |
| CTA press | 1% shrink | `:active{transform:scale(.99)}` |
| CTA focus | 2px outline, 2px offset | `:focus-visible{outline:2px solid var(--soft-text-color)!important;outline-offset:2px!important}` |
| Header nav hover | background pill only | `transition-property:background-color,color;transition-duration:.2s` |
| FAQ open/close | height animates via ResizeObserver, `overflow:hidden` | `duration:100` + `cubic-bezier(0.19,1,0.22,1)`; `aria-expanded`/`aria-controls` present |
| Carousel arrows | one card width + 24px per click | `scrollBy({left:e*i,behavior:"smooth"})`; buttons disabled at ends |
| Partner card hover | circle arrow fades/slides in | opacity + x/y, 150ms |
| Chart inspection | pointer-only crosshair, nodes, tooltip | `._44uTFW_hit` is a bare `div`; no `tabindex`, `role` or keyboard handler |
| Copy-to-clipboard | **not on home** | “Copied!” strings exist in the message bundle, not in home DOM |
| Tabs / skeletons | **not on home** | No tablist, no skeleton in rendered home DOM |
| Cursor-follow | hero shader reacts to pointer; chart tooltip follows pointer | shader `pointermove` drives fluid; no magnetic buttons |

## Background liveliness

| Layer | Count | Detail |
|---|---:|---|
| CSS gradient fallback | 1 per panel | `linear-gradient(#fff 20%,#978eff66 100%),#fff` for the hero; static under reduced motion |
| WebGL2 fluid canvas | 4 (one per product panel) | 9-pass stable fluids: advect, splat, curl, vorticity, divergence, pressure, gradient, display, blur |
| Footer canvas | 1 | `._5mwVbG_canvas`, measured 348×400 buffer |
| Noise/grain | 1 asset, disabled | `noise.png` 11,126 bytes; `[data-show-noise=false]:before{content:none}` on the build illustration, so the 11KB is downloaded but not shown |
| Video / Lottie / GLB / particles | 0 | no `.mp4`, `.webm`, `.riv`, Lottie JSON or `.glb` in the page |
| Total canvases at rest | 5 | 4 hero + 1 footer; 0 under `prefers-reduced-motion:reduce` |

Hero shader params, quoted: `texture:{scale:1,octaves:3.5},mask:{active:!1},origin:{y:-.2},fade:{start:0,end:3,ease:[.75,.5,.5,1],fromBottom:!0},chroma:{amount:.25},fluid:{dissipation:.98},render:{refHeight:640,scale:.1,blur:2}`. Defaults it inherits: `fluid:{curl:5,dissipation:.99,radius:1.25,force:6e3,ambient:1.8,...}`, `render:{scale:.25,blur:6}`, `motion:{speed:.15,morph:.35,flow:.75}`.

Measured: a 1392×1093 CSS hero panel uses a **139×109** WebGL buffer (~1% of the pixels), then CSS-scales it up. That is why the gradient is soft and cheap. The shader pauses when offscreen (`setActive` from `useInView`) and on `visibilitychange`; it honors reduced motion by not mounting at all.

## Reduced motion + perf

23 `prefers-reduced-motion:reduce` blocks, quoted verbatim:

```css
@media (prefers-reduced-motion:reduce){html.js .text-reveal-word{opacity:1!important;transform:none!important}}
@media (prefers-reduced-motion:reduce){::view-transition-group(.morph){animation-duration:0s}}
@media (prefers-reduced-motion:reduce){._4xhdHG_artSpinning{animation:none}}
@media (prefers-reduced-motion:reduce){._4xhdHG_canvas,._4xhdHG_canvas[data-enabled=true]{transition:none}}
@media (prefers-reduced-motion:reduce){.GvkGCG_platformCycle{animation:none}.GvkGCG_platformCycle .GvkGCG_cycleAndroid{display:none}}
@media (prefers-reduced-motion:reduce){.plHbyq_waffle .plHbyq_square:after{display:none}}
@media (prefers-reduced-motion:reduce){.dQ9OHa_dot,.dQ9OHa_wheelStrip{animation:none}}
@media (prefers-reduced-motion:reduce){._3WlOhG_statusDot:before{animation:none}}
@media (prefers-reduced-motion:reduce){.ovVGzq_glyphSlot{transition:none}}
@media (prefers-reduced-motion:reduce){.EDCmea_resource,.EDCmea_path,.EDCmea_icon :is(path,circle,ellipse,use){transition:none}}
@media (prefers-reduced-motion:reduce){.PpSTjq_reload{transition:none}}
@media (prefers-reduced-motion:reduce){.PpSTjq_printLine,.PpSTjq_streamChunk{opacity:1}}
@media (prefers-reduced-motion:reduce){.PpSTjq_terminalChart{clip-path:none}}
@media (prefers-reduced-motion:reduce){.CbaYuq_connection{transition:none}}
@media (prefers-reduced-motion:reduce){._7Jdvsq_itemIcon{transition:none;translate:none}}
@media (prefers-reduced-motion:reduce){._3juoG_walletSetup:before{background-position:50%}}
@media (prefers-reduced-motion:reduce){.n7LJPa_marquee{-webkit-mask-image:none;mask-image:none}.n7LJPa_track{will-change:auto;width:100%;animation:none}.n7LJPa_row{flex-wrap:wrap;flex:1;justify-content:center;gap:16px 48px;padding:24px 0}.n7LJPa_row[aria-hidden]{display:none}}
@media (prefers-reduced-motion:reduce){.tJ0YJq_track{will-change:auto}}
@media (prefers-reduced-motion:reduce){._8XlHia_requote[data-loading]{animation:none}}
@media (prefers-reduced-motion:reduce){.ABCMsG_blink{animation:none}}
@media (prefers-reduced-motion:reduce){.fGdK3W_drift{animation:none}}
@media (prefers-reduced-motion:reduce){.fGdK3W_orbit,.fGdK3W_upright{animation:none}}
@media (prefers-reduced-motion:reduce){.MSPERW_container[data-theme=light] .MSPERW_bgWrap{background:linear-gradient(#fff 20%,#f6f7f4 100%),#fff}.MSPERW_container[data-theme=purple] .MSPERW_bgWrap{background:linear-gradient(#fff 20%,#978eff66 100%),#fff}.MSPERW_container[data-theme=dark] .MSPERW_bgWrap{background:linear-gradient(#0f0f10d9 0%,#1f1f21d9 100%),linear-gradient(193deg,#030303 13.08%,#531b61 59.47%,#8275ff 87.95%,#a3a1ff 98.41%),#111113}}
```

Four additional `prefers-reduced-motion:no-preference` blocks gate the allocation-waffle hover scale (`transform:scale(1.025)` / `1.0714`) in the modal.

What the path actually does: omits all 5 canvases (measured 0), freezes text-reveal words with `transform:none!important`, disables the odometer wheels and green dot, disables the platform cycle, freezes marquees/orbits, and NumberFlow uses `respectMotionPreference:true`. It does **not** stop the hero’s JS opacity/translate fades (no `MotionConfig reducedMotion="user"` was found), and it does not remove the fixed header shrink spring.

A11y flags:

- The live “Earned” odometer is `aria-hidden="true"` with no `sr-only` fallback. A screen reader gets no earned amount; the 20 wheel slots per digit are also in the accessibility tree only as hidden text.
- The stablecoin chart is pointer-only: `._44uTFW_hit` is an unlabelled `div` with no `tabindex`, role, or key handler. Series names and final values are in text; per-year values are not reachable.
- Low contrast: `#978eff` on white is **2.75:1** (fails 3:1 even at 40px large text); `--fp-6` (30% ink) at 14px is **1.87:1** (fails 4.5:1). `--fp-3` (65%) at 16px is 4.94:1 (passes).
- No-JS fold: H1 only; the eyebrow, subhead, CTAs and product images are server-rendered at `opacity:0` and never appear without JS. Stats below the fold still show their plain-text fallback.

Perf (measured / transferred):

| Asset | Raw | Transfer | Notes |
|---|---:|---:|---|
| CSS, 7 initial files | 297.5KB | 52.7KB gzip | 71.2KB transfer including 2 late CSS chunks |
| JS, 27 initial chunks | 1.29MB | 411.7KB gzip | 574.7KB transfer / 1.73MB decoded over 35 requests by full load |
| Fonts | 515.8KB | 516.4KB | Aave Repro 163.6KB + Inter Variable 352.2KB; 4 other faces declared but unloaded |
| Aave Pro SVG mockup | 1.06MB | 408.2KB compressed | one `<object>`; no text elements, 2 embedded base64 PNGs |
| Hero phones | 130.3KB | 130.3KB | 34.8 + 27.2 + 68.3KB WebP |
| HTML | — | 25.6KB gzip | SSR, not a JS-only shell |

Font loading: Aave Repro is preloaded (`as="font" type="font/woff2" crossorigin`), Inter is discovered from CSS, both use `font-display:swap`; Aave Repro Mono, Aave Aguzzo and FT Regola Neue (2 weights) are declared but never loaded on home.

Measured: FCP 680ms, DOMContentLoaded 590ms, load 986ms; LCP observer returned 0 in headless (not usable). At rest, `document.getAnimations()` returns 5 entries: 3 finished hero fades + 2 running green-dot animations. No other continuous CSS animation on the home page.

Layout-property animation flags: FAQ `height` (100ms), header `height` (spring, `will-change:height`), chart `clip-path` (paint, `will-change:clip-path`), token `filter:blur` (paint). Everything else is transform/opacity. The phone odometer transforms wheels; NumberFlow transforms digits and compensates width with `scaleX`, so no reflow.

## Steal these 6

1. **Decimal-only odometer.** Put it on the masthead’s `4,500 endpoints` figure, right of `152 providers`. Keep the integer string static and roll only the last 1–2 digit wheels on real registry changes: 350ms `cubic-bezier(.33,1,.68,1)`, no timer unless the data actually changes. The live feeling comes from the last digits moving while the layout stays still.
2. **Fixed-geometry number cells.** Use the catalog’s numeric columns (latency ms, tool count, price) with `font-variant-numeric:tabular-nums`, a fixed `ch` width per column, and right alignment. Above the table, a 56px-high three-cell summary strip (not Aave’s 146px) with `1px` hairlines at 4% ink: `4,500 endpoints | 152 providers | 0¢ key`. This keeps the first catalog row above y=700 while still giving the eye a “ledger total.”
3. **Provenance caption under every live figure.** Place a 13px/450 muted line directly under the endpoint count and under any latency/uptime number: `registry snapshot · 12:04 UTC` / `measured 60s ago`. Use tabular figures for the timestamp. This is the highest-trust, lowest-cost steal; Aave does it for every chart series (`USDC supply APY from on-chain data (Aave V2+V3 Ethereum)`, `T-Bill: 3-month secondary market rate`, `Savings: FDIC national avg`).
4. **One live dot, one pulse.** Put a 6px `--earned-green` dot next to a single honest “registry live” label in the index header, with Aave’s dual pulse: `1.6s ease-in-out` opacity 1→.25→1 + `1.6s cubic-bezier(.455,.03,.515,.955)` scale 1→.85→1, `animation-play-state:paused` when the tab is hidden. Do not pulse rows; one live signal is credible, ten are decoration.
5. **Hairline draw on the index rule.** Animate the 1px rule above the first catalog row from `clip-path:inset(0 100% 0 0)` to `inset(0 0 0 0)` in 700ms `cubic-bezier(.19,1,.22,1)`, once, on load. It is print-compatible, compositor-friendly, and gives the page a single “ink is being laid down” gesture without moving any content.
6. **Staggered chip blur-in on filter change.** When a provider/category filter changes, reveal only the first 8 visible provider chips with `opacity:0→1`, `translateY(4px→0)`, `filter:blur(4px→0)`, 350ms `cubic-bezier(.25,.1,.25,1)`, 50ms stagger and 100ms lead. Skip entirely under `prefers-reduced-motion`. This is the one place a marketplace can feel alive without a marquee.

## Do not copy 3

1. **The 1.06MB SVG product mockup.** A single `<object>` (`aave-pro-mockup.svg`) transfers 408KB compressed, has no text elements, embeds two base64 PNGs, and cannot reflow. It violates our no-external-assets rule and our 60KB CSS / 60KB JS budget, and it is invisible to translation, zoom, and screen readers. Build catalog evidence from DOM rows, not a picture of rows.
2. **The 352KB Inter Variable font for 14px token chips.** Aave loads 516KB of fonts total; 352KB of that is Inter, used by 41 elements, mostly `s-BEwa_name` at 14px. We have no external fonts and a 60KB CSS budget; use the system mono stack and tabular figures. A second typeface for ticker chips is a luxury this product cannot justify.
3. **Four WebGL2 fluid canvases plus 23 reduced-motion patches.** Even at 0.1 scale, this requires WebGL2, a 9-pass shader, a visibility/IntersectionObserver lifecycle, and a long list of reduced-motion exceptions; the host has no GPU, and the reduced-motion path still leaves hero JS fades running. Use one static CSS radial gradient (or a single low-res canvas) and spend the saved complexity on the catalog’s numbers and states.
