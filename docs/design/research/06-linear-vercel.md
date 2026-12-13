# 06 · Linear vs Vercel — motion + presentation teardown

Evidence: `curl` (Chrome/131 UA, `--compressed`) + headless Chromium 1440×900, light + dark, DPR 1.
Saved at `/tmp/r-linear` (index.html, 51 CSS, 261 JS) and `/tmp/r-vercel` (index.html, 3 CSS, 42 JS).
All numbers below are measured or quoted; nothing is estimated except where it says "budget".

---

## Personality verdict

**Linear is a shop window for a piece of software; Vercel is a title card for a category.** Linear spends its entire motion budget in the first 3.3 seconds assembling a 1,598-node working replica of its own app inside the fold — words land at 200 ms, buttons at 600 ms, the app chassis fades at 1,100 ms, a shine sweeps the seam at 400 ms/650 ms, three stacked panels peel at 1,700/1,780/1,860 ms, and a composer rises out of 6 px of blur at 1,900 ms — then it goes almost silent (4 running animations at rest, three of them scroll-driven, one a 1 s caret blink). The motion says *"this is a real, dense, fast tool — here it is, already running."* Vercel spends almost nothing in the fold: one 64 px line, two pill buttons, a 3-line mono statement that re-scrambles every 2.6 s, and a WebGPU triangle. Its liveliness is concentrated in an abstract mark and a marquee, at the exact moment its own product is invisible. The motion says *"we are infrastructure — the logo is the product."* Linear animates the product; Vercel animates the brand. Both are disciplined: no scroll-reveal theatre, no parallax soup, no mouse-follow cursor. Their entire "alive" feeling comes from *timing hierarchy*, not from the number of effects.

---

## Structure above the fold (1440×900)

| # | Linear | y (px) | Vercel | y (px) |
|---|---|---|---|---|
| 1 | Announcement bar: "Introducing the new Linear · The place where your team builds. — See announcement →" | 0–60 | Nav: ▴ + Products/Resources/Enterprise/Pricing · Get a Demo/Log In/Sign Up | 0–64 |
| 2 | In-app chrome: logo, Product/Resources/Customers/Pricing/Now/Contact, Log in, Sign up (inside a rounded window) | 64–136 | Announcement row: `New` · "The State of Production AI in 2026" · "Read the report ›" | 84–110 |
| 3 | `<h1>` "Where your teams plan, build, and review software" — 2 lines, 44 px | 294–381 | `<h1>` "Agentic Infrastructure" — 2 lines, 64 px, left column 444 px wide | 328–456 |
| 4 | CTA pair: `Get started` (invert) + `Request a demo` (secondary); "New · Workbench →" right-aligned | 421–459 | CTA pair: `Deploy now` + `Talk to sales` (pill, 40 px) | 481–521 |
| 5 | **Product mock** (DOM app replica) begins, clipped by the fold | 484–1283 | 3 mono lines right column: "For coding agents / To ship apps and agents / Automated by agents" | 380–420 |
| 6 | — | — | Hero shader canvas 1080×720 (abstract triangle, soft glow) | 88–808 |
| 7 | — | — | Customer logo strip (Meta, DoorDash, OpenAI, SpaceX, TWC, Polymarket) | 812–884 |

Hero copy: Linear 8 words; Vercel 2 words headline + 9 words of mono statement.
**Product evidence in the fold: Linear 416 px (46 % of the viewport height); Vercel 0 px.** Vercel's mediansection at y≈1150 is the first real UI (`Notion` AI-chat mock); its own-infra cards start at y≈3700.
First interaction offered: Linear `Get started` → `/signup`; Vercel `Deploy now` → `/signup`, plus a drag-to-"Drop to deploy" drop target on the hero.
DOM totals: Linear 3,927 nodes / 335 SVG / 34 images / 0 canvas / 0 video. Vercel 1 canvas, 23 images at fold, 0 `<video>`.

---

## Tokens

### Palette (quoted)

| Linear | Value | Vercel | Value |
|---|---|---|---|
| `--color-bg-marketing` | `#010102` | `--ds-gray-1000` | `hsla(var(--ds-gray-1000-value), 1)` → `#171717`-family |
| `--color-bg-level-0` | `#08090a` (measured body bg `rgb(8,9,10)`) | `--ds-focus-color` | `var(--ds-blue-700)` |
| `--color-bg-level-1/2/3` | `#0f1011` / `#141516` / `#191a1b` | `--ds-amber-1000` (dark) | `#541c00` · `oklch(30.83% .099 45.48)` · `lab(19.0178% 27.3692 31.8945)` |
| `--color-border-primary/secondary/tertiary` | `#23252a` / `#34343a` / `#3e3e44` | `--ds-amber-1000` (light) | `#fff3d9` · `oklch(96.7% .0418 84.59)` |
| `--color-accent` / `-hover` | `#7170ff` / `#828fff` | `--ds-focus-ring` | `0 0 0 2px var(--ds-background-100), 0 0 0 4px var(--ds-focus-color)` |
| `--color-brand-bg` | `#5e6ad2` (also `#7070ff`) | `--default-transition-duration` | `.15s` |
| hero scoped | `--blue:#56cdff; --orange:#ff7236; --red:#f34f52; --label-base:#e2e4e7; --label-faint:#585a5c; --bg-base:#0f1011` | `--default-transition-timing-function` | `cubic-bezier(.4, 0, .2, 1)` |

Vercel ships every brand colour in 5 colour spaces (hex, `hsla()`, `lab()`, `oklch()`, `color(display-p3 …)`). Linear ships one dark ramp plus `color(display-p3 …)` for `--color-blue` only.

### Type

| Role | Linear | Vercel |
|---|---|---|
| Sans | `"Inter Variable", "SF Pro Display", -apple-system, …` + `--font-settings:"cv01","ss03"` | `GeistSans` (variable 100–900, `font-display:swap`, fallback `local(Arial)` with `size-adjust:106.28%`) |
| Mono | `"Berkeley Mono", ui-monospace, "SF Mono", Menlo` + `--font-monospace-settings:"cv01","ss02"` | `Geist Mono`, 6 `unicode-range` subsets, `font-display:block` |
| Display serif | `"Tiempos Headline", ui-serif, Georgia` (declared, unused on home) | — (5 pixel fonts: `GeistPixel_Square/Grid/Circle/Triangle/Line`, `font-weight:500`) |
| h1 | `--hero-title-size:44px` → computed `44px/44px`, `letter-spacing:-0.44px`, `font-weight:590`, `rgb(247,248,248)` | `.text-heading-64` → `64px/64px`, `letter-spacing:-3.84px`; computed weight `400` (page overrides `font-normal!` over the token's 600) |
| Scale tokens | `--text-micro:.75rem / mini .8125 / small .875 / regular .9375 / large 1.0625`; `--title-3:24px, -4:32, -5:40, -6:48, -7:56, -8:64` | `.text-copy-13/14/16/18/20/24`, `.text-heading-14/16/20/24/32/40/48/56/64/72`, `.text-button-12/14/16`, `.text-label-12/13/14` |
| Tracking | `-.012em` (titles 1–3), `-.022em` (titles 4–9) | `-.28px` @14 → `-4.32px` @72 (≈ `-0.06em` at every size) |
| Line-height | `--title-6-line-height:1`, `--title-5:1.1`, `--text-regular:1.6` | every step is an integer px (`64/64`, `56/56`, `24/32`, `16/24`) |
| Numerals | `font-variant-numeric: lining-nums tabular-nums` ×11, + `slashed-zero!important` ×11 | mono face carries it |

### Space / radius / shadow / width

| | Linear | Vercel |
|---|---|---|
| Radius | buttons `border-radius:9999px` (h 32 px, 13 px text); frames 12 px → 20 px scaled | buttons `rounded-full` + `rounded-[8px]`, cards `rounded-[20px]`, `--radius-sm:.25rem` |
| Shadow | button stack: `rgba(0,0,0,0) 0 8px 2px, rgba(0,0,0,.01) 0 5px 2px, rgba(0,0,0,.04) 0 3px 2px, rgba(0,0,0,.07) 0 1px 1px, rgba(0,0,0,.08) 0 0 1px` | `--drop-shadow-md:0 3px 3px #0000001f`; focus ring token, not a shadow |
| Glow | `.YX15kq_glow{background:radial-gradient(50% 50%,#ffffff0a 0%,#fff0 90%);width:400px;height:400px}` | `conic-gradient(from 218deg,#0000 0deg 24deg,#46c3ff29 48deg,#ffffffb8 82deg,…#0000 360deg)` ("rainbow glow" ring) |
| Max width | `--homepage-max-width:calc(1344px + var(--homepage-outer-padding) * 2)`, `--page-max-width:1024px`, `--prose-max-width:624px` | `--container-2xl:1400px`, `--container-xl:1200px`; hero grid is full-bleed |
| Rhythm | `--page-padding-inline:24px`, `--page-padding-block:64px`, `--homepage-outer-padding:46/28/16/10px` per breakpoint | `--geist-space:4px`, `--geist-gap:24px`, `--geist-space-gap:24px` |

**The one token that makes Linear's fold possible:** the whole hero replica is sized by a single custom property driven by container query units —
`--px:clamp(var(--frame-px-min,.5px), (100cqw - 2 * var(--frame-buffer)) / 1320, 1px); --width:calc(1320 * var(--px)); --height:calc(720 * var(--px));` with every font size re-declared as `calc(12 * var(--px))`, `calc(13 * var(--px))`, `calc(15 * var(--px))`. One clamp scales 1,598 nodes truthfully. No transform, no zoom hack.

---

## Motion inventory

| Site | Element | Property | Duration | Easing (exact) | Trigger | Communicates | Quoted line |
|---|---|---|---|---|---|---|---|
| L | h1 word 1…8 (`_1pOi_G_titleLine`) | `opacity`, `transform:translateY(20%)` | `1s` each | `cubic-bezier(.25, .1, .25, 1)` | load, `--delay:0.2s` → `0.41s` in 30 ms steps | headline is *spoken*, not printed | `@keyframes _1pOi_G_enter{0%{opacity:0;transform:translateY(20%)}}` |
| L | CTA row | same | `1s` | same | load, `--delay:var(--actions-delay)` = `0.6s` | action arrives after the claim | `._1pOi_G_actions{--delay:var(--actions-delay);gap:12px}` |
| L | Announcement bar | same | `1s` | same | load, `2s` (`0.95s` tablet) | deliberately last — the ad never competes with the product | inline `--announcement-delay:2s` |
| L | Hero frame wrapper | `opacity` | `.5s` | `ease-in-out` | load `+0.2s` | a window opening | `animation:.5s ease-in-out .2s backwards YX15kq_introFade` |
| L | Hero frame | `translate:0 48px`, `filter:blur(6px)` → 0 | `1.6s` | `cubic-bezier(.23,1,.32,1)` | load `+1s` | mass/weight: the app *rises* into place | `animation:var(--rise-duration) var(--ease-out-quint) var(--rise-delay) backwards` + `@keyframes _1pOi_G_riseBlur{0%{filter:blur(var(--rise-blur))}}` |
| L | App chassis (frame, sidebar, panel, split) | `opacity` | `.6s` / `.8s` | `cubic-bezier(.455,.03,.515,.955)` | load `+1.1s` | the inside of the window turns on | `animation:bur6nq_fadeIn var(--frame-duration) var(--ui-ease) var(--ui-delay) backwards` |
| L | Frame background | `opacity` 0→`.85`→1 | `1.5s` | `cubic-bezier(.455,.03,.515,.955)` | load `+1.3s` | surface settles under content | `@keyframes YX15kq_introBackground{0%{opacity:0}20%{opacity:.85}to{opacity:1}}` |
| L | Shine sweep (2 layers) | `--mask-x` 0→8 %, `--mask-y` 25 %→0 | `.5s` | `cubic-bezier(.455,.03,.515,.955)` | load `+0.4s`, `+0.65s` | light crossing glass = "new" | `@keyframes YX15kq_introShineSweep{0%{--mask-x:0%;--mask-y:25%}50%{--mask-x:3%;--mask-y:4%}to{--mask-x:8%;--mask-y:0%}}` (`@property --mask-x{syntax:"<length-percentage>"}`) |
| L | Shine flash | `opacity` 0→1→0 | `1.5s` | `cubic-bezier(.42, 0, .58, 1)` | load `+0.6s` | one specular hit, then gone forever | `@keyframes YX15kq_introShineFlash{0%{opacity:0}50%{opacity:1}to{opacity:0}}` |
| L | Stacked panels ×3 | `translate:0 16px` + `opacity` | `1.2s` each | `cubic-bezier(.23,1,.32,1)` | load `1.7s`/`1.78s`/`1.86s` | a queue resolving into a stack | `animation:_1pOi_G_peel var(--stack-duration) var(--ease-out-quint) calc(var(--stack-delay) + var(--stack-index) * var(--stack-stagger)) backwards` |
| L | Composer | `translateY(40px)` + rise + blur | `1.4s` | `cubic-bezier(.23,1,.32,1)` | load `+1.9s` | the *interactive* surface lands last | `@keyframes _1pOi_G_composerParallax{0%{transform:translateY(40px)}}` |
| L | Composer caret | `opacity` | `1s` | `steps(1)` | idle, infinite | "a human is typing here right now" | `._1pOi_G_caret` → `_1pOi_G_blink 1s steps(1)` |
| L | Page frame (whole document) | `scale` `.99`→1, `clip-path` corners `12px`→0 | `auto` (scroll) | `linear` | scroll `0 → 64px` | the page is a *window* that un-rounds as you enter it | `animation:linear backwards vJC9Aa_frameSettle;animation-timeline:scroll(root);animation-range:0 var(--takeover-height)` |
| L | Header content | `scale` `.99`→1 | `auto` | `linear` | scroll `0 → 64px` | nav text settles with the frame | `@keyframes vJC9Aa_contentSettle{0%{scale:var(--takeover-scale)}to{scale:none}}` |
| L | Hero composer (post-fold) | `translateY` (scroll-linked) | `auto` over `0 100vh` | `linear` + `cubic-bezier(.23,1,.32,1)` entry | scroll | the input drifts off the app as you leave | `animation-timeline:scroll(root),auto,auto;animation-range:0 100vh,normal,normal` |
| L | Logo marquee | `transform:translateX` | `30s` | `linear` `infinite` | idle | "50,000 companies" moves past | `--Marquee-duration:30s; --Marquee-gap:24px` + 6-stop `mask-image` fade (`--Marquee-shadow-size:64px`) |
| L | Trip-summary car (below fold) | `offset-distance 0→100→0 %`, `offset-rotate` | `200s` | `linear` **with per-segment `ease-in`/`ease-out` inside the keyframes** | idle | a real route being driven, forever | `@keyframes CU6rKG_tripDrive{…7%{offset-distance:1%}48%{offset-distance:99%;animation-timing-function:ease-out}…}` |
| L | Customer scatter dots | `opacity`, `scale(.4)`→1 | `.42s` | `var(--ease-out-quad)` = `cubic-bezier(.25,.46,.45,.94)` | in-view | data arriving point by point | `animation:fFDhtq_dotIn .42s var(--ease-out-quad) forwards;animation-delay:calc(var(--index) * 2ms)` |
| L | Any button | `transform:scale(.97)` | `.16s` | `cubic-bezier(.25,.46,.45,.94)` | `:active` | physical key travel | `.S36ykG_variant-*:active{transform:scale(.97)}` + `will-change:transform` |
| L | Hover arrow (`j8azeW`) | `transform:translate(-8px)`→`translateY(-50%)`, label `opacity` | `.2s` | default | hover/focus-visible | "this goes somewhere" | `.j8azeW_icon{transition:transform .2s;transform:translateY(-50%)translate(-8px)}` |
| L | Mock chrome hover | `background-color` | `0s` | — | `@media (any-hover:hover)` | app-like, not web-like: instant | `@media (any-hover:hover){.Y9zr0W_control:hover{background-color:var(--color-bg-translucent);transition-duration:0s}}` |
| V | Hero statement | text scramble (chars) | `holdMs:2600`, `scrambleMs:700` | JS | idle loop | three propositions, rotating | `startScrambleCycle(c,f,{holdMs:2600,scrambleMs:700})` |
| V | Hero shader | WebGPU → WebGL → static; scroll progress `{steps:20}` → boolean at ≥.5 | rAF | — | load + scroll + click | the mark is *rendered*, not drawn | `useScrollProgress({ref:o,steps:20})` … `(0,f.p)(p>=.5)` |
| V | Hero canvas swap | `opacity` | `700ms` | `ease-linear` | shader ready | hand-off from static fallback to GPU without a flash | `absolute inset-0 transition-opacity duration-700 ease-linear` |
| V | Deploy slot (CSS, not mounted at 1440) | `inline-size` between 4 `--deploy-slot-*`, siblings `translateY(±.72em) rotateX(±68deg)` | `12s` | `ease-in-out` `infinite` | idle | "deploys anywhere" as a split-flap | `--animate-home-deploy-slot:home-deploy-slot 12s ease-in-out infinite` |
| V | Product card hover (CSS, not mounted) | SVG `d:path()` morph (cube into hexagon) | `450ms` | `linear` | `group-hover/product-card` | the sandbox physically reconfigures | `.motion-safe\:group-hover\/product-card\:animate-\[home-sandbox-spin_450ms_linear\]` |
| V | Product card hover | `scale:1`→`1.08` | `1.8s` | `ease-in-out` | `group-hover/product-card` | a ripple out of the gateway node | `@keyframes home-gateway-ripple{0%,to{scale:1}45%{scale:1.08}}` |
| V | Feature card edge | `opacity` `.24`→1→`.24` | `9s` | `ease-in-out` `infinite` | idle | a lit border travelling the card | `animation:9s ease-in-out infinite home-feature-edge-pulse` |
| V | Chat bubble (on hover-pulse) | `translateY(0)→-6px→1.5px→-.5px`, `scale(1)→1.03` | `.95s` | `ease-out` | `mouseenter` → `data-pulse` for `1470ms` | "this conversation is live" | `@keyframes bubble-nudge{25%{transform:translateY(-6px)scale(1.03)}55%{transform:translateY(1.5px)scale(.995)}}` |
| V | Bubble shimmer | `translate(-180%)skew(-12deg)`→`translate(280%)skew(-12deg)` | `.85s` | `ease-in-out` | same pulse | a read-receipt sheen | `@keyframes bubble-shimmer{0%{transform:translate(-180%)skew(-12deg)}to{transform:translate(280%)skew(-12deg)}}` |
| V | Logo marquee | `translateX(calc(-100% - var(--marquee-gap)))` | `40s` | `linear` `infinite` | idle | `--marquee-gap:48px` | `.motion-safe\:animate-marquee{animation:var(--animate-marquee)}` |
| V | Every primary button | `border-color, background, color, transform, box-shadow` | `150ms` | `ease-in-out` | hover/press/focus | the house beat | `transition-[border-color, background,color,transform,box-shadow] duration-[time:150ms] ease-in-out` |
| V | Overlays / popovers | `opacity` + `scale(.96)` | `.3s` / `.2s` | `cubic-bezier(.175, .885, .32, 1.1)` | open | a small overshoot = "instant but soft" | `--ds-motion-timing-swift:cubic-bezier(.175, .885, .32, 1.1)` |

---

## Load choreography

Linear, read from computed `animation-delay`/`animation-duration` on 34 live animations at `t = 1587 ms` (fresh load, 1440×900):

| t (ms) | What lands | Duration |
|---|---|---|
| 200 | frame wrapper fades in | 500 |
| 200, 230, 260, 290, 320, 350, 380, 410 | h1 word 1…8 (30 ms stagger) | 1000 each |
| 400 | shine sweep layer 1 | 500 |
| 600 | CTA row + secondary CTA; shine flash starts | 1000 / 1500 |
| 650 | shine sweep layer 2 (inner) | 500 |
| 1000 | hero frame rise 48 px + 6 px blur; stacked backdrop peel | 1600 |
| 1100 | app chassis fades (frame 600 ms; sidebar/panel/split 800 ms); grain | 600–800 |
| 1300 | frame background settles | 1500 |
| 1400 | shine settle | 500 |
| 1700 / 1780 / 1860 | 3 stacked panels peel (80 ms stagger) | 1200 each |
| 1900 | composer: parallax + entry + blur | 1400 |
| 2000 | announcement bar | 1000 |
| 2600 | body/section copy enters | 1000 |
| ∞ | caret blink | 1000, `steps(1)` |

Page is "alive" at **t ≈ 3,300 ms** (composer ends) and fully settled at **3,600 ms** (body copy ends). Nothing else moves after that except the caret and the scroll-linked frame.
Vercel has **no load choreography**: h1, buttons and mono statement are painted at first paint; the only entrance is the canvas fade-in (`700ms ease-linear`), the first scramble at +2,600 ms, and the marquee. Measured at rest: 2 animations (`marquee`, 40 s) and 0 elsewhere.

---

## Scroll choreography

| | Linear | Vercel |
|---|---|---|
| Sticky/pinned scenes | none (`position:sticky` count = 0) | one sticky element, and it is the **Ask AI side panel** (`sticky h-screen top-0 transition-[width] duration-250 ease-in-out`), not a hero pin |
| Scroll-driven CSS | 3 `animation-timeline:scroll(root)`: document frame settle (`0 → 64px`), header content settle, composer parallax (`0 → 100vh`). Measured: scroll 0 → `scale .9889`, `clip-path:inset(64px 0 0 round 12px 12px 0 0)`; scroll 40 → `scale .99583`, radius `4.5px` | 0 `animation-timeline`, 0 `scroll-timeline`, 0 `view-timeline` in 1.16 MB of CSS |
| Parallax | one, scroll-linked, on the composer only | none in DOM; the shader zooms internally (`useScrollProgress`) while the canvas box scrolls normally (measured at scroll 300: canvas still `1080×720`) |
| Reveals | **none on the home page.** At y = 1600/2400/3200/4000 the running-animation set is identical to y = 0. One in-view stagger exists for a scatter plot (`--index * 2ms`), and it fires once, then `forwards` | none. 0 animations in flight at y = 700…4400 |
| Counters / odometers | none | none on home (the 3-line statement cycles instead) |
| Marquees | 1 logo marquee, 30 s linear, `pauseOnHover` via `@media (any-hover:hover)` | 1 logo marquee, 40 s linear, gap 48 px |
| Gradient drift | `--mask-x/--mask-y` shine only, one-shot | `glow-rotate 8s linear infinite`, `thinking-loader`, `rainbow-glow-pulse 1.2s alternate` — all on sub-pages/sections |
| Scroll-scrubbed video | none (0 `<video>`) | none (0 `<video>`) |

Both sites prove the same thing: **scroll is for one transition, not for a performance.**

---

## Micro-interactions

| Behaviour | Linear | Vercel |
|---|---|---|
| Press | `transform:scale(.97)` on every variant, `will-change:transform` | `data-hover` / `data-focus` states; focus swaps shadow to the 2-ring `--ds-focus-ring` |
| Hover | colour/background only — **no lift, no translate** — plus the `j8azeW` arrow that slides 8 px in | background + border + shadow, `150ms ease-in-out`; text-scramble restarts only on idle, not hover |
| Focus | `outline:none` inside the mock (decorative), real buttons keep a visible ring | explicit `outline-offset-4` + `[var(--ds-focus-ring)]` on interactive elements |
| Magnetic / cursor-follow | none | none |
| Animated numerals | none (tabular figures instead) | none on home; `--ds-motion-*` for overlays |
| Copy feedback | — | "Copy Wordmark / Copy Logo" brand menu with `--animate-feedbackAppear:feedbackAppear .5s .1s ease forwards` |
| Tab switches | mock tabs are `aria-hidden`, `tabindex="-1"`: the replica is *not* interactive by design | real tabs; `cmdkFadeIn/ScaleIn` at `.3s` / `scale .96` |
| Skeletons | `--visible` shimmer badges (`animation:none` under reduce) | `geist-skeleton-pulse`, `loading-skeleton`, `thinking-loader` |
| Hover-capability gate | yes — `@media (any-hover:hover)` wraps mock hover **and** marquee pause | yes — `motion-safe:` / `motion-reduce:` utility families (101 / 39 rules) |

---

## Background liveliness

| Layer | Linear hero | Vercel hero |
|---|---|---|
| 1 | `#090a0b` frame bg + `linear-gradient(180deg,#08090a 10%, var(--color-text-secondary) 100%)` | white/dark page bg |
| 2 | grain image `url(…/f=auto,fit=scale-down…)`, `background-size:256px 256px`, `mix-blend-mode:overlay`, `opacity:.9` | noise webp, `background-size:70px 70px`, `mix-blend-mode:multiply`, `opacity:0.42` |
| 3 | radial glow `radial-gradient(50% 50%,#ffffff0a 0%,#fff0 90%)` 400×400, follows nothing (static) | WebGPU/WebGL shader canvas (1080×720) with static "triangle-led-4" fallback: a black polygon + `mix-blend-mode:luminosity` glow image |
| 4 | 1 px gradient border via `padding:1px` + `mask-composite:xor` (`Fzcv4W_gradientBorder`) | inside `<header>` only: hairline `border-bottom` |
| 5 | edge masks: 6-stop `mask-image` on marquee, `linear-gradient(90deg,#08090a00,#08090acc)` 360 px right fade | mask fade under the hero visual; generous empty white |
| Layer count | 5 (bg, grain, glow, gradient border, fades) | 4 (bg, noise, shader, mask) |
| Canvas / WebGL | 0 | 1, `webgpu` → `webgl` → `static`, chosen by `navigator.gpu` capability + `usePrefersReducedMotion()` |
| `backdrop-filter` | 8× `blur(8px)`, 4× `blur(var(--header-blur))` = `blur(20px)` on the fixed header | 16 `backdrop-filter` declarations (Tailwind composite), mostly on menus |
| `mix-blend-mode` | 3× `lighten`, 1× `overlay`, 1× `screen` | 5× `screen`, 3× `multiply`, `soft-light`, `difference`, `hard-light` |
| Reduced-motion path | yes — every ambient animation sits in `@media (prefers-reduced-motion: no-preference)`; the grain/shine stay as static layers | yes — shader falls back to `static` (immutable React ref), scramble is skipped, all `motion-safe:` animations never apply |

---

## Reduced motion + perf

Verbatim blocks:

```css
/* Linear — the entire hero entrance is opt-in, not kill-switched */
@media (prefers-reduced-motion:no-preference){.YX15kq_introBackground{animation:1.5s cubic-bezier(.455,.03,.515,.955) 1.3s backwards YX15kq_introBackground}.YX15kq_introFrameWrapper{animation:.5s ease-in-out .2s backwards YX15kq_introFade}.YX15kq_introFrameBackground{animation:.5s cubic-bezier(.455,.03,.515,.955) 1.3s backwards YX15kq_introFade}}
@media (prefers-reduced-motion:no-preference){.YX15kq_introShineFlash{animation:YX15kq_introShineFlash 1.5s cubic-bezier(.42, 0, .58, 1) calc(var(--shine-delay) + .2s) backwards}.YX15kq_introShineSweep{animation:YX15kq_introShineSweep .5s cubic-bezier(.455, .03, .515, .955) var(--shine-delay) both}}
@media (prefers-reduced-motion:no-preference){.xt7VyG_content{animation:xt7VyG_scroll var(--Marquee-duration) linear infinite}}
@media (prefers-reduced-motion:reduced){.xt7VyG_content[aria-hidden=true]{display:none}}
@media (prefers-reduced-motion:reduce){::view-transition-group(*){animation:none!important}::view-transition-old(*){animation:none!important}::view-transition-new(*){animation:none!important}}
@media (prefers-reduced-motion:reduce){.fFDhtq_dot{opacity:1}}
@media (prefers-reduced-motion:reduce){.fFDhtq_inView .fFDhtq_dot{animation:none}}
@media (prefers-reduced-motion:reduce){:is(._8fVXdW_codeColumn .line.diff-old,._8fVXdW_codeColumn .line.diff-new){transition:none}}
```

```css
/* Vercel — reduce rules restore the END state, not an invisible one */
@media (prefers-reduced-motion:reduce){#marketing-header{transition:none}}
@media (prefers-reduced-motion:reduce){.CbG1Bq_deny{opacity:1;transform:translate(100%)}}
@media (prefers-reduced-motion:reduce){.CbG1Bq_shake{transform:scaleX(1)}}
@media (prefers-reduced-motion:reduce){.CbG1Bq_ascend{transform:scale(1)}}
@media (prefers-reduced-motion:reduce){.HXoBNa_letterReveal{opacity:1}}
@media (prefers-reduced-motion:reduce){.Ckk_Qa_skeleton{background-position:200% 0;animation:none}}
```

Counts: Linear 53 `prefers-reduced-motion` blocks (43 `no-preference`, 10 `reduce`) + `@media (any-hover:hover)` gates. Vercel 21 `reduce` blocks + 101 `motion-safe:` + 39 `motion-reduce:` utility rules. Neither uses a global `*{animation-duration:.01ms}` kill switch.

Keyframe property histogram (what they actually animate):

| Property | Linear (71 keyframes) | Vercel (92 keyframes) |
|---|---|---|
| `transform` | 111 | 100 |
| `opacity` | 61 | 121 |
| `offset-distance` / `offset-rotate` | 27 / 15 | 2 (`offset-distance`) |
| `fill` | 20 | — |
| `background-position` | 10 | 6 |
| `inline-size` / `height` (layout) | 0 | 7 / 11 |
| `d` (SVG path morph) | 0 | 5 |
| `clip-path` / `scale` | 4 / 4 | — / 6 |
| `--mask-x/--mask-y` (registered `@property`) | 3 / 4 | — |

Vercel is ~88 % compositor-only; its two deliberate exceptions are layout (`inline-size` for the split-flap slot, `height` for accordions). Linear is compositor-only except `clip-path` on the page frame.

Weight (raw / gzip, measured by summing the saved files):

| | Linear | Vercel | Our budget |
|---|---|---|---|
| HTML | 776 KB | 617 KB | — |
| CSS | 51 files · 465 KB / **99.9 KB gz** | 3 files · 1,159 KB / **184 KB gz** (one file is 1.03 MB) | 60 KB gz |
| JS | 261 chunks · 3.32 MB / **1.08 MB gz**, 259 `modulepreload` | 42 chunks · 2.04 MB / **661 KB gz** | 60 KB gz |
| Fonts | 4 faces (Inter Variable, Berkeley Mono, Reenie Beanie, +1); 2 loaded | GeistSans variable, Geist Mono ×6 subsets, 5 GeistPixel faces | 0 external |
| Assets in fold | 0 image, 0 video, 248 inline SVG | 1 shader canvas, noise webp, glow webp | — |

The unflattering line: **both homepages ship 8–24× our entire CSS+JS budget before their hero is visible.** Linear's hero replica alone is 325 KB of HTML.

---

## The shared developer-tool motion grammar (6 rules both obey)

1. **Copy first, product second, chrome third.** Linear: words 200 ms → CTA 600 ms → chassis 1,100 ms → detail 1,700–1,900 ms. Vercel: headline at paint → mono statement scrambles at 2,600 ms → shader last. No site animates a button before the sentence it belongs to.
2. **One sign of life, low in the visual hierarchy.** Linear: a 1 s `steps(1)` caret. Vercel: a 700 ms scramble every 2.6 s. Neither pulses a badge, glows a border, or floats a card in the fold. Ambient loops are demoted below the fold or into a marquee.
3. **Two easing families, no defaults.** Entrances use a quint/expo out — `cubic-bezier(.23,1,.32,1)` or `cubic-bezier(.25,.1,.25,1)`; state changes use a symmetric in-out — `cubic-bezier(.455,.03,.515,.955)`. `ease`/`linear` appear only for infinite loops and scroll timelines.
4. **Durations cluster into three bands.** 150–200 ms = state (hover/press/scale), 500–800 ms = surfaces (fades, sweeps), 1,200–1,600 ms = assemblies (rise, peel, composer). Stagger is always 30–80 ms, never 150 ms+.
5. **Press is a scale on the element itself.** Linear `scale(.97)`, Vercel `scale .96`–`.98` on overlays; hover is colour only. Neither moves layout, and neither lifts a card.
6. **Every ambient animation is double-gated** — behind `(prefers-reduced-motion: no-preference)` **and** usually a hover/capability query (`@media (any-hover:hover)`, `motion-safe:`). Reduce rules *invert to the end state*, never to an invisible one.

### Where they animate a real product mock (not empty chrome)

| Site | Real product mock | What is animated inside it |
|---|---|---|
| Linear | Hero (`aria-label="A screenshot of the Linear app…"`, but it is DOM): sidebar + issue list + `Trip summary` issue + tab row + code column + agent composer. **1,598 nodes, 248 SVG, 156 `<button>`, 325 KB HTML**, `--width:1316px` at 1440 viewport. Second mock at y ≈ 2,600: Workbench with model picker open. | frame rise + blur, chassis fade, shine sweep, 3-panel peel, composer rise, `steps(1)` caret blink, diff-line colour transitions, instant-on-hover controls |
| Vercel | **None in the fold.** The hero is an abstract triangle + shader. First real mock at y ≈ 1,150 (Notion AI-chat window with action list and ghosted doc); second at y ≈ 3,700–4,000 (agent chat bubbles, card fan, corner-peel card). | bubble `bubble-nudge`/`bubble-shimmer` on hover-pulse (1,470 ms window), `home-sandbox-spin` SVG path morph on card hover, `home-gateway-ripple`, `home-feature-edge-pulse`, `home-feature-cli-scroll` |

So: **Linear sells the tool by animating the tool. Vercel sells the platform by animating the logo and lets static layout carry the mocks.** Linear's approach is the one that transfers to a marketplace index.

---

## Steal these 9

| # | Effect (source) | Exact place on our home page | Cost / notes |
|---|---|---|---|
| 1 | **Word-by-word baseline landing**, 30 ms stagger, `translateY(20%)` + opacity, `1s cubic-bezier(.25,.1,.25,1)` (Linear h1) | `#landing-title` — split the 8 words of "The open-source marketplace for MCP servers." into `<span>`s with `--delay:calc(.2s + var(--i) * 30ms)`; the `<em>MCP servers.</em>` lands last | ~0.3 KB CSS, 8 spans, no JS. Reads as *press impression* on paper, not as SaaS float |
| 2 | **Two-band load order** — claim at 200 ms, CTA at 600 ms, first catalog row at ~1,000 ms (Linear's delay ladder) | Between `.landing-cta` and the catalog table: give the first `.row` a single `animation: sheet-in .5s cubic-bezier(.23,1,.32,1) .9s backwards` (transform+opacity ≤4 px) | 0.2 KB. Keeps first row above y=700; nothing shifts layout |
| 3 | **Page-as-window settle** — `scale .99→1` + `clip-path` corner radius `12px→0`, `animation-timeline:scroll(root)`, range `0 → 64px` (Linear `vJC9Aa_frameSettle`) | `body`/`main` wrapper inside `.top`: corners go square in the first 64 px of scroll | ~0.5 KB CSS, zero JS. ⚠️ `clip-path` is a paint op — measure on SwiftShader before shipping; drop to `scale` only if it costs >2 ms/frame |
| 4 | **Instant-on-hover table controls** — `transition-duration:0s` on hover inside `@media (any-hover:hover)` (Linear mock chrome) | Catalog row hover: the `copy` / `key` affordances switch state with 0 ms, while the row background keeps `background .15s` | 0 lines net — we already have `.15s` transitions; this only overrides duration on hover. Makes the index feel like a *tool*, not a website |
| 5 | **Press scale .97** on every button (Linear) + **150 ms five-property transition** (Vercel) | `.landing-btn`, `.search button`, `.theme-toggle`: add `:active{transform:scale(.97)}` with `transition:background .15s, transform .16s cubic-bezier(.25,.46,.45,.94)` | 0.1 KB |
| 6 | **Arrow that slides in on hover** — `translate(-8px)` → `translateY(-50%)`, `.2s` (Linear `j8azeW`) | The `→` in `.landing-btn.primary` ("Browse the catalog") and every "provider ↗" link | 0.2 KB + one `<svg>`/glyph wrapper |
| 7 | **Split-flap ticker** — sibling `translateY(±.72em) rotateX(±68deg)` under a fixed-width slot, `12s ease-in-out infinite` (Vercel `home-deploy-slot`) | Provider counter in the masthead/`.status` strip or the ledger's stat row: flip `152 providers` ↔ `4,500 endpoints` ↔ `free key`. Fixed width per slot so **no layout property is animated** (drop Vercel's `inline-size` step) | 0.4 KB CSS. Respect the existing `@media (prefers-reduced-motion)` |
| 8 | **Edge-masked 30 s marquee** for the provider list (Linear `--Marquee-duration:30s`, 6-stop `mask-image`, `pauseOnHover` under `any-hover`) | A one-line "providers on the ledger" strip directly under the catalog's first row — not above it | 0.4 KB CSS + duplicated list in DOM. Cheapest "alive" signal we can afford |
| 9 | **Reduce rules that invert to the end state** (both sites) | Replace our blunt `*,*::before,*::after{animation-duration:.01ms!important}` block: keep it as the floor, but for each new effect add `@media (prefers-reduced-motion:reduce)` that sets the *final* style explicitly (opacity 1, scale 1, translate 0) | net −0 lines; prevents the classic "reduced motion = invisible hero" bug |

Total added CSS ≈ **2.1 KB raw (~0.7 KB gzip)**, zero JS, zero assets, no GPU. Contrast with Linear's 1.08 MB gz of JS for the same *impression*.

---

## Do not copy 3

1. **Linear's 1,598-node / 325 KB DOM replica of its own app.** It is the most impressive thing on either site and it is unaffordable for us: 248 inline SVGs and 156 buttons to paint on SwiftShader (no GPU), plus it forces a 1,316 px design grid and a whole `calc(N * var(--px))` token layer. Our fold must show the *real catalog row* above y=700 — a replica of one would hide the actual evidence. Show the live table, not a picture of a table.
2. **Vercel's WebGPU/WebGL hero shader.** The host has no GPU (SwiftShader), so the realistic outcome is the `static` fallback: a black triangle with a glow, plus a noise webp at `mix-blend-mode:multiply`/`0.42` opacity. On a parchment ledger that is a bug, not a brand. If we ever want a "living mark", do it in one inline SVG with a registered `@property` gradient (Linear's `--mask-x/--mask-y` trick) at 0 KB of extra payload.
3. **Linear's `filter:blur(6px)` rise + 400 px radial glow on a 1,424×799 layer.** A 6 px Gaussian over ~1.1 M pixels per frame is the single most expensive thing in its entrance, and it exists to make a *dark glass window* feel heavy. Our aesthetic is flat ink on paper: blur reads as latency, and the glow contradicts the print personality. Use transform + opacity only (steal #1/#2 already do).

---

Skipped: no runtime FPS/frame-cost profiling (would need a real GPU session), no mobile-viewport teardown, no measurement of Vercel's lazy-loaded `home-deploy-*` / product-card hover animations (0 matching nodes at 1440×900, values quoted from shipped CSS only).
