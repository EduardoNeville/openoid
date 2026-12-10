# 09 — HTTP connector executor

Slice: the transport that turns catalog rows into live upstream calls. Files:
`src/executor.mjs`, `src/providers.config.mjs`, `test/executor.test.mjs`.
Nothing in `src/core.mjs`, `src/tools.mjs`, `src/db.mjs`, `src/catalog.mjs` or the running service was modified.

## 1. Contract (as implemented)

```js
executeHttp({ spec, provider, input }) -> { status, url, body }
```

| piece | shape | source |
|---|---|---|
| `spec` | `{ method:"GET"\|"POST", path:"/search", query:["q"], body:["limit"], pathParams:["id"] }` | `endpoints.spec` (JSON) |
| `provider` | `{ id, base_url, auth:{in,name,prefix,env}\|null }` | `providers` row (`core.mjs:310-317`) |
| `input` | validated object from `validateInput` | `core.mjs:236` |
| `body` | parsed JSON when the response is JSON, else text capped at 1 000 000 chars | `executor.mjs:163-171` |
| `url` | final URL after redirects, with the credential replaced by `[redacted]` | `executor.mjs:171` |

Errors are `ToolError` (`tools.mjs:8`) so `core.mjs` keeps the code, marks the run failed and refunds (`core.mjs:280-289`):

| code | when | `details` |
|---|---|---|
| `provider_not_configured` | no base_url (`reason:"no_base_url"`), no auth (`"no_auth"`), unknown style, auth without env, or `process.env[env]` unset (`"missing_credential"`, `env`), query auth on plain http (`"insecure_query_auth"`) | `executor.mjs:40-51,98` |
| `upstream_error` | non-2xx, transport failure (`status:0`), cross-origin redirect, https→http downgrade, >5 redirects, unreadable body | `executor.mjs:129,135,139,142,159,162` |
| `timeout` | the single `AbortSignal.timeout(20_000)` fired | `executor.mjs:111,127` |
| `blocked_target` | `assertPublicUrl` refused the target (loopback, RFC1918, metadata, …) | `tools.mjs:58`, called at `executor.mjs:116` |
| `invalid_spec` | bad method/path, non-array query/body/pathParams, missing path param, unresolved `{placeholder}` | `executor.mjs:57-82` |

Auth styles: `header` (`name`, optional `prefix`), `bearer` (`Authorization: Bearer …`), `query` (`name`), and one addition — `none` for a documented credential-free API. `none` is the only shape not in the frozen contract; it is needed because DeFiLlama and api.kadec0.xyz genuinely have no key, and "no auth ⇒ not configured" would have made 187 endpoints unrunnable by rule rather than by fact.

Behaviour details that the contract did not pin down:
- `spec.path` may contain `?a=b` already; `query` params are appended to it.
- Array input values repeat the key (`?tags=a&tags=b`).
- On 301/302/303 the retry is a GET without body (browser semantics), same-origin only.
- `provider.base_url`/`auth` fall back to `PROVIDER_CONFIG[id]` when the DB row has nulls, so the executor also works before the catalog seed fills those columns.

## 2. Providers (top 12 by `endpointCount`)

Ranking from `https://api.monid.ai/public/v1/providers` (cursor paging, 112 items, fetched 2026-12-08). Endpoint counts are monid's. Each auth style below is read from the provider's own docs, not guessed.

| # | provider | endpoints | base_url | auth | env var | docs (evidence) |
|---|---|---|---|---|---|---|
| 1 | tikhub | 930 | `https://api.tikhub.io` | bearer | `TIKHUB_API_TOKEN` | https://docs.tikhub.io/#api-token-introduction — "Authorization: Bearer your_token" (Method 1, recommended) |
| 2 | everyinfra | 797 | `https://api.everyinfra.com` | bearer | `EVERYINFRA_API_KEY` | https://everyinfra.com/en/docs — "Auth: header Authorization: Bearer \<API key\>. Read the key from the EVERYINFRA_API_KEY environment variable" |
| 3 | anyapi | 334 | `https://api.getanyapi.com` | bearer | `ANYAPI_KEY` | https://getanyapi.com/docs — "Authorization: Bearer \<ANYAPI_KEY\>", run path `POST /v1/run/{sku}` (`/docs/index.md:37`) |
| 4 | dataforseo | 216 | `https://api.dataforseo.com` | header `authorization`, prefix `Basic ` | `DATAFORSEO_AUTH_B64` = base64(login:password) | https://docs.dataforseo.com/v3/auth/ — "Authorization: Basic bG9naW46cGFzc3dvcmQ=" |
| 5 | api.strale.io | 188 | `https://api.strale.io` | bearer | `STRALE_API_KEY` | https://api.strale.io/openapi.json — `BearerAuth`, "Strale API key (starts with sk_live_)" |
| 6 | scrapecreators | 185 | `https://api.scrapecreators.com/v1` | header `x-api-key` | `SCRAPECREATORS_API_KEY` | https://docs.scrapecreators.com — "include your API key in the x-api-key header"; paths are `/v1/…` |
| 7 | litescrape | 176 | `https://api.litescrape.com` | bearer | `LITESCRAPE_API_KEY` | https://litescrape.com/docs/google-search — "Authenticate with an Authorization: Bearer header", paths `/api/…` |
| 8 | defillama | 130 | `https://api.llama.fi` | none | — | https://api-docs.defillama.com — "The free hosts (api.llama.fi, coins.llama.fi, …) never read a key"; Pro is `https://pro-api.llama.fi` + `x-api-key` |
| 9 | serpapi | 124 | `https://serpapi.com` | query `api_key` | `SERPAPI_API_KEY` | https://serpapi.com/search-api — "api_key Required Parameter" |
| 10 | surf | 105 | `https://api.asksurf.ai/gateway` | bearer | `SURF_API_KEY` | https://docs.asksurf.ai/data-api/overview — "Base URL: https://api.asksurf.ai/gateway", "Authorization: Bearer \<API_KEY\>", uses `$SURF_API_KEY` |
| 11 | apify | 62 | `https://api.apify.com/v2` | query `token` | `APIFY_TOKEN` | https://docs.apify.com/api/v2 — "apiKey Query parameter name: token"; Bearer header is the recommended alternative |
| 12 | api.kadec0.xyz | 57 | `https://api.kadec0.xyz` | none | — | https://api.kadec0.xyz/openapi.json — 59 paths, `components.securitySchemes` absent (x402 pay-per-call only) |

Sum: **3 304 / 4 422 endpoints (74.7 %)**, all 12 configured, 0 guessed.

`DEFAULT_PROVIDER_CONFIG = null`: the other 100 providers resolve to no base_url and fail with `provider_not_configured` before any request.

## 3. Path fidelity — the real gate

`attributes.endpoint` in monid is a *monid* route. For some providers it mirrors the upstream path, for others it is a monid invention. A connector is only runnable when base_url + monid path lands on a real upstream route, so each provider was probed (GET, no credential) and the answer read off the status:

| provider | monid path | real upstream request | probe | verdict |
|---|---|---|---|---|
| tikhub | `/api/v1/instagram/v2/fetch_user_info` | same | `401 {"message":"API token is missing…"}` | **parity** |
| api.strale.io | `/x402/v2/dns-lookup` | same (path is in their openapi, 416 paths) | `402` x402 challenge "$0.0324 USDC per call" | **parity**, paid |
| scrapecreators | `/apple-music/artist` | `/v1/apple-music/artist` | `401 {"message":"Invalid API key"}` | **parity** (base carries `/v1`) |
| api.kadec0.xyz | `/v1/defi-tvl` | same | `402` x402 challenge | **parity**, paid |
| surf | `/heatscore/detail` | `/gateway/v1/heatscore/detail` | `200` on `/gateway/v1/market/price?symbol=BTC` (no key, free tier) | needs `/v1` inserted after base |
| litescrape | `/google/news` | `/api/google/news` | `401 {"error":"A valid API key is required."}` | needs `/api` prefix |
| everyinfra | `/jd/shop_info` | `POST /api/v1/social {platform:"jd",action:"shop_info",params:{…}}` | `405` "GET is not supported on /api/v1/social … listed in GET /openapi.json"; that openapi lists 816 capabilities | needs dispatch-body adapter |
| anyapi | `/email_finding.dropleads` | `POST /v1/run/email_finding.dropleads` | `/v1/run/instagram.hashtag_recent_posts` → `401 {"error":"missing credential"}` | needs `/v1/run/` rewrite |
| dataforseo | `/labs/keyword-ideas` | `/v3/dataforseo_labs/google/keyword_ideas/live` | offering `docUrl` is exactly the real path | needs per-endpoint mapping from `attributes.docUrl` |
| defillama | `/api/protocols` | `/protocols` | `/api/protocols` → `404 "Route not found"`; `/protocols` → `200` | needs `/api` stripped |
| serpapi | `/duckduckgo/maps` | `/search?engine=duckduckgo_maps` | `/duckduckgo/maps` → `404`; their docs page shows `serpapi.com/search?engine=duckduckgo_maps` | needs path→engine mapping |
| apify | `/damilo/google-shopping-apify` | `/v2/acts/{actor}/run-sync-get-dataset-items` | `/v2/acts` → `401 {"type":"token-not-provided"}` | needs API-shape adapter |

Runnable counts:

| state | endpoints | share | note |
|---|---|---|---|
| runs today with an API key, path parity verified | 1 115 | 25.2 % | tikhub 930 + scrapecreators 185 |
| + 245 x402-gated endpoints (parity, but need a wallet signature the executor does not do) | 1 360 | 30.8 % | strale 188, kadec0 57 |
| + 1 944 after the path rewrite per provider (or when the catalog loader stores real upstream paths) | 3 304 | 74.7 % | everyinfra, anyapi, dataforseo, litescrape, defillama, serpapi, surf, apify |
| unconfigured (no public docs researched in this slice) | 1 118 | 25.3 % | 100 providers |

Verified end-to-end through the frozen core path, on a throwaway DB (`/tmp/openoid-executor-check.db`): an `http` endpoint row for `defillama /chains` returned `status:"ok"`, upstream `200`, 441 parsed items, wallet debited 1 000 µUSD; a provider row with no base_url/auth failed with `RunError 422 provider_not_configured {"reason":"no_base_url"}` and the wallet was refunded to the same balance.

## 4. Security

- **SSRF.** `assertPublicUrl(provider.base_url + path)` runs before *every* hop (`executor.mjs:116`), not just the first. It blocks loopback, RFC1918, link-local/cloud-metadata `169.254.0.0/16`, CGNAT, multicast and the equivalent IPv6 ranges by resolved address, and rejects URLs with embedded credentials (`tools.mjs:41-63`). Errors surface as `blocked_target` and no socket is opened — asserted in `test/executor.test.mjs` (`blocked_target` + `calls.length === 0`).
- **Redirects.** `redirect:"manual"`, max 5, same-origin only, and an `https → http` downgrade is refused (`executor.mjs:132-143`). A cross-origin redirect is an `upstream_error`, so `x-api-key`/`Authorization` can never be forwarded to a host that was not vetted.
- **Credential handling.** Secrets live only in `process.env`; the DB stores the env var *name*. A query credential is refused on a non-https base_url (`insecure_query_auth`, checked before the request, `executor.mjs:98`), and the returned `url` is redacted so `runs.output` never stores a live key (`executor.mjs:171`). Error `details` carry status + first 500 chars of the body, never headers. Nothing is logged.
- **Caps.** 1 000 000-byte response cap enforced while streaming (a truncated body is returned as text, not parsed) and one `AbortSignal.timeout(20_000)` shared by every hop, mapped to `timeout` so `core.mjs` refunds.
- **Metering integrity.** Charge-then-refund is unchanged: every path that can fail throws a `ToolError` (`core.mjs:289`), which becomes a `RunError` and a refund. A partially-read upstream body is counted once, never twice.
- **No retries.** A 429/5xx becomes `upstream_error`; the caller can re-run with an `idempotency_key` and `core.mjs` replays instead of re-billing. Blind retries would bill twice and hammer the upstream.

## 5. Verification

```
$ node test/executor.test.mjs
executor ok — 12 providers configured, fetch stubbed
```

Covers: unconfigured (no base_url / no auth / missing env) with zero fetches; header, bearer and query auth placement; `{id}` and `:city` path params with URL encoding; body-only params kept out of the URL; array query repetition; upstream 500 → `upstream_error` with `{status,body}`; cleartext query credential refused; loopback refused; JSON sniffing on `text/plain`; the 1 MB cap; credential redaction in the returned URL; every `PROVIDER_CONFIG` entry has https base_url, https docs_url and a known auth style.

Live sanity (real network, single GETs, no credentials spent):

```
defillama 200 https://api.llama.fi/chains body: array(441)
tikhub nocred: provider_not_configured { reason: 'missing_credential', env: 'TIKHUB_API_TOKEN' }
serpapi badkey: upstream_error {"status":401,"body":"…Invalid API key…"}
```

## Unknowns / limits

- **Path mapping is the remaining work, and it is per provider**: 8 of the 12 need a rewrite (prefix, dispatch body, or `engine=` parameter) before their endpoints hit a real route. Evidence is in §3; only tikhub and scrapecreators are path-clean today.
- A `401`/`402` proves host + path prefix, not that all 930 (or 185) monid paths are individually correct. Only one path per provider was sampled.
- `x402`-only providers (strale `/x402/*`, kadec0) answer `402 Payment required`; the executor has no wallet and surfaces that as `upstream_error`. Making them runnable needs an x402 signer, which is a separate slice.
- No credential was used for any provider, so auth *placement* is proven only by stub tests plus docs; no live 200 through a real key was observed (serpapi 401 is the deepest live check).
- Provider env var **names are ours** (except `EVERYINFRA_API_KEY` and `SURF_API_KEY`, which the vendors name themselves); nothing in the docs pins `TIKHUB_API_TOKEN` etc.
- `attributes.docUrl` was `null` on every sampled offering for tikhub, anyapi, defillama and scrapecreators (1 579 endpoints), so those catalog rows lose the per-endpoint doc link.
- Response bodies over 1 MB are returned truncated as text even when their content type is JSON (defillama `/protocols` is 9.8 MB) — a streaming JSON parser or a per-endpoint limit is the upgrade path.
- `spec.body` on a GET is silently dropped; no provider in the sample needs a GET body, but nothing enforces it.
- DNS-rebinding TOCTOU between `assertPublicUrl` and `fetch` is inherited from `tools.mjs:56-57` and unchanged here.
- Only the top 12 providers were researched; the 100 remaining (1 118 endpoints, 25.3 %) have no config. Several are monid-native x402 gateways (`api.strale.io`, `api.kadec0.xyz`-style) with no developer-facing docs, so they may never be directly runnable.
