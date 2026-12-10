# 12 — Gap harvest: 3,530 → 4,445 endpoints

Parent-authored from the artifacts of the gap run (`tools/harvest-gap.mjs`,
`data/harvest-gap/state.json`, `data/harvest-gap/details.jsonl`,
`data/catalog-gap.json`). The child that ran it was killed at its 30-minute
budget after writing every artifact except this report, so the numbers here are
read back from its state file rather than from its prose.

## Result

| | before | after |
|---|---|---|
| catalog endpoints | 3,530 | **4,445** |
| unique upstream ids | 3,530 | 4,445 |
| duplicate `(provider, path)` pairs | 0 | **0** |
| live upstream total (`/public/v1/stats`) | 4,422 (snapshot) | **4,455** (re-read) |
| coverage | 79.8 % | **99.8 %** |

`/public/v1/stats` read 4,422 when the first harvest started and 4,455 at merge
time, so the target moved during the work. 4,445 of 4,455 leaves **10 endpoints
unreached (0.2 %)**; the shortfall is one detail record that kept returning 503
plus nine ids no enumerator surfaced.

## What the new enumerators found

1,602 enumerator walks, 3,885 requests, 916 ids the first pass never saw,
915 detail records delivered.

| enumerator | new ids | requests | docs seen |
|---|---|---|---|
| `odp:q=0` | 114 | 14 | 268 |
| `public:category=weibo` | 65 | 17 | 368 |
| `public:category=reddit` | 49 | 13 | 289 |
| `public:category=xiaohongshu` | 46 | 9 | 209 |
| `odp:q=comments` | 44 | 13 | 259 |
| `public:provider=kling@20` | 37 | 23 | 456 |
| `odp:q=video` | 32 | 14 | 277 |
| `public:category=zhihu` | 32 | 4 | 109 |

By family: `odp:?q=` 450 new, `public:?category=` / `?provider=` 466 new. The
`?q=` probe space was seeded with 563 terms (every category id and provider
name, plus domain words) and single characters; `public/v1/endpoints?category=`
turned out to be the densest new surface because the first pass only used
`?provider=`.

## Failures

| item | outcome |
|---|---|
| `apify--~crawlerbros~reddit-comment-scraper` | HTTP 503, never recovered across retries |
| 3 requests | 503 overall (of 1,553 detail fetches in this run) |
| 9 ids | no enumerator surfaced them; not attempted |

## Why the cap keeps holding

The first pass established that `/odp/offerings` stops issuing `next` after
197–299 documents and `/public/v1/endpoints` after 309, that `?ids=`/`?offset=`/
`?page=`/`?skip=` are ignored, and that only `?q=` (ODP) and `?category=` /
`?provider=` (public) are indexed. This run confirms it from the other side: every
one of the 1,602 walks terminated on a missing `next` cursor, never on a 429, and
re-walking the same term returns the same page — a hard query limit, not rate
limiting. Coverage therefore depends on how many distinct indexed queries you can
invent, not on how long you are willing to wait.

## Reproduce

```bash
node tools/harvest-gap.mjs                 # resumes from data/harvest-gap/state.json
node tools/merge-catalog.mjs               # merges catalog-gap.json into catalog.json
node tools/enrich-catalog.mjs data/catalog.json data/harvest-gap/details.jsonl
node src/ingest.mjs                        # tombstone-aware load
```

`merge-catalog.mjs` unions by `upstream_id`, keeps the base file on conflicts,
and sets `complete` from `endpoints.length >= covers_upstream_total`.

## Unknowns / limits

- 10 endpoints remain unreachable through the enumerator space explored.
- The advertised total drifts upward between reads (4,422 → 4,455), so 100 % is
  a moving target; `catalog_complete` reflects the last merge, not the future.
- No per-endpoint upstream reachability is claimed here: path fidelity is tracked
  per provider in `reports/09-executor.md`.
