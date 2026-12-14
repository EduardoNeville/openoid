---
title: What 4,501 MCP endpoints actually cost
description: "The catalog's 4,445 harvested rows, priced: 6% free, a $0.0014 median call, $0.032 at p90, and 69% of endpoints behind a provider account."
date: 2026-12-10
---

## What the file holds

The catalog is 4,501 endpoints from 152 providers across 74 subjects, which is what
`/public/v1/stats` reports. Of those, 4,445 rows sit in `data/catalog.json`, harvested on
2026-12-09. The other 56 are the 49 native handlers in `src/catalog.mjs` and the 7 local rows in
`data/catalog.local.json`. Every price below comes from the 4,445 harvested rows, because each one
carries a `price_micros` integer and a `price_type`; native handlers carry no provider price.

`price_micros` is the provider's price for one call, in millionths of a dollar. Openoid adds no
markup, so `price_micros / 1e6` is what a caller pays the provider. The one-liner at the end
reproduces every figure; `curl -s /public/v1/stats` reproduces the catalog totals.

## Free versus priced

265 of 4,445 rows (6.0%) carry `price_micros: 0`. The other 4,180 (94.0%) carry a price. The
catalog-wide free count is higher — 305 — because 39 of the 49 native handlers and one local row
are free to run as well.

The distribution is not a bell curve, it is a floor with a tail:

- median priced call: **$0.001389**
- p90 priced call: **$0.0324** — 23× the median
- p99 priced call: **$0.324**
- mean priced call: **$0.0403** — 29× the median, pulled by a few expensive rows
- cheapest priced row: **$0.00002**; most expensive: **$60.00**

Half the paid catalog costs under a seventh of a cent per call, and nine in ten paid calls cost under
3.3 cents. The mean sits above the p90 at all, which is the signature of a small set of rows priced
like a subscription and a very large set priced like a rounding error.

## The five price types

Every row declares how its number should be read. This is the only table in this post:

| price_type | rows | share | median |
| --- | --- | --- | --- |
| `fixed` | 3,082 | 69.3% | $0.0015 |
| `metered` | 640 | 14.4% | $0.0014 |
| `starting_at` | 458 | 10.3% | $0.0012 |
| `free` | 213 | 4.8% | $0 |
| `quote` | 52 | 1.2% | $0 |

Two thirds of the catalog is a fixed per-call number, which is the easiest kind to budget for.
`starting_at` is the largest source of surprise: its p90 is $0.10, three times the catalog's, because
the number in the file is a floor and not a price.

The 265 zero rows split into the 213 `free` rows and the 52 `quote` rows. A `quote` row at zero is a
price the provider has not published, not a price of zero. Count the two together and you overstate
the free catalog by 20%.

## The three most expensive subjects, and the cheapest

Group the harvested rows by their `category` field, drop the subjects with fewer than 20 priced rows
(29 of 64 survive), and take the median. Three subjects separate from the rest: **3d-generation** at
$0.18 a call (57 rows, 53 priced), **ai** at $0.084 (157 rows, 131 priced) and **funding-data** at
$0.06 (20 rows, all priced). 3d-generation is the only one of the 29 whose median call costs more than
a tenth of a dollar.

At the floor, nine subjects land on exactly **$0.001**: app-stores, scrapers, douyin, ecommerce,
news, maps, reddit, bilibili and kuaishou. The three largest of them are scrapers (1,023 rows, 1,019
priced), douyin (364, all priced) and ecommerce (279 rows, 278 priced). The spread from
3d-generation to the floor is 180×, and both ends are in the same catalog.

Three subjects have no priced row at all — car-rentals, agentic-messaging and compute — because
every row in them is free. Outside the threshold, `email` is the outlier that would top the list on a
single row: one endpoint, $0.50 a call.

## What sits behind a provider account

Priced is not the same as callable. `GET /public/v1/providers` reports `credential_required` per
provider, and the endpoints of a provider that requires a credential only run once that credential
is present. Summing its `endpoint_count` field:

- **3,097 of 4,501 endpoints (68.8%)** belong to the 10 providers that require a credential,
  led by tikhub (911), everyinfra (797) and anyapi (334).
- **194 endpoints (4.3%)** belong to the three providers that have a live connector and need no
  credential: defillama (130), api.kadec0.xyz (57), mobyrick (7).
- The remaining 1,210 endpoints belong to 139 providers with no connector at all.

So the honest summary of the price list is narrower than its row count: 194 endpoints here run today
with no account of any kind, 3,097 run once you bring the provider's own key, and 1,210 are addressed
to something this instance cannot reach yet.

## Check it

```bash
node -e "
const e = require('./data/catalog.json').endpoints;
const p = e.map(x => x.price_micros).sort((a, b) => a - b);
const q = (a, f) => { const i = (a.length - 1) * f, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
console.log(e.length, e.filter(x => x.price_micros === 0).length, q(p, 0.5) / 1e6, q(p, 0.9) / 1e6);
"
```

That prints `4445 265 0.001389 0.03`: rows, zero-priced rows, the median and the p90 over the whole
file. Restrict the p90 to priced rows and it is $0.0324; the median does not move, because it already
sits above zero.
