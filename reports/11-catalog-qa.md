# 11 — Catalog and gateway QA at 3.5k endpoints

QA date: 2026-12-09. Scope: independent, read-only QA of the harvested catalog
(`data/catalog.json`) and the in-process catalog/gateway code. Delivered:
`test/catalog.test.mjs` and the screenshots under `evidence/qa-*.png`. No file in
`src/`, no database and no service was modified.

Method: the test ingests the real catalog into a throwaway DB at
`/tmp/openoid-qa.db`, seeds the 11 native endpoints, and exercises the same
`core.mjs` functions the live service uses. The live instance
(`http://100.x.y.z:8890`) was read through its public API only. Catalog text
was treated as data, not instructions.

## 1. Verdict

The eight requested invariants pass on the current snapshot:

```
$ node test/catalog.test.mjs
catalog ok — 3541 endpoints (3530 http, 11 native), 116 providers, 66 categories,
200 validation samples (163 required, 208 fields), 5x50 discover pages,
0 duplicate ids, 266 free
```

Exit code 0, ~1.9 s, deterministic across repeated runs (seeded PRNG at
`test/catalog.test.mjs:18-32`). No duplicate ids, no skipped catalog rows, no
negative or non-integer prices, and the charge/refund path is intact.

The catalog is **not** clean at scale: 33 rows declare an HTTP method the executor
rejects, 1,061 union-typed fields are coerced to string, 212 nested object schemas
are dropped, 1,117 catalog endpoints have no provider config, and the live DB
serves one stale row the source no longer contains. Details in §4.

## 2. Test matrix

All results are PASS. "Line" is the assertion block in `test/catalog.test.mjs`.

| # | Check | Assertion (line) | Why it matters |
|---|---|---|---|
| 1 | Ingest idempotence | Two ingests: same row count, identical sorted ids, same inserted count, 0 skipped, every catalog endpoint became a row, no duplicate ids (`:73-84`) | Re-running a harvest must not duplicate, reorder or lose endpoints; duplicate ids would make inspect/run ambiguous |
| 2 | Scale counts and row shape | `>3000` endpoints, `>100` providers, `>50` categories; exact http/native split; non-empty id/provider/name/category; kind ∈ {native,http}; schema parses to `type:"object"` with a properties object; category FK resolves (`:93-117`) | The gateway promises a large, queryable catalog; malformed rows break inspect, filter and schema validation |
| 3 | Validation | 200 endpoints from a seeded PRNG: `validateInput(schema,{})` never throws; every endpoint with `required` rejects `{}`; all 208 required fields in the sample reject a value of the wrong type (`:120-152`) | Validation is the only pre-charge boundary; a throw becomes a 500, an accept becomes an unvalidated upstream call |
| 4 | discover pagination | Five pages of 50 by offset: no duplicate ids across pages, stable `total`; `limit:1000` returns 200 (`:156-172`) | Agents page through the whole catalog; duplicate/lost rows and an unbounded limit break discovery at scale |
| 5 | Filters | Category page contains only that category and total equals its row count; provider page contains only that provider and total equals its row count; `q+category` is a subset of the full `q` result (`:175-195`) | Filters are the main navigation surface; leakage means a client gets results it explicitly excluded |
| 6 | inspect | 200 endpoints resolve; kind ∈ {native,http}; http rows expose non-empty `request.method` and `request.path`; native rows expose no request; provider id matches (`:198-213`) | `inspect` is the documented authority for schema/price/request shape; a null or mismatched row makes run impossible |
| 7 | Metering | A paid connector with no credentials throws `RunError 422 provider_not_configured`; wallet unchanged; error run recorded; refund ledger row written. Unknown id throws `RunError 404 endpoint_not_found`; wallet and run count unchanged (`:225-275`) | Charging before execution is safe only if every failure refunds; unknown ids must not create billable runs |
| 8 | Pricing | Every `price_micros` is an integer and `>=0`; `$0` count equals `stats.free_endpoints` (`:278-284`) | Fractional micros cannot be charged; negative prices would credit the caller; the free count is a public number |

## 3. Measured numbers

### 3.1 Corpus and counts

| measure | `data/catalog.json` | fresh ingest (`/tmp/openoid-qa.db`) | live `/public/v1/stats` |
|---|---:|---:|---:|
| endpoints | 3,530 | **3,541** | **3,542** |
| — http / connector | 3,530 | 3,530 | 3,531 |
| — native | 0 | 11 | 11 |
| providers | 112 | 116 | 116 |
| categories | 63 | 66 | 66 |
| `$0` endpoints | 265 | 266 | 266 |
| duplicate ids | 0 | 0 | 0 |

- `data/catalog.json` is `complete:false`; its own `sources.catalog_count` is
  3,530 (`data/catalog.json:3,7,10`).
- The stated **3,531 catalog + 11 native = 3,542** is the *live* composition:
  3,530 source rows + 1 stale live row + 11 native. A fresh ingest of the file is
  3,541. The stale row `defillama--api_categories` exists only in the live DB
  (see defect D1 and `evidence/qa-stale-endpoint.png`).
- Live provider count includes 4 native providers; live category count includes
  4 native categories (one overlaps a catalog category).

### 3.2 Price distribution (fresh DB, all 3,541 rows)

| measure | value |
|---|---:|
| min | 0 micros |
| p10 | 200 |
| median | 1,389 |
| p90 | 40,000 |
| max | 60,000,000 |
| distinct prices | 274 |
| catalog-only sum | 159,636,428 micros ($159.636428) |
| all-row sum | 159,652,528 micros (native adds 16,100) |
| `$0` | **266** = 265 catalog + 1 native (`compute--uuid`) |
| negative | **0** |
| non-integer | **0** |

`reports/08-harvest.md:130-131` records 567 `metered`, 452 `starting_at` and 52
`quote` prices. Those are stored as one number and charged once (D7), so the sum
above is not a per-call bill for metered rows.

### 3.3 Connector coverage (fresh DB)

| segment | providers | endpoints | share of 3,530 catalog rows |
|---|---:|---:|---:|
| connector config present (`base_url` + `auth`) | 12 | 2,413 | 68.4% |
| — credentialed (env var required, unset in-process) | 10 | 2,226 | 63.0% |
| — `auth.in:"none"` (defillama 130, api.kadec0.xyz 57) | 2 | 187 | 5.3% |
| no connector config | 104 | 1,117 | 31.6% |

`env | grep` confirmed none of the 10 credential variables are set. Live
`/public/v1/providers` returns 12 `connector:true` providers but **0**
`configured:true`, including the two no-auth providers (D6).

### 3.4 Shapes and methods

| measure | value |
|---|---:|
| schemas with `type:"object"` + properties | 3,530 / 3,530 |
| endpoints declaring required fields | 2,736 |
| total declared required fields | 3,420 |
| HTTP methods in stored specs | POST 1,781; GET 1,716; DELETE 20; PATCH 11; PUT 2 |
| methods the executor accepts | GET, POST only |
| rows therefore unrunnable even when configured | **33** (0.93%) |

Method counts come from `endpoints.spec` after ingest
(`src/ingest.mjs:82-84` stores the method verbatim; `src/executor.mjs:59-60`
rejects anything but GET/POST).

### 3.5 discover and validation at scale

| measure | value |
|---|---|
| unfiltered `total` | 3,541 |
| first 5×50 pages | 250 distinct ids, stable total |
| `limit:1000` | `limit` 200, 200 items, total unchanged |
| category `scrapers` | 648 endpoints, all category `scrapers` |
| provider `everyinfra` | 639 endpoints, all provider `everyinfra` |
| `q="scrape"` / `q+category="scrapers"` | 442 / 142 results, 142 ⊆ 442 |
| validation sample | 200 endpoints, 163 with required fields, 208 required fields, 0 throws, 0 empty-input accepts, 0 wrong-type accepts |
| inspect sample | 200 endpoints, 200 resolved, 0 missing request/spec |
| discovery latency (single QA host) | ~66 ms per `limit:50` call; ~90 ms with `q` |

The 200-item clamp is implemented at `src/core.mjs:149` and recorded as the
frozen API limit in `reports/10-ui.md:31`; the top-level README does not document
it.

## 4. Defects

No fix was applied. Severity is from the catalog/gateway consumer's point of
view.

| id | symptom | evidence file:line | severity | suggested fix |
|---|---|---|---|---|
| D1 | Live serves one stale harvested row. `/public/v1/stats` says 3,542 while a fresh ingest says 3,541. `defillama--api_categories` exists only live, with old spec `GET /api/categories`; its recorded run `run_54901704-fd01-4d` is `status:"error"`. The fresh replacement is `defillama--categories` with `GET /categories`. | `src/ingest.mjs:49` (delete skips ids referenced by runs), `src/ingest.mjs:73-76` (id is derived from the *rewritten* path); live `/public/v1/stats`; `evidence/qa-stale-endpoint.png` | medium | Derive ids from the immutable `upstream_id` (or raw catalog path), not the rewritten request path. When a harvested id disappears, tombstone/deprecate it instead of continuing to serve the old spec; keep run history via a FK or snapshot. |
| D2 | 33 endpoints declare PUT/PATCH/DELETE and can never run: executor throws `invalid_spec` before any upstream call, even when the provider is configured. Example: `browseruse--browser_sessions_proxy` (PATCH). | `src/executor.mjs:59-60`; `src/ingest.mjs:82-84`; measured method counts in §3.4 | high | Support the methods the catalog declares, or mark those rows non-runnable/reject them at ingest with a visible reason. Add an executor test for each accepted method. |
| D3 | Union types are not "relaxed": 1,062 union declarations across 133 endpoints, 1,061 become `type:"string"` because `normalizeType()` returns null and the fallback sets string. 103 required union properties across 96 endpoints reject valid numbers/booleans. Example `anyapi--v1_run_douyin_search_videos` cursor raw `["string","integer"]` → `type:"string"`; `{cursor:123}` is rejected with `must be string` although the field description says an integer is accepted. | `src/schema.mjs:21-25` (returns null), `src/schema.mjs:56` (fallback `type='string'`); `src/core.mjs:78-80` | high | Preserve the union (array of types/`anyOf`) and validate any member; or omit `type` for unions instead of defaulting to string. |
| D4 | Nested object schemas are dropped. 212 nested `properties` blocks across 104 endpoints are not copied by `normalizeProperty`; only `type:"object"` survives. Example `agentline--provision_numbers` loses `body.agent.name` and `body.agent.instructions`; any object is accepted for `agent`. | `src/schema.mjs:16` (`KEEP_KEYS` excludes `properties`), `:53-56`; `src/core.mjs:72-87` validates only top-level properties | medium | Normalize/validate properties recursively, or reject a schema containing unsupported nested keywords and return a clear error instead of silently weakening it. |
| D5 | `format`, `anyOf`, `oneOf` and array item schemas are unsupported. 388 `format` declarations across 309 endpoints (248 `uri`, 52 `date-time`, 48 `date`, 21 `uuid`, 18 `email`, 1 `password`), 609 `anyOf` across 194, 6 `oneOf` across 4, 981 `items` across 371. Ingest drops the keyword; `validateInput`'s `format === 'uri'` branch (`core.mjs:88-94`) is unreachable for catalog rows because the format never reaches the DB. | `src/schema.mjs:16` (`KEEP_KEYS`), `:53-56`; `src/core.mjs:88-94`; `src/core.mjs:51` (`default: true` for unknown types) | medium | Either implement a recursive subset (at least `uri`, `email`, `items`) or mark the endpoint/schema as partially validated in the API. Do not silently accept an arbitrary value as if it were checked. |
| D6 | No-auth providers are shown as not configured. `/public/v1/providers` returns `configured:false` for all 12 connectors, including `defillama` and `api.kadec0.xyz` whose config is `auth:{in:"none"}`. The executor explicitly allows `in:"none"` and would run them; the UI renders "NOT CONFIGURED … runs fail with provider_not_configured" for 187 endpoints. | `src/server.mjs:131` (`process.env[auth.env]` required), `src/executor.mjs:43-51` (`none` is allowed); `src/providers.config.mjs:59-66,85-90`; `public/app.js:422-424`; `evidence/qa-endpoint.png` | medium | Treat `auth.in === "none"` as configured, or expose separate `connector`, `credential_required`, and `runnable` flags so the UI does not tell users a runnable endpoint is broken. |
| D7 | Metered/starting-at/quote prices are stored as a single per-call number and charged exactly once. 567 metered, 452 starting_at and 52 quote records exist; a metered amount is per unit. The test can only prove non-negative integers, not a correct bill. | `reports/08-harvest.md:130-131`; `src/ingest.mjs:97`; `src/core.mjs:253-264` | high (billing) | Store a pricing model and unit/multiplier; charge per unit or label the amount as a floor. Do not present a metered price as the exact per-call cost. |
| D8 | The source catalog is 79.8% complete: 3,530 of 4,422 endpoints, 892 unreached; 3,531 ids enumerated but one detail unrecovered, hence 3,530 stored rows. `complete:false` is in the file but the live UI advertises the catalog without a completeness warning. | `data/catalog.json:3,7,10`; `reports/08-harvest.md:10,14,16-17,167` | high (coverage) | Re-run harvest with better enumerators, and surface `complete:false` / per-source coverage in `/public/v1/stats` and the UI. |
| D9 | README is stale at scale: it says "11 endpoints, 4 providers, 4 categories" and a "12 s upstream timeout"; live is 3,542 endpoints / 116 providers / 66 categories and the executor timeout is 20 s. | `README.md:19`, `README.md:123`; `src/executor.mjs:13`; live `/public/v1/stats`; `evidence/qa-home.png` | low | Generate the counts and timeout from the catalog/config, or update the README when the connector layer lands. |

Additional scale note, not a correctness defect: `discover()` calls
`listEndpoints()` and parses every schema on every request
(`src/core.mjs:103-105,112-150`). At 3,541 rows it costs ~66 ms per page on this
host; at the full 4,422 it should grow roughly linearly. SQL filtering or a
cached catalog snapshot is the upgrade path.

## 5. Quantified coverage gaps

Counts are the ingest's `schema_coverage` counters
(`src/ingest.mjs:111-112`), which count top-level parameter specs that
`normalizeProperty()` sees. A raw recursive walk finds more (`format` 521,
`anyOf` 992, nested `properties` 4,219) because keywords inside a dropped nested
subtree are never visited. The normalized counts are the loss the validator
actually sees.

| lost construct | occurrences | endpoints affected | effect on validation |
|---|---:|---:|---|
| nested `properties` | **212** | 104 | nested object members are not checked; any object is accepted |
| union `type: [...]` | **1,062** | 133 | 1,061 become `type:"string"` (1 keeps an enum); 103 required union fields across 96 endpoints can reject valid numbers/booleans |
| `format` | **388** | 309 | URI/email/date/uuid formats are not checked; `format:"uri"` is dropped before the validator can use it |
| `anyOf` | **609** | 194 | alternatives are lost; the fallback accepts any value |
| `oneOf` | 6 | 4 | same as `anyOf` |
| `items` | **981** | 371 | array element schemas are not checked; `minItems` 348, `maxItems` 517, `uniqueItems` 22 also dropped |
| `minLength` / `maxLength` | 2,401 / 1,410 | 1,053 / 749 | string length is not enforced |
| `additionalProperties` | 244 | — | undeclared fields are accepted unless the surviving schema explicitly says false (none do) |
| `propertyNames`, `$ref`, `prefixItems`, `const`, `nullable` | 59 / 1 / 70 / 31 / 42 | — | all dropped |

Also dropped: 38 enums (too many values or non-scalars), 61 patterns
(invalid/too long), 688 `exclusiveMinimum`, 517 `maxItems`, 348 `minItems`,
28 raw `oneOf`, and 1558 `title`. None of these produce a warning at the API
boundary; the client sees a smaller schema and no indication that validation
was relaxed.

## 6. Visual proof (REA over CDP)

Chrome `159.0.8154.6` was launched headless on port 9251 with
`--user-data-dir=/tmp/swarm-qa`, tabs opened for the two URLs, and
`capture_web_screenshot` called through `tools/mcp_client.py` at
`cdp_endpoint=http://127.0.0.1:9251`. Captures are viewport-only (780×437), not
full-page.

| file | URL | evidence id / sha256 | what renders |
|---|---|---|---|
| `evidence/qa-home.png` | `http://100.x.y.z:8890/` | `ev_d9d6276c…e978c5a` / `75dafa9f…83b47` | Header "**3,542 endpoints · 116 providers**"; hero "One key for every tool your agent needs"; line "3,542 priced endpoints"; stat row **3,542 ENDPOINTS · 116 PROVIDERS · 66 CATEGORIES · 266 FREE · 2 RUNS 24H**; search box and Search button. The live count is 3,542, one above the fresh ingest. |
| `evidence/qa-endpoint.png` | `http://100.x.y.z:8890/e/defillama--protocols` | `ev_b70dc5f7…a5a3d7` / `e09a9bbf…33cf847` | Breadcrumb `MARKETPLACE / DEFILLAMA / DEFILLAMA--PROTOCOLS`; h1 `/api/protocols`; description "List all protocols on defillama along with their tvl"; badges `CONNECTOR`, `GET /protocols`, `NOT CONFIGURED`, `crypto`; `$0.0010 PER CALL`, `1 TAGS`, `0 INPUT FIELDS`, `GET /protocols`; warning "Provider not configured. This instance has no credentials for DefiLlama. Runs fail with provider_not_configured and are refunded." The request path `/protocols` shows the `/api` rewrite; the "NOT CONFIGURED" warning is wrong for this no-auth provider (D6). |
| `evidence/qa-stale-endpoint.png` | `http://100.x.y.z:8890/e/defillama--api_categories` | `ev_fbe9c8fc…5d0a49d3` / `fabb16fb…d7f067` | Same detail layout for the stale row: h1 `/api/categories`, `GET /api/categories`, `NOT CONFIGURED`, `$0.0010`. This page does not exist in a fresh ingest; it is the live-only row from D1. |

The route `/e/<id>` works and renders the catalog detail from
`/public/v1/endpoints/<id>`; no console or accessibility inspection was
performed beyond the captures.

## 7. Unknowns / limits

- **No live write was made.** The metering assertions ran against a temp DB.
  Live run history was read, not replayed. The stale-row cause is inferred from
  the live id/spec/run log plus the delete clause, not from opening the live DB.
- **Sampling, not exhaustive coverage.** Validation and inspect sampled 200
  endpoints each; discover sampled 5×50. Counts, schemas, prices and methods
  were checked over all 3,541 rows.
- **No credential was available.** Only the no-credential 422/refund path was
  exercised; no upstream 2xx or real bill was observed. The two `auth:none`
  providers were not called live.
- **Catalog completeness is inherited.** The 4,422 denominator and the 892
  missing endpoints come from `reports/08-harvest.md` and the snapshot's
  `sources.stats`; no new harvest was run. `data/catalog.json` is a partial
  snapshot (`complete:false`).
- **Price semantics come from report 08**, not from a raw price-type field in
  `data/catalog.json`; the test verifies integer/non-negative shape only.
- **Screenshots are viewport-only** (780×437) and client-rendered. The home
  count 3,542 includes the stale row; the endpoint page and stale page show the
  UI's `configured:false` decision, not executor behaviour.
- **Timing is one host, one process.** ~66 ms discover latency is indicative,
  not an SLA.
- **Snapshot drift.** Re-harvesting can change counts, ids and schema coverage;
  the test intentionally derives everything from the file rather than hardcoding
  3,530/3,541.
- **No security testing** of upstream credentials, SSRF beyond the existing
  executor tests, x402, or rate-limit behaviour was attempted in this slice.
