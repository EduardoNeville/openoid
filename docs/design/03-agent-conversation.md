# 03 — Counter: a transcript of commitments

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

**Thesis.** Openoid is a counter, not a catalog: one continuous transcript where you state an outcome, a conductor drafts a priced plan of 1–3 tool calls, and every call returns an immutable receipt you can re-run, swap or audit. The 4,456 endpoints live in a summonable reserve (`⌘K · 4,456 tools`, never a homepage grid) and appear only as named candidates with a price. The register can show what a tool costs; the counter can show what you paid, for which input, and let you correct the tool in one move without deleting either receipt.

The conductor is a deterministic router over `POST /v1/discover` + `inspect`, not a hidden model. Its "reasoning" is the discover match itself (category, tags, price, provider status), printed. An LLM planner can be added later behind the same plan object; the transcript never depends on which planner wrote it. No token streaming, no fake thinking, no confidence percentages.

## References

- **Claude (tool use)** — a tool call is one collapsed sentence ("Searched the web · 4 results") that unfolds to input and output; the stop control never leaves; artifacts open beside the transcript. Steal: the call is prose you can fold, not a console log.
- **Perplexity** — the interpreted query is shown back, sources are inline chips, Pro Search asks a clarifying question *before* the expensive retrieval, and follow-ups are one tap. Steal: confirm the interpretation and the price before spending; cite every claim to a run id.
- **Arc Max** — hover previews and "Ask on page" put AI in the command bar over the current surface instead of a destination tab. Steal: schema+price peeks on hover/focus; the catalog is a lens (`⌘K`), not a place you must go.
- **Warp** — command and output are one block; "re-run" creates a sibling block while the old one stays selectable and shareable. Steal: immutable blocks; correction creates a new receipt, never overwrites the record.
- **Highlight AI** — an ambient bar captures the current context and proposes the next action in the tool where the work happens, rather than opening a blank chat. Steal: the conductor proposes the next step with the prior args attached; the user never re-describes context.

## Primary screen — 1440×900

Layout: left rail 228px (24–252), transcript 760px (276–1036), receipt rail 280px (1060–1340), 24px gutters. Composer spans the full width at 760–900. Transcript viewport is 704px.

```
y=0    ┌────────────────────────────────────────────────────────────────────────────────────────────┐
       │ ◉ Openoid   job "what runs on example.com" · rev 2      ⌘K 4,456 tools   $4.9820   receipts │ 56
y=56   ├────────────────┬───────────────────────────────────────────────────┬───────────────────────┤
       │ SESSIONS       │ TRANSCRIPT                                        │ RECEIPT               │
       │ + New job      │                                                   │ this job              │
y=96   │ Today          │ 09:12  you                                        │ planned   $0.0030     │
       │ • built with   │ ┌───────────────────────────────────────────────┐ │ billed    $0.0030     │
       │ • sec filing   │ │ what does example.com run on, and is it up?   │ │ refunded  $0.0000     │
       │ Pinned 3       │ └───────────────────────────────────────────────┘ │ ─────────────────     │
       │ ★ tech_stack   │                                                   │ 09:13 tech_stack      │
       │ ★ page_meta    │ 09:12  conductor                      2 calls     │   ok · $0.0020 · 412ms│
       │ ★ dns_lookup   │ Read as: fingerprint + reachability.              │ 09:13 page_meta       │
       │                │ Matched "run on" → web/tech; "up" → infra/dns.    │   ok · $0.0010 · 347ms│
       │ ─────────────  │ [why this plan] [say it differently]              │                       │
y=300  │ Browse         │ ┌ 1 tech_stack ─────────┐ ┌ 2 page_meta ────────┐ │ budget  $0.25/job     │
       │ 4,456 tools    │ │ $0.0020 · native      │ │ $0.0010 · native    │ │ used    1.2%          │
       │ 67 subjects    │ │ 2 inputs · configured │ │ 1 input · configured│ │ [open ledger →]       │
       │ 117 providers  │ │ [swap] [args] [why]   │ │ [swap] [args] [why] │ │                       │
       │                │ └───────────────────────┘ └─────────────────────┘ │                       │
       │                │ total $0.0030   [ Run 2 calls ⌘↵ ]   [edit plan]   │                       │
y=420  │                │                                                   │                       │
       │                │ 09:13  result 1                        ✓ ok 412ms   │                       │
       │                │ ┌───────────────────────────────────────────────┐ │                       │
       │                │ │ tech_stack · example.com                      │ │                       │
       │                │ │ next.js 15.1 · react 19 · vercel              │ │                       │
       │                │ │ run_5a1c… · billed $0.0020 · [raw] [curl]     │ │                       │
       │                │ │ [re-run] [pin] [wrong tool?]                  │ │                       │
       │                │ └───────────────────────────────────────────────┘ │                       │
y=592  │                │ 09:13  result 2                        ✓ ok 347ms   │                       │
       │                │ ┌───────────────────────────────────────────────┐ │                       │
       │                │ │ page_meta · example.com · 200 · 577 B         │ │                       │
       │                │ └───────────────────────────────────────────────┘ │                       │
y=760  ├────────────────┴───────────────────────────────────────────────────┴───────────────────────┤
       │ Describe a job…                                       / tools   budget $0.25   [ Plan ⌘↵ ] │
y=806  │ Plans are free. Nothing runs until you press Run.   Try: built with · page metadata · SEC │
y=844  └────────────────────────────────────────────────────────────────────────────────────────────┘
```

**First live endpoint: y=300** (plan chip), **first returned result: y=444**; both calls and both results fit above the 900px fold. On a returning session with history, the first tool card sits at y≈196. The example plan is generated at first load by one unbilled `discover` call, so the stranger sees real prices, not a mock.

## Interaction

**Pointer.** Hover/focus a chip for 150ms → peek card (first 3 schema fields, provider configured, your p50 latency for that tool). Click → tool dossier sheet with full schema, last 10 receipts, "use as step 2". Click a result header → unfold output; "wrong tool?" → three alternates with price and latency deltas. No drag, no hidden gestures.

**Keyboard.** `/` composer · `⌘K` reserve index · `Enter` plan (free) · `⌘↵` run · `↑` prompt history · `J/K` previous/next block · `E` unfold · `R` re-run · `P` pin · `X` swap · `W` why · `Esc` close sheet. Plan is a `fieldset`; `Space` includes/excludes a step, `X` swaps, `E` edits args, `⌘Z` undoes a pre-spend edit. After a plan, focus lands on step 1; after a run, focus moves to the new result's heading (`tabindex="-1"`), not the JSON. Transcript keys apply only when the transcript has focus; `⌘` is `Ctrl` off Apple, and the `?` sheet lists every chord.

**Assistive.** One `role="status"` line announces "planned 2 calls, $0.0030" / "call 1 of 2 running" / "call 1 done, billed $0.0020"; the transcript is a labelled list, not a `role="log"` live region, so 300 lines of JSON never hit the screen reader. Sheets trap focus and return it to the chip that opened them. Metered caveats and prices are in accessible text, not superscripts.

**Visits.** 1st: one live example plan + three example jobs + a single line "Plans are free; nothing runs until Run." No tour, no modal. 2nd: empty composer, last job collapsed at top, pinned tools in the rail; `⌘K` is the visible hint. 10th: saved jobs ("macros") appear as chips; the conductor proposes the matching macro; rules ("for 'built with' use tech_stack, not whois") are inspectable and deletable in `/dashboard`. 100th: the session list is the default surface, results collapsed, a week-in-receipts total, local transcript search; the 4,456 catalog is still one keystroke away, and the register pages (`/c`, `/p`, `/e`) still render for browsing and deep links.

**Routes.** `/` is the transcript; `/e/:id` is a tool dossier with "Add to current job" as the primary CTA; `/p/:id` and `/c/:id` stay as browse surfaces, reachable from the reserve sheet; the register is not deleted — it becomes the archive behind Browse, demoted, not discarded; `/mcp`, `/runs`, `/dashboard`, `/docs` are unchanged. Receipts link to `/runs`. Sheets push URL state (`?tool=`, `?sheet=web`) so Back closes them.

### What the human does when the agent is wrong

- **Before money — the plan is the correction surface.** Every step has `swap`, `args`, `remove`; `why` prints the discover facts; "say it differently" re-plans in place as `rev N`, with the prior revision folded underneath. The plan is a draft, not an announcement.
- **After money — replace, never erase.** `wrong tool?` shows three runner-ups with price/schema diff and "run with these args". That creates a sibling receipt; the original is marked `superseded → run_x`, still visible and still billed. If both ran, both are receipted: no pretend refund.
- **Wrong job, not wrong tool.** "Not this job" opens a correction field; the conductor keeps the previous turn as context and shows a plan diff before any new spend.
- **Recurring.** `Teach` saves a local ranking rule. Rules are listed with their trigger text, editable and deletable, and can only reorder candidates — never hide alternatives.

## Scale — how 4,456 endpoints are addressed

The catalog is a reserve with four doors, none of which is the homepage:

1. **Counter in the top bar** — always `⌘K · 4,456 tools`; a live number from `/public/v1/stats`, not decoration.
2. **Reserve index (`⌘K`)** — 640px palette; query debounced 120ms → `GET /public/v1/endpoints?q=&limit=8`; `⇧↵` upgrades to authenticated `POST /v1/discover` for ranked intent; `↵` opens the highlighted dossier; `⌘↵` adds it as a plan step. Rows show name, provider, price, kind, configured. Never requests more than 60.
3. **Browse sheet (`B`)** — 67 categories (from `/public/v1/categories`) → 117 providers → endpoints, server-paged at 40 rows; max ~120 DOM rows. Counts are shown per category; "All subjects" is the full sheet.
4. **Candidate overflow** — every plan shows "3 of 17 matches"; every result card ends with "4 other tools can do this" drawn from the same discover call. Breadth appears where a decision is being made, not before.

Pinned tools cap at 12, recent at 5, conductor rules at 20. The transcript holds at most 80 blocks in the DOM (`content-visibility:auto` gives native rendering virtualization; "load earlier" for older blocks). Sessions are stored in IndexedDB (100 sessions / 2,000 cards, LRU prune with an export nudge); the server's `/v1/runs` remains the authority, so clearing the browser never erases billing history. The ~150KB `/public/v1/providers` payload stays cached for 120s as today; no new bulk fetch is introduced, and the client keeps a six-field projection of at most 8 index rows — never the catalog.

## Audit trail for a paid run

Every result card is a receipt assembled from the run response, the endpoint record and the wallet snapshot: `run_id`, `endpoint_id`, `input`, `price_type`, `billed_micros`, `status`, `latency_ms`, `idempotency_key`, `refund`, `wallet_after`, and a `superseded_by` link. Immutable. Header shows `ok · $0.0020 · 412ms`; the fold shows request JSON, response digest and size, provider, and "wallet $4.9840 → $4.9820 (as observed)".

A failed call gets a refund line and a `retry` that reuses the same idempotency key; a deliberate `re-run` mints a new key, and if identical input ran in the last 10 minutes it says so with a link to the prior receipt instead of silently billing again. The rail totals planned vs billed vs refunded; "export" produces Markdown/JSON plus a curl per run, and reconciles each id against the paged `/v1/runs` list, marking local cards "unverified" if the server has no matching run.

No countdowns, no "recommended" badge without a printed criterion, no pre-checked paid step, no price count-up animation; every number is server-stated. Metered, starting-at and quote tools never show a false exact total: the plan reads "≥ $0.0020/unit, final billed by units", the Run button says "Run · estimate", and a job budget ($0.25 default) is a hard stop for fixed prices and an explicit warning for metered ones. Nothing auto-runs above $0.01 without a one-time opt-in shown in the session header.

## Motion

| name | where | duration / easing |
|---|---|---|
| `plan-deal` | plan block and chips | 240ms `cubic-bezier(.2,.8,.2,1)`, 40ms stagger |
| `receipt-drop` | new result card | 180ms `cubic-bezier(.2,.7,.2,1)`, 6px rise + fade |
| `unfold` | card output | 200ms `grid-template-rows: 0fr→1fr` |
| `peek` | hover/focus dossier | 120ms opacity + 0.98→1 scale |
| `sheet-in` | reserve/browse sheet | 260ms translate, same easing |
| `budget-stop` | cap reached | 160ms amber border fade, no shake |

Pending state is a three-dot row with elapsed seconds, not streaming prose. `prefers-reduced-motion: reduce` sets every duration to 0.01ms, removes stagger and transforms, swaps `unfold` for instant display, and keeps only the text status updates; no smooth scrolling anywhere.

## Failure modes

- **Novel jobs misroute.** The plan is wrong but plausible. The escape is always visible: three named candidates, `why`, "say it differently", and `B` to browse. Never a dead end; never a fabricated confidence score.
- **The planner can't chain.** Deterministic routing handles 1–3 calls, not research. Until an LLM adapter exists, the UI says so and offers manual "add step"; an LLM plan must still render as the same editable plan object.
- **The catalog disappears.** A conversational marketplace can feel like it has four tools. Countered by the persistent count, candidate overflow, and related tools on every receipt — but a browser-first visitor may still miss the 67 subjects.
- **Cost surprise on metered/quote.** Budgets can't cap per-unit billing. The range, explicit confirm and receipt refund line are the honest mitigation.
- **Long sessions become sludge.** 100 receipts are unreadable. Results are collapsed by default, the rail totals, and `J/K` treats blocks as a list; export + prune is explicit.
- **Screen-reader noise.** A live transcript can flood announcements. Only the single status line is live; focus moves to the result heading; output is inside `<details>`.
- **390px.** Header 0–56, 32px receipt strip 56–88 (tap → sheet), transcript 88–776, sticky composer 776–844 with `visualViewport` handling. Plan chips stack full-width at 44px; hover peeks become tap/focus dossiers; sheets are full-screen; the receipt rail is a sheet, never a third column. No horizontal scroll, no hover-only information.
- **Deep links.** Transcripts are local; sharing is an export, not a fake `/s/:id` URL. `/e/:id` remains the shareable artifact and the primary SEO surface.

## Verdict

**Yes — under 10 seconds.** A first-time visitor lands on a live example already planned: two real endpoints, real prices, one Run button. If they type instead, `discover` returns in ~66ms and the plan names the tools before asking for money. "Finding a tool" happens at the moment of need, with a price, not after a browse hunt.

**Strongest argument against this direction:** it is a search box with receipts. A marketplace's value is comparison and serendipity, and making the catalog a reserve can shrink perceived inventory and reduce discovery revenue; the register, for all its rigidity, at least showed the breadth. The counter bets that people come with jobs, not with browsing intent — and that the 4,456 number plus candidate overflow is enough to prove the shelf exists.
