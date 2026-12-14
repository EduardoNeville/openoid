# 13 — Pixel calibration: three best-in-class home pages vs ours

Computed values only, no guesses. Measured 1440×900, DPR 1, headless Chrome 159, over CDP with
`tools/measure.mjs` (repo harness, zero deps). One `--js` pass for the general probe and a second,
targeted pass per site for nav / first row / CTA. Where a metric does not exist on a site it is
marked **n/a** (the page genuinely has no such element above the fold) rather than filled in.
**No value in this document is unmeasured** — every cell is either a computed value read out of the
live DOM or a measured absence (`n/a`).

Screenshots (fold, 1440×900):

- `docs/design/research/shots/openrouter.png`
- `docs/design/research/shots/linear.png`
- `docs/design/research/shots/huggingface.png`
- `docs/design/research/shots/openoid.png`

## The table

### Hero / h1

| property | OpenRouter | Linear | Hugging Face `/models` | **Openoid** | the gap that matters |
| --- | --- | --- | --- | --- | --- |
| h1 text | "The future is multi-model" | "Where your teams plan, build, and review software" | "Models" | "The open-source marketplace for MCP servers." | — |
| font-family (1st) | `gordita` | `Inter Variable` | `Source Sans Pro` | **`EB Garamond`** | only serif hero in the set; all three are sans |
| font-size | 72 px | 44 px | 18 px (no hero) | **78 px** | within range of OR, 1.8× Linear |
| font-weight | 700 | 590 | 400 | **500** | 90–200 units under the two real heroes |
| letter-spacing | −2.88 px (−0.04 em) | −0.44 px (−0.01 em) | normal | −2.73 px (−0.035 em) | fine |
| line-height | 79.2 px (**1.10**) | 44 px (**1.00**) | 28 px (1.56) | **70.2 px (0.90)** | tighter than anything; 0.90 starts clipping descenders at 78 px |
| colour | `rgb(3,8,10)` | `rgb(247,248,248)` on near-black | `#000` | `rgb(22,26,33)` | fine |
| max-width | none, hand-broken at 512 px | none, `<br>`-broken, 1268 px | none, 55 px natural | **954.7 px** | ours is the only hero that wraps by box, not by intent |
| rendered width / lines | 512 × 2 lines | 1268 × 2 lines | 55 × 1 | 955 × 2 lines | — |
| y (viewport) | 240 | 294 | 98 | 141 | ours sits 84 px under the bar vs 139/165 — not a gap |

### Body / lede

| property | OpenRouter | Linear | Hugging Face | **Openoid** | the gap that matters |
| --- | --- | --- | --- | --- | --- |
| font-size | 16 px | n/a (CTA row straight after h1) | n/a (13.2 px meta only) | 17 px | fine |
| line-height | 27.2 px (**1.70**) | n/a | n/a | 26.4 px (**1.55**) | ours is 10 % tighter than the only real lede |
| colour | `rgb(80,84,86)` | n/a | n/a | `rgb(22,26,33)` | ours is **full ink**; OR mutes the lede ~50 % |
| max-width | 512 px (2 lines) | n/a | n/a | 601 px (3 lines) | — |
| weight | 450 | n/a | n/a | 400 | — |

### Top bar

| property | OpenRouter | Linear | Hugging Face | **Openoid** | the gap that matters |
| --- | --- | --- | --- | --- | --- |
| height | **56 px** (+37 px announcement band = 101) | **65 px** (+64 px announcement band) | **65 px** | **57 px** | fine on height |
| border / divider | `1px rgba(3,8,10,.08)` | none — panel edge + radius does it | `1px oklch(.967 .003 264.5)` ≈ `#f3f4f6` | **`1px rgb(22,26,33)` solid black** | ours is 100 % ink; theirs are 4–8 % ink |
| background | `#fcfcfe` | transparent over near-black | `#fff` | `rgba(243,239,229,.94)` sticky | — |
| nav link size | 14 px | 13 px | 16 px | **10 px** | half the smallest of theirs |
| nav link weight | 500 | 400 | 400 | 400 | — |
| nav case | sentence | sentence | sentence | **UPPERCASE + 1.2 px tracking** | only uppercase nav in the set |
| nav link colour | `rgb(80,84,86)` / `#7624f4` active | `rgb(138,143,152)` | `#000` | `#223f8a` active, `#161a21` rest | — |
| hit-area height | 32 px | 32 px | 28 px | 27 px | — |

### Layout / container

| property | OpenRouter | Linear | Hugging Face | **Openoid** | the gap that matters |
| --- | --- | --- | --- | --- | --- |
| container max-width | 1280 px | 1424 px (full-bleed panel, 8 px inset) | 1280 px | **1240 px** | fine |
| left gutter (x of first content) | 97 px | 85 px | 73 px (sidebar) / 513 px (content) | **132 px** | ours is the widest gutter on the narrowest column |
| hero column width | 512 px | 1268 px | n/a | 955 px | — |
| doc height | 5140 | 8819 | 2760 | 4980 | — |

### Type system above the fold

| property | OpenRouter | Linear | Hugging Face | **Openoid** | the gap that matters |
| --- | --- | --- | --- | --- | --- |
| distinct font sizes | **4** (72, 16, 14, 12) | **6** (44, 24, 15, 14, 13, 12) | **6** (18, 16, 15, 14, 13.2, 12) | **12** (78, 26, 23, 18, 17, 15, 13.5, 13, 10, 9.5, 9, 8.5) | 2–3× the steps, and four of them are sub-pixel |
| smallest size in use | 12 px | 12 px | 12 px | **8.5 px** | below every accessibility floor |
| steps below 12 px | 0 | 0 | 0 | **4** (10, 9.5, 9, 8.5) | — |
| `text-transform: uppercase` elements | **0** | **0** | **0** | **109** | the single largest delta on the page |
| monospace elements | **2** (⌘ K) | **0** | **11** (repo ids, ⌘K) | **113** | 10× HF, ∞ vs OR |
| body font | Plus Jakarta Sans 14 | Inter Variable 16 | Source Sans Pro 16 | `-apple-system` 15 | ours falls back to the OS stack |
| body background | `#fcfcfe` | `#fff` (hero panel near-black) | `#fff` | `#f3efe5` cream | deliberate brand, but it is the only non-white canvas |

### Primary button

| property | OpenRouter | Linear | Hugging Face | **Openoid** | the gap that matters |
| --- | --- | --- | --- | --- | --- |
| target | "Get API key" | "Get started" | "Sign Up" | "BROWSE THE CATALOG" | — |
| height | 44 px | 40 px | 30 px | 44 px | fine |
| padding | 0 / 32 px | 0 / 16 px | 4 / 12 px | **0 / 20 px** | no vertical padding — the box is a fixed 44 px |
| radius | **6 px** | **9999 px** | **9999 px** | **0 px** | the only square CTA of the four |
| background | `#7624f4` | `#e5e5e6` | `#1e1e2e` pill | `#223f8a` | — |
| font-size | 14 px | 15 px | 16 px | **10 px** | label is 36 % smaller than the smallest of theirs |
| font-weight | 500 | 510 | 400 | **400** | — |
| case | sentence | sentence | sentence | **UPPERCASE** | — |
| border | none | 1 px same as bg | none | 1 px `#223f8a` | — |

### First list / table row

| property | OpenRouter | Linear | Hugging Face | **Openoid** | the gap that matters |
| --- | --- | --- | --- | --- | --- |
| element | n/a — no list in the fold | n/a — hero is a screenshot | `article` card | `article` | — |
| height | n/a | n/a | **62 px** | **137 px** | 2.2× |
| padding | n/a | n/a | 0 (inner stack) | 19 / 2 / 20 / 2 | — |
| border | n/a | n/a | `1px oklch(.967 .003 264.5)` + **8 px radius** | `1px #d1cbbf` bottom only, **0 radius** | — |
| information columns | n/a | n/a | **4–5** in 2 lines (name, task, params, updated, likes) | **9** distinct x positions in one 137 px band | 2× the information, 2.2× the height |
| distinct font sizes inside one row | n/a | n/a | 2 (16 / 13.2) | **7** (23, 18, 13.5, 13, 10, 9, 8.5) | — |
| mono / uppercase cells in row | n/a | n/a | 1 mono (repo id) | **9 mono, 7 uppercase** | — |

### Borders and radii

| property | OpenRouter | Linear | Hugging Face | **Openoid** | the gap that matters |
| --- | --- | --- | --- | --- | --- |
| distinct border colours | **6** (2 functional: 4 % and 4 % ink) | **14** (mostly white-alpha on black) | **5** | **5** (`#d1cbbf` ×152, `#223f8a` ×129, `#b6b0a3` ×26, `#161a21` ×7, transparent ×3) | count is fine; ours mixes a warm-grey rule with a navy rule as *equal* peers |
| distinct border-radius values | **5** (4, 6, 8, 12, 9999) | **11** (4, 6, 8, 12, 15, 16, 20, 21, 50 %, 9999) | **4** (4, 8, 12, 9999) | **1** (`50 %`, one avatar) | effectively zero radius on every box |
| radius on cards / inputs | 6–8 px | 8 px | 8 px | **0 px** | — |
| DOM nodes | 1 321 | 3 852 | 2 095 | **770** | ours is the lightest page — not a gap |

## The five gaps, worst first

**1. Uppercase + monospace micro-type is the whole chrome.**
109 elements are `text-transform: uppercase` and 113 are monospace above the fold; the three
references have **0 / 0 / 0** uppercase and **2 / 0 / 11** mono. Nav is 10 px, the primary button
label is 10 px, the eyebrow is 9 px, row meta is 8.5–9.5 px.
*Professional value:* nav 13–14 px sentence case, weight 500; button label 14–15 px, weight 500,
sentence case; exactly **one** uppercase element (the eyebrow) at 12 px / 0.08 em tracking; mono
reserved for identifiers (repo ids, API paths) — budget ≤ 12 mono elements, which is what HF does.

**2. Nothing has a radius.**
One radius value in the entire document (`50 %`, an avatar). OpenRouter ships 5 values, Linear 11,
HF 4; all three put 6–8 px on cards and inputs and a pill on their top-bar CTA.
*Professional value:* buttons and inputs **6 px**, cards and the search field **8 px**, top-bar CTA
**6 px or 9999 px** (pick one and hold it). Keep hairlines 1 px — the rules are not the problem,
the corners are.

**3. Twelve type sizes, four of them under 12 px.**
78 / 26 / 23 / 18 / 17 / 15 / 13.5 / 13 / 10 / 9.5 / 9 / 8.5 against 4, 6 and 6 steps with a hard
12 px floor on all three references.
*Professional value:* collapse to **6 steps — 13 / 15 / 18 / 24 / 44 / 56** (body 15 or 16 at 1.6),
nothing below 12 px, no half-pixel sizes. That alone removes ~40 % of the uppercase-mono labels,
because half of them exist only to distinguish 9 from 10 from 13.5.

**4. The hero is a 78 px serif at weight 500 and 0.90 line-height.**
Every reference hero is sans at weight 590–700 (44 px Linear, 72 px OpenRouter); nothing in the set
goes below 1.0 line-height, and nothing sets a hero narrower than its column by 60 % via a
`max-width` box.
*Professional value:* **48–56 px sans (Inter / Geist / Söhne) at weight 600**, line-height **1.05**,
tracking **−0.02 em**, max-width **20–24 ch** (≈ 700 px at 56 px), hand-broken to 2 lines like both
references do. Keep EB Garamond for pull-quotes if the brand needs it — not for the h1.

**5. The catalog row is a 137 px, 9-column, 7-font-size band.**
HF's equivalent is a 62 px card, 8 px radius, 2 lines, 4–5 data points, 2 font sizes; OpenRouter and
Linear keep lists out of the fold entirely.
*Professional value:* **72 px row, 5 columns, 2 lines** — line 1 = name (15 px / 500) + host
(13 px muted); line 2 = method+path in mono 12 px, description clipped to one line, price right
aligned. Border `1px` at 8 % ink, radius 8 px, hover `#f7f6f2`, **one** mono size and **zero**
uppercase per row.

## What to steal, in one line each

- OpenRouter: the CTA pair (filled + ghost, both 44 px, 6 px radius) and the muted 1.70 lede at `#505456`.
- Linear: the h1 at 44 px / 590 with 1.0 line-height, a 13 px grey nav at 4 % ink borders, pill CTAs at 40 px.
- Hugging Face: six type steps with a 12 px floor, mono only for identifiers, 62 px rows with 8 px radius.
- Ours, to keep: 770 DOM nodes (they ship 1.3–3.8 k), a 1240 px container, and the 44 px CTA height.
