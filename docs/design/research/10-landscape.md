# 10 · Landscape: 24 live sites, 18 teardowns

Fetched 2026-12-13 with a Chrome 131 UA. 26 URLs checked, 24 returned HTML: **tesla.com 403, hex.tech 429**, observablehq.com returns a Vercel checkpoint with no readable page. Evidence lives in `/tmp/r-landscape`. No browser exists on this host, so there are **no screenshots, no paint timings, no FPS**; every number below is bytes in HTML/CSS/JS. CSS counts are for the bundles that page loads; a rule is treated as "on the page" only when its class/attribute is also in the HTML.

## Personality verdict

These sites have split into two motion dialects, and both are selling the same thing: proof that the product is real. The **index tribe** (OpenAI, Hugging Face, PlanetScale, Turso) puts almost no motion in the hero; it compresses the product into a prompt box, a code pane, a count, or a directory, and spends its personality on type, rules and density. The **theatre tribe** (Mistral, Railway, Cohere, Mercury) keeps one ambient artefact running — a logo rail, a train canvas, a 4.8 MB film — and makes everything else a 200–600 ms response to the pointer. What separates 2026 from 2019 is not more animation; it is that the loop is slower, the UI transitions are shorter, and the type is doing the bragging.

## Live sites: one signature idea each

| URL · category | The one presentation idea | Technique, as loaded | Cost |
|---|---|---|---|
| **openai.com** · AI lab/hub | No `<h1>` anywhere in server HTML: the hero is "What can I help with?" + a prompt field, then a news/data index. | `dotcom-chart-*` appears 741× (chart controls, scroll control); 137 keyframes site-wide | Expensive: 1.1 MB CSS raw / **171 KB gz**, 117 `<script>` tags |
| **mistral.ai** · AI lab | Editorial dossier: sticky section rail (`sticky top-12 … w-1/4`), 22 webp images, almost no JS. | 3 scripts only; 60 keyframes in bundle; ALTMistral display face | Cheap CSS, image-heavy: 268 KB raw / **42 KB gz** + 22 webp |
| **cohere.com** · enterprise AI | An ambient ticker: 30 s logo marquee that pauses on hover and under reduced motion; bright accent on white. | `animate-marquee` + `[animation-duration:var(--marquee-duration)]`, `motion-safe:group-hover/ticker:[animation-play-state:paused] motion-reduce:[animation-play-state:paused]` | Medium: **77 KB gz**, 48 kf |
| **huggingface.co** · model hub | The directory *is* the hero: "Browse 2M+ models" beside a dense list; motion is almost absent. | 11 keyframes, **1** transition declaration, 981 KB CSS (kube + KaTeX) | Cheap motion / heavy CSS: **112 KB gz** |
| **railway.com** · PaaS | A dark scenic hero (day/dusk train stills + canvas, masked 48 px top and bottom) and a 120 s tweet rail. | `<canvas>` with `mask-image:linear-gradient(…48px…)`; `animate-[tweets_120s_linear_infinite] … group-hover:[animation-play-state:paused]` | Medium: **76 KB gz**, 268 KB JS |
| **turso.tech** · edge DB | A bordered ledger grid where the hero image is a code pane; mint `#4FF8D2` is the only colour. | `border-[#283945]`, `font-geist-mono`, 4 keyframes in bundle | Cheap: **17 KB gz** |
| **planetscale.com** · DB | No external JS, no keyframes: h1 + two paragraphs full of inline links + a logo wall. | **0 `<script src>`**, **0 `@keyframes`**, 2 transitions, 96 KB CSS | Cheapest: **16 KB gz** |
| **neon.com** · serverless Postgres | Electric green on charcoal; an animated logo rail; a 2.0 MB CTA film. | `#00e599` ×54, `logos-animated`; `cta-new.webm` = 2,027,674 B | Medium: **77 KB gz** + video |
| **bun.sh** · runtime | A benchmark *race*: tabbed install/test panels animate bars and a hopping glyph against `--ms`. | `.race-ride`, `.race-hop`, `--step:steps(3,jump-none)`, 23 keyframes, ~97 KB JS in 6 chunks | Cheap: **30 KB gz** |
| **deno.com** · runtime | Code itself performs: tokens stagger in; logo rail parallaxes; hero canvas is blurred 8 px. | GSAP `duration:.6, ease:"quart.out", stagger:.015`, ScrollTrigger `start:"top 70%"`; `animation-timeline:view(y)` | Medium: **30 KB gz** + 114 KB JS |
| **fly.io** · edge VMs | Copy the onboarding prompt; the button morphs to "Prompt copied" with a check. | `data-copied` + `transition-all duration-200 delay-100 in-data-copied:scale-100` | Medium CSS: **121 KB gz** |
| **modal.com** · AI compute | Logo glyphs flash in sequence; a 90 s marquee and a 3.2 s glow pulse keep the mark alive. | `--animate-v2-glyph-flash:v2-glyph-flash 1.8s ease-out infinite`; `[animation-delay:calc(var(--phase)*-1800ms)]` | Medium: **68 KB gz** |
| **browserbase.com** · browser infra | Hero film that stays a poster until video can play, then fades in over 220 ms. | `.heroEtchTrail__baseVideo{opacity:0;transition:opacity .22s …}`; 4 videos | Medium: **36 KB gz** + video |
| **ramp.com** · fintech | 410 px display type over a 1.9 MB hero webm; nine canvases; proof numbers under the CTA. | `font-size:clamp(9rem,28.5vw,25.625rem)`; `homepage-hero-423.webm` = 1,888,385 B | Expensive: **131 KB gz**, 74 transitions |
| **mercury.com** · banking | A 4.8 MB hero film behind an email capture; serif/sans pairing (a grain recipe sits in the CSS). | `hero-scrub-lg.mp4` = 4,793,016 B; `.arcadia` variable; 49 keyframes | Expensive: **52 KB gz** + 4.8 MB video |
| **wise.com** · fintech | Lime `#9FE870` on forest `#163300`; a 1.55 MB "tapestry" video behind the pitch. | `tapestry_background_v1.mp4` = 1,554,719 B; **460** transition declarations | Most expensive: 2.07 MB CSS raw / **364 KB gz** |
| **arc.net** · browser (sunset) | A farewell countdown with card-swap physics: every product memory is a pickable card. | `swap-next .26s`, `farewell-picked .8s cubic-bezier(.3,0,.2,1)`; "shutting down in 9 days" | Cheap: **24 KB gz** |
| **pitch.com** · presentations | The h1 is set letter-by-letter; each glyph blur-in is a separate inline span. | `opacity:0.001;filter:blur(10px);transform:translateY(10px)` per char; Framer, **0 CSS keyframes**, 451 KB inline CSS | Expensive: 48 KB gz CSS + Framer runtime |

## Consensus

**Typography moves**
- One grotesque + one mono is the default uniform: OpenAI Sans + mono, Railway Inter Tight + JetBrains Mono, Turso Inter + Geist Mono, Bun Archivo + mono. The mono is not decorative; it carries prices, versions, labels and tabular figures.
- Display type is either huge or absent. Ramp tops out at `25.625rem`, Cohere at `180px`, Mercury at `6rem`; OpenAI's h1 token is only `clamp(2rem … 4rem)` and Hugging Face lets the directory do the work under a quiet h1.
- Negative tracking on display, wide tracking on micro-labels: OpenAI `-.02em`; Railway `-.025em` and `.22em`; Neon `-.04em`. Same page, opposite directions.
- A licensed face is the brand moat: Unica77 (Cohere), ALTMistral, Marlin Soft SQ (Arc), Arcadia/Tiempos (Mercury), OpenAI Sans. The free-font sites (Bun, Turso, Neon, Deno) compensate with weight/stretch and colour.
- Tabular figures are explicit: `font-variant-numeric:tabular-nums` in OpenAI, Ramp, Bun, Fly and Mercury — the ledger look depends on it.

**Motion grammar**
- The house curve is a small set: across 18 sites, 41% of 691 `cubic-bezier()` declarations are one of `.4,0,.2,1` (143), `.6,.2,.1,1` (54), `.16,1,.3,1` (48), `.22,1,.36,1` (39). Each site picks one and repeats it.
- UI motion clusters at 150–500 ms; **300 ms is the mode** (90 animation declarations), then 200 ms (53), 1 s (50), 500 ms (38).
- Entrances move 4–24 px, never from off-screen: Bun 10 px, Ramp 4 px, OpenAI 6/18/22 px, Mercury 100% only for sheets/dialogs.
- Spring overshoot is reserved for product objects, not text: Mistral `.5s cubic-bezier(.68,-.55,.27,1.55)`, Arc's picked card (scale 1.03 at 40%).
- Ambient loops are slow and pausable: 1.5–6 s pulses, 30–120 s marquees, all linear; Cohere stops its ticker on hover and under reduced motion; Railway pauses its rail on hover only (the 120 s tweet animation is not in its reduced-motion block).

**Composition**
- The bordered grid/ledger is the shared layout: Turso's `#283945` borders, PlanetScale's logo-wall cells, Bun's hairline tables. The page reads as a register, not a poster.
- A product artefact replaces the hero image: prompt field (OpenAI), code pane (Turso), install tabs + race (Bun), email capture (Mercury/Ramp), logo wall (PlanetScale).
- Full-bleed dark cards with a 12–16 px radius sit inside light pages: Railway's 1696 px hero at `rounded-[16px]`, Ramp's `aspect-[1312/585]` film, Mercury's inset video.
- Giant type and dense small text coexist: Ramp's 410 px headline above 12 px labels; Hugging Face's 15 px rows under a quiet h1.

**Proof devices**
- Customer logo walls: PlanetScale's `logo-wall`, Ramp's customer strip, Railway's logo rail.
- Live numbers: Ramp "Join 85,000 … growing 3.2x faster"; Bun's benchmark readouts; Mercury's "10 minutes" claim.
- Benchmarks as theatre: Bun's race, Deno's code-token reveal, Ramp's "switch in days, not months".
- Social proof as a rail: Railway's 120 s tweets, Cohere's 30 s logo ticker — both pause on hover.

**Restraint devices**
- No h1 at all (OpenAI), no external scripts at all (PlanetScale), no motion at all (Hugging Face's 1 transition; Turso's 4 keyframes).
- One accent only: Turso mint on near-black, Neon green on charcoal, Bun pink on cream, Railway lilac on `#0D0C14`.
- Motion only on interaction, not on load: Fly's copy morph, Railway's rail pause, Mercury's form-step transitions.
- Reduced motion is a first-class branch: **21 of 24** loaded bundles contain at least one `prefers-reduced-motion` block (Turso, Pitch and the Vercel-walled Observable are the exceptions); the 18 featured sites carry a median of **11** blocks.

## 2019 → 2025/26 delta (2025-era pattern, sampled 2026-12-13)

Archive snapshots: web.archive.org 2019-06-02 (OpenAI, Hugging Face), 2020-07-03 (PlanetScale), 2022-09 (Bun).

| Signal | 2019/2022 snapshot | 2026 snapshot | What changed |
|---|---|---|---|
| OpenAI CSS | 242 KB `all.css`, **1** `@keyframes`, **1** `transition:`, **0** reduced-motion blocks | 1.1 MB raw / 171 KB gz, **137** keyframes, **66** transitions, **67** reduced-motion blocks | Motion moved from video + JS to CSS keyframes; a11y became a system |
| OpenAI hero | Mission h1 + autoplay research `.mp4`, ColfaxAI | No h1; prompt field + announcement index + chart controls | Product control replaced the manifesto |
| Hugging Face | 11 KB CSS, **0** keyframes, **0** transitions; "Fun chat with your own AI" | 981 KB CSS / 112 KB gz, **11** keyframes; "Browse 2M+ models" + directory | Marketing page became the product index |
| Bun | 19.9 KB inline CSS, **0** keyframes, 3 transitions (2022) | 156 KB CSS / 30 KB gz, **23** keyframes, 43 animation declarations | Same runtime, 10× the authored motion, still no framework |
| PlanetScale | Webflow page: 104 KB CSS, **1** keyframe, 1 transition (2020) | **0 external JS, 0 keyframes**, 2 transitions, 96 KB CSS | Restraint persisted; the page became denser, not livelier |
| Motion source | Hero video + DOM/CSS hovers; 0 native scroll timelines | CSS keyframes + `animation-timeline` on 7/24 sites; no scroll-hijack library initialised | Native scroll-driven CSS is real, but still a minority craft |

## Tokens

Bun is the clearest published system; quote it literally:

```css
:root{--c-canvas:255 255 255;--c-subtle:246 246 246;--c-line:226 226 226;
--c-fg:10 10 10;--c-accent:255 31 143;--c-accent-strong:214 0 102;
--c-cream:251 240 223;--c-slab:12 12 12;--radius-sm:2px;--radius:3px;
--radius-lg:4px;--radius-xl:6px;--cut:10px;--step:steps(3,jump-none);
--container:76rem;--gutter:clamp(1.25rem,4vw,2.5rem);--header-h:64px}
```

| Site | Ground / accent | Display face | Mono | H1 evidence | Radius / container |
|---|---|---|---|---|---|
| OpenAI | `#000` / `#fff` + pastels `#ede5fc #e8f3fe #fbe8db #ffe5e0 #def3e5` | OpenAI Sans (`font-display:swap`, unicode-range subsets) | `var(--font-mono)` | `clamp(2rem, calc(2rem + 2*…), 4rem)` | 90 rem max |
| Mistral | `#fff` / `#ff5229` | ALTMistral | DM Mono | `4.5rem`, tracking `-.02em` | 96 rem |
| Cohere | `#fafafa` / `#4c6ee6` + `#ff7759` | Unica77 Cohere Web | — | `clamp(3.5rem,12vw,180px)` | 900 px content |
| Railway | `#0D0C14` / `#A78BFE` | Inter Tight + IBM Plex Serif | JetBrains Mono | — | 1696 px, `16px` hero |
| Bun | `#FBF0DF` / `#FF1F8F` | Archivo, `font-stretch:62% 75%`, weight 800–900 | mono | — | 76 rem, 2–6 px |
| Turso | `#0D1318` / `#4FF8D2` | Inter | Geist Mono | `text-6xl` (3.75 rem) | 80 rem, 12 px |
| Neon | `#242628` / `#00E599` | Inter | Geist Mono | — | — |
| Mercury | `#fff` / black (wash `#F5F4FD`) | Arcadia variable (`font-weight:360 500`, `display:optional`) + Tiempos Fine | — | `clamp(2.625rem,…,6rem)` | 96 rem |
| Ramp | `#F4F2F0` / `#5683D2` | Lausanne | IBM Plex Mono/Sans JP | `clamp(9rem,28.5vw,25.625rem)` | 12 px media |
| Wise | `#163300` / `#9FE870` | Zen Kaku Gothic Antique + Noto | — | — | — |

Radii are small on devtools (2–6 px Bun, 12 px Turso) and large on film-led fintech (16 px Railway, up to 32 px Mercury). Among the 18, only Railway (IBM Plex Serif) and Mercury (Tiempos Fine) load a serif at all; the rest are grotesque + mono.

## Structure above the fold

DOM order is consistent: header/nav → eyebrow → h1 → one-sentence lede → one or two CTAs → artefact → proof. Seven of eight put an artefact (code, form, film, canvas) immediately after the CTA row; PlanetScale uses text plus a logo wall. Copy in the first viewport is therefore nav + h1 + one 12–21-word lede + 1–2 CTAs; the balance is product evidence.

| Site | h1 (exact) | First sentence after it | First interaction offered | Fold evidence |
|---|---|---|---|---|
| Railway | Let agents ship products as fast as they write code | "Build, test, deploy, and improve your entire product in one loop, with your agents." | `Deploy →` | Canvas train scene starts under the CTA |
| Mercury | Radically different banking | "Apply online in 10 minutes to experience banking unlike anything that’s come before." | Email field + `Open account` | 4.8 MB hero film behind the form |
| Ramp | Time is money. Save both. | "Cards, expenses, bill payments, and banking* — in the blink of AI." | Email + `Get started for free` | "Join 85,000 … 3.2x faster" directly below |
| Bun | Bun is a fast JavaScript runtime & toolkit. All in one. | "Runtime, package manager, test runner, bundler, type checker and formatter in a single binary." | `bun install` / `bun test` tabs | Animated benchmark race is the hero image |
| Deno | Better, faster JavaScript | "Deno is a fast, open-source, fully Node-compatible JS runtime…" | `Get started` / GitHub | Blurred canvas stripes + code block |
| Browserbase | Give your agents access to the whole web. | "Browserbase makes the web as reliable and programmable as APIs." | Sign-up CTA | Full-bleed hero film; 4 videos total |
| Turso | Millions of Databases. One Architecture. | "Built on SQLite. Fast and lightweight to multiply and run anywhere." | `Start for free now` | Mint code pane, equal width to copy |
| PlanetScale | The world’s fastest and most scalable cloud databases | "PlanetScale brings you the fastest databases available in the cloud…" | Inline links, `Read case study` | Text + logo wall; no artefact at all |

## Motion inventory

| Site | Element → property | Duration | Easing (exact) | Trigger | Communicates | Quote |
|---|---|---|---|---|---|---|
| Cohere | logo ticker → `translate` | 30 s default | `linear` | idle; pauses hover/reduced | "the market uses us" | `class="… animate-marquee [animation-duration:var(--marquee-duration)] … motion-safe:group-hover/ticker:[animation-play-state:paused] motion-reduce:[animation-play-state:paused]"` |
| Railway | tweet rail → `translate` | 120 s | `linear` | idle; pauses hover | social proof without a carousel | `animate-[tweets_120s_linear_infinite] group-hover:[animation-play-state:paused]` |
| Bun | 23 reveal blocks → `opacity, transform` | `.6s` | `cubic-bezier(.22,1,.36,1)` | in-view (IO) | content "prints" into place | `[data-reveal]{transition:opacity .6s var(--ease-out),transform .6s var(--ease-out);transition-delay:var(--reveal-delay,0s)}` |
| Bun | benchmark glyph → `transform` | `.6s + var(--ms)` | `var(--ease-out)` | tab click | playful race, not a chart | `.race-hop{animation:hop .6s var(--ease-out)calc(.6s + var(--ms))}` |
| Deno | code tokens → `opacity, translateY` | `.6s`, stagger `.015` | `quart.out` | scroll `top 70%` | "this is code you can run" | `gsap.from(containerEls,{…duration:0.6,ease:"quart.out",stagger:0.015,scrollTrigger:{start:"top 70%"}})` |
| Deno | logo rail → `translate` | `1ms` (scroll-driven) | `linear` | `view(y)` | depth without JS | `ul:nth-of-type(2n){animation:1ms linear both parallax_left;animation-timeline:view(y)}` |
| Modal | logo glyphs → `opacity` | `1.8s` | `ease-out` | infinite, phase offset | a live machine mark | `--animate-v2-glyph-flash:v2-glyph-flash 1.8s ease-out infinite` + `[animation-delay:calc(var(--phase)*-1800ms)]` |
| Fly.io | copy button → `transform, opacity` | `.2s`, `.1s` delay | default | click / `data-copied` | confirmation, not a toast | `transition-all duration-200 delay-100 … in-data-copied:scale-100 in-data-copied:opacity-100` |
| Browserbase | hero video → `opacity` | `.22s` | default | video ready | still first, film when possible | `.heroEtchTrail__baseVideo{opacity:0;transition:opacity .22s …}` |
| Mercury | hero video → `opacity` | `300ms` | default | load; hidden under reduced | atmosphere, not information | `class="… transition-opacity duration-300 motion-reduce:hidden …"` |
| Arc | picked card → `transform, box-shadow` | `.8s` | `cubic-bezier(.3,0,.2,1)` | scroll settle (JS adds `is-picked`, clears after 800 ms) | "this one mattered" | `.farewell .row.is-picked .shot{animation:farewell-picked .8s cubic-bezier(.3,0,.2,1)}` |
| Pitch | h1 glyphs → `opacity, filter, transform` | JS-driven | JS (Framer) | load | letters condense into a sentence | `style="…opacity:0.001;filter:blur(10px);transform:…translateY(10px)…"` |
| PlanetScale | — | — | — | — | restraint is the statement | 0 `@keyframes`, 2 `transition:` in 96 KB CSS |

## Load + scroll choreography

- **Bun** is the cleanest load: 23 `data-reveal` nodes, each `.6s` with a `--reveal-delay`; the race starts at `.6s` and bars run for `--ms` (duration set per run); each reveal is one-shot after its `.6s` base plus its own delay.
- **Deno** staggers by token: 4 `[data-animate-code]` containers holding 92, 27, 48 and 121 `.token` spans; `.6s` each, `.015` per token, so the last token lands 0.4–1.8 s after its trigger. One list follows at `.06` per item. Triggers are `top 70%` and `top 65%`; there is no scrub and no pin.
- **OpenAI**'s product-page intro module is the most choreographed: words `.72s`, subhead at `.48s`, CTA links from `.62s` in 90 ms steps, media at `.76s`; last CTA lands at ~1.07 s, total ~1.8 s. It is in a loaded chunk, not on the news homepage.
- **Arc** uses two beats only: `.26s` swap for the card copy, `.8s` for the picked card. Nothing loops.
- The slowest documented reveal is Deno's 121-token block at `.6s + 1.8s`; the slowest hero assembly is OpenAI's intro at ~1.8 s.
- **Scroll**: OpenAI pins a table header in its CSS bundle with a named view timeline (`animation-timeline:--table-viewport; animation-range:exit-crossing …`), and parallaxes a subtitle 120 px over `cover`. Deno's logo rail moves ±2.5 rem with `view(y)`. Browserbase's pricing header draws a border with `animation-timeline:view()` (pricing route, not home). Bun's reveal uses IntersectionObserver, not scroll timelines. No scroll-scrubbed video was verified: Mercury's file is named `hero-scrub-*`, but its HTML has no `currentTime` or `requestVideoFrameCallback`, so the scrub may be JS-side or may not exist.
- **No scroll-jacking**: no Lenis/Locomotive initialisation appears in any fetched HTML; Deno registers ScrollTrigger but only for enter fades. Native scroll is the baseline even on the theatre sites.

## Micro-interactions

| Site | Interaction | Mechanics |
|---|---|---|
| Fly.io | Copy onboarding prompt | `data-copied` flips label to "Prompt copied"; copy icon scales to 50% / fades, check scales in at 200 ms with 100 ms delay |
| Cohere | Logo ticker hover | `motion-safe:group-hover/ticker:[animation-play-state:paused]` plus `motion-reduce:[animation-play-state:paused]` |
| Railway | Tweet rail hover | `group-hover:[animation-play-state:paused]`; the 120 s rail freezes under the cursor |
| Bun | Logo hover / press | `transition-transform duration-300 ease-out group-hover/logo:-rotate-[10deg] group-active/logo:translate-y-px` |
| Bun | Benchmark tabs | Tabs swap panels and restart the race; `--ms` lets each run set its own duration |
| Mercury | Form steps (site CSS) | Native View Transitions: `.form-step-leave .16s`, `.form-step-enter .3s`, `--form-step-stagger:25ms`, with a reduced-motion `display:none` branch |
| Ramp | Skeleton | `.skeleton:after{animation:1.5s ease-in-out infinite reverse skeleton}` — a moving gradient, no layout |
| Fly.io (bundle) | 11-digit odometer | `.count-roll__reel{animation:2s cubic-bezier(.65,0,.35,1) infinite count-roll}`; not present in the home HTML |
| OpenAI | Chart controls | `transition` on `[data-dotcom-chart-*]`; the same selectors are set to `none !important` under reduced motion |
| OpenAI (bundle) | Cursor loupe | `mask-image:radial-gradient(circle var(--loupe-radius) at calc(var(--loupe-x) - var(--paper-left)) …)` follows pointer vars |

## Background liveliness

| Site | Layers | What is actually running |
|---|---|---|
| Mercury | 4 | 4.8 MB hero film → gradient overlay → SVG grain tile (`feTurbulence baseFrequency .65`, 125 px tile, `.2s step-end` jitter when `[data-apply-grain]`) → email card |
| Deno | 3 | `<canvas class="… blur-[8px]">` stripes → gradient `from-offblack via-offblack/55` → 160 px SVG noise at `opacity .15` with `mix-blend-color-burn` |
| Railway | 3 | Day/dusk train stills → canvas particle field (`id:"particles"` in the JS bundle) → top/bottom 48 px mask |
| Ramp | 4 | 3 videos (hero 1.89 MB) → 9 canvases → gradient washes → `backdrop-filter` cards (34 occurrences) |
| Wise | 2 | 1.55 MB tapestry video → lime/forest type |
| Neon | 2 | 2.03 MB CTA webm → `#00e599` on `#242628` |
| OpenAI | 3 | 58 `radial-gradient(` + 77 `backdrop-filter` occurrences + 3 `feTurbulence`; 0 canvas/video on the home HTML |
| Cohere | 2 | 28 `backdrop-filter` occurrences + 0 radial gradients; the colour is in cards, not a mesh |

Reduced-motion coverage is uneven: Mercury hides the hero video (`motion-reduce:hidden`), Deno freezes the logo rail, OpenAI disables chart transitions, while Ramp and Wise ship 23 and 26 blocks respectively; we found no reduced-motion branch for Railway's particle canvas or for the 120 s tweet rail. No `THREE.WebGLRenderer`, no `.glb` and no `.riv` was found in any fetched bundle, and no Lottie JSON was fetched; Cohere does mount a client-side Lottie slot, so Lottie JSON may load at runtime. Canvas appears in the server HTML of 7 sites (Ramp 9, Modal 13, Attio 2; one each in Deno, MotherDuck, Pitch, Railway), but we did not inspect WebGL contexts. `<video>` appears on 7 sites; OpenAI and Cohere reference MP4 URLs without a `<video>` tag. The "alive" feeling is mostly CSS, type and one film.

## Reduced motion + perf

Verbatim blocks from the bundles (five different strategies):

```css
/* Bun: global kill switch + marquee off */
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation-duration:.001ms!important;animation-iteration-count:1!important;scroll-behavior:auto!important}.marquee-track{animation:none!important}}

/* Deno: freeze the parallax at a readable offset */
@media (prefers-reduced-motion:reduce){[data-component=logo-carousel] ul:nth-of-type(2n){animation:none;transform:translate(2.5rem)}[data-component=logo-carousel] ul:nth-of-type(odd){animation:none;transform:translate(-2.5rem)}}

/* Mistral: kill only the offending loops */
@media (prefers-reduced-motion:reduce){.raise-track[data-astro-cid-t3gi4mai]{animation:none!important}}

/* Mercury: remove the outgoing view-transition snapshot */
@media (prefers-reduced-motion:reduce){::view-transition-old(.form-step-forward){display:none}::view-transition-old(.form-step-back){display:none}}

/* OpenAI: charts lose transitions, not information */
@media (prefers-reduced-motion: reduce) { [data-dotcom-chart-back], [data-dotcom-chart-filter-control], [data-dotcom-chart-scroll-control], [data-dotcom-chart-scroll-control]::after, [data-dotcom-chart-scroll-control] svg { transition: none !important; } }

/* Fly.io: bubble movement becomes a pure opacity change */
@media (prefers-reduced-motion:reduce){:where(.bubble,.bubble-tl,.bubble-t,…){transition-property:opacity}}
```

- **Keyframes**: across the 18 featured sites, median **26**, range 0 (PlanetScale, Pitch) to 137 (OpenAI); across all 24 fetched bundles the median is 20.5. **Transitions**: median **22** across the 18, range 0–460 (Wise).
- **Reduced motion**: 21/24 bundles have ≥1 block; the 18 featured sites carry a median of **11**. OpenAI has 67, Wise 26, Ramp 23; Turso, Pitch and Observable have 0.
- **CSS weight**: median **60 KB gz** across the 18 (gzip -9 over the concatenated CSS) — exactly our whole CSS budget, before their JS. Wise is 364 KB gz (6×), OpenAI 171 KB, Ramp 131 KB, Fly 121 KB, Hugging Face 112 KB. Bun is 30 KB, Deno 30 KB, Turso 17 KB, PlanetScale 16 KB.
- **Compositor discipline**: almost all keyframes use `transform`/`opacity`. Exceptions in loaded bundles: Mistral 6/60 keyframes touch geometry (`@keyframes wave-a{0%{y:10.25px;height:2px}50%{y:4.25px;height:14px}…}`), Railway 4/67, OpenAI 3/137 (`left` in a sweep), Mercury 2/49, Ramp 2/51. `will-change` is used heavily where motion is heaviest: Ramp 28, OpenAI 21, Cohere 21, Wise 14.
- **Fonts**: custom or variable faces on most; `font-display:swap` (OpenAI Sans, ALTMistral, Archivo), `optional` (Mercury Arcadia), variable weights (`Arcadia 360 500`, `Archivo 800 900 + stretch 62–75%`). Railway is the only one of the 18 still pulling four families from `fonts.googleapis.com`.
- **JS**: 13/24 are Next.js; OpenAI ships 117 `<script>` tags, Wise 49, Ramp 44. The lean devtools are Deno (3 scripts, 114 KB), Railway (1 bundle, 268 KB), Bun (~97 KB across 6 chunks), PlanetScale (0 external). OpenAI's first 20 bundles alone are 297 KB; its total is larger.
- Our current `public/style.css` has **2 keyframes, 3 transitions, 1 reduced-motion block** and 63 KB of app JS. For the 18 featured sites the median is 26 keyframes and 11 reduced-motion blocks — we are under-animated, not over-budgeted.

## Steal these 7

1. **Ledger-row reveal (Bun, `.6s` / `.22,1,.36,1` / 10 px).** Apply to catalog rows after `#catalog` in `public/app.js`: first paint shows the 30-card page; each row gets `opacity:0;transform:translateY(10px)` then a staggered `revealed` class (18 ms apart, capped at 240 ms). One utility, no library.
2. **Pausable provider ticker (Cohere/Railway).** Place a 60–90 s marquee of the 152 provider names directly under `.landing-cta`, masked at both edges, `animation-play-state:paused` on hover/focus and under `prefers-reduced-motion`; static wrapped list as the reduced-motion fallback.
3. **Copy-to-copied morph (Fly.io).** Use in the key panel and every install snippet: a `data-copied` attribute on the button, cross-fade copy→check over 200 ms, swap the label to "Copied", revert after 1.6 s. No toast, no layout shift.
4. **Hairline draw on entry (Browserbase/OpenAI).** Section and panel rules (`.panel-title::after`, `.eyebrow::before`) get `transform:scaleX(0)` → `scaleX(1)`, `animation-timeline:view()`, `animation-range:entry 0% entry 40%`; wrapped in `@supports (animation-timeline:view())`. This is the printed-index equivalent of a lit border.
5. **Scroll progress as a 2 px rule (Bun).** A fixed ultramarine line under `header.top`, `animation:bar-grow linear both;animation-timeline:scroll(root)`; no JS, no layout property. If unsupported, omit the element entirely.
6. **One house curve + 90 ms load stagger (Bun/Deno).** Adopt `cubic-bezier(.22,1,.36,1)` as `--ease-out`; reveal `.eyebrow → h1 → .landing-statement → .landing-cta → .search` in 80–90 ms steps, `.6s` each, total <1.1 s. This alone would take us from 2 to ~8 keyframes without touching the catalog.
7. **One-shot odometer for the two proof numbers (Fly.io).** The 4,500 endpoints and 152 providers in `.meta`/stats roll vertically once when first in view (`2s cubic-bezier(.65,0,.35,1)`), then never again; reduced motion prints the final value. It makes the ledger feel counted, not asserted.

## Do not copy 3

1. **Wise's CSS economy.** 2.07 MB raw / **364 KB gz** of CSS, 460 transition declarations and 177 `cubic-bezier()` calls for one marketing page. It is 6× our entire budget and would fail the 60 KB constraint before any JS.
2. **Pitch's per-character hero.** Every glyph is a span with inline `opacity:0.001;filter:blur(10px)`, animated by Framer; 451 KB of inline CSS and a runtime to say one sentence. On a 4,500-row catalog this trades legibility and paint budget for a one-off effect.
3. **Mercury's 4.8 MB hero film.** A 4,793,016-byte `hero-scrub-lg.mp4` behind the email capture, plus a stepped grain layer. On a no-GPU/SwiftShader host it spends the critical path on decode instead of type; our parchment and type can carry the same "printed matter" idea for ~0 KB.

## Study next: 6 specific things

| Site | Learn this |
|---|---|
| **attio.com** | Directional navigation transitions (`navigation-enter-from-right/left`) and 296 `mask-image` uses: how a data-dense CRM keeps hierarchy without a hero image. |
| **nothing.tech** | Ndot dot-matrix type + horizontal scroll-snap product rail: one typeface and one interaction language; only 2 unique keyframes in the CSS. |
| **tldraw.dev** | `bvbDrawUnderline` / `bvbReveal` + `dotdev-logos-marquee`: a canvas SDK site that stays CSS-light while showing the canvas. |
| **clickhouse.com** | Terminal collapse, "Copy logo as SVG", caret/dash SVG animation: utility interactions treated as brand moments. |
| **motherduck.com** | 158 transitions and 16 hashed CSS-in-JS keyframes on a 173 KB CSS payload: how a warm duck brand survives inside a data product. |
| **openai.com** | The native scroll-driven layer in depth: `animation-timeline:--table-viewport`, `view-timeline:--astra-subtitle`, `animation-range:cover`, and the cursor loupe mask. The best available reference for scroll-driven data surfaces without a scroll library. |
