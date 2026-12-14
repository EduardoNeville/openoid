# 19 — Command palettes and faceted search: fetched reference notes

Fetched 2026-12-14. Live catalog at `127.0.0.1:8890`: **4,501 endpoints · 152 providers · 74 categories · 165 distinct tags · 4,367 rows tagged (9,886 tag assignments) · 40 free**. Sizes are Bundlephobia min+gzip of the package entry unless marked raw/unpacked; Bundlephobia excludes React peer deps. Local numbers are measured on this host; unverified items are marked.

## Headline

- **A zero-dependency palette is the right build.** Native `<dialog>.showModal()` supplies the modal contract (background inert, Esc, focus containment, `::backdrop`) at **0 B**; Popover is **Baseline 2025** but is *always non-modal* and confers no widget role.
- **Every JS palette library is either React-only (cmdk 1.1.1, kbar 1.1.0), a Lit bundle (Ninja Keys), a build-time indexer (Pagefind), or a server/SaaS search stack** (Typesense, Meilisearch, Algolia). None can be dropped into a no-build, no-dependency app from a CDN-free context.
- **The index payload is the real cost, not the UI.** A compact index carrying `[id, name, provider, category, tags]` for 4,501 rows is **516,364 B raw / 69,307 B gzip**; interning providers/categories/tags and stripping the `provider--` id prefix still costs **331,852 B / 63,785 B gzip**. Descriptions alone gzip to **496,540 B** — they cannot be in the index.
- **Category grouping needs a cap.** 74 categories are extremely skewed: `scrapers` = 1,023 endpoints (22.7 %), 9 categories have ≥100 rows, **32 of 74 have ≤10 rows**, 25 have ≤5. Query `insta` matches 170 rows in 3 categories; `scrape` matches 2,688 rows in 48 categories.
- **The measured 2.8 ms local filter means no debounce.** `docs/design/13-feasibility-bench.md`: filtering 4,456 rows on id/provider/category for `insta` = **2.80 ms**, 891 hits. Debounce only the screen-reader count announcement, not the results.

## 1. Reference implementations

| Implementation (latest, published) | Form / cost | Zero-build, CDN-free? | Runtime needs | Grouping / facets | Keyboard & a11y (fetched) |
|---|---|---|---|---|---|
| **cmdk** 1.1.1 (2025-03-14) | 49,589 B raw / **16,724 B gz**, 4 deps; peers `react`/`react-dom` `^18 \|\| ^19` | No — React + JSX transform/bundler | React, Radix Dialog | `<Command.Group heading>`; groups stay mounted, hidden with `hidden` attr; `keywords` aliases; `shouldFilter={false}` for manual filtering; `forceMount` | Input `role="combobox"`, `aria-expanded=true` (always set), `aria-controls`, `aria-activedescendant`; list `role="listbox" tabIndex={-1}`, items `role="option"` `aria-selected`; group `role="group"` labelled by `aria-hidden` heading. Arrows/Home/End/Enter, optional `loop`; `⌘↑` first item, `⌥↑` previous group; nested Esc/Backspace; IME guard (`isComposing \|\| keyCode 229`). Radix Dialog; README: "Labeling, aria attributes, and DOM ordering tested with Voice Over and Chrome DevTools." No built-in hotkey — README wires `metaKey/ctrlKey + k` itself. |
| **kbar** 1.1.0 (2026-12-08) | **617,842 B unpacked** / 118 files, 5 deps (`fuse.js`, `@tanstack/react-virtual`, Radix portal, `tiny-invariant`, `fast-equals`); peers React 17/18/19; gzip **n/a** (Bundlephobia build failed 2026-12-14) | No — React + bundler | React, Fuse.js, virtualizer | `useMatches` returns flattened `["Section name", Action, Action, ...]`; `NO_GROUP`; virtualized `KBarResults` | Default `toggleShortcut` = `"$mod+k"` (`InternalEvents.js`); per-action `shortcut`; input `role="combobox"` + `aria-activedescendant`; results `role="listbox"`, rows `role="option"` `aria-selected`; arrows and `Ctrl+N`/`Ctrl+P`; search throttled **100 ms** (`useThrottledValue` default). |
| **Ninja Keys** 1.2.2 (2022-07-01) | 48,658 B / **15,893 B gz**, 3 deps (`lit` 2.2.6, `hotkeys-js` 3.8.7, `@material/mwc-icon` 0.25.3) | No without bundling — dist imports bare `lit`, `lit/decorators.js`, `lit/directives/*` | Lit custom element + Shadow DOM + hotkeys-js | `section` field; `Map` grouped into `.group-header`; filter is `new RegExp(search, 'gi')` on `title`/`keywords` — **not fuzzy** | Default `openHotkey="cmd+k,ctrl+k"`; `navigationUpHotkey="up,shift+tab"`, down `"down,tab"`, close `"esc"`. Source grep: **0** `aria-*`/`role=` attributes. Last release 2022 — stale. |
| **Pagefind** 1.6.0 (2026-11-01) | npm wrapper 37,695 B unpacked, 0 deps; platform builder binary **13,527,976 B** (linux-x64, installed & measured). Browser payload = WASM + index fragments, site-dependent (**unmeasured**: builder died with `Illegal instruction` on this host) | No — requires indexing built HTML with `pagefind --site` | Static `/pagefind/` output + WASM; JS API or Web Components | Sub-results (anchor-based per page; `max-sub-results` default 3); filter pane; no category facet-count API found | `<pagefind-modal>`: "Opens over the page content and traps focus until closed. Users can close it by pressing Escape, clicking the backdrop, or using the close button". `<pagefind-searchbox>`: "keyboard navigation", `debounce` **150 ms**, `shortcut="mod+k"`, contextual `<pagefind-keyboard-hints>`, IntersectionObserver lazy-loads rows. |
| **Orama** 3.1.18 (2025-12-19) | 77,047 B / **24,416 B gz**, 0 deps, Apache-2.0 | Yes — single ESM can be vendored; no build step needed | In-browser `create` + `insertMultiple`, or imported prebuilt index | `facets` at search time; `groupBy: { properties, maxResult, reduce }`; typo/BM25 docs | Headless — no UI, keyboard or ARIA. |
| **FlexSearch** 0.8.212 (2025-09-06) | 49,808 B / **16,839 B gz**; `dist/flexsearch.bundle.module.min.mjs` = 51,355 B raw / 18,003 B gz over wire; 0 deps, Apache-2.0 | Yes — single ESM vendorable | Document index in browser/worker; persistent IndexedDB export | Multi-field, **tag search**, resolver, highlighting; **no facet-count/grouped-section API** in fetched docs | Headless — no UI, keyboard or ARIA. |
| **Typesense** JS client 3.3.0 (2026-11-25) | 146,635 B / **38,075 B gz**, 3 deps (`axios`, `tslib`, `loglevel`); InstantSearch adapter 2,334,653 B unpacked | No — server + npm client | Typesense server (self-host or Cloud), indexed collection, API key, network | `facet_by`; `group_by` requires faceted field; `group_limit` default **3**; `facet_query`; `per_page` default 10, max 250; `typo_tokens_threshold` default 1; federated multi-search | No palette; UI comes from InstantSearch adapter. |
| **Meilisearch** JS client 0.64.0 (2026-12-10) | 32,999 B / **8,746 B gz**, 0 deps; `@meilisearch/instant-meilisearch` 491,927 B unpacked | No — server + npm client | Meilisearch server; docs: self-host MIT or Cloud from **$20/month**; index sync | `facets` → `facetDistribution` + `facetStats`; `maxValuesPerFacet`; federated search queries multiple indexes in one request | No palette; InstantSearch adapter owns UI. |
| **Algolia** `algoliasearch` 5.67.0 (2026-12-11) | 174,849 B / **22,640 B gz**, 14 deps; `@algolia/autocomplete-js` 1.19.14 (2026-12-08): 108,627 B / **23,803 B gz**, 5 deps (`htm`, `preact`, core, shared, preset); `autocomplete-core`: 50,274 B / 10,221 B gz | No — hosted index + npm clients + network | Algolia index, API keys, network per query | `facets` with per-attribute counts; `facetsCount` flag for approximate counts; `maxValuesPerFacet` default **100**; InstantSearch `hierarchicalMenu` widget | Autocomplete has Navigator/keyboard support; no ARIA/wcag claims in fetched docs (accessibility URL 404). |
| **Native `<dialog>` + Popover** | **0 B** | Yes — HTML/CSS/JS only | Browser only | None — you markup `role="group"` sections | `<dialog>.showModal()`: modal makes rest **inert**, Esc closes by default (`cancel` event), `::backdrop`, autofocus element, focus returns to invoker (APG Dialog). MDN: "The `tabindex` attribute must not be used on the `dialog` element." Popover API: Baseline 2025 ("Since January 2025"), always non-modal, light-dismiss, `popovertarget` wires expanded state, but "popover itself does not confer a widget role"; does not trap focus. Host probe: dialog ✅ popover ✅. |

## 2. Palette anatomy: what the good ones actually do

| Part | Fetched evidence | Implication for Openoid |
|---|---|---|
| **Trigger / open** | cmdk: no built-in key; README registers `keydown` for `e.key === 'k' && (e.metaKey \|\| e.ctrlKey)` with `preventDefault`. kbar: `$mod+k`. Ninja: `cmd+k,ctrl+k`. Pagefind searchbox: `mod+k`. GitHub: `Ctrl/Command+K` (and `Ctrl/Command+Alt+K` in Markdown), command mode `Ctrl/Command+Shift+K`; Esc or same key closes. Linear: `/` opens Search; `Cmd/Ctrl+F` searches current view. Notion: `Cmd/Ctrl+P`, or `Cmd/Ctrl+K` when cursor is not in a block. Vercel: `⌘K`/`Ctrl+K` in deployments; `Cmd+Shift+K` when site owns `⌘K`. | One global `⌘K`/`Ctrl+K` toggle plus a visible masthead button covers the universals; Pagefind's "mod+k" pattern is the closest analogue. |
| **Debounce** | Pagefind searchbox: `debounce` default **150 ms**. kbar: `useThrottledValue` default **100 ms**. cmdk: synchronous filter/sort on render. Our bench: **2.80 ms** over 4,456 rows. | No filter debounce. No spinner. No network per keystroke. |
| **Grouping** | cmdk `Command.Group heading`; groups stay in DOM with `hidden` attr when emptied. kbar `useMatches` flattens `["Section name", Action, ...]`, supports `NO_GROUP`. Ninja maps `section` to `.group-header`. GitHub suggests by current path/context. Stripe renders groups with per-group "View all". Pagefind sub-results nest anchors under a page result. | Section = category id; header = category name + mono count; last row of each group = "Show all N in X". |
| **Fuzzy ranking** | cmdk command-score: continue match **1**, space word-jump **0.9**, non-space word-jump **0.8**, character jump **0.17**, transposition **0.1**, skipped-char penalty **0.999**, case mismatch **0.9999**, distance-from-start **0.9**; automatic sort, `keywords` aliases. kbar Fuse: threshold **0.2**, weights name **0.5**, keywords **0.3**, subtitle **0.2**, `ignoreLocation: true`, `ignoreDiacritics: true`, all words must match; ties by `priority`. Linear: "most relevant order, showing unstarted and in progress issues first, then backlog, completed, canceled, and archived". Notion Best Matches: recently edited higher, titles over body; filter "Title only". Raycast: frecency + Favorites; fuzzy `msg` → Messages. Stripe: "most relevant information based on your search query". | Reuse `core.discover`'s explicit weights (`name` substring 6, `id` 2; token: name 3, tags 2, category 2) and tie-break `price ASC, id ASC`; add provider-name matches. No Fuse/command-score dependency. |
| **Recent / pinned** | Linear: "recent searches as well as a list of recent issues" on open. Notion: "recently viewed pages listed below". Raycast: "Add/Remove from Favorites"; "Reset Ranking: Clear the frecency data"; "Recently used files also appear in the empty-search view". GitHub: suggestions from context + "resources you've used recently". | Empty query: `Recent` (last 5 opened endpoints, `localStorage`) then all categories sorted by count. Do not build pinning/aliases in v1. |
| **Empty state** | cmdk `<Command.Empty>` renders only when `filtered.count === 0`, `role="presentation"`. cmdk groups hide with `hidden` instead of unmounting. Our current empty block (`public/app.js:530`): "Nothing matches “q”. Try a shorter query, or clear the filters and browse the full index." | One non-option empty block (`role="presentation"`); status region says "No results". |
| **Scoped prefixes / nested** | Linear command menu: `i ` issues, `p ` projects, `u ` users, `t ` team, `l ` labels, `f ` favorites, `d ` documents. GitHub: `#` issues/PRs, `!` projects, `@` users/repos, `/` files; Tab adds repo to scope, Backspace removes; command mode toggles. cmdk nested items: "Escape goes to previous page" and Backspace when search is empty. Stripe filters: `amount:`, `brand:`, `country:`, `created:`. | v1 skips nested pages and operator DSL; show-all navigates to `/c/<category>?q=<query>` (verified `viewBrowse` sends both `q` and `category`). |

## 3. Named patterns from shipping products

| Pattern | Found in (quoted) | Use in Openoid palette |
|---|---|---|
| **Root Search + frecency** | Raycast: Root Search is list below Search Bar; "Favorites so they appear at the top ... without typing"; `Reset Ranking` clears frecency | v2 only; v1 uses recency only |
| **Scoped prefix tokens** | Linear: `i `, `p `, `u `, `t `, `l `, `f `, `d ` + space; GitHub `# ! @ /` | Skip v1; category groups already scope results |
| **Context scope chip** | GitHub: scope shown top-left; Tab adds highlighted repo, Backspace deletes, Ctrl+Backspace/Command+Delete clears | Skip; Openoid is a flat public catalog |
| **Search vs command mode** | GitHub: `Ctrl/Command+Shift+K` toggles command mode; default palette deactivated, enabled via feature preview | Skip; palette is lookup/navigation only |
| **Contextual command menu** | Vercel: `⌘K`/`Ctrl+K` on any deployment with the Toolbar; `Cmd+Shift+K` when the site already owns `⌘K`; navigates to pages relevant to the project | Skip; Openoid has no per-deployment context |
| **Grouped sections with headers** | cmdk Group; kbar `useMatches`; Ninja `.group-header`; Stripe "groups of search results" | Required: each category is a `role="group"` |
| **Show-all row in a group** | Stripe: top results immediately; `View all results` or Enter; per-group "View all" opens expanded table with headings | "Show all N in {Category}" row at end of group when N > 3 |
| **Pinned recent shelf** | Notion recently viewed below search; Linear recent searches/issues; GitHub recently used | Recent group on empty query |
| **Nested sub-results** | Pagefind sub-results (anchors under page; `show-sub-results`, max 3) | Not needed; endpoints have no sub-documents |
| **Nested page with Esc-back** | cmdk README nested-items example: Escape/Backspace pops page before closing dialog | Skip; show-all route-navigates |
| **Facet counts** | Algolia `facets` counts (`facetsCount` complete/approximate); Meilisearch `facetDistribution`; Typesense `facet_by`; Orama `facets` | Group headers show counts from the same filter pass; no separate facet panel |
| **Filter operators** | Stripe `amount:`, `brand:`, `country:`, `created:`, `date:`, `email:`; Linear `@` mention creates filter | Skip v1; tags are already indexed |
| **Keyboard hint footer** | Pagefind `<pagefind-keyboard-hints>` contextual shortcuts; Pagefind modal auto-structure header/body/footer | Footer shows `↑↓ move · ↵ open · esc close` in 12 px mono |
| **Empty state** | cmdk `Command.Empty`; Openoid's own `.empty` copy | One block, no fake option rows |

## 4. Accessibility checklist (what is usually missed)

**Required structure for our palette**

| Requirement | Concrete implementation | Source |
|---|---|---|
| Modal container + focus trap | `<dialog aria-label="Search the catalog">`; open with `.showModal()`; rest of page becomes inert; Tab/Shift+Tab cycle inside (APG: "Tab and Shift + Tab do not move focus outside the dialog"); focus returns to invoker on close; `autofocus` on input | MDN `<dialog>`; APG Dialog |
| Do NOT put `tabindex` on `<dialog>` | MDN: "The `tabindex` attribute must not be used on the `dialog` element." | MDN `<dialog>` |
| Dialog role/name | Native dialog gives `role="dialog"`; APG modal needs `aria-modal="true"` or modal semantics, and `aria-label`/`aria-labelledby` | APG Dialog |
| Combobox input | `role="combobox"`, `aria-expanded="true"` while open, `aria-controls="listbox-id"`, `aria-autocomplete="list"`, `aria-activedescendant="option-id"`, accessible label. `aria-haspopup` optional when popup is listbox | MDN combobox role; APG Combobox |
| Listbox & groups | `<ul role="listbox">`; each category `<div role="group" id="g" aria-labelledby="h">` heading `<div id="h">`; options `role="option" id="o" aria-selected="true"` (only active) | cmdk source uses `role=group` + `aria-labelledby`; APG Listbox grouped-options example |
| Option content | Every option needs an accessible name; **"All descendants are presentational"** — do not nest links/buttons in an option; the "Show all" row is itself an option | MDN option role |
| Focus model | Keep DOM focus on the input; use **`aria-activedescendant`**, not roving tabindex. `tabindex="-1"` on list/options keeps them out of Tab order. Roving tabindex is for a standalone composite without a text input | APG Keyboard Interface; MDN `aria-activedescendant`; APG Combobox ("Decide popup descendants are excluded from the page Tab sequence") |
| `aria-activedescendant` scope | Only on composite/combobox/textbox; **dialogs do not support it**. With combobox+listbox, put it on the input, keep listbox owned/controlled; scroll active option into view (`scrollIntoView({block:'nearest'})`) | MDN `aria-activedescendant` |
| Keyboard map | Input: `↓` next option, `↑` previous, `Home`/`End` first/last (APG "strongly recommended" for >5 options), `Enter` accepts, `Esc` closes dialog; printable keys edit text. End of list: APG allows "does nothing" or return to combobox; cmdk optional `loop` | APG Combobox/Listbox; cmdk source |
| Escape | Native modal dialog closes on Esc by default (`cancel` event); Pagefind modal and GitHub palette also Esc-close; if a nested page exists, first Esc pops the page (cmdk), second closes | MDN `<dialog>`; Pagefind docs; GitHub docs |
| Result count announcement | `<div role="status" aria-live="polite"></div>` present in initial HTML, empty until first update; update to "17 results in 3 categories" / "No results"; implicit `aria-atomic="true"` | MDN status role / Live regions |
| Empty state | Non-option message block (`role="presentation"` like cmdk `Command.Empty`), not a selectable row | cmdk README/source |

**Do not**

- Do not capture printable keys or interfere with browser text editing / IME: APG says "Ensure JavaScript does not interfere with browser-provided text editing functions"; cmdk skips when `isComposing || keyCode === 229`.
- Do not use `tabindex` values > 0: APG "strongly advised NOT"; do not add `tabindex` to the `<dialog>`.
- Do not move DOM focus into options while the input is a combobox (MDN: "focus may remain on the combobox" and "DOM focus remains on the combobox" with activedescendant); do not use roving tabindex here.
- Do not mark a popover as a dialog substitute: MDN says popovers are always non-modal, don't trap focus, and "popover itself does not confer a widget role". Use `<dialog>.showModal()`.
- Do not use `role="menu"`/`menuitem` for this list: APG's combobox popup is listbox/grid/tree/dialog; listbox has `aria-selected` and multi-line option content, menu semantics do not.
- Do not put `aria-live` on the listbox or announce every option move from two regions; the live region speaks **plain text** and links/semantics may be dropped; keep it to a short count sentence. Never move focus to the status when it updates.
- Do not use `aria-live="assertive"`: MDN reserves it for time-sensitive critical alerts and says it interrupts current announcements.
- Do not let options contain interactive descendants (links/buttons); and do not catch `ArrowLeft/Right` while typing — they are text-editing keys.
- Do not let the empty state be announced as "0 options" by relying on the listbox alone; the status region must say it in words.

## 5. Zero-dependency build: exactly what it needs

**DOM skeleton (one dialog, one input, one listbox, one status)**

```html
<dialog id="cmdk" aria-label="Search the catalog">
  <div class="cmdk-field">
    <input id="cmdk-input" role="combobox" aria-expanded="true" aria-controls="cmdk-list"
           aria-autocomplete="list" aria-activedescendant="" aria-label="Search endpoints, providers and tags"
           autocomplete="off" spellcheck="false" enterkeyhint="go">
  </div>
  <ul id="cmdk-list" role="listbox" aria-label="Results" tabindex="-1">
    <li role="presentation">
      <div id="cmdk-h-0" class="cmdk-group-head">Scrapers <span class="mono">12</span></div>
      <ul role="group" aria-labelledby="cmdk-h-0">
        <li role="option" id="cmdk-o-0" aria-selected="true">…</li>
      </ul>
    </li>
  </ul>
  <div class="cmdk-empty" role="presentation" hidden>Nothing matches. Try a shorter word.</div>
  <div class="cmdk-foot">↑↓ move · ↵ open · esc close</div>
  <div class="sr-only" role="status" aria-live="polite"></div>
</dialog>
```

**Prebuilt index — measured payloads (live catalog, 4,501 rows, Node zlib gzip)**

| Payload | Raw | Gzip | Note |
|---|---|---|---|
| `[id, name, provider_name, category_id, tags_joined]` per row | 516,364 B | 69,307 B | baseline |
| same, providers/categories/tags interned, `provider--` stripped from id | 331,852 B | **63,785 B** | recommended shape |
| same without tags | 296,970 B | 59,873 B | breaks tag search; not worth 3.9 KB |
| names only + provider/category indices | 159,180 B | 33,574 B | insufficient (no navigation without id) |
| descriptions only | — | **496,540 B** | never ship; 7× the whole index |
| ids only / names only / tags only (gzip) | — | 28,906 / 28,518 / 5,431 B | ids are the largest field after names |

- **`limit` is capped at 200** (`src/core.mjs:174`; asking for `limit=5000` returns 200 rows), so fetching 4,501 endpoints through `/public/v1/endpoints` costs 23 round trips *and* pulls descriptions — unusable as a palette index. Generate one static `palette-index.json` at ingest/seed time (dictionary-encoded; regenerate with the catalog) and fetch it lazily on first palette open; keep the initial 22 KB gzip page untouched. First-open transfer ~63.8 KB gzip.
- **Scoring (no library):** lowercase + normalize punctuation; mirror `core.discover`: substring `name` +6, `id` +2; word-bounded tokens: `name` +3, `tags` +2, `category` +2; add `provider` +3/+2. Ties: `price_micros ASC`, then `id ASC` (same as server). Only score rows with hits.
- **Grouping:** bucket hits by category; within group sort score desc / price asc / id; order groups by best hit score, then count desc; render top **3** per group. Measured live queries: `insta` 170 hits in 3 categories (instagram 168; two single-hit groups); `crypto` 297 in 5; `email` 96 in 8; `tiktok` 300 in 6; `scrape` 2,688 in 48. Show all 74 groups on empty query sorted by count; show only hit groups while typing.
- **Where a library earns its bytes:** nowhere for this palette. Orama (24.4 KB gz) buys typo tolerance/BM25/facets + `groupBy` + index export — only if catalog matching grows beyond the server's weighted token model. FlexSearch (16.8 KB gz) buys persistent/worker indexes for large corpora; 4,501 rows at 2.8 ms is not that. Pagefind needs a build step + HTML pages + WASM and cannot index our JSON-only API rows without extra work. Typesense/Meilisearch/Algolia buy hosted typo-tolerant faceting at the price of a server/key/network per keystroke. cmdk/kbar would earn bytes only inside an existing React app (we have none).
- **Implementation estimate:** ~120–160 lines vanilla JS (open/close, filter+group, render list, aria-activedescendant, keydown, recents) + ~80 lines CSS using the existing tokens (`--page`, `--raised`, `--line`, `--accent`, `--t1..t3`, `--mono`); 0 B of new library.

## 6. Concrete recommendation

1. **Ship a `<dialog id="cmdk">` opened by `dialog.showModal()`, toggled by global `Cmd/Ctrl+K`** (ignore when `e.isComposing`), plus a masthead "Search" button (`aria-haspopup="dialog"`). Do not hijack `/` (Linear's trigger) in v1; the page already has a search form. Esc, close button and backdrop click close; native focus return to invoker; no `tabindex` on `<dialog>`.
2. **Visuals follow the ledger:** width `min(640px, 92vw)`, `margin: 12vh auto auto`, `#fff` on `#f8f9fa`, `1px solid var(--ink)` rule, square-ish `--r1`, six-step type scale only (16 px input, 12 px group header/hints, 13 px rows; counts in mono), ultramarine `#1e3f9e` selected row with white text. No animation beyond the technique-20 opacity/translate `@starting-style`; respect `prefers-reduced-motion`.
3. **Prebuild the index, fetch it on first open** (`palette-index.json`, dictionary-encoded, 331,852 B raw / 63,785 B gzip). Cache the promise and rows in memory. Never include descriptions. If the 60 KB gzip budget is interpreted as including first-open payload, this is the one line that must be negotiated: trimming tags saves only 3.9 KB; ids/names are irreducible without changing the route.
4. **Filter synchronously on `input`; render groups by category with max 3 rows; add a "Show all N in {Category}" option when N > 3** that navigates to `/c/{category}?q={query}` and closes. Empty query: `Recent` (last 5 from `localStorage`) + all 74 categories sorted by count. Include `Recent` only if non-empty; no pinned items, aliases, operator DSL or nested pages in v1.
5. **Keyboard:** `ArrowDown`/`ArrowUp` move active option (clamp at ends), `Home`/`End`, `Enter` activates, `Esc` closes natively, `Tab` moves to footer/close button; `aria-activedescendant` on the input; `aria-selected` on the active option; scroll active row into view with `block: 'nearest'`. Mouse hover/click mirrors selection.
6. **Screen reader:** status region starts empty in initial HTML and updates after render ("N results in M categories" / "No results"); collapse rapid updates with a ~250 ms timer on the status text only (results stay immediate at 2.8 ms). Do not put `aria-live` on the listbox; do not make status focusable.
7. **Acceptance checks (small):** index has 4,501 rows and every id resolves via `/public/v1/endpoints/:id`; `⌘K` opens/closes; empty query shows 74 categories; query `insta` shows `instagram` group with count 168 and "Show all 168 in Instagram" → `/c/instagram?q=insta`; `aria-activedescendant` always names a rendered option; status text updates once per settled query.
8. **Explicitly skipped:** cmdk/kbar/Orama/FlexSearch/Pagefind/Typesense/Meilisearch/Algolia, pinned/favorite management, fuzzy edit-distance matching, separate facet sidebar, nested command pages, server-side palette endpoint (static prebuilt file is smaller and faster).

## Sources

- Local: `data/catalog.json`, live `http://127.0.0.1:8890/public/v1/{stats,categories,providers,endpoints}`, `src/core.mjs:135-174`, `public/app.js:396-445,515-545`, `public/style.css:1-45`, `docs/design/13-feasibility-bench.md`, `tools/bench-ui.html`.
- npm registry metadata for `cmdk@1.1.1`, `kbar@1.1.0`, `ninja-keys@1.2.2`, `pagefind@1.6.0`, `@orama/orama@3.1.18`, `flexsearch@0.8.212`, `typesense@3.3.0`, `meilisearch@0.64.0`, `algoliasearch@5.67.0`, `@algolia/autocomplete-js@1.19.14`; Bundlephobia `/api/size` 2026-12-14 (kbar unavailable).
- Source/doc pages: `raw.githubusercontent.com/pacocoursey/cmdk/main/{README.md,cmdk/src/index.tsx,cmdk/src/command-score.ts}`; `timc1/kbar/main/{README.md,src/KBarSearch.tsx,src/KBarResults.tsx,src/useMatches.tsx,src/utils.ts}`, npm `kbar@1.1.0/lib/InternalEvents.js`; `ssleptsov/ninja-keys/master/{README.md,src/ninja-keys.ts}`; `pagefind.app/docs/{search-ui,components/modal,components/searchbox,components/keyboard-hints,sub-results}`; `docs.orama.com/llms-full.txt` (facets + grouping); `typesense.org/docs/30.2/api/search.md`; `meilisearch.com/{llms.txt,docs/reference/api/search.md}`; `algolia.com/doc/api-reference/api-parameters/facets/` and `.../autocomplete/core-concepts/keyboard-navigation/`.
- Accessibility: `w3.org/WAI/ARIA/apg/patterns/{combobox,listbox,dialog-modal}/`, `.../practices/keyboard-interface/`; MDN `Web/API/Popover_API`, `Web/HTML/Reference/Elements/dialog`, `Web/Accessibility/ARIA/Reference/Roles/{combobox_role,option_role,status_role}`, `.../Attributes/aria-activedescendant`, `.../Guides/Live_regions`.
- Products: `linear.app/docs/search`; `docs.github.com/en/get-started/accessibility/github-command-palette`; `notion.com/help/search`; `docs.stripe.com/dashboard/search`; `manual.raycast.com/search-bar`; `vercel.com/changelog/command-menu-now-available-in-deployments`.
