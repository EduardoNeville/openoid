# Audit — crypto / finance free endpoints (7)

**Worktree:** `/home/eduardoneville/projects/openoid-audit` · **branch:** `audit/free-modules` · **HEAD:** `01a4cb4`
**Source state during audit:** `src/free.mjs` and `src/free-registry.mjs` were *dirty* (parent fixes landing while this suite ran). Measurements below are against that working tree, 2026-12-12.
**Suite:** `test/audit/finance.test.mjs` — `node test/audit/finance.test.mjs` (45 cases, ~35 s when the upstreams behave).
**Result of the recorded run:** **34 pass · 10 fail · 1 skip.**

Environment notes that shaped the run: CoinGecko's demo tier throttles hard per minute (429s → retries then `skip`, never a failure for the throttle itself); Yahoo intermittently answers `Edge: Too Many Requests` (23-byte text body) from this host, which surfaces as a typed `upstream_invalid` and is skipped; Coinbase and Binance front the API with a WAF that answers 403 + HTML to hostile path segments.

## Per-endpoint results

| endpoint | cases | pass | fail | skip | max latency | max payload | defects |
|---|---|---|---|---|---|---|---|
| `coingecko--ping` | 3 | 3 | 0 | 0 | 321 ms | 34 B | D4 |
| `coingecko--simple-price` | 7 | 5 | 1 | 1¹ | 427 ms | 78 B | D1, D5 |
| `binance--ticker-price` | 8 | 5 | 3 | 0 | 2 756 ms² | 45 B | D1, D2 |
| `coinbase--spot-price` | 7 | 4 | 3 | 0 | 2 001 ms² | 52 B | D3, D6 |
| `frankfurter--latest` | 8 | 5 | 3 | 0 | 1 312 ms² | 428 B | D1 |
| `defillama-free--protocols` | 3 | 3 | 0 | 0 | 1 853 ms | 3 948 B | — |
| `yahoo-finance-free--chart` | 8 | 8 | 0 | 0 | 242 ms | 1 168 B | — |
| cross-source BTC-USD (3 sources) | 1 | 1 | 0 | 0 | 445 ms | — | — |

¹ the CoinGecko `NASTY_INPUTS` case skipped this run because all 10 probes were throttled; an earlier run executed it and failed it (same root cause as D1).
² nasty-input case: 10 sequential upstream round-trips. Single-call latency is 200–470 ms.
Payload caps: nothing came near 64 KB (largest 3 948 B). Latency caps: nothing over 5 s; `defillama-free--protocols` is the slowest steady-state call (1.1–2.1 s) because it downloads the full ~9.9 MB protocol list to return 20 rows.

## DEFECTS

### D1 — [high] `binance--ticker-price`, `frankfurter--latest`, `coingecko--simple-price` | non-2xx upstream bodies are returned as successful empty payloads

- **Symptom:** the handler never looks at `doc.status`; it parses whatever body came back. Bodies that carry no `error` key (`{"code":-1121,"msg":"Invalid symbol."}`, `{"message":"not found"}`, `{"status":{"error_code":429,…}}`, `{}`) sail through `parseJson` and the mappers turn them into an object full of `undefined` — which serialises to `{}`. A caller cannot tell "no such pair" from "the symbol is worthless", and `core.run()` records the run as `ok` (`src/core.mjs:295-298`).
- **Exact inputs → observed vs expected**
  - `binance--ticker-price {"symbol":"NOSUCHPAIR"}` → observed `{}` (`symbol`/`price` `undefined`); expected `not_found`.
  - `frankfurter--latest {"base":"XYZ"}` → observed `{}`; expected `not_found`.
  - `frankfurter--latest {"base":"EUR","symbols":"ZZZ"}` → observed `{}`; expected `not_found`.
  - `coingecko--simple-price {"ids":"not-a-real-coin-xyz","vs_currencies":"usd"}` → observed `{}` (upstream 200 `{}`); expected `not_found` for an id list with no hits.
  - `coingecko--simple-price` under throttle → observed `{"status":{"error_code":429,"error_message":"You've exceeded the Rate Limit…"}}` returned as price data; expected `rate_limited`.
- **Where:** `src/free.mjs:295-298` (`parseBinanceTicker`), `src/free.mjs:276-283` (`parseFrankfurter`), `src/free.mjs:290-293` (`parseCoinGeckoSimplePrice`), handlers `src/free.mjs:483-487`, `:464-469`, `:477-481`. Root cause: `fetchDoc` returns `status` (`src/tools.mjs:93`) and no finance caller reads it; `parseJson` (`src/free.mjs:152-164`) only rejects non-JSON and `{"error":…}`.
- **Suggested fix:** in `parseJson`/the handlers, reject `doc.status >= 400` → `not_found` for 404, `rate_limited` for 429, `upstream_error` otherwise; then assert the mapped payload is non-empty (`if (!out.symbol || !out.price) throw new ToolError('not_found', …)`, same for `base`/`rates`, and "at least one requested id present" for CoinGecko).

### D2 — [med] `binance--ticker-price` | `price` is a string, not a number

- **Symptom:** upstream sends `"price":"48101.85000000"` and the mapper copies it verbatim, so the only price endpoint in this group with a string type is also the one every consumer must `Number()` before using. `coinbase--spot-price` has the same shape (D3), while `coingecko--simple-price` returns numbers — three price endpoints, three conventions.
- **Exact input:** `{"symbol":"BTCUSDT"}` → observed `price: "48101.85000000"` (string); expected `48101.85` (finite positive number).
- **Where:** `src/free.mjs:295-298`.
- **Suggested fix:** `price: Number(data.price)` plus a finite/positive guard that throws `upstream_invalid` if it fails.

### D3 — [med] `coinbase--spot-price` | `amount` is a string, not a number

- **Symptom:** same type drift as D2; a caller that sums or compares `amount` without coercion gets string concatenation.
- **Exact input:** `{"base":"BTC","currency":"USD"}` → observed `amount: "48089.445"`; expected `48089.445`.
- **Where:** `src/free.mjs:300-307`.
- **Suggested fix:** `amount: Number(data.data.amount)` with the same guard.

### D4 — [med] `coingecko--ping` | a 429 body becomes `{ gecko_says: undefined }`

- **Symptom:** the health check reports success while returning a missing value; `JSON.stringify` then drops the key entirely, so the caller receives `{}` from an endpoint whose whole contract is one string. Observed live when the demo tier throttled mid-run (determinism case: first call `{gecko_says:"(V3) To the Moon!"}`, second call `{gecko_says:undefined}` → shape mismatch).
- **Exact input:** `{}` (no input) → observed on 429 `{ gecko_says: undefined }` / `{}`; expected `{"gecko_says":"(V3) To the Moon!"}` or a typed `rate_limited`.
- **Where:** `src/free.mjs:285-288` (`parseCoinGeckoPing`), handler `src/free.mjs:471-475`; no status check.
- **Suggested fix:** same status check as D1, plus `if (!out.gecko_says) throw new ToolError('upstream_invalid', …)`.

### D5 — [low] `coingecko--simple-price` (and all guarded parsers) | error messages embed raw upstream HTML

- **Symptom:** when an upstream answers with an HTML block page, the typed message contains a 60-char slice of that HTML (`upstream returned a non-JSON body: <html> <head> <title>Coinbase</title> …`). The response is JSON so it is not executed, but markup in an API error string is how downstream clients end up rendering it. Also triggered for `coinbase--spot-price` with `<script>` / SQL-shaped `base` and `currency` values (Cloudflare HTML).
- **Exact inputs:** `coinbase--spot-price {"base":"<script>alert(1)</script>","currency":"USD"}`, `{"currency":"line1\nline2\r\nline3"}` → observed message contains `<html>`, `<!DOCTYPE html>`; expected a plain-text summary (`upstream returned a non-JSON body (text/html, 403)`).
- **Where:** `src/free.mjs:156-159`.
- **Suggested fix:** report `content-type`/status/length instead of body bytes, or strip `<`/`>` and collapse whitespace before slicing.

### D6 — [low / residual] `coinbase--spot-price` | `data.data.base` is dereferenced without a guard

- **Symptom:** during the audit this produced a raw `TypeError: Cannot read properties of undefined (reading 'base')` (no `.code` → HTTP 500 at `src/core.mjs:312`). That path is now intercepted because Coinbase's 404 body carries `error` and `parseJson` throws; but any 200/4xx JSON that has neither `error` nor `data` still crashes the mapper the same way.
- **Exact input that used to reproduce:** `{"base":"ZZZ","currency":"USD"}` (before the in-flight `parseJson` change landed).
- **Where:** `src/free.mjs:300-307`; also `src/free.mjs:302` reads `.data` twice without a check.
- **Suggested fix:** `const d = data.data; if (!d?.base || !d?.amount) throw new ToolError('upstream_error', 'Coinbase returned no price data for this pair');`

## Observations (not defects)

- `coingecko--simple-price` returns exactly what CoinGecko returned — no trimming, no allow-list of fields, so any future upstream envelope (e.g. the 429 object, D1) flows straight through.
- `frankfurter--latest` with `symbols: ""`/whitespace means "no filter" and returns all rates. Treated as a sane degraded result, not a defect.
- `defillama-free--protocols` pulls the entire ~9.9 MB protocol list per call (1.1–2.1 s) to return 20 rows; `count` (9 237) is the upstream total, `top` is 20. Sorting and TVL types check out.
- `yahoo-finance-free--chart` is the only endpoint in the group with a strict symbol pattern (`^[A-Za-z0-9.^=-]{1,15}$`) and a closed `range` enum; every hostile symbol is rejected as `invalid_input` before a URL is built, and the bogus ticker maps to a genuine `not_found`.
- Cross-source check passed: Binance/Coinbase/CoinGecko BTC-USD agreed well inside 5% (spread ≈ 0.1%).

## Unknowns / limits

- **Moving target:** `src/free.mjs` changed under the audit (a `parseJson` guard landed mid-session, which fixed a raw `TypeError` in `parseCoinbaseSpot`). Line numbers are valid for HEAD `01a4cb4` + the dirty tree on 2026-12-12; re-check before patching.
- **Rate limits change the counts:** CoinGecko's demo tier can turn the `simple-price` abuse case into a skip and can flip the `ping` determinism case between pass/fail. The throttle itself is never scored as a failure; the *leak of the throttle body as data* (D1/D4) is.
- **No numeric inputs exist in this group**, so minimum-1/minimum/maximum/maximum+1 boundary cases are N/A; the enum boundary is covered by `yahoo-finance-free--chart` `range`.
- Price plausibility bands are deliberately wide (BTC 100–10 000 000, EUR/USD 0.5–2). A genuine market dislocation outside those bands would be reported as a failure.
- Only three sources are cross-checked for BTC-USD (no independent reference feed); a correlated error in all three would pass.
- Coinbase/Binance WAF responses depend on geography and rate-limit posture of the host, so the exact 403-HTML-vs-JSON mix in the nasty-input matrix can differ per machine.
- No load/soak testing; these are single-shot calls. `defillama-free--protocols` latency on a slow or congested link could cross the 5 s cap, which the suite would flag.
