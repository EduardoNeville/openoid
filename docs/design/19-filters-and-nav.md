# 19 — Filters, the catalog bar, and a rail worth using

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

Three operator asks: the top of the page lies when searching (fixed in `89be1cf`), the navbar should be
more cutting edge, and the catalog needs a filter system with a rail that catches the eye.

Evidence: `22-filters.md` (eight catalogs measured, real narrowing numbers per facet, the disjunctive
count cost) and `21-nav-and-sidebar.md` (six headers and two sidebars measured, with the gaps stated).

## 1. The header: keep it, and add the row that does the work

The measurement is unambiguous: every reference header is **56–76 px, transparent, no shadow, no border
except a hairline**, and **none of them puts search in the header** except GitHub, whose header is two
stacked rows at 111 px. Ours is 56 px with a hairline and a `⌘K` trigger, so a bigger or fancier
masthead would move us *away* from the convention, not toward it.

The cutting-edge move the references point at is the **persistent context row** — what Linear, GitHub
and Vercel do in their product surfaces rather than their marketing pages. For us that is the **catalog
bar**: on any catalog route, a second sticky row under the masthead carrying the breadcrumb, the
applied facets, and the result count, so the count and the controls stay reachable while you scroll
4,501 rows. It replaces the loose `page-head` + `results-head` pair that scrolls away today.

- masthead 56 px (unchanged), catalog bar 44 px, both `--page`, one hairline each, no shadow.
- the catalog bar sticks at `top: 56px`; below 900 px the facets collapse into a `Filters (n)` button
  that opens the same sheet the palette uses.
- the home hero is replaced by the catalog bar whenever *any* facet is applied, not only `q` (today
  only `q` does this).

## 2. Filters: five facets, three of which need new server parameters

`22-filters.md` ranked them by how much they actually narrow the list, and flagged the honesty trap:
**305 rows carry `price_micros = 0` but only 40 are `free: true`** (213 are `price_type=free`, 52 are
`quote`, 40 are fixed zero), so the zero band must be labelled `$0 listed`, never "free".

| facet | control | values (measured counts) | URL |
| runnability | 3 single-select chips | Configured here **194** · Needs provider key **3,097** · No connector **1,210** | `run=configured\|key\|no-connector` |
| price | dropdown, 4 cumulative bands | `$0 listed` **305** · ≤$0.001 **2,106** · ≤$0.01 **3,544** · ≤$0.10 **4,365** | `max_price=0\|1000\|10000\|100000` |
| provider | typeahead over 152 | top by count: TikHub 911, EveryInfra 797, AnyAPI 334 | `provider=<id>` |
| tag | typeahead over 165 | social-media 2,386 · scrapers 1,657 · lead-generation 654 · search 578 | `tag=<id>` |
| category | the rail, single-select | 74 subjects; 65 of them under 100 rows | `/c/<id>` |

**No `kind` facet** — http 4,452 vs native 49, and all 49 natives are already `no-connector`.

### The server contract (new)

`GET /public/v1/endpoints` gains `run`, `max_price`, and `facets=1`. Bad values are `400 bad_filter`
with a per-field message. With `facets=1` the response gains a **disjunctive** block — each facet
counted with every *other* applied filter, so a count answers "how many would I get if I picked this":

```json
"facets": {
  "run":       [{ "value": "configured", "count": 194 }, { "value": "key", "count": 3097 }, { "value": "no-connector", "count": 1210 }],
  "max_price": [{ "value": 0, "count": 305 }, { "value": 1000, "count": 2106 }, { "value": 10000, "count": 3544 }, { "value": 100000, "count": 4365 }],
  "provider":  [{ "value": "tikhub", "count": 911 }],
  "tag":       [{ "value": "social-media", "count": 2386 }],
  "category":  [{ "value": "scrapers", "count": 1023 }]
}
```

`provider`, `tag` and `category` carry the top 20 by count; `run` and `max_price` carry every value.
The same three parameters are added to `core.discover()` and to `POST /v1/discover`.

### The URL

`/c/<id>?q=&provider=&tag=&run=&max_price=&page=` — every facet change deletes `page`, and the
canonical form is what the address bar shows. Applied state renders as one scrollable chip row above
the results: `scrapers × · configured × · ≤$0.001 × · tag: tiktok × · Clear all`.

## 3. The rail: quieter, not louder

The measurement says the reference sidebar is *less* decorated than ours (Tailwind's active item is a
1 px left border and no background; ours is a 2 px border *plus* a surface). So "more innovative" here
means better signposted, not more ornament. Four details, all CSS:

1. **Sticky group labels.** `.rail-group summary` sticks under the catalog bar while its children
   scroll, so you always know which group you are inside.
2. **An active indicator that moves, not jumps.** One absolutely-positioned 2 px accent bar in the rail
   is translated to the active row's offset instead of every row drawing its own border. 160 ms
   `--ease-house`; under `prefers-reduced-motion` it jumps.
3. **A scroll fade.** `mask-image: linear-gradient(180deg, #000 0, #000 calc(100% - 24px), transparent)`
   so a rail taller than the viewport ends in a fade rather than a hard cut.
4. **Separators that draw once.** Each group's top rule animates `scaleX(0 → 1)` on arrival, 240 ms,
   staggered 20 ms per group, inside the existing `no-preference` gate — the "separator that catches the
   eye" without a single new colour.

## 4. Build order

| wave | lane | files (one writer each) |
| A | server filters | `src/core.mjs`, `src/server.mjs`, `test/filters.test.mjs` |
| B | catalog bar, filter UI, rail | `public/app.js`, `public/style.css`, `public/index.html` |

Wave A and B share no file and are written against the contract above. B may not assume A has landed:
it reads `facets` defensively and hides a control whose counts are absent.

## Acceptance

1. The three run counts are **194 / 3,097 / 1,210** and the four price bands **305 / 2,106 / 3,544 /
   4,365** on an unfiltered catalog, and both change when another facet is applied.
2. `facets=1` is disjunctive: applying `run=configured` leaves the `run` counts unchanged and changes
   the others.
3. Every facet is in the URL, back/forward restores the exact view, and changing a facet resets `page`.
4. The zero price band is labelled `$0 listed`, never "free".
5. The catalog bar sticks under the masthead; the result count is visible while scrolling 30 rows.
6. No horizontal scroll at 360 or 390 px; the filter controls collapse into one button below 900 px.
7. Under `prefers-reduced-motion` the indicator does not slide and the separators do not draw.
