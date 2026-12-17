# 02 — The Line: one input, everything is a verb

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

**Thesis.** Openoid is a single persistent command line at the top of the page; every settled keystroke re-queries the catalog and every result is a row you can inspect, price, run, pin or alias without leaving the line. The register can show you a tool; the Line makes the *hundredth* call to that tool cost one word and one key (`meta ↵`) with the charge already printed on the row — and it earns that speed only after you have run the tool once.

Not an overlay: no scrim, no centered 640px modal, no nav bar. The palette is the page. One accent, ink on cool paper-white, mono for every number; no parchment, no cards, no magazine furniture.

## References

- **Raycast** — inline calculation in the input, and `⌘K` opening an actions drawer *on the selected row* instead of a new screen. Steal: `page meta ×20` shows `$0.0200` in the footer before Enter; `⌘K` turns the highlighted tool into eight verbs in place.
- **Superhuman** — one-key verbs, a predicted-action line, and undo offered for every reversible act. Steal: the footer names the action Enter will take (`↵ prepare` vs `↵ run`), and pins/aliases get `⌘Z`; charged runs never pretend to be undoable.
- **Linear** — the command menu creates a record inline (title field, `↵`, done) without a route change; grouped results; `?` shortcut sheet. Steal: the parameter form expands *inside the result stack* and focus never leaves the page.
- **GitHub ⌘K** — the first row is always `Search for "<q>"`, an escape hatch from jump-to into full search, with the active scope printed above the list. Steal: the last row of every result set is `All 4,456 tools matching "…" →`, so the catalog is never more than one row away.
- **Spotlight** — preview without commit (`Space`), and a visible "show all" exit to the file manager. Steal: the right rail auto-previews the selection after 180ms; `⇧↵` opens the full record page. Our preview needs no keystroke, so Space stays a space.

## Primary screen — 1440×900

Margins 64. Composer 24px mono. Left pane 64–944, hairline at 960, rail 976–1376. Rows 48px, group headers 24px, price right-aligned at x=920. Counts are interpolated from `/public/v1/stats`; figures here are the brief's.

```
          ┌─────────────────────────────────────────────────────────────────────────────────────────┐
y=0       │ ○ Openoid  THE LINE     4,456 tools · 117 providers · $4.82                     ⌘/ keys │
y=44      ├─────────────────────────────────────────────────────────────────────────────────────────┤
          │ ❯  Search 4,456 tools, or type > for commands                 nothing runs until you do │
          │                                                                                         │
          │    [ all tools ]  [# web ×]  [$ free ×]                ↵ prepare  ⌘K actions  ⇧↵ open   │
y=152     ├──────────────────────────────────────────────────────────┬──────────────────────────────┤
y=164     │ START HERE                                               │ THE CATALOG                  │
y=188     │ ▸ Page metadata on example.com      $0.0010   1 field    │ 4,456 tools · 117 providers  │
y=244     │   Extract text from a PDF          from $0.0040          │ web            1,108 ███████ │
y=300     │   Free tools only                    free      267       │ search         1,105 ██████  │
y=356     │ RUN NOW — no key needed · 11                             │ scraping         702 █████   │
y=380     │ ▸ Page metadata      native · web    $0.0010  1 fld      │ text            ...          │
y=428     │   Readable text      native · web    $0.0020  1 fld      │ +55 categories →             │
y=476     │   Technology scan    native · web    $0.0020  1 fld      │ ───────────────────────────  │
          │                                                          │ RUNNABLE NOW            11   │
y=540     │   All 4,456 tools →  shelf · 67 categories · 117 prov.   │ free                   267   │
          │                                                          │ median fixed       $0.0014   │
          │                                                          │                              │
y=864     ├─────────────────────────────────────────────────────────────────────────────────────────┤
          │ ↑↓ select · ↵ prepare · ⌘↵ run · ⌘K actions · ⇧↵ record · esc clear                     │
```

**First real tool appears at y=380** on a first visit (the `RUN NOW` row; the three rows above it are recipes, not tools). Typed state: same frame with `page meta` in the line, `12 matches · 0.2s` at the right, teaching block replaced, first match at **y=188**. On the 2nd+ visit the first recent/pinned tool is at **y=188** and the teaching block moves below it. The result stack stops at y=840; the rail scrolls independently.

**Row anatomy.** `▸` selection (2px accent bar, not a background fill) · status glyph: filled dot = runnable now, ring = needs a provider key, slash = no connector, each with visually hidden status text (shape + word, never color alone) · name · `provider · category` · right: exact price and, for the selected row only, `1 field` / `quote` / `$0.0040/unit`. No descriptions unless selected.

**Rail, selected.** Name, provider, one-sentence description, big price, `required url : uri`, request shape (`POST /v1/run · native`), last run (`2h ago · ok · 347ms · $0.0010`), then key hints: `↵ prepare · ⌘↵ run · ⌘K actions · ⇧↵ record`. The rail is a read-only mirror of the selection; it never holds a second cursor. Refund policy appears once, in the prepare strip, never as a badge.

## Interaction

**Pointer.** Hover moves the same selection the keyboard moves (one state, no split focus). Click a row = `↓` then `↵`. Click a scope chip removes it. Click a group header collapses it. The rail updates from cached row data instantly; the schema fetch is on a 180ms dwell. No drag, no context menu, no double-click. Touch: first tap selects and opens the rail sheet, the sheet's 48px Run button is the only commit.

**Keyboard.** `/` focuses the line from anywhere; `⌘K` opens actions on the selected row (on record pages, where nothing is selected, it focuses the line) · `↑↓`/`⌃N⌃P` select · `PgUp/PgDn` by 8 · `↵` primary · `⌘↵` run · `⇧↵` record page · `Tab`/`⇧Tab` cycle scopes while the line is focused, then move fields inside the prepare strip (never trapped) · `⌫` on an empty input pops a scope · `esc` clears query, then scopes, then blurs; inside the prepare strip it closes the strip and returns focus to the line · `⌘Z` undoes pin/alias only · `⌘/` keys. `Enter` advances a single-line field; textareas keep Enter; `⌘↵` is the only commit. IME composition is never intercepted. Scope sigils only parse at token start: `@provider`, `#category`, `$free|$<=0.01`, `:runnable|:key|:any`, `×N` (fixed prices only), and `>` for command mode (`run inspect pin alias budget key mcp browse runs dashboard docs`). `\#` escapes a literal.

**No parser, no model.** Plain words are search; verbs, scopes and `×N` are literal tokens. The three recipes are canned commands, not generated suggestions — nothing is inferred from prose, so nothing is silently guessed wrong.

**The primary action is earned.** `↵` runs immediately only when all five hold: the record has landed, zero required fields, fixed/free price, under your ceiling (default $0.05, `> budget`), and you have run it before. Otherwise `↵` opens the prepare strip in place. First contact is always a form; the 100th contact is a keystroke. This is the core safety/speed trade and the reason the model survives.

**Prepare strip** (expands under the row, 160ms): required fields only, schema defaults prefilled, `url` placeholder from `format`, a `+ 4 optional` row for the rest, and a cost line: `run $0.0010 · balance $4.82 → $4.8190 · failures refunded in full`. One `Idempotency-Key` per prepare, reused on retry. Over-ceiling, metered or quote prices always require `⌘↵`, with `estimate at 1 unit — final price comes from the provider`.

**Prices.** Every row prints an exact price and its type — `free`, `$0.0010`, `from $0.0040`, `$0.0040/unit`, `quote` — right-aligned where the eye lands before Enter. The rail and prepare strip show the balance after the call (`$4.82 → $4.8190`) and the refund sentence once. `×N` computes only fixed prices; metered and quote say `estimate at 1 unit` and never show a multiplied total. Ordering is server relevance then price, with `> sort price` available but not default, so cheap never pretends to be good. A user-set ceiling is the only interruption; there is no countdown, strike-through, "popular" badge or invented scarcity anywhere.

**Visits.** 1st: three real recipes with real prices, the eleven native tools, and `All 4,456 tools →`; caret already in the line; no tour, no modal. 2nd: recents (5, with outcome, price, age) above the recipes; `↑` recalls the last command. 10th: pins and aliases exist, recipes collapse after three successful runs, and after the third run of one tool the footer offers `pin or alias "meta"?` once. 100th: six rows — three pins, a "yesterday" group, browse — and most sessions are `↑ ↵` or `meta ↵`; the shell paints from cache in one frame, no spinner.

**Routes.** `/` console (`?q=` deep link, `?view=shelf` long table) · `/e/:id` record with the line pinned on top · `/p/:id` renders the console scoped `@id` · `/c/:id` scoped `#id` · `/mcp`, `/runs`, `/dashboard`, `/docs` unchanged, reachable as `>` commands and from the record footer. The shelf is the register's surviving job: 30 server-paged rows with a price column and sort within the loaded page, for comparing forty results — deliberately second-class, never the landing page. Browsing is not deleted; it is the idle map, the last row of every result set, and `?view=shelf`.

## Scale — 4,456 endpoints

- **One search, one request.** `q` goes to `GET /public/v1/endpoints?q=…&limit=40` after a 120ms debounce, with `AbortController`; stale responses are dropped by sequence number. One schema request per settled selection, none while arrowing. Render at most 40 rows: no client-side copy of the catalog, no virtualization, no 4,456-item array anywhere.
- **Facets are local and tiny.** 117 providers + 67 categories + ~24 commands are fetched once and cached 120s (the providers payload is the 153KB outlier). `@`, `#`, `>` resolve against those in <1ms; `$`, `:`, `×N` filter the loaded page only and the footer says `within 40 loaded`.
- **Paging is explicit.** `↓` past the last row lands on `Show 40 more`, which appends to 200; past 200 the only continuation is a scope chip or the shelf. Total is always printed (`12 of 4,456`), so the ceiling is honest rather than an infinite scroll that quietly stops.
- **Ranking is server-side.** The measured discover pass (55ms empty, 237ms with `q` at 4.4k) already ranks relevance then price. The client only boosts pinned/aliased ids *within* the returned page; it never claims a global re-rank. A `> sort price` command sorts the loaded 40 and labels itself.
- **Runnable set** is derived from `/public/v1/providers` (`configured`, `connector`) plus provider-filtered endpoint calls for the native providers (≤50 ids are embedded in that payload), cached 10 min. The "11" in the empty state is computed, not hardcoded. Every count and the median interpolate from `/public/v1/stats` and the loaded page; the brief's 4,456/117 is not typed into the markup (live reports 4,463/118).
- **DOM budget**: ≤40 rows + ≤9 headers + 1 rail + 1 form, under 300 nodes. Holding `↓` costs no network; only the settled selection fetches `/public/v1/endpoints/:id` (4KB, ~1ms). Last 20 queries sit in an in-memory LRU so `esc`/back is instant.
- Vanilla ES modules, no build, no dependency. New `console.mjs` + `console.css`; the card renderer and its pager are deleted, not restyled.

## Motion

| name | duration / easing | what moves | reduced motion |
|---|---|---|---|
| `result-swap` | 80ms linear | list body opacity; old rows dim to 55% while fetching | instant swap |
| `row-expand` | 160ms cubic-bezier(.2,.8,.2,1) | prepare strip height + 80ms fade | no height animation; strip appears |
| `rail-swap` | 90ms ease-out | rail opacity only, never width | instant |
| `run-sweep` | 1.2s linear loop | 2px indeterminate line on the running row | static `running…` + `aria-busy` |
| `receipt-in` | 140ms ease-out | result block 4px rise + fade | instant |
| `actions-in` | 120ms ease-out | `⌘K` drawer crossfade within the pane | instant |

Nothing animates on cold load or on focus. No shake on error; an error is a 2px rule and a sentence. `prefers-reduced-motion: reduce` zeroes durations and removes the sweep loop (one media query, not a JS branch).

## Failure modes

1. **Vocabulary dependence.** The server matches literal tokens in name/description/tags; a need phrased differently returns nothing. The empty state's recipes and the `#` map are the crutch, but a user who types "pull a company's revenue" and gets zero rows has no fallback except the shelf — which the Line deliberately demotes.
2. **The catalog is mostly dead.** Most of the catalog cannot run here: the last audit found 2,226 endpoints behind an unset key and 1,117 with no connector at all; only the native set works out of the box. A command-first UI makes execution the promise, so every dead row is a broken promise in a way the printed register never was. Mitigation: status glyph on every row, `inspect`/`copy curl` as first-class outcomes, and `RUN NOW` first — but this is the direction's real embarrassment, not a solved problem.
3. **Enter spends money.** Earned-run rules mean a repeat user can charge a call with one key. The price is on the row and the ceiling is enforced, but a mis-aimed `↓` still bills; recovery is the refund-on-failure path, not undo. If the product ever needs approval for every call, the whole interaction model dies.
4. **Screen readers.** A combobox that swaps 40 options per keystroke is noisy, and an inline form cannot legally live inside `role=listbox`. Plan: `aria-activedescendant` + one polite line after a 400ms settle (`12 tools, cheapest $0.0010`); expanding a row closes the listbox, renders the strip as a labelled `role=group`, and moves focus into the first field; `esc` returns focus to the input. Arrow-move announcements are per-row and short. This is legible, but it is not as smooth as the mouse; claiming otherwise would be false.
5. **Scope grammar is punctuation.** `#` breaks a search for "c#", `$` is a currency in some queries, and chips are invisible to screen readers. Escape and token-start rules help; discovery still depends on `⌘/`. Typing `>` by accident must never feel like an error.
6. **Aggregate prices lie easily.** Median over 40 loaded rows is not the catalog median, and `×N` is only meaningful for fixed prices. The footer must say `of 40 loaded`, and metered/quote rows must never be multiplied. A single omitted label turns a helpful line into a pricing dark pattern.

**390px.** The line becomes a sticky 52px command sheet at the top; the rail is gone until a tap opens it as a full-height sheet; rows are two lines (name / provider · price) at 64px; the teaching block keeps two recipes, not three; the footer hint collapses to `↵ prepare · ⌘K actions` plus a 44px Actions button. All `⌘` chords have on-screen equivalents, but one-key speed, hover preview and the side-by-side rail are desktop-only: on a phone this is a good search app, not the Line. At 390 the sheet must also reserve the keyboard inset (`dvh`), or the last two rows sit under the virtual keyboard.

## Verdict

**Yes — a stranger finds a tool in under 10 seconds**, because the caret is already in the line, the count is visible, the first three rows are real examples with real prices, the runnable set follows immediately, and typing shows the first match at y=188 within ~250ms. **No — a stranger does not run the tool they named**, unless it is one of the credential-free native tools; the rest need a provider key and the Line says so on the row. That is a catalog/credential problem the UI can expose but cannot fix, and pretending a palette solves it would be the dishonest version of this design.
