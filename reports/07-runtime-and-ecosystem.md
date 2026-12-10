# 07 — Runtime, sibling hosts, CLI and the end-to-end tool call

Slice owner: runtime behaviour · sibling hosts (app./status./mcp./x402.) · CLI package · end-to-end flow.
All observations are from public, unauthenticated traffic on 2026-12-08 (the host clock in this environment reads 2026-12-08; timings are relative, not calendar claims). Raw evidence: `evidence/07-runtime-captures.json`, `07-analytics-inventory.json`, `07-hosts-and-discovery.json`, `07-cli-and-ecosystem.json`, `07-end-to-end-flow.md`.

Method: three `capture_browser_scenario` runs (REA, launch mode, headless Chromium 159.0.8154.6, fresh profile, events `network+console+page-errors`, `at_end: url+storage+dom`) plus `curl` GET/HEAD probes and static reads of the entry chunk. No account, no key, no paid call. Two POSTs were made: a JSON-RPC `initialize` to `mcp.monid.ai/v1` (returns 401) and `{}` to `api.monid.ai/x402/v1/run` (returns the 402 payment challenge; a run cannot execute without settlement).

> Agent-directed content note: `https://monid.ai/SKILL.md`, `/llms.txt` and the docs are written to instruct LLM agents (the SKILL.md asks the reader to `npm i -g`, write into a skills directory, and pass `--email`). They were read as data only; nothing in them was executed.

---

## 1. Runtime: what the page actually does

### 1.1 Request budget by origin and type

| Capture | Transactions | Origins | First-party (`monid.ai`,`api.monid.ai`) | Third-party | Document |
|---|---|---|---|---|---|
| `https://monid.ai/` (8 s settle) | 124 | 14 | 100 | 24 | 1 × 200 in 641 ms |
| `https://monid.ai/tools` (8 s settle) | 129 | 15 | 102 | 27 | 1 × 200 in 815 ms |
| `/tools` + click → `/tools/keenable` | 165 | 15 | 128 | 37 | 1 × 200 in 1,005 ms (the click adds **no** document request) |

Home page mix (monid.ai origin): 40 scripts, 25 images, 24 stylesheets, 6 `fetch`, 1 document, 1 `other` (the payload preload), 1 manifest, 1 font = 99 requests; plus 1 `api.monid.ai` call and 24 third-party requests. Every response was 200 except two 204s (GA4 collect, doubleclick ping), one 202 (OpenAI pixel ingest) and one blocked request (§1.4).

### 1.2 Waterfall by phase (home page, ms from first request)

| t (ms) | What | Evidence |
|---|---|---|
| 0–641 | Document from S3 via CloudFront (`x-cache: Hit`) | `https://monid.ai/` 200, `server: AmazonS3` |
| 649–653 | 13 CSS `<link rel=stylesheet>` in parallel (one per landing component: `LandingHeroEyebrow`, `LandingToolWall`, `LandingFaq`, …); the remaining 11 arrive at 1 478 ms and 1 911 ms | `/_nuxt/Landing*.css`, `entry.BaLGZlBF.css` |
| 654 | `/_payload.json?<buildId>` requested as resource type **`other`** — a `<link rel="preload" as="fetch" crossorigin>` in `<head>`, not a JS fetch | `<link rel="preload" as="fetch" … href="/_payload.json?c5d77f59-…">` in raw HTML; transaction type `other` |
| 654–661 | 26 ES-module chunks in one burst (entry `yL4x37J6.js` 617 KB + Vite `__vitePreload` deps); 14 more in the second wave | `/_nuxt/*.js` |
| 663 | `manifest.json` | 200 |
| 1084–1095 | hero brand logo, first woff2 font | `logos/brands/hermes.png`, `_fonts/…woff2` |
| 1478–1517 | lazy route CSS (`index.BNSNh9qs.css`) + first provider logos |  |
| 1852 | **only API call of the first paint**: `GET https://api.monid.ai/public/v1/stats` (158 ms) — feeds the live counters | live body elsewhere in this report: `{"endpointCount":4422,"providerCount":112}` |
| 1910–1920 | second wave: 14 JS + 10 CSS for the pages linked in the header (`rankings`, `blog`, tool cards) + `/_nuxt/builds/meta/<buildId>.json` (Nuxt app-manifest / stale-build check) |  |
| 2213–2214 | **payload prefetch** for `/`, `/tools`, `/rankings`, `/blog` | §1.3 |
| 2468–2881 | third-party tags: Meta pixel, OpenAI pixel, X pixel, PostHog (+4 PostHog static scripts), Google remarketing pixel | §2 |
| 2481–2482 | `api.iconify.design` icon JSON (page icon names leave the origin) |  |
| 4109 | OpenAI pixel event POST (202) |  |
| 12 373 | capture end |  |

The `/tools` page shifts the same phases: document 815 ms, payload preload at 640 ms, second chunk wave 3.1 s, and **two** API calls at 2 115 ms (`/public/v1/stats` 174 ms, `/public/v1/categories` 177 ms). Tool categories are therefore rendered client-side against the public API, not baked into the payload only.

### 1.3 Nuxt payload extraction and prefetch behaviour (the interesting part)

* Every page ships a `<script id="__NUXT_DATA__" data-src="/_payload.json?<buildId>">` whose inline payload is **tiny** (516 B on `/`: app state, path, `prerenderedAt`). Route data lives in the per-route `_payload.json` (69 B for `/`, 103,514 B for `/tools`).
* `<link rel="preload" as="fetch" href="/_payload.json?<buildId>">` in `<head>` fetches the payload immediately (resource type `other`).
* The bundled NuxtLink defaults are `{prefetch:!0, prefetchOn:{visibility:!0}}` (string found in the entry chunk). Observed consequence: **only links in the viewport are prefetched, and only their payload + component chunks**.
  * Home header has 4 internal links (`/`, `/tools`, `/rankings`, `/blog`); exactly those 4 payloads were fetched. The links that only appear in the footer (`/affiliates`, `/compare`, `/tutorial`, `/built-with/`, `/legal/*`) were **not** prefetched → prefetch is viewport-scoped, not manifest-scoped.
  * `/tools` prefetched only provider cards rendered in the first rows — 3 in the 8 s capture (`keenable`, `search1api`, `vyra`) and 5 in the nav capture (`heygen`, `keenable`, `mrscraper`, `search1api`, `vyra`) — never the 1 832-item catalogue.
* **Duplicate payload fetches are systemic**: the current route's payload is re-fetched after paint — `/` 3× (preload at 654 ms, then two 3 ms cache hits at 2 213 ms), `/tools` 2× in the 8 s capture and 4× in the nav capture — and on `/tools` two byte-identical `/_payload.json` requests were issued in the same millisecond (209.6 ms and 209.9 ms). Payload requests per capture: 6 (home), 9 (tools), 19 (nav), of which the second-route ones are prefetches of `/`, `/tools`, `/rankings`, `/blog` plus visible tool cards.
* Build identity is stable: `/_nuxt/builds/latest.json` = `{id: c5d77f59-b26a-4c96-bb96-de6f2f406bbd, timestamp: 1796699245395}`, identical to the build id embedded in every page and in the payload query string.

### 1.4 Console, page errors, failures

* **Zero console messages and zero page errors** in all three captures (the `console` and `page-errors` families were requested; only network records were produced). Not proof that the channels work, but no error surfaced in the hydrated app.
* One failed request: `connect.facebook.net//log/error?e=[Meta pixel] Bot traffic detected and blocked - pixel_id: 1010344554743905` (`request-failed`, image) — Meta explicitly refuses headless traffic; the other four vendors do not.

### 1.5 Client-side navigation (no document request)

`/tools` → click `a[href="/tools/keenable"]` (DOM action `click`, css locator):

| t (ms) | Request |
|---|---|
| 8 669 | `GET /tools/keenable/_payload.json?<buildId>` — 2 ms (memory cache, prefetched earlier) |
| 8 761 | `GET https://api.monid.ai/public/v1/endpoints?category=keenable&limit=24` — **1 177 ms** |
| 8 762 | `GET …/endpoints?category=keenable&limit=24&tags=free%2Cpromotion` — 1 161 ms |
| 8 762 | `GET …/public/v1/resources?category=keenable` — 39 ms |
| 8 878 | new prefetch burst for the now-visible links (`/`, `/tools`, `/rankings`, `/blog`, `/tools/search`) |

No document request, no full HTML: the URL changed and the DOM was replaced client-side (final DOM 276,313 B vs 446,968 B on `/tools`). GA4 sent **no** `page_view` for this navigation; the X pixel sent 8 more `adsct` pings (`eci=2`, `cv=100&1`); PostHog's router hook (`page:finish`) covers SPA pageviews.

### 1.6 Comparison with the saved capture (`/tmp/rea-monid/scenario-net.json`)

Prior capture: 125 transactions, 375 events, 14 origins, 9.8 s. Mine: 124 transactions, 372 events, same 14 origins. The **only** differences are per-session identifiers (GA `cid`, `twpid`, `event_id`) and one extra GA `scroll` (90 %) event in the older run. Request inventory is reproducible; the runtime is stable across runs.

---

## 2. Analytics and ads inventory (no consent gate anywhere)

| Vendor | Origin(s) | Wiring | What is sent (names only) | Fires before consent |
|---|---|---|---|---|
| **GA4** `G-XPM6E0XRGJ` | `googletagmanager.com/gtag/js`; `region1.analytics.google.com/g/collect`; `stats.g.doubleclick.net/g/collect`; `google.es/ads/ga-audiences` (remarketing pixel) | **inline `<script>` in `<head>`**, outside the Nuxt bundle: `gtag('js',…)`, `gtag('config','G-XPM6E0XRGJ')` | `en=page_view` (+`_fv=1`), `en=scroll&epn.percent_scrolled=90`, an `_s=2 …AEAAAGQC` form (engaged session/`user_engagement`), `gcd=13l3l3l2l1l1`, `npa=1` | ✅ (gtag at 641 ms, first collect at 1 232 ms) |
| **PostHog** `phc_oVaJEWhFsBbRCxeuHJFLddrgEqpc7FYBK6NbVKzrG93R` | `us-assets.i.posthog.com` (config, recorder, surveys, dead-clicks, web-vitals), `us.i.posthog.com/flags` | **Nuxt client plugin** in the entry chunk (`Ly.init(key,{api_host,defaults:'2026-01-30',capture_pageview:false,capture_pageleave:true})`, exposed as `$posthog`) | `$pageview` on init and on `page:finish`; `$pageleave`; `flags/?v=2&ip=0`; autocapture, session recording, surveys, web-vitals scripts | ✅ |
| **Meta Pixel** `1010344554743905` | `connect.facebook.net/en_US/fbevents.js`, `/signals/config/1010344554743905` | Nuxt client plugin (entry chunk): `fbq('init')` + `fbq('track','PageView')` | `PageView`, `trackCustom SkillCopied`, `trackCustom GoOpenClaude {slug,target}` | ✅ (blocked as bot here) |
| **X/Twitter pixel** `reiz4`, `reizp`, `reizt`, `rejv2` | `static.ads-twitter.com/uwt.js`; `t.co/1/i/adsct`, `analytics.twitter.com/1/i/adsct` | Nuxt client plugin: `twq('config', id)` ×4 | 8 pings per page load (`eci=3`), 8 more after SPA nav (`eci=2`, `cv=100&1`) | ✅ |
| **OpenAI pixel** `W9MRrA1vYq2zadVhNtQRZL` | `bzrcdn.openai.com/sdk/oaiq.min.js`, `/pixel-config/v1/<id>.json`; `bzr.openai.com/v1/sdk/events` | Nuxt client plugin: `oaiq('init',{pixelId,debug:false})`; `oaiq('measure','custom',{…},{custom_event_name:'skill_copied'})` | one `POST …&ec=2` (202) | ✅ |
| *(unattributed)* | — | first-party script | `__obref` cookie (Secure, SameSite=None) | ✅ |

* **No consent manager exists.** Zero `consent`/`gdpr` strings in the hydrated DOM; no CMP origin; GA runs without `gtag('consent','default')` (the `gcd=13l3l3l2l1l1` parameter advertises "granted"); all pixel plugins initialise unconditionally on hydration. **All five trackers fire on first paint for a cold, consent-free visitor**, and set `_ga`, `_ga_XPM6E0XRGJ`, `_fbp`, `_twpid`, `_twsid`, `ph_…_posthog` plus `lastExternalReferrer` in localStorage.
* PostHog is bundled **into the entry chunk** (617 KB) including session recording, which is the single largest performance cost on the marketing site.
* Attribution parameters read by the PostHog plugin and stored as session properties: `utm_*`, `gclid`, `gad_source`, `gbraid`, `wbraid`, `fbclid`, `twclid`, `msclkid`, `ttclid`, `li_fat_id`, `rdt_cid`.
* `api.iconify.design/lucide.json?icons=…` and `simple-icons.json?icons=…` disclose the icon names of each page to a third party on every render.

---

## 3. Sibling hosts (public, unauthenticated)

### 3.1 `app.monid.ai` — the dashboard

| Property | Value |
|---|---|
| Stack | Nuxt **SPA** (empty `<div id="__nuxt">`, single entry `/_nuxt/BNp54DYn.js`, 601 KB, no SSR markup; `/_payload.json` serves index.html; `robots: noindex`; its inline shell cites the `app/spa-loading-template.html` convention of a **Nuxt 4** layout) |
| Origin/edge | `server: AmazonS3`, `x-amz-server-side-encryption: AES256`, CloudFront (`x-cache: Hit`, `MAD53-P7`), no `Cache-Control` |
| Build | `be1534ae-d53f-4a2c-8346-eccaabd54d73` (different from the marketing site's `c5d77f59-…`) |
| Login wall | Yes, client-side: Clerk Vue plugin (`clerkPublishableKey: pk_live_Y2xlcmsuYXBwLm1vbmlkLmFpJA` → base64 `clerk.app.monid.ai$`), routes `/auth/sign-in`, `/auth/sign-up`, `/auth/create-organization`, `/oauth/code/callback` |
| Boot sequence (from the inline SPA-loading shell) | `<div id="__nuxt">` is empty; a hand-written `app/spa-loading-template.html` shell stays visible until `app:suspense:resolve`, and it is deliberately kept during `/v1/status`: the comment states "the auth middleware blocks until /v1/status returns 200". A `spa-loading-state.client.ts` plugin swaps the label to "Setting up your workspace" when `useOnboardingGate().state` is `provisioning`/`failed`. `colorMode.preference: "light"` is enforced in `nuxt.config.ts`. |
| Workspace provisioning | Visible states `provisioning` and `failed` plus `/auth/create-organization` imply a per-signup workspace provisioning step before the dashboard renders. |
| Public config | `apiBaseUrl: https://api.monid.ai`, `mcpBaseUrl: https://mcp.monid.ai`, `usagesSlowPollMs: 30000`, `usagesFastPollMs: 1000`, `firstPromoterCid: ""`, same PostHog/Meta/X/OpenAI ids as the marketing site |
| Dashboard routes in the bundle | `/wallet`, `/usage`, `/access`, `/tools`, `/rules`, `/webhooks`, `/resources`, `/resource-files`, `/mint-assets`, `/email-inboxes` |
| Meta description | "Agentic payment platform for data - enabling agents to discover and buy data on demand" / og: "Give your agent money to access anything" |

### 3.2 `status.monid.ai` — Better Stack

* Hosted by **Better Stack** (Rails app: `x-runtime`, `x-request-id`; assets from `cdnjs.betterstack.com`; `wss://direct.betterstack.com/cable`; footer "Powered by Better Stack"). Permissive CSP/feature-policy are Better Stack's own.
* Content: "All services are online", last updated 10:39 UTC, three services — **API 99.995 %**, **Dashboard 100 %**, **Landing Page 100 %**.
* **No public JSON API on the vanity domain**: `/index.json`, `/api/v2/summary.json`, `/summary.json`, `/api/status`, `/history.rss` all return the SPA HTML (or a 301 to `/`). `/incidents.json` (16 KB) is also HTML. Monitoring JSON is only reachable through Better Stack's own app with the page id, which is not exposed.

### 3.3 `mcp.monid.ai` — OAuth MCP

| Probe | Result |
|---|---|
| `GET /` | `200 {"name":"Monid API","odp":"/.well-known/odp","aep":"/.well-known/aep","x402":"/x402/v1/run","mcp":"https://mcp.monid.ai/v1","openapi":"https://monid.ai/openapi.json","docs":"https://monid.ai/docs"}` |
| Transport | `streamable-http` (ODP `mcp[0].type`) |
| `GET /v1` (no token) | `401` + `www-authenticate: Bearer resource_metadata="https://mcp.monid.ai/.well-known/oauth-protected-resource/v1"`; body `{error:"Unauthorized",code:401,errorCode:"UNAUTHENTICATED"}` |
| `POST /v1` JSON-RPC `initialize` (no token) | `401` at the edge, no `mcp-session-id` → the tool list cannot be enumerated anonymously |
| `/.well-known/oauth-protected-resource` (+`/v1`) | `resource: https://mcp.monid.ai/v1`, `authorization_servers: ["https://clerk.app.monid.ai"]`, introspection `…/oauth/token`, `jwks_uri …/.well-known/jwks.json`, PKCE `S256`, `authorization_data_types_supported: ["oauth_scope"]` |
| `/.well-known/oauth-authorization-server` (+`/v1`) | `issuer https://clerk.app.monid.ai`, `authorization_endpoint /oauth/authorize`, `token_endpoint /oauth/token`, `revocation_endpoint /oauth/token/revoke`, `device_authorization_endpoint`, `registration_endpoint https://mcp.monid.ai/oauth/register`, grant types `authorization_code | refresh_token | device_code`, `token_endpoint_auth_methods basic|none|post`, response type `code` |
| `GET /oauth/register` | `404 {"code":404,"errorCode":"NOT_FOUND"}` — the advertised RFC 7591 endpoint does not answer GET (POST deliberately not attempted: it would create client state) |

### 3.4 `api.monid.ai` / `x402.monid.ai` edge

* Both are CloudFront distributions over the same origin: root bodies are byte-identical and share one `x-request-id` (`e7ab733a-…`) in the CloudFront cache. Headers on API responses: `x-request-id`, `x-cache`, `via …cloudfront.net`, `x-amz-cf-pop`, `x-robots-tag: noindex`, `x-xss-protection: 1; mode=block`, `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`, HSTS 1y. No `Server`/`X-Powered-By` (origin runtime not disclosed). `GET /health` is public (`{"status":"ok"}`); `GET /v1/status` and `/v1/health` exist but answer 401, so the dashboard's auth middleware probes `/v1/status` with the Clerk token.
* `https://api.monid.ai/.well-known/{odp,aep}` are served (`application/odp+json`, `application/aep+json`); the same paths on `monid.ai` are S3 404s. So the discovery documents exist only on the API/MCP hosts.
* **x402**: `POST https://api.monid.ai/x402/v1/run` with `{}` → `402`, `content-length: 2`, header `payment-required` = base64 x402-v2 JSON: `resource https://x402.monid.ai/v1/run`, `accepts` = `exact` USDC on Base `eip155:8453` (`0x833589fC…A02913`) and Monad `eip155:143` (`0x754704Bc…b603`), `amount "1000"` (6-decimals ⇒ $0.001), `payTo 0x9D3d9410Be95fa1d230734B961997427fc61D837`, `maxTimeoutSeconds 2100`, extension `sign-in-with-x` (EIP-191, nonce + statement "Sign in to access your run results"). `GET` on the same path is 404 (POST-only).
* Documented floor is **$0.01** per x402 run (`docs/guide/pay-with-x402`); the probe advertised $0.001 because it carried no provider/endpoint, so treat that figure as a placeholder, not a price.

---

## 4. Client tooling: `@monid-ai/cli`

| Fact | Value |
|---|---|
| npm | `@monid-ai/cli@0.2.0` (latest), `dev` tag `0.2.0-dev.20261207075817`; **88 published versions**, 68 of them `-dev.` builds; first publish 2026-04-07, latest 2026-12-03 |
| Package | bin `monid` → `dist/index.js`, `engines.node >=20`, MIT, 3 files in the tarball (Bun bundle). **No runtime dependencies declared** — `ora`, `conf`, `yaml`, `chalk`, `@cliffy/{command,prompt,table}` are devDependencies inlined by `scripts/build.ts` |
| Repo | `github.com/monid-ai/cli`: created 2026-04-07, last push 2026-12-07, 16 stars, 8 forks, 18 open issues, **no README** (npm homepage link renders 404), 19 releases, ~35 `bun test` files |
| Command surface (from `src/index.ts`) | `discover`, `tags`, `inspect`, `run`, `runs {list,get,stop}`, `resources {list,get,events,release}`, `whoami`, `setup`, `skill {get}`, `balance`, `topup`, `wallet {promo-codes list,redeem}`, `keys {add,list,remove,activate}`, `generate_session_id`, `feedback`, `dispute` |
| REST mapping | `POST /v1/discover`, `GET /public/v1/tags`, `POST /v1/inspect`, `POST /v1/run` → poll `GET /v1/runs/{id}`, `POST /v1/runs/{id}/stop`, `GET /v1/resources[/{id}[/events]]`, `POST /v1/resources/{id}/release`, `GET /v1/auth/whoami`, `GET /v1/auth/workspaces`, `GET /v1/wallet/balance`, `GET /v1/wallet/topup`, `POST /v1/wallet/topup/sessions`, `GET /v1/wallet/promo-codes`, `POST /v1/wallet/promo-codes/redeem`, `POST /v1/feedback`, `POST /v1/dispute`, `POST /public/v1/telemetry/skill-setup` |
| HTTP conventions | `Authorization: Bearer monid_<stage>_<secret>` (absent ⇒ anonymous `/public/v1/*`), `X-Monid-Client: cli@<version>`, retries 3× with 250/500 ms backoff **only** for GET/idempotent calls, never for the paid `POST /v1/run`; error envelope `{code,message,errorCode?}`; config in `$XDG_CONFIG_HOME/monid` via `node-conf` |
| Top-up UX | `monid topup -a 20` → `GET /v1/wallet/topup` limits (min $5) → `POST /v1/wallet/topup/sessions` → opens the Stripe hosted checkout URL in a browser |
| Skill | `skills/monid/SKILL.md` ships in the package since v0.2.0; also served at `https://monid.ai/SKILL.md` |

Related public repo: **`monid-ai/monid`** (MIT, 6 371 stars, 825 forks, created 2026-08-26, 5 692 files) — "the connector layer": `connectors/<provider>/endpoints/<name>/…` (36 provider dirs, 290 endpoint tests), `engine/`, `shared/{compiler,core,app-config,logging,testing}`, `scripts/{compile,catalog,publish,drift,estimate,record}.ts`, `config.yml`, `openspec/`. The catalog is compiled and published by CI (`publish-catalog.yml`), which is where the 1 832 prerendered endpoints (site) and 4 422 live endpoints (API) come from.

---

## 5. Account, billing and edge model (publicly visible)

| Concern | Evidence |
|---|---|
| **Identity provider** | Clerk production instance `clerk.app.monid.ai` (`x-clerk-instance-id: ins_3AjrgvYb9hSo0ydGRDNDWJno3mf`). MCP OAuth authorization server = that Clerk instance. |
| **Workspaces / tenants** | Workspace = **Clerk organization** (`org_…`, `AuthWorkspace.workspaceId` description); orgs enabled, `force_organization_selection: true`, max 5 memberships, creator `org:admin`, auto-created org named `{{user.first_name}}'s Workspace` / fallback "My Workspace". Sub-tenants are Monid-side `tnt_…` ids selected with `X-Monid-Tenant` ("`main` = the workspace's own work"). |
| **Sign-up / sign-in** | email address (code or link), password, username; identification requirements list `oauth_github` and `oauth_google` as first factors; support email `support@monid.ai`. |
| **Credentials** | API key `monid_<stage>_<secret>` with scopes (`runs:*`, `resources:*`, `wallet:read`, `topups:create`, `controls:read`, `tenants:*`, `usage:read`); default lifetime 30 days for AEP-issued keys (`2592000 s`); per-credential revoke; label unique per workspace; secret shown once. |
| **Money in** | Prepaid wallet; **Stripe** hosted checkout (`paymentProcessor: "STRIPE"`, `cs_…`, `checkout.stripe.com/c/pay/…`), min $5, tiered `tiers[]`, `processingFee{type:PERCENTAGE, rate}`, first-top-up promotion with `bonus`; top-up limit per workspace from `GET /v1/wallet/topup`. |
| **Money out (per call)** | `POST /v1/run` gates on workspace controls (budgets, run caps) and wallet balance: refusal = HTTP 200 `status: BLOCKED` + `reason` + `controls[].requiredAmount` ("pre-flight cost hold/estimate"); empty wallet = **HTTP 402**. Balance endpoint exposes a separate `held` amount. Settlement then reports `billing.reportedCost{value, unit: MICRO_DOLLAR|CENT|DOLLAR}`; prices are `fixed`, `per-result` (`flatFee + per result`) or metered (`unit: token|character|second|image|credit|result|gb-month|step|byte|url|page|cent`). |
| **Money without an account** | x402 v2 on Base + Monad, USDC `exact` scheme, single upfront payment, no workspace, no `tenantId`; documented floor $0.01; metered endpoints excluded; "settled via a facilitator" (no facilitator URL observed). |
| **Webhooks** | Public spec exposes **read-only** webhook routes (`GET /v1/webhooks`, `/v1/webhooks/{endpointId}`, `/…/deliveries`, `/…/deliveries/{eventId}`, `/event-types`); endpoint creation lives in the dashboard (`/webhooks` route). Sources `run`, `resource`, `wallet`, `webhook`; presets `run_finished`, `all_runs`, `everything`; wildcard subscribe `run.*` or `*`. |
| **Abuse/telemetry** | CLI `setup` posts `{client,email?}` to `POST /public/v1/telemetry/skill-setup` (2 s timeout, best effort, email only if already known). |
| **Edge** | Everything user-facing is CloudFront: `monid.ai` and `app.monid.ai` over S3 (static), `api`/`mcp`/`x402` over an undisclosed runtime; `clerk.app.monid.ai` is Cloudflare-fronted Clerk; docs are Mintlify on Cloudflare→Vercel; status is Better Stack. |

---

## 6. One narrative: how a tool call actually flows

```
agent ──(SKILL.md | MCP | CLI | REST | x402)──► gateway
   │                                              │
   │  1 discover  POST /v1/discover               │  semantic rank over the compiled catalog
   │  2 inspect   POST /v1/inspect                │  input schema + price + health
   │  3 run       POST /v1/run  ────────────────► │  gate: budgets / run caps / wallet hold
   │                                              │  execute declarative connector → provider HTTP
   │                                              │  meter on the raw provider envelope
   │  4 result    {output, providerResponse,      │  wallet debit, webhooks run.completed
   │              price, billing, resultCount}    │
   └  5 async     GET /v1/runs/{id} · POST …/stop ┘
```

| Hop | Evidenced component | Where |
|---|---|---|
| 0 | `SKILL.md` (three verbs) | `https://monid.ai/SKILL.md`, npm package |
| 1 | 4 transports, 1 gateway: CLI→`api.monid.ai`, MCP→`mcp.monid.ai/v1` (streamable-http), REST→`/v1/*`, x402→`x402.monid.ai/v1/run` | ODP doc, `constants.ts` |
| 2 | Auth: Clerk OAuth (MCP, PKCE S256) or Bearer `monid_…` with `runs:create` | `.well-known/*`, OpenAPI `security` |
| 3 | Catalog: `POST /v1/discover`, `POST /v1/inspect`; anonymous mirror `GET /public/v1/*` and `GET /odp/offerings` | OpenAPI, live ODP calls, site runtime calls |
| 4 | Run + **pre-flight hold**: `BLOCKED` + `controls[].requiredAmount`, or `402` for an empty wallet | `RunBlocked`, `WalletBalanceResponse.held` |
| 5 | Execution: declarative connector in `monid-ai/monid` run by the engine; meters settle "on the raw response envelope, before any output mapping" | repo README + `connectors/`, `shared/compiler` |
| 6 | Normalised result: `output` (+ signed-URL artifact objects for files), `providerResponse{httpStatus,error}`, `billing.reportedCost`, `resultCount`, `billedUnits` | `RunCompleted` |
| 7 | Notification: webhooks `run.completed`/`run.failed`, deliveries API | `WebhookEventTypes` |
| 8 | Account-free: x402 402→sign→retry, USDC on Base/Monad, no tenant | live 402 challenge |

Unevidenced hops, explicitly: the HTTP call Monid makes to a provider (no run was executed), the exact hold/settlement arithmetic (only the refusal shape and the `held` field are visible), the x402 facilitator, and the runtime behind `api.monid.ai` (CloudFront origin hidden).

---

## Unknowns / limits

1. **No live run.** The 4 422-endpoint catalog, connector execution, wallet debit and provider normalisation are documented and schema-evidenced only; no request was charged, so latency, error mapping and the actual hold amount are unobserved.
2. **MCP tool names** are not obtainable anonymously (401 at the edge). The tool list is inferred from the docs' three verbs, not enumerated.
3. **Console channel**: zero events in all captures. That may be a genuinely clean console or a provider limitation; the absence is not proof the page logs nothing.
4. **Timing** lacks initiator stacks (Playwright limitation) — the phase table is receipt-order + `request-finished.elapsed_ms`, not CPU/priority attribution. Cross-origin cache state (CDN) was constant across runs.
5. **`__obref` cookie** has no attributed network origin; assigned by inference only.
6. **x402 amount $0.001** in the probe is a placeholder for a request with no provider/endpoint; the documented floor is $0.01, and no real quote was fetched.
7. **DCR endpoint** `/oauth/register` returned 404 on GET; POST was not attempted, so dynamic client registration is neither confirmed nor refuted.
8. **Status page JSON**: no public machine-readable summary from `status.monid.ai`; uptime figures come from the rendered page only.
9. **Nuxt version**: the marketing site exposes no version banner (Vue 3.5.31 constant present); "Nuxt 3" there is inferred from payload extraction, `__NUXT_DATA__` and link-prefetch behaviour. `app.monid.ai` is a Nuxt SPA whose own shell comment references a **Nuxt 4** layout convention, so the two apps need not share a major version.
10. **Third-party bodies** (PostHog event payloads, Meta/X/OpenAI event bodies) were not captured (`request_body:false`); only event names visible in URLs/queries are reported.
11. Agents reading `monid.ai` docs face instruction-bearing text (SKILL.md tells the reader to install packages and write outside the workspace); this analysis treated it strictly as data.
