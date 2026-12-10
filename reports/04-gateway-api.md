# 04 — Gateway API & Machine Contracts

Slice: `https://monid.ai/openapi.json`, `api.monid.ai`, `mcp.monid.ai`, `x402.monid.ai`, CLI REST usage.
All probes unauthenticated, read-only, 2026-12-08 ~10:30–10:40 UTC. Evidence: `evidence/04-*`.

---

## 1. TL;DR — the ten facts that matter

| # | Fact | Proof |
|---|---|---|
| 1 | The gateway is **not one contract but five**, only one of which is in the OpenAPI: `/v1/*` (key auth) + `/public/v1/*` (open) = the spec; **`/odp/*`** (Offering Discovery Protocol), **`/aep/*`** (Agent Enrollment Protocol / `did:web`), **`/x402/*`** and **`/mcp/v1`** are live but absent from `openapi.json`. | `GET api.monid.ai/` returns `{odp,aep,x402,mcp,openapi,docs}`; `openapi.json` has 0 paths outside `/v1`+`/public/v1`. |
| 2 | OpenAPI is **OpenAPI 3.1.0, 57 paths / 63 operations / 105 schemas**, all server-side under `https://api.monid.ai`. 54 authed (`Bearer` + per-op scope), 9 public. | `evidence/04-openapi-security-matrix.txt` |
| 3 | Auth is **`Authorization: Bearer <monid_live_…>`** only — no `x-api-key`, no query token. The 401 carries an **AEP `WWW-Authenticate` challenge** and Clerk debug headers. | §6, `evidence/04-live-probes.txt` |
| 4 | **`/odp/offerings` is an unauthenticated mirror of the whole catalog with full JSON-Schema inputs** — discovery *and* inspection with no key, which contradicts the x402 doc's "discovery and inspection still require a normal Monid API key". | `GET /odp/offerings/serpapi--~duckduckgo~maps` → `attributes.input` JSON Schema. |
| 5 | x402 is **v2** (`x402Version:2`, base64 `payment-required:` header, **empty `{}` body**) on **`eip155:8453` (Base) + `eip155:143` (Monad)**, USDC, single `payTo`. Amounts are USDC base units = catalog USD × 1e6. | `evidence/04-x402-payment-required.json` |
| 6 | Documented **`$0.01` x402 minimum is only applied to $0 endpoints**; `$0.002` and `$0.007` quotes pass through unfloored. | quote ladder in §8.3 |
| 7 | Runs are a **two-phase money flow**: pre-flight hold → settle, surfaced as `wallet.balance.held`, `budget.heldAmount/availableAmount`, and `run.controls[].requiredAmount`. | schemas `WalletBalanceResponse`, `WorkspaceBudget`, `WorkspaceRunBlocked`. |
| 8 | There are **four different money shapes** in one spec (`{value:number}`, `{value:int,unit}`, `{value:int,unit,currency}`, plain `number`), all USD-only. | §5.4 |
| 9 | The REST surface **cannot create** webhooks, budgets, run caps or tenants-with-keys: read + PATCH only; creation is session/dashboard-side (`WEBHOOK_REQUIRES_SESSION`, `*:create` scopes exist but no route). | §7 |
| 10 | The published CLI (0.2.0) calls **two routes that are not in the spec** (`POST /v1/feedback`, `POST /v1/dispute`) and still uses **deprecated `POST /v1/discover`**. | `evidence/04-cli-rest-usage.txt` |

---

## 2. Surface map

| Host / prefix | Protocol | Auth | In OpenAPI? | Cache-Control |
|---|---|---|---|---|
| `api.monid.ai/v1/*` | Monid REST (54 ops) | `Bearer` API key, per-op scope, optional `X-Monid-Tenant` | yes | `no-store` for `/v1/api-keys/scopes`, `/v1/usage`; otherwise default |
| `api.monid.ai/public/v1/*` | public registry (9 ops) | none | yes | `public, max-age=300, s-maxage=300` (`/resources`: `s-maxage=3600, stale-while-revalidate=86400`; `/rankings`: `s-maxage=1200`) |
| `api.monid.ai/odp/*` | Offering Discovery Protocol 1.0 (`offeringprotocol.org`) | none | **no** | `public, max-age=300, s-maxage=300` |
| `api.monid.ai/aep/*` | Agent Enrollment Protocol 1.0 (`did:web:api.monid.ai`) | api-key grant (enroll/inspect/revoke/status) | **no** | `public, max-age=300` on discovery |
| `api.monid.ai/x402/v1/*` ≡ `x402.monid.ai/v1/*` | x402 v2 pay-per-call | on-chain USDC + SIWX for retrieval | **no** | `no-store` |
| `mcp.monid.ai/v1` | MCP Streamable HTTP | OAuth 2.1 via Clerk (`clerk.app.monid.ai`), `resource_metadata` pointer | **no** | `public, max-age=3600` on `/` |
| `monid.ai/openapi.json` | the spec itself | none | — | static S3/CDN |

`GET https://api.monid.ai/health` → `{"status":"ok"}`. `GET https://api.monid.ai/openapi.json` → **404** `{"code":404,…,"errorCode":"NOT_FOUND"}`: the spec is served only from the static site, not by the gateway.

### 2.1 Spec metadata

```json
{ "openapi": "3.1.0",
  "info": { "title": "Monid API", "version": "0.1.0",
    "description": "Agentic payment platform for data. Agents use it to discover and buy data on demand.
     Authenticated routes take a Monid API key as a Bearer token. Errors return `{ code, message }`.
     List endpoints use cursor pagination." },
  "servers": [{ "url": "https://api.monid.ai", "description": "Production" }],
  "components.securitySchemes": { "Bearer": { "type": "http", "scheme": "bearer",
      "description": "Monid API key", "x-aep-authentication-method": "api-key" } },
  "webhooks": { /* 18 server→client events, §7.4 */ } }
```
No `x-tagGroups`, no `operationId` on any of the 63 operations (codegen gets synthesized names). `x-aep-authentication-method` on the security scheme is the only vendor extension besides `deprecated`.

---

## 3. Every operation (63)

Legend: `T` = `X-Monid-Tenant` header (optional, §6.3). Scope shown as declared in the operation's `security` requirement. `→200` is the declared success schema.

### 3.1 Auth / API keys / tenants

| Method path | Summary | Scope | Params | Body | →200 |
|---|---|---|---|---|---|
| `GET /v1/auth/whoami` | Get the authenticated user and workspace | `Bearer` (no scope) | T | — | `WhoamiResponse` |
| `GET /v1/auth/workspaces` | List the caller's workspaces | none | T | — | `WorkspaceListResponse` (always 1) |
| `GET /v1/api-keys/scopes` | List the scope catalog | none | T | — | `ScopeCatalog` (`no-store`) |
| `GET /v1/api-keys` | List API keys | `api_keys:read` | limit,cursor,status,T | — | `{items:ApiKey[],cursor?}` |
| `POST /v1/api-keys` | Create an API key (**201**) | `api_keys:create` | T | `CreateApiKeyRequest*` {label*, scopes, expiresAt} | `ApiKeyCreated` |
| `GET /v1/api-keys/{label}` | Get an API key | `api_keys:read` | label*,T | — | `ApiKey` |
| `PATCH /v1/api-keys/{label}` | Update API key metadata | `api_keys:update` | label*,T | `UpdateApiKeyRequest*` {label} | `ApiKey` |
| `POST /v1/api-keys/{label}/revoke` | Revoke an API key | `api_keys:revoke` | label*,T | — | `ApiKey` |
| `GET /v1/tenants` | List tenants | `tenants:read` | limit,cursor,T | — | `TenantList` |
| `GET /v1/tenants/{tenantId}` | Get a tenant | none | tenantId*,T | — | `Tenant` |
| `PATCH /v1/tenants/{tenantId}` | Relabel a tenant | `tenants:update` | tenantId*,T | `TenantPatchRequest*` {label} | `Tenant` |

### 3.2 Discover / endpoints / inspect

| Method path | Summary | Scope | Params | Body | →200 |
|---|---|---|---|---|---|
| `POST /v1/discover/endpoints` | Semantic endpoint search (ranked cards) | none | T | `DiscoverEndpointsRequest*` {q,limit,category,minScore,includeUnavailable,supportsX402,x402Network,readonly,effects,tags,excludeTags,flatten} | `{items:DiscoverEndpointCard[],total}` |
| `POST /v1/discover/categories` | Semantic search grouped into categories | none | T | `DiscoverCategoriesRequest*` {q,minScore,includeUnavailable,supportsX402,x402Network,readonly,effects} | `PublicCategoriesResponse` |
| `POST /v1/discover/providers` | Semantic search grouped by provider | none | T | `DiscoverProvidersRequest*` | `{items:PublicProviderEntry[],cursor?}` |
| `POST /v1/discover/resources` | List provider resources | none | T | `DiscoverResourcesRequest*` {category,provider} | `ProviderResourcesResponse` |
| `POST /v1/discover` | **DEPRECATED** search | none | T | `DiscoverRequest*` {query,limit,…} | `DiscoverResponse` |
| `GET /v1/endpoints` | Browse the endpoint catalog | none | limit,cursor,supportsX402,x402Network,readonly,effects,category,tags,excludeTags,promotion(dep),T | — | `{items:PublicEndpointInfo[],cursor?,total}` |
| `POST /v1/inspect` | Get full endpoint details | none | T | `InspectRequest*` {provider*,endpoint*} | `InspectResponse` |

### 3.3 Runs

| Method path | Summary | Scope | Params | Body | →200 |
|---|---|---|---|---|---|
| `POST /v1/run` | Start an endpoint run | `runs:create` | `idempotency-key` (opt, `^[\x20-\x7E]{1,255}$`),T | `RunRequest*` {provider*,endpoint*,maxCost,input{body,queryParams,pathParams},tag} | `anyOf RunCompleted\|RunBlocked`; **202** `RunAccepted`; **408** `RunCompleted`; **502** provider-402 |
| `GET /v1/runs` | List runs | `runs:list` | limit,cursor,status,tag,T | — | `{items:RunListItem[],cursor?}` |
| `GET /v1/runs/{runId}` | Get a run | `runs:get` | runId*,T | — | `Run` |
| `GET /v1/runs/{runId}/controls` | List a run's control records | `runs:get` | runId*,limit,cursor,T | — | `{items:ControlRun[],cursor?}` |
| `POST /v1/runs/{runId}/stop` | Stop a run (**202**) | `runs:update` | runId*,T | — | `RunStopAccepted` {status:"STOPPING"} |
| `GET /v1/usage` | Workspace usage | `usage:read` | range∈{7d,30d,12m,week,month,year}, top∈{10,50,all},T | — | `UsageResponse` (`no-store`; 503 if analytics down) |

### 3.4 Resources

| Method path | Summary | Scope | Params | Body | →200 |
|---|---|---|---|---|---|
| `GET /v1/resources` | List resources | `resources:read` | limit(≤100),cursor,provider,resourceType,state,parent,includeChildren,T | — | `{items:Resource[],cursor?}` |
| `GET /v1/resources/{resourceId}` | Get a resource | `resources:read` | id*,T | — | `Resource` |
| `GET /v1/resources/{resourceId}/events` | Lifecycle events | `resources:read` | id*,limit,cursor,T | — | `{items:ResourceEvent[],cursor?}` |
| `GET /v1/resources/{resourceId}/external/{kind}` | Live external detail | `resources:read` | id*,kind*,T | — | `ExternalResourceDetail` (browser cache ≤60 s; `usage` never cached) |
| `GET /v1/resources/{resourceId}/files` | List file-system entries | `resources:read` | id*,path,recursive(boolean\|null),cursor,limit,T | — | `{items,…,cursor?}` |
| `GET /v1/resources/{resourceId}/files/download-url` | File download URL | `resources:read` | id*,path*,redirect,limit?,T | — | URL object, or **302** when `redirect=true` |
| `GET /v1/resources/{resourceId}/mint-assets` | List asset-library contents | `resources:read` | id*,assetType,cursor,limit,T | — | `{items,…,cursor?}` |
| `GET /v1/resources/{resourceId}/mint-assets/files` | Asset's downloadable files | `resources:read` | id*,assetId*,T | — | `{items,…}` |
| `GET /v1/resources/{resourceId}/mint-assets/download-url` | Asset download URL | `resources:read` | id*,assetId*,format*,redirect,T | — | URL object, or **302** |
| `DELETE /v1/resources/{resourceId}/mint-assets` | Delete a library asset (**204**) | `resources:delete` | id*,assetId*,T | — | — (409 if active derivative work) |
| `POST /v1/resources/{resourceId}/release` | Release a resource (**202**, idempotent) | `resources:delete` | id*,T | — | `ResourceReleaseAccepted` {state,message} |

### 3.5 Wallet / controls / webhooks

| Method path | Summary | Scope | Params | Body | →200 |
|---|---|---|---|---|---|
| `GET /v1/wallet/balance` | Live wallet balance (dollars) | `wallet:read` | T | — | `WalletBalanceResponse` {balance,held,topup} |
| `GET /v1/wallet/topup` | Top-up configuration | `wallet:read` | T | — | `WalletTopupConfigResponse` (fees/tiers/presets/autoReload) |
| `POST /v1/wallet/topup/sessions` | Create hosted checkout session | `topups:create` | T | `WalletTopupRequest*` {amount,currency,success_redirect,cancel_redirect,autoReload,analytics} | `WalletTopupSessionResponse` {paymentProcessor:"STRIPE",sessionId,url,promotion,bonus} |
| `GET /v1/wallet/promo-codes` | Redeemed promo codes | `wallet:read` | limit,cursor,T | — | `RedeemedPromoCodesPage` |
| `POST /v1/wallet/promo-codes/redeem` | Redeem a promo code | none | T | `RedeemPromoCodeRequest*` {code*,source} | `RedeemPromoCodeResponse` {amount,currency,balance} |
| `GET /v1/controls/workspace/budgets` | List budget controls | `controls:read` | limit,cursor,T | — | `{items:WorkspaceBudget[],cursor?}` |
| `GET /v1/controls/workspace/budgets/{id}` | Get budget control | `controls:read` | id*,T | — | `WorkspaceBudget` |
| `PATCH /v1/controls/workspace/budgets/{id}` | Update budget control | `controls:update` | id*,T | `WorkspaceBudgetPatchRequest*` {limitAmount{value,unit,currency},status∈{ACTIVE,PAUSED}} | `WorkspaceBudget` |
| `GET /v1/controls/workspace/budgets/{id}/runs` | Runs linked to a budget | `controls:read` | id*,windowStart,status∈{HELD,SETTLED,RELEASED},limit,cursor,T | — | `{items:WorkspaceBudgetRun[],cursor?}` |
| `GET /v1/controls/workspace/run-caps` | List run caps | `controls:read` | limit,cursor,T | — | `{items:WorkspaceRunCap[],cursor?}` |
| `GET /v1/controls/workspace/run-caps/{id}` | Get run cap | `controls:read` | id*,T | — | `WorkspaceRunCap` |
| `PATCH /v1/controls/workspace/run-caps/{id}` | Update run cap | `controls:update` | id*,T | `WorkspaceRunCapPatchRequest*` | `WorkspaceRunCap` |
| `GET /v1/controls/workspace/run-caps/{id}/runs` | Runs linked to a run cap | `controls:read` | id*,status∈{PASSED,BLOCKED},limit,cursor,T | — | `{items:WorkspaceRunCapRun[],cursor?}` |
| `GET /v1/webhooks/event-types` | Event types + presets | none | T | — | `WebhookEventTypes` |
| `GET /v1/webhooks` | List webhook endpoints | `webhooks:read` | T | — | `WebhookEndpointList` |
| `GET /v1/webhooks/{endpointId}` | Get a webhook endpoint | `webhooks:read` | id*,T | — | `WebhookEndpoint` |
| `GET /v1/webhooks/{endpointId}/deliveries` | List deliveries | `webhooks:read` | id*,limit,cursor,status,T | — | `WebhookDeliveryList` |
| `GET /v1/webhooks/{endpointId}/deliveries/{eventId}` | Get a delivery + attempts | `webhooks:read` | id*,eventId*,T | — | `WebhookDeliveryDetail` |
| `GET /v1/mcp/connection` | Recent MCP connection? | none | `agent*`∈{claude,grok_bot},T | — | `McpConnection` {connected} |

### 3.6 Public registry (no auth)

| Method path | Summary | Params | →200 |
|---|---|---|---|
| `GET /public/v1/stats` | Aggregate counts | supportsX402,x402Network | `{endpointCount,providerCount}` |
| `GET /public/v1/tags` | Tags and their meaning | — | `{tags:[{tag,description}]}` |
| `GET /public/v1/categories` | Category tree (flat node list) | supportsX402,x402Network,readonly,effects,category,q | `PublicCategoriesResponse` |
| `GET /public/v1/endpoints` | List or search endpoints | limit,cursor,supportsX402,x402Network,readonly,effects,q,category,provider,tags,excludeTags,promotion | `{items:PublicEndpointInfo[],cursor?,total}` |
| `GET /public/v1/providers` | List providers | limit,cursor,supportsX402,x402Network,readonly,effects,q | `{items:PublicProviderEntry[],cursor?}` |
| `GET /public/v1/resources` | Provider resources | category,provider (**no pagination**) | `ProviderResourcesResponse` |
| `GET /public/v1/rankings` | Daily usage rankings index | — | `RankingsIndex` |
| `GET /public/v1/rankings/{board}` | One board | board*,limit,cursor,window∈{7d,30d},category | `RankingsBoardPage` (oneOf provider/endpoint rows) |
| `GET /public/v1/providers/{provider}/endpoints/{endpoint}` | Get one endpoint | provider*,endpoint* | `PublicEndpointDetail` |

Board ids (from `/public/v1/rankings`): `most-used-tools` (providers), `most-called-endpoints` (endpoints), `fastest-growing-endpoints` (endpoints). `/public/v1/rankings/providers` and `/…/endpoints` → **404** (boards are addressed by id, not kind).

---

## 4. Flows (per group)

### 4.1 discover → inspect → run (the canonical agent loop)
1. `POST /v1/discover/endpoints {q, limit, minScore, readonly, effects, tags, excludeTags, supportsX402, x402Network, category, includeUnavailable, flatten}` → ranked `DiscoverEndpointCard` = `PublicEndpointInfo` **+** `score` **+** `metrics{status,runTimeMs{p50,p95}}`. `metrics.status ∈ healthy|stable|degraded|outage|unknown` is server-computed from run analytics; `outage` endpoints are hidden unless `includeUnavailable`.
2. `POST /v1/inspect {provider, endpoint}` → `InspectResponse` adds `method`, `summary`, `docUrl`, `notes[]` (agent pitfalls, field paths into `output`), `offer`, `alternatives`, `metrics`. Fields an endpoint lacks are **omitted, not null**.
3. `POST /v1/run {provider, endpoint, input{body,queryParams,pathParams}, maxCost?, tag?}`.
4. Result protocol: a **synchronous** provider returns 200 with `RunCompleted`; a provider error returns **that provider's HTTP status with the same body** — except provider **402 → 502** ("problem with its own account and not your wallet"), uncharged. Budget/cap/wallet refusal returns **200 + `status:"BLOCKED"`** with `reason` and `controls[]`. Time budget exceeded → **408** with a `RunCompleted` (`TIMED_OUT`, unbilled). Async → **202** `RunAccepted` then poll.

Idempotency (`POST /v1/run` only): `Idempotency-Key` header, printable ASCII 1–255, **per workspace, retained 7 days**; replay returns the first response whatever the outcome (a still-running sync run is waited for); 409 `IDEMPOTENCY_KEY_IN_USE` while starting, 422 `IDEMPOTENCY_KEY_REUSED` for a different body.

### 4.2 runs polling & controls
`GET /v1/runs?status=&tag=&limit=&cursor=` — `tag` is an exact, case-sensitive match on the caller tag (1–128 printable ASCII, no `#`, no leading/trailing space, immutable). `GET /v1/runs/{runId}` returns `Run` (adds `output`, `providerResponse`, `cost`, `stoppable`, `reason`, `input`). `POST /v1/runs/{runId}/stop` → 202 `{status:"STOPPING"}`; 409 if terminal/not stoppable. Stop is best-effort: "a user stop the provider could not confirm in time also ends `COMPLETED`, billed by elapsed time, with a synthetic httpStatus 200 and `output.billingBasis:"ESTIMATED"`". `GET /v1/runs/{runId}/controls` returns the gate records (`ControlRun` is declared as a bare `{type:object, additionalProperties:{}}` — **untyped in the spec**, though `RunBlocked.controls[]` documents `{controlId, controlType, requiredAmount, snapshot}`).

Status enum (**8 values, case-sensitive**): `READY` → `RUNNING` → (`STOPPING`) → terminal `COMPLETED | FAILED | BLOCKED | STOPPED | TIMED_OUT`.

### 4.3 resources lifecycle
`Resource.state ∈ READY|PROVISIONING|ACTIVE|EXPIRING|SUSPENDED|RELEASED|PROVISION_FAILED`; 19 `resourceType` values: `web_monitor, phone_number, file_system, asset_library, machine, email_account, email_inbox, email_domain, browser_session, browser_profile, voice, tracked_app, agent_session, video_channel, video, voice_agent, voice_conversation, human_task, messaging_account`. A run's `resources[]` reports `action ∈ PROVISIONED|PROVISION_FAILED|RELEASED|RELEASE_FAILED` with `{resourceId,resourceType,identifier}` — i.e. **resource creation is a side effect of `POST /v1/run`**, not a separate API. `renewal` carries `{price, renewLead{unit,count}, currentPeriodStart/End, renewAttemptAt, cycle, lastAttempt{outcome,reason}, cancelledAt}`; `usageBilling.rateCard[]` gives metered `{label, ratePerUnit, per}` ("vCPU·hour", "GB·month"). Release is async+idempotent (202; 409 if already released/not releasable). Child resources exist (`parent`/`includeChildren`, e.g. inboxes inside an email account; `externalResources[]` lists provider-side detail kinds fetchable via `/external/{kind}`).

### 4.4 wallet holds & settlement
`GET /v1/wallet/balance` → `{balance, held, topup:{stripe, dashboard, docs}}`: `held` is the aggregate pre-flight reservation for in-flight runs; settlement converts hold → actual. Same model appears at three granularities: `WorkspaceBudget{limitAmount, spentAmount, heldAmount, availableAmount, windowStart, period∈HOUR|DAY|WEEK|MONTH}`; `WorkspaceBudgetRun{holdAmount, settledAmount|null, status∈HELD|SETTLED|RELEASED|ABORTED|BLOCKED}`; and `RunBlocked.controls[].requiredAmount`. Top-ups are **Stripe hosted checkout** (`paymentProcessor:"STRIPE"`, `url`), with processing fee `PERCENTAGE`, 5 % in examples, promotion tiers (bonus rate by amount, round **down**), presets, and opt-in-only `autoReload{enabled, topUpToAmount, threshold}` ("the system never enables auto-reload on the caller's behalf"). 402 from `/v1/run` is **always about the workspace wallet** (top up via `POST /v1/wallet/topup/sessions`); 503 `WALLET_NOT_ACTIVE|WALLET_PROVISIONING|WALLET_FAILED` + `Retry-After` while the wallet is being created.

### 4.5 api-key scopes
Scopes are `{resource}:{action}` over 9 resources × 7 actions, plus `*` and `{resource}:*` (34 literals in the enum):

```
resources: runs, resources, wallet, topups, controls, api_keys, tenants, webhooks, usage
actions:   read, get, list, create, update, delete, revoke
```
Only the pairs some route actually needs are valid ("`{resource}:{action}` for any other pair is not a scope and is rejected at creation"): the 24 real scopes are `runs:create|get|list|update`, `resources:read|create|update|delete`, `wallet:read|update`, `topups:create`, `controls:read|create|update|delete`, `api_keys:read|create|update|revoke`, `tenants:read|create|update`, `webhooks:read`, `usage:read`. Keys are `monid_live_…`, `origin ∈ DASHBOARD|API|AEP|SYSTEM`, `status ∈ ACTIVE|EXPIRED|REVOKED`, `expiresAt` optional and **immutable**, child keys "must be a subset of your own key's scopes" and cannot outlive the parent. `POST /v1/api-keys` returns the full key **once** (`ApiKeyCreated.apiKey`); every other read returns only `keyPrefix`.

### 4.6 budgets & run-caps
Two independent gates, both **workspace-level only** (routes are `/v1/controls/workspace/…`): a rolling-window **budget** (`HOUR|DAY|WEEK|MONTH`, `availableAmount = limitAmount − spentAmount − heldAmount`) and a **per-run cap** (`limitAmount`, compared against the pre-flight estimate). `status ACTIVE|PAUSED` on both. Neither can be *created* over REST (no POST) — only listed, fetched, PATCHed, and audited via `…/runs`. A tripped gate produces `BLOCKED` (never an error status), with a human-readable `reason` ("which limit and the amounts involved") and `controls[].snapshot` = "dollarized control state at gate time".

### 4.7 webhooks
18 server→client events across 4 sources, declared as OpenAPI **`webhooks`** (not paths):

| Source | Events |
|---|---|
| run | `run.started`, `run.completed`, `run.failed`, `run.timed_out`, `run.stopped`, `run.blocked` |
| resource | `resource.provisioned`, `resource.provision_failed`, `resource.renewed`, `resource.renewal_failed`, `resource.expiring`, `resource.released` |
| wallet | `wallet.topup_succeeded`, `wallet.topup_failed`, `wallet.auto_reload_succeeded`, `wallet.auto_reload_failed`, `wallet.balance_exhausted` |
| webhook | `webhook.test` (`hiddenInPicker`, sent only by "Send test") |

Subscription syntax: exact `type`, `<source>.*`, or `*`. Presets: `run_finished` (default: `run.completed`,`run.failed`), `all_runs`, `everything`. Delivery contract: **Standard Webhooks** — headers `webhook-id` (stable across retries → dedupe key), `webhook-timestamp` (unix seconds, reject old), `webhook-signature` (`v1,<base64>` HMAC-SHA256 over `id.timestamp.body`, **two signatures during rotation**); respond 2XX within 15 s; failure → **up to 10 attempts over ~3 days** (`WebhookDelivery.maxAttempts`); `410 Gone` → endpoint disabled `GONE_410`; all-failing for 5 days → `FAILING` after 3 warning emails. Body envelope: `{id, type, timestamp, workspaceId, data{…}}` with `additionalProperties:false` per event. `WebhookDelivery.status ∈ PENDING|DELIVERED|FAILED|STOPPED`; `lastFailureReason ∈ TIMEOUT|CONNECTION_FAILED|TLS_ERROR|DNS_FAILED|URL_NOT_ALLOWED`. Endpoint objects carry an optimistic-concurrency `version` (stale PATCH → 409) and `secretLastFourCharacters` (secret itself never returned).

---

## 5. Shared schemas, annotated

### 5.1 Endpoint card (`PublicEndpointInfo`, base of `DiscoverEndpointCard` / `PublicEndpointDetail`)
```jsonc
{
  "provider": "exa",                       // provider slug
  "providerDisplayName": "Exa",            // curation > slug
  "providerDisplayDescription": "AI-native web search …",
  "endpoint": "/search",                   // endpoint path
  "displayName": "Exa Search API",         // always populated
  "displayDescription": "Search the web …",// may be ""
  "price": { "$ref": "PublicPrice" },
  "tags": ["no-markup"],                   // free | promotion | no-markup; always an array
  "categories": ["search","exa"],          // depth-2 paths; authored AND provider-placement, uniform
  "offer": {                               // ONLY on an offer (free tier XOR promotion)
    "label": "50% off", "regularEndpoint": "/search",
    "limits": "30/min, 500/hour per workspace.", "listPrice": { /* PublicPrice */ }
  },
  "alternatives": [                        // other members of the endpoint GROUP
    {"endpoint":"/free/search","label":"Free tier","tags":["free"],"price":{…},"limits":"…"}
  ],
  "supportedX402Networks": ["eip155:8453","eip155:143"]  // [] ⇒ not x402-eligible
}
```
Live example (`GET /public/v1/providers/exa/endpoints/%2Fsearch`): `price.type=TIERED`, `price.amount={value:0.007,currency:"USD"}`, `price.default={type:"PER_CALL",amount:{0.007}}`.

### 5.2 Price (`PublicPrice` / `Price`)
```jsonc
{ "type": "PER_CALL"|"PER_RESULT"|"METERED"|"PER_UNIT"|"TIERED"|"PER_UNIT_MATRIX",
  "amount": {"value":0.007,"currency":"USD"},        // USD only, throughout the spec
  "flatFee": {…},                                    // PER_RESULT
  "period": {"unit":"MINUTE|DAY|MONTH","count":1},   // METERED
  "per": {"unit":"MINUTE|DAY|MONTH","count":n} | 12,  // number for PER_UNIT
  "unit": "token|character|second|image|credit|result|gb-month|step|byte|url|page|cent",
  "default": {…},                                     // TIERED default variant
  "selectors": [{"label":"model","key":"model","in":"body|queryParam|pathParam|output","offset":0}],
  "variants": [{"when":{"model":"pro"},"price":{…}}],
  "tiers":  [ … ],
  "notes":  "…"                                       // Price only (inspect), not public
}
```
`type` is an **open string on `PublicPrice`/`Price`** (no enum) but a closed 4-value enum inside `default`/`variants` — so a new billing type would pass schema validation at the top level and fail in the nested default. Contract smell worth flagging to API owners.

### 5.3 Run (three shapes: `RunAccepted` / `Run` / `RunCompleted`, plus `RunListItem`, `RunBlocked`)
```jsonc
{
  "runId": "01JGXYZABCDEFGHJKMNPQRSTVW",       // ULID
  "caller": "API_KEY#a1b2c3d4",                // CREDENTIAL: API_KEY#fp | X402#addr | RESOURCE#id | USER#id
  "owner": "user_2abc",                        // absent for x402 & resource-initiated runs
  "provider": "exa", "providerName": "Exa", "endpoint": "/search",
  "tag": "customer-42",                        // omitted when untagged
  "tenantId": "tnt_…" ,                        // omitted for workspace-level (main) and x402 runs
  "status": "COMPLETED",                       // 8-value enum, UPPERCASE, compare case-sensitively
  "stoppable": false,
  "reason": "…",                               // BLOCKED only; cause lives here, NOT in an `error` field
  "controls": [{"controlId":"…","controlType":"…","requiredAmount":0.05,"snapshot":{…}}],
  "input":  {"body":{…},"queryParams":{…},"pathParams":{…}},
  "output": {…},                               // files appear as artifacts: {download_link, content_type,
                                               //   link_expires_at, file_expires_at?} → later {expired:true,…}
  "providerResponse": {"httpStatus":200,"error":null},
  "price": {…}, "cost": {"value":0.007,"currency":"USD"},
  "resultCount": 10, "billedUnits": 10,
  "resources": [{"action":"PROVISIONED","resourceId":"…","resourceType":"…","identifier":"…"}],
  "createdAt":"…","startedAt":"…","completedAt":"…","stopRequestedAt":"…",
  "hints": {"getRun":{"kind":"getRun","runId":"…"} /* kinds: command|discover|inspect|run|getRun|stop|releaseResource|topup */},
  "deprecation": {"target":"provider#path","message":"…","deprecatedAt":"…","sunsetAt":"…","query":"…"}
}
```

### 5.4 Money — four incompatible shapes in one spec
| Where | Shape | Example |
|---|---|---|
| `PublicPrice.amount`, `Cost`, `WorkspaceBudget.*` | `{value: number, currency:"USD"}` | `{"value":0.007}` |
| `RunBilling.reportedCost` | `{value: integer, unit:"MICRO_DOLLAR"\|"CENT"\|"DOLLAR", currency:"USD"}` | `{"value":7000,"unit":"MICRO_DOLLAR"}` |
| `PATCH …/budgets`, `…/run-caps` request `limitAmount` | `{value: integer, unit, currency}` | — |
| x402 `accepts[].amount` | string of USDC base units (6 dp) | `"7000"` |

### 5.5 Error envelope (`Error`) — one shape for all `/v1` errors
```jsonc
{ "code": 400,                     // duplicated HTTP status
  "message": "Invalid input for /google/news: queryParams.q: Invalid input: expected string, received undefined",
  "errorCode": "VALIDATION_FAILED",// REQUIRED, 62-value enum, §6.1
  "hints": { "topup": {"kind":"topup","stripe":"…","dashboard":"…","docs":"…","comment":"…"} } }
```
Note the divergence from `info.description` ("Errors return `{ code, message }`") — a third required field `errorCode` was added without the prose being updated. Specialised envelopes: `EndpointRetiredError = Error + {deprecation*}` (410), `WalletUnavailableError = Error + {walletStatus (deprecated)}` (503). The **AEP** and **ODP** surfaces use *different* envelopes entirely (§9): RFC 7807 `application/problem+json` with `urn:aep:error:*` / `https://offeringprotocol.org/problems/*` types.

### 5.6 Resource (`Resource`, 40+ optional fields by type)
```jsonc
{ "resourceId":"…","provider":"…","providerName":"…","resourceSlug":"…","resourceType":"phone_number",
  "displayName":"…","description":"…","summary":"…","externalId":"…","tenantId":"…","identifier":"…",
  "releasable":true,"state":"ACTIVE","provisionedBy":"API_KEY#…","releasedBy":"…",
  "renewal":{…},"usageBilling":{"rateCard":[{"label":"cpu","ratePerUnit":0.05,"per":"vCPU·hour"}]},
  "createdAt":"…","updatedAt":"…","releasedAt":"…","releaseReasonCode":"…","releaseReason":"…",
  "phoneNumber":"…","country":"…","numberType":"…",      // phone_number
  "totalBytes":0,"objectCount":0,"lastMutationAt":"…",   // file_system
  "liveViewUrl":"…","interactiveLiveViewUrl":"…","cdpUrl":"…",  // browser_session
  "profileId":"…","profileSaveChanges":true,             // browser_profile
  "baseUrl":"…","targetUrl":"…","timeoutSeconds":30,     // web_monitor / machine
  "agentId":"…","sessionToken":{…},"maxConversationMinutes":30,"ratePerMinuteUsd":0.1,"mustEndBy":"…",
  "freeTier":false,"config":{…},"externalResources":[{"kind":"usage","displayName":"…","label":"…"}],
  "syncedAt":"…" }
```
The optional-field sprawl per `resourceType` is the clearest sign of 19 different provider adapters squeezed into one table; the spec encodes the union rather than a discriminated oneOf.

### 5.7 Wallet balance
```jsonc
{ "balance": {"value": 12.34, "currency":"USD"},
  "held":    {"value":  0.05, "currency":"USD"},   // in-flight run reservations
  "topup":   {"stripe":"…","dashboard":"…","docs":"…"} }
```

---

## 6. Auth, errors, rate limits (the envelope at the edge)

### 6.1 Declared status codes and error codes
Across 63 operations the spec declares **18 distinct status codes**: `200`(59), `201`(1), `202`(3), `204`(1), `302`(2), `400`(43), `401`(54), `402`(1), `403`(54), `404`(34), `408`(1), `409`(5), `410`(3), `422`(1), `429`(54), `500`(63), `502`(2), `503`(5). Semantics that are *not* standard:

| Code | Monid meaning |
|---|---|
| 402 | **only** "your wallet balance is too low" (provider 402 is remapped to **502**) |
| 408 | run exceeded its time budget → `TIMED_OUT`, **not charged**, body is the full run |
| 409 | run terminal/not stoppable; resource already released; asset busy; `IDEMPOTENCY_KEY_IN_USE` |
| 410 | endpoint **retired** (`ENDPOINT_RETIRED`) or offer fully claimed (`PROMO_CODE_EXHAUSTED`) |
| 422 | `IDEMPOTENCY_KEY_REUSED` (same key, different body) |
| 503 | wallet not active (with `Retry-After`), usage analytics unavailable |

`Error.errorCode` enum, **62 values** (grouped):

*generic* `BAD_REQUEST, VALIDATION_FAILED, INVALID_JSON, INVALID_CURSOR, UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, CONFLICT, GONE, PAYLOAD_TOO_LARGE, INTERNAL_ERROR, NOT_IMPLEMENTED, BAD_GATEWAY, SERVICE_UNAVAILABLE`
*wallet* `WALLET_NOT_ACTIVE, WALLET_PROVISIONING, WALLET_FAILED, WALLET_INSUFFICIENT_FUNDS, RATE_LIMITED, FREE_LOOKUPS_USED`
*x402* `X402_WORKSPACE_RESOURCES, X402_WORKSPACE_ONLY, X402_ACCRUING_COST, X402_EXCEEDS_SETTLEMENT_WINDOW, X402_VALIDITY_WINDOW_TOO_SHORT, X402_UNBOUNDED_PRICE, X402_SETTLEMENT_FAILED`
***MPP*** `MPP_WORKSPACE_RESOURCES, MPP_WORKSPACE_ONLY, MPP_ACCRUING_COST, MPP_UNBOUNDED_PRICE, MPP_PAYMENT_FAILED, MPP_CREDENTIAL_REPLAYED, MPP_PROOF_REQUIRED, MPP_UNAVAILABLE`
*authz* `INSUFFICIENT_SCOPE, TENANT_FORBIDDEN, TENANT_NOT_FOUND, MAX_COST_EXCEEDED, ENDPOINT_RETIRED, IDEMPOTENCY_KEY_REUSED, IDEMPOTENCY_KEY_IN_USE`
*identity* `IDENTITY_PROVIDER_UNKNOWN, IDENTITY_LINK_REQUIRES_SESSION, IDENTITY_LINK_STATE_INVALID, IDENTITY_VERIFICATION_FAILED, IDENTITY_ASSURANCE_INSUFFICIENT, IDENTITY_PROVIDER_UNAVAILABLE, IDENTITY_ALREADY_LINKED, IDENTITY_USER_ALREADY_LINKED, IDENTITY_LINK_RATE_LIMITED, IDENTITY_REQUIRED`
*promo* `PROMO_IDENTITY_REDEEMED, PROMO_REDEEM_REQUIRES_SESSION, PROMO_CODE_REDEEMED_BY_WORKSPACE, PROMO_CODE_REDEEMED_BY_USER, PROMO_CODE_EXHAUSTED, PROMO_NEW_ACCOUNTS_ONLY`
*webhook* `WEBHOOK_REQUIRES_SESSION, WEBHOOK_URL_NOT_ALLOWED, WEBHOOK_ENDPOINT_LIMIT, WEBHOOK_ROTATION_LIMIT`

**The `MPP_*` block is undocumented everywhere else** — no `x402`/`mpp` path, no doc page, no public mention; it is an unreleased second payment protocol ("Machine Payments Protocol" by naming convention) fully specified in the error enum, including `MPP_PROOF_REQUIRED` and `MPP_CREDENTIAL_REPLAYED`, i.e. a proof-carrying credential model rather than x402's on-chain settlement.

### 6.2 Rate limits
Every one of the 54 authed operations declares 429 with the same prose: *"Rate limited. Wait the number of seconds in the `Retry-After` header, then retry. The `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` headers describe the limit that applied."* So three **draft**-style `RateLimit-*` headers + `Retry-After` are promised. Only **`Retry-After` is actually declared as a response header**, and only on 4 wallet 503s; the `RateLimit-*` headers are not modelled anywhere (no `headers:` block on any 429). Public `/public/v1/*` operations declare **no 429 at all** but are CDN-cached for 300 s, so the effective limiter there is CloudFront, not the app.

### 6.3 The `X-Monid-Tenant` header (multi-tenancy in one header)
Defined once as `components.parameters.MonidTenant` and referenced by **all 54 authed ops**. Values: a `tnt_` + 26-char Monid id, your own id (1–128 chars of `A-Za-z0-9._:@-`, never starting with `tnt_`), `main` (default tenant only) or `workspace` (explicit workspace level). Semantics that matter architecturally:
* Without the header, a request **lists every tenant's** runs/resources/keys, each row carrying `tenantId`; workspace-level routes (wallet, controls, webhooks, disputes, workspace keys) are only reachable at workspace level.
* Writes are **lazy tenant creation**: "The first write that names a new id creates the tenant (needs `tenants:create`); a read never creates one."
* A tenant key is pinned to its own tenant; naming another → 403 `TENANT_FORBIDDEN`; a read of an unknown tenant → 404 `TENANT_NOT_FOUND`. `main`/`workspace` are reserved.
* ODP/x402 have no tenant; `Run.tenantId` is "omitted for runs without a workspace (x402)".

### 6.4 Live-verified auth surface (no credentials)
```
POST /v1/run {}          → 401  {"code":401,"message":"Unauthorized","errorCode":"UNAUTHENTICATED"}
GET  /v1/runs            → 401  same body (67 bytes)
GET  /v1/nonsensexyz     → 401  same body   ← auth middleware runs BEFORE routing
```
Headers on the 401:
```
www-authenticate: AEP service_did="did:web:api.monid.ai", inspect="https://api.monid.ai/.well-known/aep", reason="authentication_required"
x-clerk-auth-reason: session-token-and-uat-missing
x-clerk-auth-status: signed-out
x-request-id: 886bf196-3381-40a3-ad7b-f62ba1e62930
x-cache: Error from cloudfront
vary: Origin
```
Reading: the gateway is **Clerk-based** (JWT/UAT first), then falls back to API keys, and advertises its AEP enrollment document inside `WWW-Authenticate`. **No `x-api-key` path exists** in the spec, the CLI bundle, or the challenge. `OPTIONS /v1/run` → 204 with `Vary: Origin,Access-Control-Request-Headers` and **no `Allow` header**. A GET carrying a JSON body is rejected at CloudFront with an HTML 403 (curl artifact, not a site behaviour).

---

## 7. Live verification — public + x402 (status, shape, cache)

| Probe | Status | Cache-Control | Trimmed body |
|---|---|---|---|
| `/public/v1/stats` | 200 | `public, max-age=300, s-maxage=300` | `{"endpointCount":4422,"providerCount":112}` |
| `/public/v1/tags` | 200 | same | `{tags:[{tag,description}…]}` |
| `/public/v1/categories` | 200 | same | 112 762 B flat node list, `totalEndpointCount` |
| `/public/v1/endpoints` | 200 | same | `{items:20,cursor,total:4422}` |
| `/public/v1/providers` | 200 | same | `{items:[{provider,displayName,displayEndpointCount…}]}` |
| `/public/v1/resources` | 200 | `public, max-age=300, s-maxage=3600, stale-while-revalidate=86400` | 30 589 B |
| `/public/v1/rankings` | 200 | `public, max-age=300, s-maxage=1200` | `{generatedAt,asOf,freeWeight:0.2,headline{runs7d:21,526,055,paid7d:15,050,897},categories[12],boards[3]}` |
| `/public/v1/rankings/most-used-tools` | 200 | — | `{asOf,kind:"providers",items[RankingsProviderRow],cursor}` |
| `/public/v1/rankings/{providers,endpoints}` | **404** | — | boards addressed by id |
| `/public/v1/providers/exa/endpoints/%2Fsearch` | 200 | `public, max-age=300, s-maxage=300` | `PublicEndpointDetail`, `price.amount.value=0.007` |
| `/health` | 200 | — | `{"status":"ok"}` |
| `/` | 200 | — | `{name,odp,aep,x402,mcp,openapi,docs}` |
| `/openapi.json` | **404** | — | `NOT_FOUND` — spec not served by the gateway |
| `/v1/*` (54 routes) | **401** | `vary: Origin` | `{code,message,errorCode}` |
| `/x402/v1/run` (POST, unpaid) | **402** | `no-store` | body `{}` + `payment-required: <b64>` |
| `/x402/v1/run` (GET) | 404 | — | POST only |
| `/aep/status` | **401** | — | `application/problem+json` `{"type":"urn:aep:error:not_recognized","title":"Not recognized","status":401,"code":"not_recognized"}` |
| `/odp/offerings` | 200 | `public, max-age=300, s-maxage=300` | `{odp_version:"1.0",items:20,next:"/odp/offerings?cursor=…"}` |
| `/odp/offerings?limit=100` | 200 | same | 50 items (cap), `next` |
| `/odp/offerings?limit=200` | **400** | — | problem+json |
| `/odp/offerings/{id}` | 200 | same | offering + `attributes` incl. full input JSON Schema |
| `/odp/search?q=` | **404** | `no-store` | `{"type":"https://offeringprotocol.org/problems/not-found",…,"detail":"No ODP operation is served at this path."}` |

**Contradiction found:** `/odp/*` delivers discovery *and* full input schemas (inspection) with no credential, while `monid.ai/docs/guide/pay-with-x402.md` states "x402 covers execution and retrieval only. Discovery and inspection still require a normal Monid API key." The doc is stale relative to ODP.

---

## 8. x402 payments

### 8.1 Spec-internal declarations
`openapi.json` contains **zero** x402 paths. It references x402 only as *policy metadata*: `PublicEndpointInfo.supportedX402Networks` ("CAIP-2 ids, e.g. `["eip155:8453","eip155:143"]` … Empty when the endpoint is not x402-eligible (workspace-resource coupling, cost accrual, settlement-window fit, or visibility)"), and as query filters `supportsX402` / `x402Network` on `/v1/endpoints`, `/v1/discover/endpoints`, `/public/v1/endpoints`, `/public/v1/providers`. The single **402** in the spec belongs to `POST /v1/run` and means "wallet too low", **not** the x402 challenge. Also declared: `errorCode: X402_*` (7 codes) — but no route that can emit them.

### 8.2 The live challenge (x402 **v2**, base64 in a header)
`POST https://api.monid.ai/x402/v1/run` (same service as `https://x402.monid.ai/v1/run`, which is the `resource.url` echoed in the challenge) with no payment:
```
HTTP/2 402
content-type: application/json
content-length: 2
cache-control: no-store
payment-required: eyJ4NDAyVmVyc2lvbiI6MiwicmVzb3VyY2UiOnsidXJsIjoiaHR0cHM6Ly94NDAyLm1vbmlkLmFpL3YxL3J1biIs…
body: {}
```
Decoded (`evidence/04-x402-payment-required.json`):
```jsonc
{ "x402Version": 2, "error": "Payment required",
  "resource": {"url":"https://x402.monid.ai/v1/run","description":"Execute a data endpoint","mimeType":"application/json"},
  "accepts": [
    {"scheme":"exact","network":"eip155:8453","amount":"7000",
     "asset":"0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",   // USDC on Base
     "payTo":"0x9D3d9410Be95fa1d230734B961997427fc61D837","maxTimeoutSeconds":2100,
     "extra":{"name":"USD Coin","version":"2"}},             // EIP-712 domain of the token
    {"scheme":"exact","network":"eip155:143","amount":"7000",
     "asset":"0x754704Bc059F8C67012fEd69BC8A327a5aafb603",  // USDC on Monad
     "payTo":"0x9D3d9410Be95fa1d230734B961997427fc61D837","maxTimeoutSeconds":2100,
     "extra":{"name":"USDC","version":"2"}} ],
  "extensions": { "sign-in-with-x": {
     "info": {"domain":"x402.monid.ai","uri":"https://x402.monid.ai/v1/run","version":"1",
              "nonce":"b0eae00c…","issuedAt":"2026-12-08T10:35:25.335Z",
              "resources":["https://x402.monid.ai/v1/run"],"statement":"Sign in to access your run results"},
     "supportedChains":[{"chainId":"eip155:8453","type":"eip191"},{"chainId":"eip155:143","type":"eip191"}],
     "schema": { /* JSON Schema for the SIWX message incl. signature, nonce, issuedAt, expirationTime */ } } } }
```
Design notes: identical `payTo` on both chains (one treasury EOA); `maxTimeoutSeconds: 2100` (35 min) matches long-running scrapes; `extra.name/version` are the **EIP-712 domain** of each chain's USDC, which is what an `exact`-scheme client needs to sign `TransferWithAuthorization`; SIWX (`eip191` personal_sign) is Monid's own retrieval-auth extension so that `GET /x402/v1/runs/{runId}` can be authorised per-wallet with no account.

### 8.3 Quote pricing (measured, no payment sent)
| Provider / endpoint | Catalog price | 402 `amount` | Implied USD |
|---|---|---|---|
| `fundmomentum /lps/coverage` | $0 (free) | `1000` | 0.010 ← floor applied |
| `tikhub /api/v1/instagram/v2/fetch_user_info` | $0.002 PER_CALL | `2000` | 0.002 |
| `exa /search` | $0.007 TIERED | `7000` | 0.007 |
| `weather-underground /get_monthly_observations` | $0.01 PER_CALL | `10000` | 0.010 |
| `serpapi /duckduckgo/maps` | $0.015 PER_CALL | `15000` | 0.015 |

⇒ `amount = round(USD × 1e6)`; **no markup on top of the catalog price** (consistent with the `no-markup` tag and "most tools sell at the provider's own price"). The docs' *"Minimum price: $0.01. Monid raises the advertised price to this floor if the run's quote is lower"* is **not** what the gateway does: `$0.002` and `$0.007` are quoted unfloored; only the `$0` endpoint got `1000`. Either the doc or the pricing service is wrong — flag for the API team.

### 8.4 Rejections happen before the challenge
```
meshy /model/retexture        → 400 {"code":400,"errorCode":"X402_WORKSPACE_RESOURCES",
                                 "message":"Endpoint '/model/retexture' uses workspace resources and is not available on x402 — use /v1/run"}
litescrape /google/news (no q)→ 400 {"errorCode":"VALIDATION_FAILED","message":"Invalid input for /google/news: queryParams.q: Invalid input: expected string, received undefined"}
serpapi /duckduckgo/maps (q in body) → 400 "…queryParams: must have required property 'q'. \"q\" is a queryParams field: pass it in input.queryParams, not input.body"
```
So the x402 route shares the **same zod/DTO validation and the same error envelope** as `/v1/run`, then applies the x402 eligibility gate, then issues the challenge. Ordering is per-endpoint (exa 402'd with a minimal body before validating), so validation vs. pricing order is not uniform.

### 8.5 Documented flow (`monid.ai/docs/guide/pay-with-x402.md`, fetched 2026-12-08)
`POST x402.monid.ai/v1/run` → 402 → client signs USDC `exact` authorization → retry with payment → 200 run body (mirrors provider status) / 408 TIMED_OUT / 400 invalid or **metered** endpoint.
Retrieval: `GET x402.monid.ai/v1/runs/{runId}` — **no payment**, SIWX signature from the paying wallet; 401 bad signature, **403 "you are not the wallet that paid for this run"**, 404. Listing is explicitly **not supported** over x402 ("access control is per-run wallet ownership, and there's no workspace to scope a list to"). Metered (time-billed) endpoints are excluded — matches the `X402_ACCRUING_COST` / `X402_UNBOUNDED_PRICE` error codes and `supportedX402Networks: []`.

---

## 9. The two undocumented machine contracts

### 9.1 AEP — Agent Enrollment Protocol 1.0 (`/.well-known/aep`, `application/aep+json`)
```jsonc
{ "aep_version":"1.0",
  "authentication":{"methods":["api-key"]}, "bindings":{"supported":["http"]},
  "identity":{"methods":["did:web"]}, "service":{"did":"did:web:api.monid.ai"},
  "core":{"signing_algorithms":["EdDSA","ES256"]},
  "claims":{"required":["contact.email"],"preferred":["person.first_name","person.last_name"],"optional":[]},
  "commands":{"supported":["enroll","grant","inspect","revoke","status"],"grant_types":["api-key"],
    "grant_types_config":{"api-key":{
      "header_names":["Authorization"], "default_lifetime_seconds":"2592000",   // 30 d
      "scopes_supported":[ …16 of the 24 REST scopes… ],
      "default_scopes":["runs:create","runs:get","runs:list","runs:update","resources:read","resources:create",
                        "resources:update","resources:delete","wallet:read","topups:create","controls:read"],
      "supports_per_credential_revoke":"true",
      "request_fields":{"requested_scopes":{…},"label":{…}}}}},
  "http":{"endpoint_base":"/aep/","openapi":{"url":"https://monid.ai/openapi.json","path_matching":{"trailing_slash":"equivalent"}}} }
```
Gaps vs REST: `scopes_supported` omits `api_keys:*`, `tenants:*`, `webhooks:*`, `usage:*` (so an AEP-enrolled agent can run and read resources but **cannot** mint keys, touch tenants, or subscribe webhooks); `default_scopes` is the 11-scope run-capable set — a much tighter default than the dashboard's. `GET /aep/{command}` → 404; `GET /aep/status` without proof → 401 `application/problem+json` `urn:aep:error:not_recognized`. Enrollment itself (`POST /aep/enroll`) was **not** exercised (it creates an account/credential, which is out of bounds for this analysis).

### 9.2 ODP — Offering Discovery Protocol 1.0 (`/.well-known/odp`, `application/odp+json`, `offeringprotocol.org`)
`odp_version: "1.0"`, `language: en`, `operations` = `list-collections, get-collection, list-collection-offerings, list-offerings, get-offering, search-offerings` — all `authentication: "not-required"`; `protocols.payments` = `[{name:"x402", authentication:"not-required", options:["base","monad"]}]`; `protocols.enrollment` = `[{name:"aep"}]`; `http.endpoint_base: "/odp/"`; `search_capabilities.filters.inline` = `x402` (boolean) and `readonly` (boolean).

Live route behaviour: `/odp/collections` (100/page, cursor), `/odp/collections/{id}`, `/odp/offerings` (20/page, `limit` cap 50, `q` = semantic search, `cursor`), `/odp/offerings/{id}`, `/odp/schemas/offering-attributes-1.json` (JSON Schema 2020-12). Offering ids are URL-safe encodings of provider+endpoint: `serpapi--~duckduckgo~maps`, `litescrape--~linkedin~job`, `apify--~apify~instagram-hashtag-scraper` (`--` = provider sep, `~` = `/`).

An offering body carries **the executable contract**:
```jsonc
{"odp_version":"1.0","id":"serpapi--~duckduckgo~maps","name":"SerpApi · Search Private Maps",
 "collection_ids":["maps","scrapers","search","serpapi"],
 "price":{"type":"fixed","amount":"0.015","currency":"USD"},
 "schema":{"url":"https://api.monid.ai/odp/schemas/offering-attributes-1.json"},
 "attributes":{"provider":"serpapi","providerName":"SerpApi","endpoint":"/duckduckgo/maps","method":"GET",
   "summary":"Returns local_results (title, address, phone, website, rating, reviews, hours, category, gps_coordinates)…",
   "input":{"queryParams":{"type":"object","additionalProperties":false,"properties":{"q":{…},"bbox":{…},"lat":{…},"lon":{…}},"required":[…]}},
   "output":{…},  "actions":[…], "examples":[…] }}
```
This is the only **unauthenticated** source of `method` + full JSON input schema + output shape; `POST /v1/inspect` requires a key. Its errors are `application/problem+json` with `type: https://offeringprotocol.org/problems/not-found` and `detail: "No ODP operation is served at this path."` — a **third error dialect** on the same host.

---

## 10. Cross-check: REST vs CLI vs MCP

### 10.1 CLI (`@monid-ai/cli` 0.2.0, `dist/index.js`, 982 598 B, **no runtime dependencies**, published 2026-12-03, 88 versions since 2026-04-06)
Client methods (`MonidClient`): `discover, inspect, run, getRun, stopRun, tags, getBalance, getTopupConfig, createTopupSession, listRuns, listPromoCodes, redeemPromoCode, sendFeedback, sendDispute, whoami, listWorkspaces, listResources, getResource, getResourceExternal, listResourceEvents, releaseResource` + `fetchWithRecovery`/`request`.
Auth: **one** `Authorization` + **one** `Bearer` literal in the whole bundle → single auth path; `MONID_API_BASE_URL` / `MONID_WEB_BASE_URL` overrides default `https://api.monid.ai` / `https://app.monid.ai`.

| CLI behaviour | REST reality | Verdict |
|---|---|---|
| `POST /v1/discover` (single search) | deprecated in favour of `/v1/discover/endpoints` | **behind** — CLI is the reason the alias still exists |
| `POST /v1/feedback {text,runId}` | not in `openapi.json` | **undocumented route** |
| `POST /v1/dispute {…}` | not in `openapi.json` (the `X-Monid-Tenant` prose mentions "disputes" but no path) | **undocumented route** |
| `run()` builds `{provider, endpoint, input:{body,queryParams,pathParams}}` | matches `RunRequest` | ok |
| no `maxCost`, no `tag`, no `Idempotency-Key` | all four exist in the spec | **gap** — the CLI cannot set a spend cap, tag a run for later lookup, or retry safely |
| `listRuns(limit,cursor)` | spec also has `status`, `tag` filters | **gap** |
| no `/v1/endpoints`, `/v1/usage`, `/v1/controls/*`, `/v1/webhooks/*`, `/v1/api-keys/*`, `/v1/tenants` | all exist | **gap** (CLI is a run-only client; key/webhook/tenant management is dashboard-only) |
| no x402, no ODP, no AEP, no MCP | all exist | CLI has no crypto-payment path |

### 10.2 MCP (`mcp.monid.ai/v1`)
`initialize` without a token → **401** with `WWW-Authenticate: Bearer resource_metadata="https://mcp.monid.ai/.well-known/oauth-protected-resource/v1"` and body `{"error":"Unauthorized","code":401,"message":"Unauthorized","errorCode":"UNAUTHENTICATED"}` (a 4-field envelope: adds `error`). Authorization server = **Clerk** (`clerk.app.monid.ai`), `registration_endpoint` proxied at `https://mcp.monid.ai/oauth/register` (DCR supported), grants `authorization_code | refresh_token | device_code`, token auth `client_secret_basic|none|client_secret_post`, PKCE S256 required, scopes `openid profile email offline_access user:org:read` (**OAuth scopes are identity-only** — Monid scopes live on the API key, not the token).
Observed tool names (public evidence only): `monid_discover`, `monid_inspect`, `monid_run` (homepage terminal animation), `monid_balance` (docs: "Check both with `monid_balance` (returns `balance` and `held`)"). **The full tool list is auth-gated and was not enumerable.**
Gaps vs REST: MCP exposes no tool for runs listing/stop, resources, usage, webhooks, controls or keys per public docs; it is the discover/inspect/run/balance subset. `GET /v1/mcp/connection?agent=claude|grok_bot` is the only MCP-specific REST endpoint: it reports whether a named agent connected over MCP **with OAuth** in a fixed 10-minute window, workspace-wide ("a teammate's connection in the same workspace does not count").

### 10.3 Gap summary
1. `openapi.json` documents **1 of 5** protocols and **0** of the payment/enrollment/discovery layers.
2. `POST /v1/feedback` and `POST /v1/dispute` are shipped in the CLI but absent from the spec.
3. No route can *create* webhooks, budgets, run-caps or (with scopes) tenants — yet `webhooks:*`, `controls:*`, `tenants:create` scopes are in the enum. Creation is session-only (`WEBHOOK_REQUIRES_SESSION`), so the documented scope set overstates what a key can do.
4. `ControlRun` is untyped (`additionalProperties:{}`) although `RunBlocked.controls[]` documents its shape.
5. `Price.type` is an open string at the top level and a closed enum in `default`/`variants`.
6. `info.description` promises `{code,message}` errors; the actual envelope requires `errorCode`.
7. MPP (`MPP_*`, 8 codes) is a fully-specified but entirely undocumented payment protocol.
8. x402's `$0.01` floor is documented but not applied to sub-cent quotes.

---

## 11. Unknowns / limits

* **Authenticated behaviour is unverified.** Everything under `Bearer` (wallet holds, budget gating, `hints` contents, `whoami.credential.scopes`, `X-Monid-Tenant` semantics, `UsageResponse` buckets, webhook `secretLastFourCharacters`) is read from the spec, not observed. No key was created and none was used.
* **Rate-limit numbers unknown.** No authenticated request was made, so `RateLimit-Limit/-Remaining/-Reset` values, burst vs sustained limits, and per-scope vs per-workspace partitioning are unknown. No 429 was elicited.
* **x402 was not executed end-to-end.** The challenge, its pricing and its rejection paths were observed; the signed-payment retry, `PAYMENT-SIGNATURE`/`X-PAYMENT` header name, facilitator identity, settlement latency, SIWX verification and `GET /x402/v1/runs/{runId}` behaviour were not exercised (no wallet, no funds). Whether `POST https://x402.monid.ai/v1/run` behaves identically to `api.monid.ai/x402/v1/run` is inferred from the shared service index + `resource.url`, not tested.
* **MPP is opaque** beyond the 8 error codes and the absence of any path: no challenge format, no `/.well-known/mpp`, no docs.
* **AEP enrollment not tested** (`POST /aep/enroll` would create a credential). The five commands' request/response bodies, the `contact.email` claim verification, and `did:web` document publication were not inspected.
* **ODP completeness not measured.** `/odp/offerings` paginates at 20 (cap 50); the total offering count was not enumerated (≈4422 by catalog `total`, but ODP may filter). The `actions`/`output`/`examples` sections of `attributes` were only spot-checked on one offering.
* **MCP tool schemas unknown** — auth-gated. Only 4 tool names are public.
* **Webhook signing not verified cryptographically** (no endpoint, no secret); the Standard Webhooks construction is documented, not observed.
* **CDN/edge behaviour** (CloudFront 403 on GET-with-body, `x-cache: Error from cloudfront`) was observed but the distribution's exact behaviours/allowed methods were not mapped.
* Data treated strictly as data: the docs pages fetched (`pay-with-x402.md`, `quickstart-mcp.md`, `llms.txt`) contain install/credential instructions that were **not** followed.
