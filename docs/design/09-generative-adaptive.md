# 09 — The Composed Bench

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

**Thesis.** The catalog is composed, not listed: every endpoint's module is generated from a *shape token* (param count, required count, nesting, request channel) plus its price model, so a tool needing no input is a 48px command you can fire with `Enter`, and a 14-parameter connector is a 216px form that only materialises when you open it. The register cannot do the one thing this makes possible — **execute from the index** — and it cannot show what a tool *costs you in effort*: it gives a zero-input lookup and a 14-field connector identical weight, then makes you leave the list to run either.

**References** (mechanics, not looks)
1. **Airbnb search.** The filter rail and the map are siblings: a category chip, a price bound or the total-vs-nightly toggle replaces the *payload* and never the card geometry. Steal: *facets change data, never layout.* Measured live today: one screen of ~18 stays + map = 6,063 DOM nodes / 3,936 a11y nodes. Our whole first page budgets ~800.
2. **Netflix artwork personalisation** (their engineering blog): one poster chosen per member from a *small curated candidate set*, the outcome logged per variant. Steal: a bounded variant space (here: 4 classes) with the winning variant id written into the DOM (`data-shape="panel"`), so any screenshot is reproducible. Reject: unbounded per-user variance — that is exactly the "every visit looks different" trap.
3. **Figma auto-layout.** hug / fill / fixed, and the rule that *a parent stops hugging as soon as one child fills*. Steal: a module hugs its class; the closing module of a band is fixed to the band, never resized by its own text.
4. **CSS container queries + subgrid** (both verified in this Chrome 159 via `CSS.supports`). Steal: internals respond to the *module's* inline size, not the viewport; subgrid aligns the price column in table density. Declarative, no JS measurement.
5. **Material 3 dynamic colour.** A generated scheme ships only if it passes contrast assertions — the generator is gated by an invariant harness, not by taste. Steal exactly that: our composer is gated by snapshots and scope assertions (§ Adaptation contract).

**Primary screen** — 1440×900, content 1200 (x 120–1320), 3 columns × 384, 24 gutter. Heights are CSS *minimums*; bands grow with text.

```
y=0    ◐ Openoid   [ ⌘K  search 4,463 tools, providers, schemas ]   MCP  Runs  Wallet  Docs
y=52   4,463 tools · 205 ready to run · 67 subjects      ◫ bench  ▤ index  ▦ table    $ ↑
y=88   scrapers 1,023 │ douyin 364 │ crypto 280 │ ecommerce 279 │ data 274 │ all 67 ▸
y=128  ····· 22px air ·····
y=150  ══ BAND 1 · h48 ══════════════════════════════════════════════════════════════════
       ┌ Page metadata ────────┐ ┌ DNS lookup ───────────┐ ┌ UUID v4 ──────────────┐
       │ 0 in · $0.0010     ⏎  │ │ 0 in · free        ⏎  │ │ 0 in · free       ⏎   │
y=198  ══ BAND 2 · h104 ═════════════════════════════════════════════════════════════════
       ┌ Get call ─────────────┐ ┌ List messages ────────┐ ┌ Search messages ──────┐
       │ $0.0000 · 2 in        │ │ free · 2 in           │ │ free · 2 in           │
       │ [callId__________]    │ │ [limit_________]      │ │ [q______][limit_____] │
       │ 1 required        ⏎   │ │ 1 required        ⏎   │ │ 1 required        ⏎   │
y=310  ══ BAND 3 · h176 ═════════════════════════════════════════════════════════════════
       ┌ Create draft ─────────┐ ┌ Move entity ──────────┐ ┌ Checkout session ─────┐
       │ $0.0020 · 4 in        │ │ $0.0100 · 5 in        │ │ $0.0400 · metered     │
       │ from    [inbox_id  ]  │ │ entity  [___________] │ │ mode    [subscription]│
       │ to      [__________]  │ │ from    [___________] │ │ qty [__] price [_____] │
       │ subject [__________]  │ │ note    [___________] │ │ 5 fields · open →     │
       │ 3 required        ⏎   │ │ 3 required        ⏎   │ │ 4 required        ⏎   │
y=494  ══ BAND 4 · h104 ═════════════════════════════════════════════════════════════════
       ┌ Labels ───────────────┐ ┌ Threads ──────────────┐ ┌ Attachments ──────────┐
y=606  ══ BAND 5 · h176 ═════════════════════════════════════════════════════════════════
       ┌ Send message ─────────┐ ┌ Create inbox ─────────┐ ┌ Reply to thread ──────┐
       │ $0.0030 · 5 in        │ │ $0.0020 · 4 in        │ │ $0.0010 · 6 in        │
       │ to      [__________]  │ │ name    [__________]  │ │ thread  [__________]  │
       │ subject [__________]  │ │ domain  [__________]  │ │ body    [__________]  │
       │ 3 required        ⏎   │ │ 2 required        ⏎   │ │ 3 required        ⏎   │
y=790  ══ BAND 6 · h216 · full-width panel ─────────────────────────────────────────────
       ┌ Update inbox ──────────────────────────────────────────────── $0.0020 · 14 in ┐
       │ display_name  [________]   webhook_url [________]   spam [policy ▾]            │
       │ + 11 more parameters · 6 required            run needs 6 inputs   open →      │
       ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄ ┄ (panel continues below the fold) ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
y=900  ─────────────────────────────── fold ─────────────────────────────────────────────
```

Visit 1: band 1 is the start-here set. From visit 2, band 1 is your bench (pins + recents) at the same y=150 — the page never moves down.

**y=150 is the first real tool; 15 modules above the fold**, 3 of them fireable with one `Enter`.

| class | rule (facts only) | h | internal rows |
|---|---|---|---|
| `stud` | `req = 0` — 22.9% (1,017); runnable with `{}`, options opt-in | 48 | name · price/status · `⏎` |
| `strip` | `n ≤ 2 ∧ req ≥ 1` — 35.3% (1,570) | 104 | name+price · fields · status |
| `block` | `3 ≤ n ≤ 6`, flat — 27.2% (1,211) | 176 | name+price · 2-col fields · status · open |
| `panel` | `n ≥ 7 ∨ nested` — 14.6% (647) | 216 | full width · 3 params + "+k" · status · open |

Band = 3 consecutive modules, height = tallest, all stretch; a band containing a panel is one module. No `grid-auto-flow: dense`, no masonry, no reorder — **visual order is DOM order is tab order.**

**Densities.** `bench` (composed, default), `index` (28px rows, 60 per screen), `table` (aligned columns via subgrid, sortable). One DOM builder, three layouts; the register becomes one of them rather than the only one. This is a *setting*, never inferred from your behaviour.

**Interaction.** Roving tabindex over modules (`j`/`k` or arrows), `Tab` enters the focused module's fields, `Esc` returns to the module. `Enter` = primary action: a ready stud runs `{}` immediately; a module with required inputs opens *in place* (`data-open`, fetches `/public/v1/endpoints/:id`, grows to full panel height, FLIP, focus to field 1); inside, `Enter` submits. `/` or `⌘K` opens the palette (top 8 hits, arrows, `⌘Enter` runs). `o` open page, `p` pin, `d` cycle density, `s` sort, `[`/`]` chunk, `?` legend sheet. Results land in a **permanently reserved 24px status row** at each module's foot, so no run, failure or refund ever changes geometry. Every module's accessible name carries the shape: *"Page metadata, 0 inputs, $0.0010 per call, ready"*; results announce via `role="status"`.

Pointer: the module head is a link (opens `/e/:id`), the field row is live (no expand step for `strip`), the `⏎` button is 44×44 and labelled with the exact debit; hover reveals `open`/`pin` in the status row — nothing is hover-only except those two, which are also in the `⋯` menu. Clicking a module's empty area focuses the roving item, never navigates; no drag, no swipe gestures.

- **Visit 1.** Bench band = 3 native zero-input tools (`Page metadata`, `DNS`, `UUID`), no history. Everything else is the default composition.
- **Visit 2.** The tool you ran is slot 1 of the bench band, same inputs restored (sessionStorage), one `Enter`. Nothing else moved.
- **Visit 10.** 2 pins + 3 recents in the bench; ~15 modules carry the 2px memory notch and `run 4×`; palette ranks recents first.
- **Visit 100.** Pins stable, recents churn, and **not one module changed shape because of you**. Effort is the only thing that ever changes a footprint.

**Adaptation contract** (why it stays predictable, and how it is tested)
1. Class = `f(shape, price_type)` only — never history, viewport or text length. Opening is a separate explicit bit (`data-open`), not a class, and it is listed in the shape inspector.
2. History touches exactly three things: bench membership (≤5), a `data-memory` notch + run count, restored session inputs. Assertion: two profiles differing only in history must be identical outside band 1, attribute for attribute.
3. Order is the server's (`score desc, price asc, id asc`); personalisation never reorders. "Least setup first" is a visible sort chip.
4. The composer never sets a pixel height; it emits classes, band membership and `data-shape`/`data-rule`. CSS owns height, so 200% text zoom is a CSS problem, not a layout recompute.
5. `?layout=static` freezes all adaptation; `?layout=report` prints the composition as JSON (ids, classes, bands) — diffable, attachable to a bug.
6. Tests: golden DOM per class; **prefix stability** — appending never moves anything already placed, only the open (last) band may change; identical output across reloads; the scope assertion above.

**Scale.** The list API strips `input_schema`, so the composer needs one additive field — ~60 bytes of derived facts, computed once at ingest, never the schema:

```json
"shape": { "n": 14, "req": 6, "deep": 1, "io": "body", "req_names": ["inbox_id","display_name","spam"] }
```

The page consumes a *projection*: shape, price, provider, method — never the schema. `input_schema` stays behind `inspect`; full schema is fetched only when a module is opened (cached per id). If the field is absent, every item degrades to `block` with a `shape unknown` tick — usable, never broken. Addressing 4,456 items: server `limit=40&offset=`; append 12 modules per IntersectionObserver; **DOM ceiling 100 modules** (~1,500 nodes, no virtualisation); counts, not page numbers (`1–40 of 4,463` — with variable heights, page numbers are a lie). Search: top 6 hits composed as modules, the rest as 28px index rows, 60 per fetch. 67 categories become one proportional rail (width ∝ count, top 8 labelled, `all 67` opens the palette); no client-side filtering of the catalog, ever.

Routes unchanged: `/`, `/c/:id`, `/p/:id` are the same bench with a different seed list; `/e/:id` is the full specimen (schema, curl, run log); `/mcp`, `/runs`, `/dashboard`, `/docs` keep their current tables. The composed bench adds no route.

**Motion.** `slot-open` 220ms FLIP grow + 120ms field fade; `slot-close` 160ms; `run-sweep` 900ms indeterminate hairline on the module floor; `result-drop` 140ms 4px settle; density switch crossfades 120ms (40 modules morphing width is the wrong animation); `memory-notch` 240ms once per session; `chunk-append` 160ms fade on new bands only. Easing `cubic-bezier(.2,.7,.25,1)`. Content never animates on first paint. `prefers-reduced-motion`: no transforms, no sweeps, no stagger — opacity ≤80ms, and the status row's text carries every state change.

**Failure modes.**
1. *Comparison* — four heights and no columns make "cheapest for X" scanning worse than a table; the honest fix is the `index`/`table` densities, i.e. the escape hatch is the admission.
2. *Compositional monotony* — the cheap end of the catalog is 36 strips in a row; it reads like a terminal, which is the point, but it is not variety.
3. *Locked bench* — this instance has credentials for 3 of 118 providers, so **205 of 4,463** endpoints are runnable and 95% of modules show `operator key`; the site can look broken. Mitigated by a real ready-count in the context line and a start-here band drawn only from runnable natives.
4. *Shape drift* — if the token is computed in two places it will disagree; derive it once, assert it against `inspect`.
5. *Screen readers* — cannot perceive that three modules share a shelf; rows carry no meaning, so nothing is lost, but the "bench" idea is invisible to them.
6. *390px* — bands collapse to one column, blocks and panels show `3/12 in` + `open` instead of a form (class is preserved, so scanning still works), first tool at y≈176, 44px targets, facet rail scroll-snaps.
7. *Pricing* — the number on the Run button is always `price_micros`, the exact debit; `metered`/`starting_at`/`quote` get a separate upstream chip. No countdowns, no fake scarcity.

**Verdict.** **Yes for finding and running, no for pricing.** A stranger types a need or hits `Enter` on the start-here stud at y=150 and has a metered result inline in under 10 seconds without leaving the page. But understanding *why* a `quote` endpoint charges nothing here takes a sentence of copy that no layout can carry — the design's honesty is in the chip beside the price, not in the composition.

---
Skipped: dark mode, `/runs` and `/dashboard` layouts, and the exact table-density column set. Risk: the whole direction depends on one additive `shape` field from the frozen API; without it the bench degrades to a single class and the thesis is decoration.
