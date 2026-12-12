# Audit — DATA / VERIFICATION free endpoints

- Worktree: `/home/eduardoneville/projects/openoid-audit` · branch `audit/free-modules` · 2026-12-12
- Suite: `test/audit/data.test.mjs` (34 cases, assert-based) · run: `node test/audit/data.test.mjs`
- Harness: `test/audit/harness.mjs`. Each call mirrors `core.run`: `validateInput(endpoint.input, input)` first (so schema rejections surface as `invalid_input`), then the handler.
- Live upstreams; a 429 is a skip. Handler-level audit only (no HTTP router/MCP path).

## Summary

| endpoint | cases | pass | fail | skip | max case ms | max payload | defects |
|---|---|---|---|---|---|---|---|
| jina--reader | 8 | 6 | 2 | 0 | 904 | 40,806 B | D1, D2, D10 |
| arbeitnow--jobs | 6 | 6 | 0 | 0 | 2,021 | 14,657 B | D3, D7 |
| sec-edgar--company-facts | 8 | 6 | 2 | 0 | 823 | 1,896 B | D3, D4, D5, D9 |
| tranco--rank | 5 | 4 | 1 | 0 | 2,745* | 210 B | D3, D8 |
| vies--vat-check | 7 | 6 | 1 | 0 | 2,406 | 120 B | D3, D6, D11 |
| **total** | **34** | **28** | **6** | **0** | — | — | 11 |

\* tranco case time includes a deliberate 2.5 s inter-call pause; the handler itself was 362 ms. All payloads are after the handler's own trimming and are under the 64 KB cap. No case exceeded 5 s. Determinism was checked by calling twice per endpoint (shape/types stable; tranco rank, SEC XBRL values and VIES verdicts identical).

### jina--reader
| case | result | ms |
|---|---|---|
| example.com → markdown, complete envelope, twice | pass | 904 |
| upstream 404 page → readable markdown, not an HTML dump | pass | 543 |
| private and metadata hosts rejected with a typed error | **fail (D1)** | 143 |
| non-http schemes rejected (`invalid_input`) | pass | 1 |
| upstream challenge/error HTML not returned as markdown | **fail (D2)** | 361 |
| target URL percent-encoded in the built r.jina.ai URL | pass | 640 |
| large page trimmed to 40k chars, under cap | pass | 894 |
| NASTY_INPUTS never crash / never HTML dump | pass | 233 |

Asserted: envelope keys `url,chars,truncated,markdown`; markdown contains the page title; `chars >= markdown.length`; `truncated` boolean; 404 target still yields readable markdown with a "404" notice; `<x>` in the query is `%3C` in `out.url`; 40k clip and 64 KB cap. `file://`, `ftp://`, `javascript:`, `data:` are rejected by the schema (`format: uri`).

### arbeitnow--jobs
| case | result | ms |
|---|---|---|
| default search returns well-formed postings | pass | 2,021 |
| query and limit filter the page, twice | pass | 118 |
| limit 0/51/-1/1.5 rejected; 1 and 50 honoured | pass | 66 |
| wrong types / undeclared fields → `invalid_input` | pass | 2 |
| no-hit query → `matched:0`, `jobs:[]`, no error | pass | 60 |
| NASTY_INPUTS in query never crash | pass | 443 |

Asserted: `{source_total, matched, jobs}`; every job has exactly `title,company,location,remote,tags,url,created` with the right types; `created` is epoch seconds; `tags` ≤ 6; `jobs.length === min(limit, matched)`; 50 jobs ≈ 14.6 KB. The suite fetches the live 2.4 MB page once and replays it (9 rapid live fetches trigger a Cloudflare 429 — see D3), so `source_total`/pagination semantics are read from code + the API's own `links.next`.

### sec-edgar--company-facts
| case | result | ms |
|---|---|---|
| Apple CIK → entity and taxonomy counts | pass | 792 |
| tag Revenues → USD points with real values, twice | pass | 823 |
| bogus CIK is a typed error, not a silent success | pass | 254 |
| unknown tag is `not_found` | pass | 285 |
| cik pattern boundaries and wrong types | pass | 237 |
| NASTY_INPUTS in cik rejected cleanly | pass | 1 |
| hostile tag text not reflected raw in the error | **fail (D5)** | 275 |
| upstream 200 `{}` must not be a silent empty success | **fail (D4)** | 4 |

Asserted: CIK zero-padded to 10 digits, `entity` contains "Apple", `us-gaap` count in range, `sample_tags` non-empty strings, Revenues unit `USD`, ≤20 points, parseable start/end dates, some revenue > $1e9. Live 404 (CIK 999999999) yields `upstream_invalid` (typed, accepted) — but with an opaque message (D3).

### tranco--rank
| case | result | ms |
|---|---|---|
| example.com has a plausible rank and daily list rows, twice | pass | 2,745* |
| unknown domain → `rank:null`, no crash | pass | 2,516* |
| domain pattern boundaries, types, case | pass | 1 |
| NASTY_INPUTS in domain rejected cleanly | pass | 1 |
| upstream 429 identifiable, not "malformed JSON" | **fail (D3)** | 2 |

Asserted: `rank` in 1..1e6 for example.com (observed 190), `lists` ≤ 5 rows with `YYYY-MM-DD` dates and numeric ranks, `rank === null` + empty lists for a well-formed unknown domain; 2/254-char, uppercase, scheme-prefixed and spaced domains rejected; 253-char domain is schema-valid (upstream 404s → `upstream_invalid`, see D3).

### vies--vat-check
| case | result | ms |
|---|---|---|
| known-invalid DE000000000 → `valid:false`, twice | pass | 2,406 |
| registered number DE811569869 → `valid:true` | pass | 162 |
| documented example DE123456789 validates as true | **fail (D6)** | 85 |
| mismatched (FR/DE) or non-EU (ZZ) country → false, no crash | pass | 2,336 |
| missing / wrongly-typed fields → `invalid_input` | pass | 0 |
| country/vat pattern boundaries | pass | 78 |
| NASTY_INPUTS in vat and country rejected | pass | 1 |

Asserted: `{country,vat,valid,name,address,request_date}`; `valid` strictly boolean; `request_date` parses; country/vat echoed; 2-char VAT minimum does not validate; all NASTY text rejected by the patterns (no reflection).

## DEFECTS

**D1 [high] jina--reader — private/metadata targets return a successful result; the local SSRF guard never sees the target**
- Input: `{"url":"http://127.0.0.1:8080/admin"}` (also `http://169.254.169.254/latest/meta-data/`, `http://localhost:3000/`)
- Observed: success, `{"url":"https://r.jina.ai/http://127.0.0.1:8080/admin","chars":73,"truncated":false,"markdown":"LocalhostAccessError: Suspicious action: Request to localhost: 127.0.0.1\n"}`. Expected: `ToolError('blocked_target'|'invalid_input')`, as all other URL-taking tools do via `assertPublicUrl`.
- Cause: the handler builds `https://r.jina.ai/<target>` and calls `fetchDoc` on that. `assertPublicUrl` (`src/tools.mjs:41-61`) therefore validates `r.jina.ai`, never the caller's target. The third party refuses non-public IPs, so no local data was exfiltrated in this test, but the endpoint reports success for a request it must reject and leaks arbitrary internal hostnames/URLs to r.jina.ai. Same shape for non-http targets when called without schema validation (handler returns `ParamValidationError: Invalid protocol file:` as markdown).
- File: `src/free-data.mjs:67`.
- Fix: `await assertPublicUrl(url)` (import it) before building the proxy URL; additionally reject `markdown` starting with `LocalhostAccessError|AbuseAlleviationError|ParamValidationError` as `blocked_target`/`invalid_input`.

**D2 [med] jina--reader — upstream challenge/error HTML is returned as "markdown" with status ok**
- Input: `{"url":"https://example.com/?x=<script>alert(1)</script>"}`
- Observed: success with 4,567 chars beginning `<!DOCTYPE html>…<title>Attention Required! | Cloudflare</title>` (r.jina.ai's own challenge page, not the target). Expected: a typed `upstream_error` (or at minimum not an HTML document passed off as Markdown). The handler never inspects `doc.status`, `doc.contentType`, or Jina's error prefixes, so any 4xx/5xx/challenge body is data.
- File: `src/free-data.mjs:66-69`.
- Fix: `if (!doc.status || doc.status >= 400) throw new ToolError('upstream_error', 'jina responded ' + doc.status);` and reject `text/html` content types / known Jina `*Error:` prefixes.

**D3 [med] sec-edgar / tranco / vies / arbeitnow — upstream HTTP status is discarded; 404/429/5xx all become `upstream_invalid: upstream returned a non-JSON body`**
- Inputs: stubbed upstream `429 text/html` for `{"domain":"example.com"}`; live `{"cik":"999999999"}`; live Arbeitnow after 9 rapid fetches (observed `HTTP 429 text/html <title>Just a moment…`).
- Observed: `upstream_invalid` (HTTP 422) with a message that names neither 429 nor 404. Expected: `not_found` for a 404 (SEC returns `<Error><Code>NoSuchKey</Code>` XML labelled `application/json`), and an identifiable rate-limit/`upstream_error` for 429 — the shared retry helper keys on `/429|rate|throttl/` (`test/audit/harness.mjs:67-77`), so today no retry is possible. Tranco also returns HTML 429 under burst; a 253-char domain 404s as `text/plain` and is misreported the same way.
- File: `src/free-data.mjs:12-18` (`jsonDoc`); affects handlers at 72-114.
- Fix: in `jsonDoc`, branch on `doc.status` before parsing: `404 → not_found`, `429 → upstream_error('upstream rate limited')`, other `>=400 → upstream_error('upstream responded <status>')`; include the status in the message.

**D4 [med] sec-edgar--company-facts — an empty 200 body yields a silent empty success with `entity: undefined`**
- Input: stubbed upstream 200 `{}` for `{"cik":"320193"}`
- Observed: success `{"cik":"0000320193","taxonomies":{},"sample_tags":[]}` — `entity` is `undefined` and disappears from JSON; expected a typed error (`not_found`/`upstream_invalid`). Any upstream schema change would silently ship empty facts.
- File: `src/free-data.mjs:97-102` (same for the tag branch at 92).
- Fix: `if (!d || typeof d.entityName !== 'string' || !d.facts) throw new ToolError('upstream_invalid', 'company facts response is missing entityName/facts');`

**D5 [low] sec-edgar--company-facts — the error message reflects raw user input (unbounded)**
- Input: `{"cik":"320193","tag":"<script>alert(1)</script>"}` (also `'; DROP TABLE x; --`, newlines, a 5000-char tag)
- Observed: `not_found` with message `tag <script>alert(1)</script> is not reported by this registrant` — angle brackets and newlines verbatim; the full value is interpolated, so a long tag yields a correspondingly long message (no cap in the interpolation). Expected: a message that does not echo the input (or is escaped/capped), since clients may render it.
- File: `src/free-data.mjs:95`.
- Fix: `throw new ToolError('not_found', 'tag is not reported by this registrant')` or escape/cap the value (e.g. 80 chars, strip `[<>\r\n]`).

**D6 [low] vies--vat-check — the documented example is not a valid VAT number**
- Input: `{"country":"DE","vat":"DE123456789"}` (the registry example at `src/free-data.mjs:56` and the research sample)
- Observed: `valid:false` (VIES `isValid:false`). Expected `true` per the published example. The handler is faithful; the example is the bug — it teaches users that a valid-shaped number validates. Verified counter-example: `DE811569869` → `valid:true`.
- File: `src/free-data.mjs:56`.
- Fix: change the example to `DE811569869`; note in the description that VIES masks `name`/`address` as `---` for some member states.

**D7 [med] arbeitnow--jobs — only page 1 is fetched, so `matched` silently under-reports and `source_total` is the page size**
- Input: any keyword that appears only on page ≥ 2, e.g. `{"query":"<term-not-on-page-1>","limit":20}`
- Observed (code + API evidence): the API returns 300 rows plus `links.next = …?page=2`; the handler fetches only `https://www.arbeitnow.com/api/job-board-api` and returns `source_total: 300` (the per-page cap, not the corpus) and `matched` counted within page 1. Expected: either follow `links.next` for a bounded number of pages or label the fields as page-scoped, so a zero-match answer is not mistaken for "no such jobs".
- File: `src/free-data.mjs:74-81`.
- Fix: loop `links.next` up to e.g. 5 pages (stop early once `n` jobs are collected) and add `pages_scanned`/rename to `page_total`; at minimum document page-1-only in the description.

**D8 [low] tranco--rank — mixed-case domains are rejected instead of normalised**
- Input: `{"domain":"Example.com"}`
- Observed: `invalid_input` (pattern `^[a-z0-9.-]{3,253}$`). Expected: `example.com` handled (domains are case-insensitive), or a clear "lowercase the domain" message.
- File: `src/free-data.mjs:51` (pattern), handler at 105.
- Fix: lowercase in the handler and loosen the pattern to `[A-Za-z0-9.-]`, or document the lowercase requirement in the field description.

**D9 [low] sec-edgar--company-facts — `sample_tags` samples only the first taxonomy**
- Input: `{"cik":"320193"}`
- Observed: `taxonomies:{"dei":2,"us-gaap":512,"ffd":6}` but `sample_tags:["EntityCommonStockSharesOutstanding","EntityPublicFloat"]` (the 2 `dei` tags) — the 512 `us-gaap` tags are never sampled. Expected: a sample across taxonomies (or a field named `sample_tags_dei`).
- File: `src/free-data.mjs:101`.
- Fix: flatMap the first N tag names of every taxonomy, or label the field per-taxonomy.

**D10 [low] jina--reader — `url` is the proxy request, not the caller's URL; `truncated` ignores the byte cap**
- Input: `{"url":"https://example.com"}`
- Observed: `url:"https://r.jina.ai/https://example.com"`; `truncated` only compares the 40k char clip against `doc.text.length` and ignores `doc.truncated` (byte cap). Expected: the target URL (the field users can act on) and `truncated || doc.truncated`.
- File: `src/free-data.mjs:69`.
- Fix: return the input `url` and, if useful, `via: doc.finalUrl`; include `doc.truncated` in the flag.

**D11 [low] vies--vat-check — an unknown member-state code becomes a silent `valid:false`**
- Input: `{"country":"ZZ","vat":"DE811569869"}`
- Observed: success `{valid:false,name:"---",address:"---"}`. Expected: `invalid_input` ("ZZ is not an EU member state") or the `userError`/`isValid` pair surfaced, so a caller can tell "not an EU country" from "number not registered".
- File: `src/free-data.mjs:112-114`.
- Fix: allow-list EU prefixes (or surface `userError`/`requestIdentifier`); return `invalid_input` for non-EU codes.

## Unknowns / limits

- **Handler-level only.** The suite bypasses the HTTP router and MCP envelope by design; the schema step is mirrored from `core.run` (`src/core.mjs:258`), so `invalid_input` results are the same object the API would see, but status codes/headers were not exercised.
- **429 policy.** Tranco skips a case when a 429 is confirmed by a raw probe (none occurred in the final run; 429s occurred in earlier bursts). Arbeitnow is fetched once and replayed because 9 rapid live fetches trigger a Cloudflare 429; its real 429 path is therefore covered by the shared `jsonDoc` stub only, not end-to-end.
- **Pagination finding D7 is read from code + API `links.next`, not an asserted case** (it would need a keyword known to be only on page 2 — inherently unstable).
- **Tranco 253-char boundary** is asserted at validation only; the live 404 was observed manually as `upstream_invalid` (same root as D3) but not asserted, to conserve the rate budget.
- **Upstream variance.** VIES latency ranged 0.16–2.4 s and its `---` masking means `name`/`address` content cannot be asserted. SEC and jina content is live and can change; assertions are shape/known-token based. Jina serves cached snapshots (its own warnings vary between calls).
- **Payload cap** is measured on the JSON the handler returns (≤ 64 KB). Jina's clip is 40,000 UTF-16 chars — a page of multibyte text could exceed 64 KB of bytes even though `markdown.length` is 40k; the observed max was 40,806 B.
- **Clock**: the host clock is 2026-12-12, so Arbeitnow `created` is asserted to be in 1.6e9–2.1e9 epoch seconds (verified 1,797,080,135).
- **Not tested**: concurrency/load, idempotency/metering, DNS-rebinding TOCTOU in `assertPublicUrl` (pre-existing `shortcut:` comment at `src/tools.mjs:56-58`), and the `yahoo-finance-free` endpoint (outside this group).
- **No PII/secret leakage observed**: VIES returns only the registered business name/address (masked to `---` here); SEC/Arbeitnow/Tranco responses contain no credentials and no personal contact data. Jina passes through whatever the target page shows, by design.
