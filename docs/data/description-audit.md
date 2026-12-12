# Description Audit Report

Catalog: 113 providers, 4445 endpoints

## Metric Summary

| Metric | Count | % of Catalog |
|--------|-------|--------------|
| Empty provider descriptions (<30 chars) | 2 | 1.8% |
| Empty endpoint descriptions (<30 chars) | 14 | 0.3% |
| Path-like endpoint names | 1045 | 23.5% |
| Path-like endpoint descriptions | 0 | 0% |
| Duplicate provider description groups | 0 | 0% of providers |
| Duplicate endpoint description groups | 70 | 3.9% of endpoints |
| Boilerplate: ### Purpose | 892 | 20.1% |
| Boilerplate: ### Parameters | 833 | 18.7% |
| Boilerplate: ### Return | 835 | 18.8% |
| Boilerplate: Returns the | 292 | 6.6% |
| Boilerplate: This endpoint | 74 | 1.7% |
| Boilerplate: ends with colon | 0 | 0% |
| Endpoints with markdown leakage | 1301 | 29.3% |
| Providers with markdown leakage | 0 | 0% |

## Length Distribution (Endpoints)

| Stat | Chars |
|------|-------|
| Min | 5 |
| p50 | 302 |
| p90 | 766 |
| Max | 17219 |
| Under 60 chars | 105 (2.4%) |
| 60–160 chars | 703 (15.8%) |
| Over 160 chars | 3637 (81.8%) |

## Worst 5 Providers by Name Quality

| Provider | Endpoints | Quality % | Bad Name Examples |
|----------|-----------|-----------|-------------------|
| TikHub (tikhub) | 911 | 0% | /api/v1/bilibili/app/fetch_bangumi_tab, /api/v1/bilibili/app/fetch_one_video, /api/v1/bilibili/app/fetch_reply_detail |
| DefiLlama (defillama) | 130 | 0% | /api/categories, /api/chainAssets, /api/emission/{protocol} |
| BlockRun (blockrun.ai) | 36 | 88.9% | /api/v1/pm/polymarket/candlesticks/:hash, /api/v1/pm/polymarket/leaderboard/market/:condition_id, /api/v1/pm/polymarket/wallet/:address |
| EveryInfra (everyinfra) | 797 | 100% |  |
| AnyAPI (anyapi) | 334 | 100% |  |

## What a Fix Must Do

1. **Derive human names from method+path**: Replace path-like names (e.g., `/api/v1/youtube/web/get_video_info`) with concise verb+noun labels (e.g., `Get YouTube Video Info`). Strip leading `/`, split by `/`, take last 2–3 segments, convert kebab/snake to Title Case, prefix with HTTP verb.
2. **Replace boilerplate with schema-driven summaries**: For descriptions matching `### Purpose`, `### Parameters`, `### Return`, `Returns the`, `This endpoint`, or ending in `:`, generate a one-sentence summary from the input schema: "`{verb} {resource}` — {required params} → {primary return fields}".
3. **Deduplicate descriptions**: For each normalized description group, keep one canonical version; append distinguishing context (e.g., "v2", "with proxy", "search by keyword") from path/tags to siblings.
4. **Strip markdown leakage**: Remove `###`, `**`, `|`, `[`, `]` from descriptions; keep plain text. Convert structured sections to sentences.
5. **Enrich short descriptions**: For descriptions <60 chars, expand using method, path, required parameters, and return type hints from the input schema.