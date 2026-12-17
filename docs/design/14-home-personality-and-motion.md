# 14 — Personality and motion: the home page as a live ledger

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

> **Superseded in part.** The motion system here shipped and stands. The *visual* layer in §2 (serif
display, uppercase mono labels, 50 px field, zero radius) was replaced by `15-visual-system.md` after a
measured critique found 101 of 128 above-fold text elements under 10 px and hairlines at 1.41:1 contrast.
The tokens in §5, the load sequence in §6, the seven laws and the build order all still describe the
shipped code.

Decisions, not inspiration. Evidence is in `docs/design/research/01-12` (12 teardowns, all fetched
with `curl`, values quoted from shipped CSS/JS) plus our own tree measured this session.
Numbers marked *(est.)* are computed from CSS boxes, not observed frames — this host has no GPU
browser, so nobody has watched a single frame of any of it.

## 0. The three findings that decide this

1. **The best sites are mostly still.** Linear has *no scroll reveals at all* — its whole "alive"
   budget is 3.6 s of load choreography, then silence. Palantir runs 5 keyframes (3 are the same
   CRT flicker). OpenRouter's table rows hover with `transition: none`. Tailscale almost nothing.
   What reads as tier-one liveliness is **sequencing**, not quantity.
2. **The famous expensive motion is decoration around a data surface.** Stripe spends 1.26 MB gz of
   JS, a 65,536-triangle mesh and a 480×480 palette WebP on one headline ribbon. Aave renders its
   WebGL hero at 139×109 px for a 1392×1093 panel (0.1 scale). Phantom ships 1,392,826 B of dotLottie
   WASM to play 2,813 B of animation. MetaMask: 503 KB GLB fox. None of these is why the page feels
   premium; each is affordable *for them* and impossible for us.
3. **Cheap liveliness wins per byte.** MetaMask's whole motion vocabulary is 12 keyframes + 139
   transitions. Framer's entire page-load is one 400 ms spring fade. Raycast: 137 transitions, 44
   keyframes, **zero bytes** of motion library. The effects that survive scrutiny are 1–10 lines.

So "way more animation" is the wrong shape of answer. The professional answer is a **composition**:
one timed arrival, four true live signals, instant reactions everywhere else, one ceremonial
transition. Concretely: **2 keyframes → ~13, 3 transitions → ~25, +1 route transition, +~4 KB.**

## 1. The personality

**Openoid is a public exchange ledger, being typeset while you watch, whose ink has not dried.**

Not a startup with a product to admire, not a lab with a thesis, not a wallet with a mascot. An
institution of record that happens to be free, MIT, and one key away.

| trait | what it means behaviourally | evidence in the product |
| **Exact** | Every figure is real and dated. No invented metric, ever. | 4,266 endpoints / 137 providers / 114 free, from `/public/v1/stats`; prices are the provider's, never "ours" |
| **Quiet** | One accent (ultramarine), one 2 px rule weight, no glow, no gradient mesh | `--accent: #223f8a` is the only chromatic ink on the page |
| **Legible** | The index *is* the interface; type does the work that imagery would | serif display at `clamp(46px,6.2vw,78px)`, mono micro-labels at 9–10 px with `.1–.18em` tracking |
| **Aware** | The page answers the pointer, the scroll, and the registry | today: nothing. This document. |
| **Open** | Nothing is gated, obfuscated or delayed to create urgency | no login wall, no carousel, no "seats left", no email capture |

### The five ways we are not a SaaS site

Written as refusals because they are the decisions that will actually be argued about.

1. **No product mock.** Linear renders a 1,598-node replica of its own app (325 KB of DOM) so you
   can admire the software. We show the real table instead — our evidence is the catalog, and a
   replica would hide the actual row.
2. **No hero media.** Phantom 4.0 MB film, Mercury 4.8 MB scrub, Framer 2.4 MB mp4, Raycast 2.47 MB
   PNG. Our fold is 507 px of type over a real endpoint row, 27.7 KB gz total.
3. **No mascot / 3D object.** They have a fox. We have a ledger.
4. **No hype voice.** "4,266 endpoints. 137 providers. One key." beats "Unlock the power of".
5. **No fake motion.** Nothing pulses, counts or drifts unless it is wired to something true.

## 2. Presentation system (what stays, what gets tuned)

The consensus across the 24-site census is one display face + one mono, opposite tracking, tabular
figures, hairline rules, one accent. We already comply. Three tune-ups, no new assets:

| item | today | change | why |
| H1 | `clamp(46px, 6.2vw, 78px)`, `max-width: 24ch` | keep size; add `letter-spacing: -.02em`, `text-wrap: balance` | negative display tracking is universal (OpenAI -.02em, Neon -.04em, Railway -.025em) |
| H1 second line | flat ink | `background-clip: text` gradient, ink 100%→62% by baseline | 3 declarations; stops a printed page reading as a photocopy (Resend's trick, transliterated) |
| mono labels | 9–10 px, `.1em` | keep; add `font-variant-numeric: slashed-zero` in tables | one line, and the ledger's zeros stop looking like O's |
| proof line | `137 providers · 4,266 endpoints` as text | same text, `flicker-temp` power-on once at 600 ms | Palantir's mechanism, 10 lines, reads as a terminal printing the count |

Type stays system-only (Georgia/Iowan/Palatino + system mono). Aave pays 352 KB of Inter for 14 px
chips; Framer ships 382 `@font-face` rules. Our quietness is *purchased* by other people; ours is free.

## 3. Three kinds of motion, and only three

| kind | job | budget | repeats? |
| **Typesetting** | the page composes itself on arrival: rules draw, words land, rows set | ≤760 ms total, once per load | never |
| **Registry** | the record is alive: health pulse, counted total, snapshot time, row ink | 1–2 elements per viewport, ≤2.4 s cycles | yes, but only true data |
| **Continuity** | the same object survives a route change | 1 per navigation, ~220 ms | once per navigation |

Everything else is **0 ms**. An index is a tool; a tool that animates its own scrolling is lying about
being fast. This is the single rule that keeps us from becoming the thing we are studying.

## 4. The seven laws

1. **Arrival is composed, not scattered.** The hero is one sequence on one clock: eyebrow → h1 →
   rule → statement → CTA → search → first row. No element animates on its own schedule.
2. **Animate arrival, never re-entry.** With 4,500 rows paged 30 at a time, scroll-reveals fight the
   one job the list has — comparison. Linear agrees (zero scroll reveals); OpenRouter's only reveal
   fires once per section, below the fold, with a 3 s self-heal.
3. **Ink responds; nothing lifts.** Hover = colour, underline, 1 px scale, or an instant 3 % ink wash
   — never a shadow, a lift or a 3D tilt. Parchment has no elevation. (OpenRouter's instant hover and
   Linear's `transition-duration: 0s` on tool chrome are the references; Anthropic's dim-the-siblings
   is the high-water mark.)
4. **One ceremony per navigation.** The route swap. Nothing else is allowed to move a whole screen.
5. **Live means true.** Any continuously moving element is wired to a real value: pulse = API health,
   count = registry total, timestamp = snapshot age. Fake motion is a bug, not polish.
6. **Silence is the material.** ≤2 ambient animations per viewport; every other element is instant.
   A printed page with two moving parts reads as expensive; one with twenty reads as a demo.
7. **Motion is never the gate.** No `opacity: 0` resting state in SSR. Palantir and MetaMask both fail
   this (body is a logo until 1.2 MB of JS; hero title hidden until hydration) — with JS blocked we
   must render the full catalog.

## 5. Tokens (paste-ready, ~1.0 KB raw / 0.4 KB gz)

Durations cluster at 300 ms across the census (90 of 691 animation declarations), then 200 ms. Our
page is denser than a marketing page, so we sit one notch lower.

```css
:root{
  --t-micro: 90ms;    /* key click, chip press, copy shutter */
  --t-quick: 160ms;   /* hover, focus, underline — the everyday */
  --t-base: 240ms;    /* row enter, panel swap */
  --t-slow: 420ms;    /* section rule, sheet */
  --t-ceremonial: 700ms; /* the hero sequence total; never one property */

  --ease-enter:  cubic-bezier(.16,.84,.44,1);   /* anything arriving */
  --ease-exit:   cubic-bezier(.4,0,1,1);        /* anything leaving */
  --ease-settle: cubic-bezier(.34,1.16,.64,1);  /* the one overshoot: the hero rule */
  --ease-snap:   cubic-bezier(.2,.8,.2,1);      /* press, digit roll */
  --ease-house:  cubic-bezier(.22,1,.36,1);     /* 39 uses across the census; our default */
  --ease-drift:  linear;                        /* ticker, progress */
}
```

**No `--motion` scalar.** The draft adopted MetaMask's one-variable-multiplied-into-every-duration trick;
it shipped as media-query gates instead, because a scalar only shortens an animation while a gate removes
it. A scalar would also be a second, weaker switch that a new rule can forget to use. Measured, not
theoretical: with the gates, emulated reduce reports **0** running animations and every final state is the
element's own style.

Springs: measured and ready (`--spring-weight`, Raycast, 4.283 % overshoot at 40 %; `--spring-settle`,
Framer, 1.515 % at 59 % — two teams converged on ~4.5 % independently), but **not adopted**. 1.3 KB
for a 4 % overshoot on a printed ledger is the wrong trade; `--ease-settle` is 30 bytes and reads the
same at 240 ms. Appendix in `research/08-framer-raycast.md` if the sheet ever feels dead.

## 6. The load sequence (one clock, zero CLS)

Heights are already reserved by static layout; only `opacity`/`transform` move. Measured baseline:
first card at y=620, first paint 752 ms, app swap at ~500 ms on localhost.

Shipped at 240 ms per element on a five-rung ladder (the 760 ms word-split in the first draft was
cut in implementation: the SPA replaces the server-rendered hero on its first render, so a long
sequence either gets truncated or replays — measured, not assumed).

| delay | element | motion | done by |
| 0 | `p.eyebrow` | opacity + 6 px rise, 240 ms `--ease-enter` | 240 |
| 40 | `h1#landing-title` | same, one element not per word | 280 |
| 90 | `p.landing-statement` | same | 330 |
| 130 | `.landing-cta` | same — both buttons tappable at 130 | 370 |
| 160 | `.desk` search | same — **input tappable at 160** | 400 |
| 0–180 | `.grid > .card`, 12 ms × `--i` capped at 15 | 240 ms rise, `backwards` fill | 420 |
| 500 | shell → app swap | 220 ms view-transition crossfade | 720 |

The sequence runs on the *shell*; the app's first render sets `data-entered` so the replacement nodes
never replay it, and the swap itself is the P0 crossfade rather than a hard cut.
Alternative orders, if the feel is wrong: **ledger-first** (data at t=0, copy fades behind it — right
for returning users, wrong for a stranger); **print-then-ink** (rules draw first, text 120 ms later —
most literal, slowest to legible); **no stagger** (one 160 ms fade — confident, cheap, loses the
typesetting metaphor).

## 7. Band by band

Each row names the hook that already exists, so this is a work order, not a mood board.

### Band A — masthead (`header.top`, 57 px, sticky)

| effect | hook | recipe | cost |
| Masthead condensation | `header.top::after` (style.css:101) | `data-scrolled` at 8 px, then `scaleY(3)` (1→3 px, **no** height animation) + 160 ms transition | 130 B + 4 lines JS |
| Health pulse, honest | `#status .pulse` + `setStatus(text,state)` | keep 2.4 s blink, but `animation-play-state: paused` when `document.hidden`; error state stops it (already) | 20 B |
| Copy shutter | per-row `button[data-copy]` | shipped as a 200 ms opacity flash + `--good` label, reverting after 1.6 s (the old label stuck on "Copied" forever) | 200 B + 6 lines JS |
| Press scale | `.landing-btn`, `.search button`, `.theme-toggle` | `:active{transform:scale(.97)}`, 90 ms `--ease-snap` | 60 B |

Not doing: sticky-header detachment (OpenRouter's 1 px→2 px + radius swap). It is lovely and it is
the single cheapest "aware" signal they have — but our masthead already has a 1 px + offset-hairline
construction that a radius change would fight. Revisit only if the scroll-fade reads as weak.

### Band B — the statement (57 → 564 px)

| effect | hook | recipe | cost |
| Hero sequence | `.landing` children (shell + app render) | five-rung ladder, 240 ms each, gated `html:not([data-entered])` so a re-render cannot replay it | 500 B |
| Rule draw | `header.top::after` | P2: `scaleX` origin-left, 240 ms | 40 B |
| Proof-line power-on | `.mini-stats` on `/`, or the eyebrow | Palantir's `flicker-temp` keyframe verbatim, 900 ms, delay 600 | 500 B |
| Gradient-clipped second line | `h1 em` | `background-clip:text` ink→62 % | 60 B |
| Counted total *(once, phase 3)* | `.stat .n` | digit roll on last 1–2 wheels, 350 ms `--ease-snap`, only when the value actually changes | 25 lines JS |

Band B stays 507 px tall. **Any motion that changes a box here is rejected** — the first catalog row
must hold at y ≤ 700 (measured today: 651 with the wire, 620 without it, and the acceptance test
asserts the current number).

### Band C — the index (`#catalog`, 590 → end)

This is where liveliness is least and matters most. 30 rows per page, 4,501 total.

| effect | hook | recipe | cost |
| First-page cascade | `.card`, emitted by `card(e, provMap, i)` (app.js:185) | `--i` inline, `opacity`+`translateY(6px)`, 12 ms stagger capped at 180 ms, `backwards` fill | 120 B + 1 token |
| Instant row ink | `.card:hover` | 3 % ink wash, **`transition: none`** (OpenRouter), replacing our 150 ms background | −1 line |
| One signal per row | `.card::before` (style.css:311) | ultramarine 2 px bar, `transform: scaleY()`, `--t-quick`; drop any lift/shadow ambition | 40 B |
| Sticky table head | `.results-head` | border-bottom 2 px→`var(--accent)`, radius 0; no tween | 30 B |
| Count ticks on navigation | `.results-head .mono strong` | relative count-up, 325 ms, 50 ms×i stagger on digits, `mask-image` seam (Stripe) | 20 lines JS |
| Horizontal edge fade | `.grid` / provider scroll row | `mask-image: linear-gradient(90deg, #0000, #000 16% 84%, #0000)` | 60 B |
| Empty state | `#catalog` 0 rows | already designed (query echoed, clear link); P2 adds the 240 ms `hero-in` arrival, and the status pill now says "0 found" instead of "0 endpoints" | 60 B + 1 line |

Not doing: in-view reveal on rows (law 2), card tilt (Phantom's ±10 px lean is charming on 6 cards,
absurd on 30 rows), skeleton shimmer (our data arrives in 1.1 s and a shimmer on a ledger is a lie
about a machine that is not thinking).

### Band D — pager and footer

Nothing. A ledger's back matter does not perform. (Vercel's footer easter egg is the counterexample and
it is the one place their restraint breaks.)

### The wire (shipped)

One 31 px strip of the **40 real provider names**, duplicated into two tracks so the drift seams,
`animation: wire-drift 60s linear infinite` with `animation-play-state: paused` — it runs only while
the pointer is over it or focus is inside. `aria-hidden`, no links, no focusable nodes; under reduce
it is a single static track. Home page only, directly under the results head.

Measured: first card moves 620 → **651** (the 700 rule holds), 2 tracks × 40 names, 0 focusable nodes,
paused at rest, 60 s duration. The mask is 7 % at each edge: at 4 % the first name was cut mid-word at
rest, which reads as a bug rather than as a tape passing under glass.

OpenRouter ships the same mechanism with the wiring broken (measured `paused` with no `data-running`
9 s after load). Ours is paused *by design*, which is the difference between restraint and a bug.

## 8. Continuity — the one ceremony

`app.innerHTML = html` (app.js:987) wrapped in `document.startViewTransition(...)`. Bench-verified,
1 line, 0 B CSS. Then, phase 4: `view-transition-name` on the clicked row's title so a card becomes its
endpoint page in place — the same object, transformed, which is the printed-page metaphor made
literal (a card is set into a page).

Shipped detail that cost a measurement: the tag is only set when the outgoing page has **no**
`.page-title` of its own. Two elements sharing one name in the old snapshot does not degrade to a
crossfade — Chrome skips the transition entirely, so `/c/:id` and `/p/:id` were silently losing the
220 ms they had before P4. With the guard, those routes morph their own title into the endpoint's
(measured: 5 `page-title` pseudo-animations plus the root group, no console error).

Timing: 220 ms total, `--ease-house`; skipped entirely under reduce; never on `popstate` scroll
restoration. It *does* run on the first paint — implementation changed the draft's rule because the
shell→app swap is otherwise a hard cut at ~500 ms (measured) that both hides the shell's FAQ block and
snaps the hero. No `clip-path` (Linear's frame-settle idea is rejected: paint op, SwiftShader).

## 9. What never moves

Catalog rows on scroll · the grid on re-entry · prices on hover · the nav · the footer · the FAQ ·
the pager · anything behind `prefers-reduced-motion` · anything unmeasured · anything whose only
purpose is to prove the page is not static.

## 10. Accessibility contract

- **Reduced motion removes the animation, it does not shorten it.** Every effect lives inside
  `@media (prefers-reduced-motion: no-preference)`; the blunt `.01ms` guard stays as the floor for
  third-party and pseudo-element animation. Measured: 0 running animations, content at final state.
- **No motion as the only affordance.** Every hover effect has a static equivalent (underline persists,
  focus ring 2 px, `:focus-within` matches `:hover`).
- **The ticker pauses on focus**, not just hover, is `aria-hidden` on the duplicate list, and is
  absent (not hidden) under reduce.
- **`aria-live="polite"` on the counted total only**, never on a ticking timestamp.
- **No JS = full page.** The sequence is CSS `animation ... both` with the initial state applied only
  when `body.js` is set; a `<noscript>` override forces the final state (OpenRouter's
  `marketing-reveal-fallback` pattern, which I rate as the single most valuable thing in that file).

## 11. Budget

Measured, not estimated. Baseline before this work: `style.css` 6,856 B gz · `app.js` 18,034 B gz ·
`index.html` 2,774 B gz = **27.7 KB gz** of a 60 KB ceiling.

| phase | shipped | CSS gz | JS gz | total |
| start | — | 6,856 | 18,034 | 27.7 KB |
| P0 continuity | view transition + swap closure | 6,856 | 18,034 | 27.7 KB |
| P1 typesetting | tokens, hero ladder, cascade, press | 7,568 | 18,488 | 28.8 KB |
| P2 registry | masthead, copy revert, pulse pause, empty arrival | 7,694 | ~18,700 | 29.0 KB |
| P3 the wire | wire, count flash | 7,953 | 19,091 | 29.8 KB |
| P4 continuity | shared page title | **8,047** | **19,385** | **30.2 KB** |

**Shipped at 30.2 KB of 60 KB: +2.5 KB gz for 7 keyframes, 7 transitions, one route ceremony,
the wire and a shared title.** No new assets, no dependencies, no webfonts, 0 external URLs in the
stylesheet. For scale: Linear ships
1.08 MB gz of JS in total to buy the same impression, and MetaMask's CSS alone is 63.6 KB gz.

## 12. Build order, with gates

| phase | ships | gate |
| **P0** | View Transition on route swap | route change does not flash; `popstate` unaffected; reduced motion = instant |
| **P1** | tokens, hero sequence, first-page cascade, rule draw, press scale | first card still above y=700 at 1440×900 (620 then, 651 after the wire); CLS ≤ 0.001; no-JS render shows everything; reduced-motion screenshot identical to final frame |
| **P2** | scroll condensation, copy shutter, honest pulse, empty state | `@supports` fallback is instant, not broken; copy works with JS disabled (no — it needs JS, label stays) |
| **P3** | counted totals, snapshot timestamps, the wire | every number traces to an API value; ticker pauses on hover+focus; page weight ≤ 60 KB |
| **P4** | shared-element route morph | 220 ms; skipped under reduce; no `clip-path` |

Measurement is required, not optional: gzip of the three files, first-row `getBoundingClientRect().top`,
CLS, and a reduced-motion and a no-JS screenshot per phase. `test/smoke.mjs` gains one assertion: the
home page must contain the hero spans and the first `<article class="card">`.

## 13. Risks and what is unmeasured

- **No GPU, no frames.** Every cost here is a static estimate. `filter: blur()` appears twice (copy
  shutter, and nowhere else) and `background-clip: text` once; both must be profiled on a real GPU
  before P2 ships, and each has a trivially cheaper fallback (opacity, flat ink).
- **Safari 18 has no `animation-timeline`.** Scroll condensation and any `view()` reveal degrade to
  instant; they are wrapped in `@supports` and the fallback is the *current* design, so nothing breaks.
- **View Transitions snapshot a 686-node page.** If the snapshot cost shows up as a hitch, P4 is
  dropped, not tuned — continuity is worth one line, not one frame budget.
- **The wire duplicates provider names in the DOM.** ~152 extra nodes, `aria-hidden`, and only if the
  fold still measures ≤ 700.
- **Unmeasured by the swarm:** real FPS/LCP anywhere (no GPU session), MetaMask's hero intro curve
  (its client chunk is not statically referenced), Framer's hover states (JS-only variants),
  Palantir's GSAP reveal tween (both chunk hashes returned the SPA fallback), Phantom's Embla options
  (minified), Stripe's live canvas pixels (shader source only).

## 14. What we deliberately skip, and why

| skipped | the source that made it tempting | why not |
| WebGL/canvas hero | Stripe ribbon, Aave fluid, Vercel shader | SwiftShader; and our fold owes the catalog a real row |
| Video hero | Phantom 4.0 MB, Mercury 4.8 MB, Framer 2.4 MB, Palantir 1.17 MB | decode on the critical path; no external assets |
| Lottie/Rive | Phantom's 1.39 MB WASM for 2.8 KB | 496:1 payload-to-artwork |
| Mascot/3D object | MetaMask's 503 KB GLB fox | we have no character; the ledger is the character |
| Scroll-jacked scenes | Palantir's 1.45 s curtain that calls `scrollTo` inside its timeline | fights the reader, can't be cancelled by reduced motion |
| Per-character text | Pitch (451 KB inline CSS, Framer runtime) | one sentence, one visit; illegible during the effect |
| Card tilt / magnetic cursor | Phantom ±10 px lean, Framer drag | 30 rows, a text ledger, and law 3 |
| Springs as tokens | Raycast 1.3 KB `linear()` | 4 % overshoot is not worth 1.3 KB of a 6.9 KB stylesheet |
| Logo wall | PlanetScale, Railway, Ramp | 152 logos say nothing about runnability |
| Hero carousel | Zapier, RapidAPI | rotates claims nobody reads; pushes the catalog down |

## 15. Research index

| file | the number that matters |
| `01-openrouter.md` | 0 real 3D/lottie libs; the "Galaxy" hero is 48 KB of hand-rolled canvas-2D; its marquee measured `paused` 9 s after load |
| `02-metamask.md` | 12 keyframes + 139 transitions in 437 KB CSS / 63.6 KB gz; one `--motion` scalar |
| `03-phantom.md` | 4.02 MB hero film; 1.39 MB WASM for 2.8 KB; 11 keyframes in 465 KB CSS |
| `04-aave.md` | WebGL at 139×109 px (0.1 scale); only 2 CSS animations at rest, both the green dot |
| `05-palantir.md` | 862,911 B CSS / 122.6 KB gz, 1,453 media queries, 5 keyframes, 140 px type |
| `06-linear-vercel.md` | Linear: 3.6 s entrance, **zero** scroll reveals; Vercel: 0 px of product UI in the fold |
| `07-stripe-anthropic.md` | Stripe's gradient is an 11,524 B WebP sampled by a shader at 30 fps with a governor; Anthropic's canvas draws 20×/s then idles |
| `08-framer-raycast.md` | `--spring-1` peaks 1.04283 at 40 %; Framer's default peaks 1.0457 at 43.6 % — independent convergence on ~4.5 % |
| `09-supabase-resend-tailscale.md` | 10 CSS-only techniques; the hover-only marquee and the `--hue` generator are the two we take |
| `10-landscape.md` | 41 % of 691 `cubic-bezier()` declarations are 4 curves; 300 ms is the mode; 21/24 sites ship reduced-motion blocks |
| `11-baseline.md` | our home: 2 keyframes (1 dead), 3 transitions, 0 scroll, first card y=620, paint 752 ms, 686 nodes, CLS 0.0001 |
| `12-techniques.md` | 24 techniques with runnable CSS, a cost table for 4,500 rows, and the 760 ms choreography |
