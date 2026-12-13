# 08 — Framer + Raycast: motion & presentation teardown

Fetched with a Chrome 131 desktop UA; real bytes on disk: `/tmp/r-framer/index.html` (1,797,323 B), `/tmp/r-raycast/index.html` (351,987 B) + 6 CSS chunks (283,287 B).

| | Framer | Raycast |
|---|---|---|
| Stack | Framer-published site: React 19 + `framer-motion` (50 × `.mjs`, rolldown runtime), SSR'd framer markup | Next.js 16 / React 19, Turbopack, CSS-modules + a little lightningcss |
| HTML raw / gzip | 1,797,323 / 247,327 B | 351,987 / 62,474 B |
| CSS raw / gzip | 507,141 B (9 inline `<style>`) / 73,532 B | 283,287 / 51,984 B |
| JS transfer | 806,634 B modules + 196,527 B inline JS | 652,819 B over 28 chunks |
| DOM elements | 5,324 | 1,981 |
| `<canvas>` / WebGL / video | 0 canvas, 1 `<video>` | 0 canvas, 0 video |

## Personality verdict

Both sites are selling **deference**: the UI recedes so the product and the keystroke carry the theatre. Framer's motion is a single 400 ms spring opacity fade (`bounce:0.2, duration:0.4`) and then nothing — every remaining pixel of liveliness is a click-to-play 2.44 MB screen recording, because a builder's pitch is "what you make", not "how we animate". Raycast inverts it: 137 transitions, 44 keyframes and **zero bytes of motion library** — the animation is the product demo. Keys physically depress 1–2 px with inset highlights, hover lights a 15 px-blurred red bloom behind a keycap, the announcement pill's border is an animated conic gradient, and the extension reel deals 17 cards at 80 ms intervals. One is a gallery with a heartbeat; the other is hardware. Neither uses a single scroll-timeline.

## Structure above the fold

| # | Framer | Raycast |
|---|---|---|
| 1 | Nav, 7 links: Platform · Solutions · Resources · Enterprise · Pricing · Log in · Sign up | Nav, `--navbar-height:58px` → `76px`: Store · Pro · AI · iOS · Windows · Teams · Enterprise · Blog · Pricing · Log in · Download |
| 2 | `<h1>` "Framer is the pro website builder with a world-class design agent" | `<h1 data-analytics-section="hero">` "Your shortcut to everything." |
| 3 | Sub: "Build your website with agents and make it your own on an editable design canvas." | Sub: "A collection of powerful productivity tools all within an extendable launcher. Fast, ergonomic and reliable." |
| 4 | CTA "Get started for free" + Phone + "Connect Button" | CTA "Download for Mac" (light pill, `_3dJGfa_button _3dJGfa_light`), `macOS Tahoe and Apple Silicon required` in GeistMono at opacity .4 |
| 5 | "Connect with" logo strip | mono row: `Install via Homebrew` · `Download V1` |
| 6 | "New: Workspace Skills" update pill | `Introducing Raycast MCP` — conic-gradient rim pill |
| 7 | Hero video preview card (desktop + phone frame, Play, `0:36`) | hero product visual is a **streamed Suspense hole** (`<template data-dgst="">`); SSR ships only a 1200 px absolute gradient plate |
| 8 | "Meet our customers" carousel | — |

Hero word counts: Framer 27 words of copy then evidence (video card, logo strip). Raycast 21 words of copy, then a keystroke-shaped hole. Raycast reserves `padding:370px` top / `212px` bottom on a `max-width:818px` column — 582 px of fold is deliberate emptiness around one sentence. Split derived from the box model (no browser used): **Raycast ≈ 25 % copy / 10 % evidence / 65 % air; Framer ≈ 15 % copy / 45 % evidence (the video card dominates) / 40 % chrome + air.**

## Tokens

**Framer** — `.framer-styles-preset-*` custom properties; only 3 real `:root` rules (`--overflow-clip-fallback`, `--one-if-corner-shape-supported`). 587 unique `--token-<uuid>` colours; utility vars (`--1iwhep7`, `--17kkcf8`) are per-instance.

| Token | Value |
|---|---|
| ink / paper | `#000` ×121, `#fff` ×56, `#f3f3f3` ×33, `#eee` ×21 |
| greys | `#242424` ×59, `#1f1f1f` ×49, `#212121` ×33, `#303030` ×31, `#2b2b2b` ×14, `#141414` ×9, `#171717` ×8 |
| hairlines | `#ffffff12` ×74, `#ffffff0d` ×13, `#ffffff1a` ×11, `#ffffff14` ×10 |
| accent | `#09f` / `rgb(0,153,255)` ×21 (links, focus) |
| h1 | `"GT Walsheim Medium"` 500, `--framer-font-size:54px` (→42 @810–1199, →36 @<810), `--framer-line-height:1em`, `--framer-letter-spacing:-.04em`, `--framer-font-open-type-features:"ss02" on` |
| h2 | 44 px, same family |
| body | `"Inter Variable"` 400, `18px`, `1.35em`, `-.2px`, `"cv01" on,"cv05" on,"cv09" on,"cv11" on,"ss03" on`, colour `#fff9` |
| UI text | 12/14/16 px, `1em`–`1.4em`, `-'tnum' on` on figures |
| rhythm | section `padding:120px 20px` (×6), `100px` (×3), `60px` (×4); `gap:10px` ×141 |
| width | `max-width:1200px` ×19 (also 1240 px); breakpoints **809 / 810–1199 / 1200** |
| radii | `8px` ×29, `15px` ×8, `10px` ×6, `25px`, `18px` |
| shadows | `0 10px 20px #0000000d`, `0 .3px .78px -1.33px #00000026,0 1.14px 2.98px -2.67px #00000021,0 5px 13px -4px #0000000a` |

**Raycast** — one real `:root`, semantic + numeric scales.

| Token | Value |
|---|---|
| `--grey-50…900` | `#e6e6e6` `#cdcece` `#9c9c9d` `#6a6b6c` `#434345` `#2f3031` `#1b1c1e` `#111214` `#0c0d0f` `#07080a` |
| accents | `--color-blue:#57c1ff` `--color-green:#59d499` `--color-yellow:#ffc533` `--color-red:#ff6161` `--blue-dark:#56c2ff` + `26` alpha variants |
| fg | `--color-fg:#f4f4f6` `--color-fg-200:#c2c7ca` `--color-fg-300:#78787c` `--color-fg-400:#5e6366` |
| h1 | `font-size:64px` (→48 @420+ →36), `font-weight:600`, `line-height:1`, `letter-spacing:-.02em`, `max-width:540px`, `text-shadow:0 4px 4px #00000026`, `font-feature-settings:"ss08" on,"ss02" on,"liga" off` |
| body | `Inter` var 100–900, `feature-settings:"liga" 1,"calt" 1,"kern" 1,"ss03" 1`, `background:var(--grey-900)` |
| mono | `GeistMono` var, `jetBrainsMono` var — used on hero micro-copy at `12px/160%` |
| spacing | `--spacing-0-5:4 … -1:8 -1-5:12 -2:16 -2-5:20 -3:24 -4:32 -5:40 -6:48 -7:56 -8:64 -9:80 -10:96 -11:112 -12:168 -13:224` |
| radii | `--rounding-xs:4 -sm:6 -normal:8 -md:12 -lg:16 -xl:20 -xxl:24 -full:100%` |
| width | `--container-width:1204px`, `-lg:1280px`, `-sm:1064px`, `-xs:746px`, `--grid-gap:32px` |
| card recipe | `--Card-BG:linear-gradient(137deg,#111214 4.87%,#0c0d0f 75.88%)`, border `#ffffff0f`, `box-shadow:inset 0 1px #ffffff1a` |

## Motion inventory — Raycast

| Element | Property | Dur | Easing (exact) | Trigger | Communicates | Quote |
|---|---|---|---|---|---|---|
| hero h1 / sub / CTA | opacity + blur(10px)→none + translate | .5 s, delays `0`/`.15s`/`.3s` | `ease-out` | load | "content resolves, top to bottom" | `@media (prefers-reduced-motion:no-preference){.teX1sW_title,.teX1sW_description,.teX1sW_download{animation:.5s ease-out both teX1sW_fade-in}.teX1sW_description{animation-delay:.15s}.teX1sW_download{animation-delay:.3s}}` |
| hero h1 block | `opacity` `transform:translateY(20px)` | 1 s | default ease | load | — | `.H3BVAa_fadeInUp{opacity:0;animation:1s forwards H3BVAa_fade-in-up;transform:translateY(20px)}` |
| hero sub | same | 1 s **delay 1 s** | — | load | second beat | `.H3BVAa_fadeInUpStagger{opacity:0;animation:1s 1s forwards H3BVAa_fade-in-up;transform:translateY(20px)}` |
| CTA label + icon | opacity + translate ±3 px | .3 s | `ease-out` | hydration | button assembles sideways | `.Y1tPWW_icon{opacity:0;transform:translate(3px)}` `.Y1tPWW_label{opacity:0;transform:translate(-3px)}` → `.Y1tPWW_hydrated{opacity:1;transition:opacity .3s ease-out,transform .3s ease-out;transform:none}` |
| requirements line | opacity 0→.4 | .3 s | `ease-out` | hydration | footnote appears last | `.EQy08a_requirements{opacity:0;mix-blend-mode:plus-lighter;transition:opacity .3s ease-out}` |
| keycap | `opacity,box-shadow,transform,color,--key-bg-*` | .4 s / .2 s | `cubic-bezier(.23,1,.32,1)` | hover / press | "this is a physical key" | `transition:opacity .4s cubic-bezier(.23,1,.32,1),box-shadow .2s cubic-bezier(.23,1,.32,1),transform .2s cubic-bezier(.23,1,.32,1),…` |
| keycap press | `translateY(2px)` + inset stack | .2 s | `.23,1,.32,1` | `:active` | 2 px travel = weight | `transform:translateY(2px);box-shadow:0 0 #0000,0 0 .5px 1px #000,inset 0 2px 1px 1px #00000040,inset 0 1px 1px #ffffff26` |
| keycap hover | `translateY(1px)` | .2 s | same | hover | pre-press | `.h8MSgW_key:hover:not(.h8MSgW_glowing){transform:translateY(1px)}` |
| keycap glow | `--key-bg-*` colours, colour, text-shadow | **1.5 s** `var(--delay)` | `.23,1,.32,1` | scroll/idle script | "the app answers" | `--key-bg-start-color:#161616;--key-bg-end-color:#222;color:#ffcdcd;text-shadow:0 0 4.331px #ff6363;transition:…1.5s var(--delay) cubic-bezier(.23,1,.32,1),--key-bg-start-color 1.5s calc(var(--delay) + .1s) …` |
| keycap bloom | pseudo `filter:blur(15px)` radial | 1 s `calc(var(--delay) + .2s)` | `.23,1,.32,1` | state | light spill, no geometry | `:before{z-index:-1;filter:blur(15px);background:radial-gradient(56% 65%,#fa7e7e 0%,#f9707000 100%)}` |
| keycap specular | `mix-blend-mode:overlay`, `blur(5px)` | 1 s | same | state | wet plastic | `:after{filter:blur(5px);mix-blend-mode:overlay;background:radial-gradient(56% 65%,#fff 0%,#f9707000 100%)}` |
| extension card | opacity + `translateY(50px) translate(10px) scale(.98)` | **.7 s** `var(--delay)` 80 ms steps 100→1380 ms | `cubic-bezier(.215,.61,.355,1)` | in-view | deals the reel | `._3Yq4tG_extensionCardWrapper{opacity:0;transform-origin:100% 0;animation:_3Yq4tG_slideIn .7s var(--delay) cubic-bezier(.215,.61,.355,1) forwards}` |
| category tab backdrop | `transform` + **`width`** | .3 s | default | tab switch | thumb slides | `._3Yq4tG_activeBackdrop{transform:translate3d(var(--offset),0,0);transition:transform .3s,width .3s}` |
| menu open | scale .97→1, opacity .6→1 | .25 s | `cubic-bezier(.3,.7,0,1.26)` | open | overshoot pop | `.nExOSG_menu{transform-origin:100% 0;animation:.25s cubic-bezier(.3,.7,0,1.26) both nExOSG_open}` |
| HUD toast | `translateY(8px) scale(.95)`→1 | .3 s | `cubic-bezier(.3,.7,0,1.26)` | show | consequence feedback | `.Ljq8CG_hud{animation:.3s cubic-bezier(.3,.7,0,1.26) both Ljq8CG_enter}` |
| doc item press | `scale(.98)` / `.95` | .15 s | `cubic-bezier(.34,1.56,.64,1)` | `[data-pressed]` | squash, spring back | `._z1ErW_result[data-pressed=true]{transition:transform .15s cubic-bezier(.34,1.56,.64,1);transform:scale(.98)}` |
| chevron | `rotate` | .18 s | default | `aria-expanded` | disclosure state | `.RhnfLq_chevron{transition:rotate .18s}` + `[aria-expanded=false] .RhnfLq_chevron{rotate:-90deg}` |
| AI panel enter/exit | opacity + scale + translateY | .6 s / .3 s | `cubic-bezier(.4,0,.22,.96)` | swap | cross-fade stages | `.qipMHW_enterActive{transition:opacity .6s cubic-bezier(.4,0,.22,.96),transform .6s cubic-bezier(.4,0,.22,.96)}` |
| loading label | `background-position` clipped to text | 1.5 s inf | `linear` | `[data-loading]` | busy | `background:linear-gradient(90deg,#fff3 0%,#fff 25%,#fff3 50%);background-size:200% 100%;background-clip:text;animation:1.5s linear infinite m8tKeW_shimmer` |
| carousel progress | `transform:scaleX` 0→.95 | `var(--animation-duration)` | `linear` | autoplay, pausable | time remaining | `.qipMHW_page.current:after{animation:qipMHW_progress var(--animation-duration) linear;animation-play-state:var(--animation-play-state)}` |
| announcement rim | `--r2` angle, `--x` length | 3 s inf, `-.64s` negative delay | `linear` | idle | the pill is "live" | `background:conic-gradient(from calc(var(--r2) - 80deg) at var(--x) 15px, transparent 0%, #eca5a7 20%, transparent 25%), #452324` + `animation:-.64s linear 3s infinite ezSJPa_rotating2,-.64s linear 3s infinite ezSJPa_x` |
| status dots (32) | `background-color` | 6 s inf, 3 phases | `steps`-like keyframes | idle | fleet activity | `@keyframes KonClW_sizeOne{0%{background-color:#0000}20%{background-color:#0000}22%{background-color:#56c2ff}90%{background-color:#56c2ff}92%{background-color:#0000}}` |
| search loading bar | **`left`** + transform | 2 s inf | `ease-in-out` | query | indeterminate | `@keyframes IS8qgq_nightRider{0%,to{left:0%;transform:translate(0%)}50%{left:100%;transform:translate(-100%)}}` |
| demo panel | opacity + `scale` | .2 s | `ease-out` | in-view | reveal on scroll | `._4yfQwq_demo[data-in-view=true]>div{opacity:1;animation:.2s ease-out _4yfQwq_enter;scale:1}` |
| form error | `translateX ±3px` | .3 s ×2 | `ease-in-out` | invalid | refusal | `@keyframes oMomFq_shake{0%{transform:translate(0)}25%{transform:translate(-3px)}75%{transform:translate(3px)}to{transform:translate(0)}}` |

## Motion inventory — Framer

| Element | Property | Dur | Easing | Trigger | Communicates | Quote |
|---|---|---|---|---|---|---|
| hero block | `opacity` only (0.001→1) | 0.4 s | **spring `bounce:0.2`** | load | "we are here" | `"transition":{"bounce":0.2,"delay":0,"duration":0.4,"type":"spring"}` |
| agent demo "Thinking…" | `background-position` 200%→-100% | 5 s inf | `linear` | idle | the agent is working | `animation:5s linear infinite shimmer-R2mmpl3bn996l5dp` |
| text links | `color` | .2 s | `cubic-bezier(.44,0,.56,1)` | hover | hover feedback | `transition:color .2s cubic-bezier(.44,0,.56,1)` |
| search input | `opacity` | **10 ms** | default | `:focus` | kill FOUC | `animation:10ms __framer-blink-input` |
| scroll reveals | `opacity:0;transform:translateY(20px)` inline, lifted by JS | per-variant | framer-motion spring | in-view | — | 5 × `opacity:0;transform:translateY(10px)`, 2 × `translateY(20px)`, 24 × `will-change:transform` |
| everything else | — | — | — | hover | **no CSS transition exists** — all hover state is framer-motion variants resolved in JS | only 5 `transition:` declarations in 507 KB of CSS |

## Load + scroll choreography

**Raycast, ms after paint:** two tracks run in parallel. Track A (`@media (prefers-reduced-motion:no-preference)`): title .5 s from 0, description .5 s from 150, download .5 s from 300 → **CTAs settled at 800 ms**. Track B (unconditional): h1 block `animation:1s forwards H3BVAa_fade-in-up` from 0, description `animation:1s 1s forwards H3BVAa_fade-in-up` → **copy settled at 2000 ms**. Hydration then: label/icon slide together (.3 s), requirements to `.4` opacity (.3 s). In-view: 17 reel cards start at 100 ms and land every 80 ms, `.7 s` each → first card done at **800 ms**, last card starts at **1380 ms**, reel fully dealt at **2080 ms**. Page-alive budget ≈ **2.1 s**, all of it CSS, zero rAF.

**Framer, ms after paint:** one spring, `delay:0`, `duration:0.4` on `opacity` → **400 ms and the page is done**. The rest of the motion is event-driven (hover variants), and one background task: the 2.44 MB `mp4` is `preload="none"` and only fetches on click.

**Scroll:** neither site uses `scroll-timeline`, `view-timeline` or `animation-timeline` (0 occurrences in both); no parallax, no pinned scenes, no scroll-scrubbed media. Framer ships 3 `position:sticky` nodes (nav/pill) — that is the whole extent of its scroll theatre. Raycast ships 12 `IntersectionObserver` + 13 `ResizeObserver`: one `useInView({threshold:.5, once:false})` hook setting `data-in-view`, one Next prefetch observer at `rootMargin:"200px"`, one analytics observer gated on `intersectionRatio<.5`. The extension reel is a native `overflow-x:auto` scroller with `scroll-snap-type:x mandatory`, feathered by `mask-image:linear-gradient(to right, transparent, black var(--spacing-8), black calc(100% - var(--spacing-13)), transparent)` — one line, no JS. Framer's reveals are framer-motion variants applied to elements SSR'd at `opacity:0`.

## Micro-interactions

- **Keycap press** (Raycast): `translateY(1px)` hover → `translateY(2px)` + `inset 0 2px 1px 1px #00000040, inset 0 1px 1px #ffffff26` — 2 px of travel and two inset shadows read as mechanical travel. No scale, no bounce.
- **Gradient that actually transitions** (Raycast): `@property --key-bg-start-color{syntax:"<color>";inherits:true;initial-value:#121212}` then `transition:--key-bg-start-color .4s cubic-bezier(.23,1,.32,1)` — a `radial-gradient` re-renders smoothly because a registered custom property is interpolable. Same trick rotates the announcement pill (`@property --r2{syntax:"<angle>"}`, `@property --x{syntax:"<length>"}`).
- **Squash-back press** (Raycast): `scale(.98)` / `scale(.95)` at `.15s` on the *back-out* curve `cubic-bezier(.34,1.56,.64,1)` — the element shrinks fast and returns with 56 % overshoot in the control point. 3 instances.
- **Undershoot pop** (Raycast): HUD and menus on `cubic-bezier(.3,.7,0,1.26)` with `transform-origin:100% 0` — grows out of the corner it was summoned from.
- **Chevron rotate** (Raycast): `.18s` on `rotate`, driven only by `[aria-expanded=false]` — state-attribute CSS, no JS class toggling.
- **Tab thumb** (Raycast): `--width`/`--offset` written inline by JS (`style="--width:107px;--offset:0px"`), then `transform` + `width` transition .3 s — the only place layout is animated.
- **Loading label** (Raycast): gradient clipped to text (`background-clip:text`), colour held at `rgb(from currentColor r g b / 33%)` so the shimmer inherits the button's colour.
- **Button assembly** (Raycast + Framer): both slide icon and label in from opposite 3 px offsets on hydration — Raycast `.Y1tPWW_icon/.label` ±3 px `.3s`, Framer's CTA does the same through variants.
- **Unsettled toast** (Raycast): `.iMMMTW_content` pinned `bottom:16px;right:16px;max-width:285px;z-index:9999`, `animation-delay:.5s`, `.4s`, easing `linear(…)` peaking at **1.0727** and still **1.0137** at 100 % with `animation-fill-mode:forwards` — it arrives late, overshoots 7 %, and is frozen 1.4 % past target.
- **No magnetic cursors, no cursor-follow, no odometer/counter component** in either CSS or SSR markup. Raycast has 10 `mousemove` / 7 `pointermove` in 660 KB of JS, all inside product demos, not the page.

## Background liveliness

| | Framer | Raycast |
|---|---|---|
| Layers | 1 (a poster image; the `<video>` is not loaded) | 4: `#07080a` base → 1200 px `heroBackground` plate → its `:after` 3-gradient vignette (`linear-gradient(to bottom,#07080a20 0%,#07080a20 90%,var(--grey-900) 100%)` + 5 % left/right wedges) → streamed product visual |
| Gradient count | negligible; palette is flat | **275** (`188 linear-` / `85 radial-` / `2 conic-`) |
| Noise / grain | none | none (no noise data-URI in 283 KB) |
| Canvas / WebGL / video loop | none running | none |
| Lit borders | `#ffffff12` hairlines ×74 | `inset 0 1px #ffffff1a` top-light on every card; `box-shadow:0 0 10px 5px #ff43071a,0 0 24px 8px #ffffff0d` glows |
| Masks | `mask-image` ×4, all input-icon sprites | `mask-image` as the *look*: `radial-gradient(95% 70% at 17.02% 47.84%,#d9d9d9 16.79%,#d9d9d900 83.76%)` feathers the keyboard into darkness; `mask-composite:xor` for the 1 px gradient rim |
| `backdrop-filter` | `blur(5px)` ×4 | 12 distinct values, `blur(2px)`…`blur(32px) saturate(1.6)` |
| Reduced-motion path | **none in CSS** — gate is `matchMedia("(prefers-reduced-motion:reduce)")` inside the appear runtime | 14 blocks: 11 `reduce` + 3 `no-preference` |

## Reduced motion + perf

Raycast, verbatim (all 14 blocks):

```
@media (prefers-reduced-motion:reduce){.Y1tPWW_icon{transform:none}}
@media (prefers-reduced-motion:reduce){.Y1tPWW_label{transform:none}}
@media (prefers-reduced-motion:reduce){a.IpUO_a_link,a.IpUO_a_link>svg{transition:none}}
@media (prefers-reduced-motion:reduce){._4yfQwq_demo>div{opacity:1;scale:1}}
@media (prefers-reduced-motion:reduce){._4yfQwq_demo[data-in-view=true]>div{animation:none}}
@media (prefers-reduced-motion:reduce){._4yfQwq_quickAI{animation:none}}
@media (prefers-reduced-motion:reduce){.m8tKeW_label[data-loading=true]{color:inherit;background:0 0;animation:none}.m8tKeW_label{transition:none}}
@media (prefers-reduced-motion:reduce){.GEOHJa_caret{animation:none}}
@media (prefers-reduced-motion:reduce){.nExOSG_menu{animation:none}}
@media (prefers-reduced-motion:reduce){.Ljq8CG_hud{animation:none}}
@media (prefers-reduced-motion:reduce){.qipMHW_visual{animation:none}}
@media (prefers-reduced-motion:no-preference){.teX1sW_title,.teX1sW_description,.teX1sW_download{animation:.5s ease-out both teX1sW_fade-in}.teX1sW_description{animation-delay:.15s}.teX1sW_download{animation-delay:.3s}}
@media (prefers-reduced-motion:no-preference){.RhnfLq_chevron{transition:rotate .18s}}
@media (prefers-reduced-motion:no-preference){button._5R-fBG_useCase{transition:color .15s,background-color .15s,border-color .15s}}
```

Framer: `0` blocks. Both `@media` hooks are JS `matchMedia` checks — one in the appear runtime, one in a console easter-egg. Framer's entire appear animation is therefore *unconditional* in CSS; a reduced-motion user gets the same 400 ms spring unless the runtime suppresses it.

**Compositor vs layout.** Raycast animates 43 `opacity`, 40 `transform`, 32 `color`, 9 `box-shadow`, 9 `background-color`, **17 `all`**, 2 `width`, 1 `height`; two keyframes animate **`left`** (`IS8qgq_nightRider`, `_80EXsG_loadingSweep{0%{left:0}to{left:26%}}`) and `_3Yq4tG_activeBackdrop` transitions `width`. On SwiftShader those three re-layout every frame. Framer: 77 × `will-change:var(--framer-will-change-override,transform)`, 7 × `filter`, 7 × `effect`, 4 × `unset` — i.e. it opts *every* animated node into a compositor layer, and its one load animation touches only `opacity`.

**Budget.** Raycast: **50.8 KB gzip CSS** for 44 keyframes and 137 transitions — under our 60 KB ceiling with 9 KB spare, no motion library, 637 KB JS (mostly Next/React). Framer: **71.8 KB gzip CSS + 787 KB JS + 241 KB HTML**, 382 `@font-face` rules spanning ~22 families, two of them (EB Garamond, "Stageshow Inter") loaded from `fonts.gstatic.com` and a Framer CDN with `font-display:swap`.

## Steal these 5

1. **The 80 ms `--delay` ladder** — `._3Yq4tG_extensionCardWrapper{opacity:0;animation:_3Yq4tG_slideIn .7s var(--delay) cubic-bezier(.215,.61,.355,1) forwards}` with inline `style="--delay:100ms" … 1380ms`. **Place:** the first 12 rows of the ledger index. Rows 1–12 get `--delay: 0ms, 80ms, … 880ms`; `transform:translateY(50px) translate(10px) scale(.98)` → identity. Rows are laid out first, so the first catalog row stays at its y and is fully opaque by 700 ms — y=700 rule untouched. Cost: one keyframe, one `--delay` per row.
2. **A real spring as a token, not a library** — `--spring-1: linear(0 0%, .005927 1%, … 1.04283 40%, … .99965 100%)` (1,310 chars, 101 points) used as `transition:opacity .1s ease-in-out, transform .5s var(--spring-1)`. **Place:** the provider sheet that slides in when a catalog row is opened — `transform:translateX(12px) → 0` on `--spring-1` at `.5s`, opacity on `.1s ease-in-out`. One 1.3 KB token buys a 4.28 % overshoot that no cubic-bezier can fake.
3. **`@property` colour-pair gradients** — `@property --key-bg-start-color{syntax:"<color>";inherits:true;initial-value:#121212}` + `transition:--key-bg-start-color .4s cubic-bezier(.23,1,.32,1)` re-rendering `radial-gradient(75% 75% at 50% 91.9%, var(--key-bg-start-color) 0%, var(--key-bg-end-color) 100%)`. **Place:** the status pill on each row (live / stale / unverified). Start/end ink stops become registered colours, so the pill's gradient drifts between ultramarine and parchment-tinted ink instead of cross-fading two opacity layers. Cost: 2 `@property` blocks.
4. **Mask as the edge treatment** — `mask-image:linear-gradient(to right, transparent, black var(--spacing-8), black calc(100% - var(--spacing-13)), transparent)` on a native `overflow-x:auto; scroll-snap-type:x mandatory` track, scrollbar hidden. **Place:** the provider strip / "152 providers" rail above the table. Replaces a marquee (and its JS) with a 1-line mask over a natively scrollable row; the 64 px / 112 px feather matches our hairline rhythm.
5. **De-blur cascade instead of slide-up** — `@keyframes …{0%{filter:blur(10px);opacity:0;transform:translate(0,0)}to{filter:blur();opacity:1}}` on `animation:.5s ease-out both`, delays `0 / .15s / .3s`. **Place:** the masthead — h1 first, then the dek, then the first ledger row header. A 10 px → 0 blur reads as *ink settling onto paper*, which is exactly our printed-ledger personality; a translateY reads as "SaaS", which we are not. `filter:blur()` is compositor-backed in Chromium and costs one short 3-layer animation.

## Do not copy 3

1. **Framer's asset and font strategy.** 1,797,323 B of HTML, 5,324 DOM nodes, 382 `@font-face` rules across ~22 families, 71.8 KB gzip CSS of machine-generated `framer-styles-preset-*` blocks, and a 2,436,798 B hero `mp4`. We ship no external assets and no external fonts, with a 60 KB gzip CSS budget and one 60 KB `app.js`. Every byte of that model is a byte we do not have, and the *result* we want from it (one spring fade) is 400 bytes of CSS.
2. **Raycast's layout-property animations.** `_3Yq4tG_activeBackdrop{transition:transform .3s,width .3s}`, `IS8qgq_nightRider` animating `left:0% → 100%`, `_80EXsG_loadingSweep` animating `left`, plus 17 `transition:all`. On the SwiftShader host this is guaranteed frame drops, and `transition:all` silently animates any property a later edit introduces. Copy the *feel* (`--offset` written by JS) but drive it with `transform:translate3d()` and a fixed width per state.
3. **The 2.4 MB+ hero media habit.** Raycast's hero backdrop is a **2,468,954 B** PNG at 1920 w (`isolatedCube.…png`); Framer's is a 2,436,798 B `mp4`. Both stream their hero product visual through a Suspense hole so the SSR HTML looks light (352 KB / 1.8 MB) while the real first-viewport payload is 2.4 MB. Our catalog row above y=700 is the evidence; it must be markup, not media.

## Appendix — Spring in CSS

Every non-standard curve found, normalised and paste-ready. `linear()` beats `cubic-bezier()` for springs because a bezier cannot overshoot without distorting its start; both sites' best motion is a bezier that fakes one.

| # | Site | Raw value | Normalised | Perceived feel |
|---|---|---|---|---|
| 1 | Raycast | `--spring-1` (1,310 chars) | `linear(0 0%, .005927 1%, .022466 2%, .047872 3%, .080554 4%, .119068 5%, .162116 6%, .208536 7.0%, .2573 8%, .3075 9%, .358346 10%, .409157 11%, .45935 12%, .508438 13%, .556014 14.0%, .601751 15%, .645389 16%, .686733 17%, .72564 18%, .762019 19%, .795818 20%, .827026 21%, .855662 22%, .881772 23%, .905423 24%, .926704 25%, .945714 26%, .962568 27%, .977386 28.0%, .990295 29.0%, 1.00143 30%, 1.01091 31%, 1.01888 32%, 1.02547 33%, 1.03079 34%, 1.03498 35%, 1.03816 36%, 1.04042 37%, 1.04189 38%, 1.04266 39%, 1.04283 40%, 1.04247 41%, 1.04168 42%, 1.04052 43%, 1.03907 44%, 1.03737 45%, 1.03549 46%, 1.03348 47%, 1.03138 48%, 1.02922 49%, 1.02704 50%, 1.02486 51%, 1.02272 52%, 1.02063 53%, 1.01861 54%, 1.01667 55.0%, 1.01482 56.0%, 1.01307 57.0%, 1.01142 58.0%, 1.00989 59%, 1.00846 60%, 1.00715 61%, 1.00594 62%, 1.00485 63%, 1.00386 64%, 1.00296 65%, 1.00217 66%, 1.00147 67%, 1.00085 68%, 1.00031 69%, .999849 70%, .999457 71%, .999128 72%, .998858 73%, .99864 74%, .99847 75%, .998342 76%, .998253 77%, .998196 78%, .998169 79%, .998167 80%, .998186 81%, .998224 82%, .998276 83%, .998341 84%, .998415 85%, .998497 86%, .998584 87%, .998675 88%, .998768 89%, .998861 90%, .998954 91%, .999045 92%, .999134 93%, .99922 94%, .999303 95%, .999381 96%, .999455 97%, .999525 98%, .999589 99%, .99965 100%)` | Underdamped, **4.283 % overshoot at 40 %**, crosses 1 at 30 %, decays to .9982 at 80 %, ends .99965 (never exactly 1 — a genuine sampled spring). Equivalent ζ ≈ 0.71, i.e. `bounce ≈ 0.29`. **Feel:** weight without bounce — a drawer with a rubber stop. Used on `transform .5s`, so peak at 200 ms, visually still at ~460 ms. |
| 2 | Raycast | same 101-point form, on `.iMMMTW_content` | peak **1.07267**, ends **1.01374** with `animation-fill-mode:forwards`, `duration:.4s`, `delay:.5s` | 7.27 % overshoot, **truncated before settle** — the toast arrives half a second late, overshoots 7 %, and parks 1.4 % past its target. **Feel:** slightly drunk; reads as a hand dropping a card. Do not use for anything the user is trying to click. |
| 3 | Framer | `"transition":{"bounce":0.2,"delay":0,"duration":0.4,"type":"spring"}`, solver inlined in the page (`{stiffness:100,damping:10,mass:1,duration:800,bounce:.3,visualDuration:.3}` are its defaults) | `linear(0 0%, .0235 2.6%, .0830 5.1%, .1647 7.7%, .2582 10.3%, .3557 12.8%, .4517 15.4%, .5423 17.9%, .6252 20.5%, .6991 23.1%, .7636 25.6%, .8186 28.2%, .8647 30.8%, .9025 33.3%, .9330 35.9%, .9571 38.5%, .9756 41.0%, .9895 43.6%, .9996 46.2%, 1.0065 48.7%, 1.0111 51.3%, 1.0137 53.8%, 1.0149 56.4%, 1.0151 59.0%, 1.0146 61.5%, 1.0136 64.1%, 1.0123 66.7%, 1.0108 69.2%, 1.0093 71.8%, 1.0079 74.4%, 1.0066 76.9%, 1.0053 79.5%, 1.0043 82.1%, 1.0033 84.6%, 1.0025 87.2%, 1.0019 89.7%, 1.0013 92.3%, 1.0009 94.9%, 1.0006 97.4%, 1.0003 100%)` | ζ = 0.80, stiffness 505.6, damping 35.98, **1.515 % overshoot at 59 %**. **Feel:** the polite spring — you feel the stop, not the bounce. This is the whole of Framer's load choreography. |
| 4 | Framer default | `bounce:.3` (its own fallback when a component omits config) | `linear(0 0%, .0282 2.6%, .0999 5.1%, .1983 7.7%, .3101 10.3%, .4255 12.8%, .5372 15.4%, .6403 17.9%, .7320 20.5%, .8106 23.1%, .8760 25.6%, .9285 28.2%, .9692 30.8%, .9995 33.3%, 1.0207 35.9%, 1.0346 38.5%, 1.0424 41.0%, 1.0457 43.6%, 1.0456 46.2%, 1.0430 48.7%, 1.0390 51.3%, 1.0340 53.8%, 1.0287 56.4%, 1.0235 59.0%, 1.0186 61.5%, 1.0141 64.1%, 1.0102 66.7%, 1.0069 69.2%, 1.0043 71.8%, 1.0022 74.4%, 1.0006 76.9%, .9994 79.5%, .9987 82.1%, .9982 84.6%, .9979 87.2%, .9979 89.7%, .9980 92.3%, .9981 94.9%, .9983 97.4%, .9986 100%)` | ζ = 0.70, **4.60 % overshoot at 43.6 %**, undershoots to .9979 after. **Feel:** the same shape as Raycast's `--spring-1`, reached independently — two tier-one teams agreeing on ~4.5 % overshoot and one undershoot. |
| 5 | Raycast | `cubic-bezier(.23,1,.32,1)` ×21 | — | **The house curve.** Leaves fast, long flat tail, no overshoot. Reads as "instant, then settle". Every keycap, every card exit. Same family as `easeOutQuint`. |
| 6 | Raycast | `cubic-bezier(.16,1,.3,1)` ×8 | — | Steeper out than #5 — 90 % of travel in the first third. For things that must feel *done* fast (image loads, panel swaps). |
| 7 | Raycast | `cubic-bezier(.4,0,.22,.96)` ×7 | — | Symmetric-ish in-out with a soft landing. Cross-fades and stage swaps where both ends are visible. |
| 8 | Raycast | `cubic-bezier(.34,1.56,.64,1)` ×3 | — | **Back-out, 56 % overshoot in the second control point.** On `scale(.98)` at `.15s` it is a snap-back, not a bounce: the element dips and returns past rest. Do not lengthen past .2 s or it reads as jelly. |
| 9 | Raycast | `cubic-bezier(.3,.7,0,1.26)` ×2 | — | Overshoot pop with an aggressive start; for menus/HUDs growing from a corner (`transform-origin:100% 0`). Under .3 s only. |
| 10 | Raycast | `cubic-bezier(.215,.61,.355,1)` ×3 | — | Plain `easeOutCubic`. The 700 ms reel stagger uses it: at that duration a gentle out is what stops 17 cards from looking like a slot machine. |
| 11 | Raycast | `cubic-bezier(.645,.045,.355,1)` ×1, `cubic-bezier(.455,.03,.515,.955)` ×1 | — | `easeInOutCubic` / `easeInOutQuad`. Both-ends-visible moves; interchangeable at .3 s. |
| 12 | Framer | `cubic-bezier(.44,0,.56,1)` ×1 | — | Nearly linear, slightly S. Colour-only transitions — at 200 ms on text colour nothing else is perceptible. |
| 13 | Framer | `cubic-bezier(0,0,1,1)` ×1 | — | Literal `linear`, spelled as a bezier. Appears once; treat as a bug. |

Token file, ready to paste:

```css
:root{
  /* springs (measured, not invented) */
  --spring-settle:   linear(0 0%, .0235 2.6%, .0830 5.1%, .1647 7.7%, .2582 10.3%, .3557 12.8%, .4517 15.4%, .5423 17.9%, .6252 20.5%, .6991 23.1%, .7636 25.6%, .8186 28.2%, .8647 30.8%, .9025 33.3%, .9330 35.9%, .9571 38.5%, .9756 41.0%, .9895 43.6%, .9996 46.2%, 1.0065 48.7%, 1.0111 51.3%, 1.0137 53.8%, 1.0149 56.4%, 1.0151 59.0%, 1.0146 61.5%, 1.0136 64.1%, 1.0123 66.7%, 1.0108 69.2%, 1.0093 71.8%, 1.0079 74.4%, 1.0066 76.9%, 1.0053 79.5%, 1.0043 82.1%, 1.0033 84.6%, 1.0025 87.2%, 1.0019 89.7%, 1.0013 92.3%, 1.0009 94.9%, 1.0006 97.4%, 1.0003 100%);
  --spring-weight:   linear(0 0%, .005927 1%, .022466 2%, .047872 3%, .080554 4%, .119068 5%, .162116 6%, .208536 7.0%, .2573 8%, .3075 9%, .358346 10%, .409157 11%, .45935 12%, .508438 13%, .556014 14.0%, .601751 15%, .645389 16%, .686733 17%, .72564 18%, .762019 19%, .795818 20%, .827026 21%, .855662 22%, .881772 23%, .905423 24%, .926704 25%, .945714 26%, .962568 27%, .977386 28.0%, .990295 29.0%, 1.00143 30%, 1.01091 31%, 1.01888 32%, 1.02547 33%, 1.03079 34%, 1.03498 35%, 1.03816 36%, 1.04042 37%, 1.04189 38%, 1.04266 39%, 1.04283 40%, 1.04247 41%, 1.04168 42%, 1.04052 43%, 1.03907 44%, 1.03737 45%, 1.03549 46%, 1.03348 47%, 1.03138 48%, 1.02922 49%, 1.02704 50%, 1.02486 51%, 1.02272 52%, 1.02063 53%, 1.01861 54%, 1.01667 55.0%, 1.01482 56.0%, 1.01307 57.0%, 1.01142 58.0%, 1.00989 59%, 1.00846 60%, 1.00715 61%, 1.00594 62%, 1.00485 63%, 1.00386 64%, 1.00296 65%, 1.00217 66%, 1.00147 67%, 1.00085 68%, 1.00031 69%, .999849 70%, .999457 71%, .999128 72%, .998858 73%, .99864 74%, .99847 75%, .998342 76%, .998253 77%, .998196 78%, .998169 79%, .998167 80%, .998186 81%, .998224 82%, .998276 83%, .998341 84%, .998415 85%, .998497 86%, .998584 87%, .998675 88%, .998768 89%, .998861 90%, .998954 91%, .999045 92%, .999134 93%, .99922 94%, .999303 95%, .999381 96%, .999455 97%, .999525 98%, .999589 99%, .99965 100%);
  /* beziers, named by what they do */
  --ease-out-quint:  cubic-bezier(.23,1,.32,1);      /* house curve, 21 uses */
  --ease-out-sharp:  cubic-bezier(.16,1,.3,1);       /* instant then settle */
  --ease-in-out-soft:cubic-bezier(.4,0,.22,.96);     /* both ends visible */
  --ease-back-press: cubic-bezier(.34,1.56,.64,1);   /* .15s scale snap only */
  --ease-back-pop:   cubic-bezier(.3,.7,0,1.26);     /* .25s, origin at corner */
  --ease-out-cubic:  cubic-bezier(.215,.61,.355,1);  /* long staggers */
  --ease-color:      cubic-bezier(.44,0,.56,1);      /* colour only, .2s */
}
@media (prefers-reduced-motion:reduce){
  :root{--spring-settle:ease-out;--spring-weight:ease-out;--ease-back-press:ease-out;--ease-back-pop:ease-out}
}
```

Cost of the whole block: **2,681 B raw, 1,195 B gzip (1.9 % of the 60 KB CSS budget)** — replacing any motion library.
