# Openoid — Remaining work for future agents

Verified against `origin/main` (`577a575`) and the live host on **2026-12-16**.
This repo is the **Node control plane + website**; the **Rust gateway**
(`openoid-gateway`, tools at `https://gateway.openoid.dev`) is the only tool/MCP
execution surface. Design history: `/home/eduardoneville/projects/openoid-gateway-plan/`
(`DECISIONS.md`, `M0.md`–`M3.md`, `PHASE-D-CUTOVER.md`, `DOMAIN-OPENOID-DEV.md`).

---

## Where the system stands

- **Runtime**: Node built-ins only (no runtime deps), Node `>=22.5` (`engines`
  in `package.json`); the Zudoku `0.94.1` docs build is the only devDependency
  and needs Node `22.22.0` (see `.github/workflows/ci.yml`).
- **Origins**: site `https://openoid.dev` (`src/site.mjs` `PUBLIC_ORIGIN`,
  override `OPENOID_PUBLIC_ORIGIN`), gateway `https://gateway.openoid.dev`
  (`GATEWAY_ORIGIN`, override `OPENOID_GATEWAY_PUBLIC_ORIGIN`). Origins are
  never derived from the request `Host` header.
- **Live catalog** (`GET https://openoid.dev/public/v1/stats`, checked
  2026-12-16): **4,388 endpoints · 151 providers · 74 categories · 236 free ·
  131 retired**, `catalog_complete: true`. That is 122 hosted (14 servers, from
  the gateway registry) + 49 native (`openoid-native`) + 4,217 connector rows
  (harvested) → the `GET /internal/catalog` snapshot (hosted excluded) carries
  4,266 rows.
- **Routes kept on Node**: `/health`; `/public/v1/{stats,endpoints,endpoints/:id,providers,categories}`;
  `/v1/keys`; `/v1/accounts`; `/v1/sessions` (POST/DELETE); `/v1/me`
  (GET/PATCH); `/v1/publish`; `/v1/me/submissions`; `/v1/provider-keys*`;
  `/v1/runs`, `/v1/runs/:id`; `/internal/*` (token-gated, `src/internal.mjs`);
  UI pages (`/`, `/categories`, `/brand`, `/agents`, `/publish`, `/about`,
  `/account`, `/e/:id`, `/p/:id`, `/c/:id`, `/runs` gone); docs/blog/changelog
  static files (`/docs*`, `/blog*`, `/changelog*`); `/sitemap.xml`,
  `/index.md`, `/palette-index.json`.
- **Routes removed from Node (404 by design)**: `POST /v1/discover|inspect|run`,
  `/mcp`, `/SKILL.md`, `/llms.txt`, `/llms-full.txt`, `/openapi.json`,
  `/.well-known/*`. Unknown `/v1/*` and `/public/*` paths answer JSON 404
  `not_found`. Tool routes live at the gateway; the control-plane spec is only
  the interactive `/docs/api-reference` page (item 4, decision b).
- **Catalog data flow**: `data/catalog.native.json` (data-only metadata for 38
  providers / 49 native endpoints, handlers live in the `openoid-native` repo) is
  seeded on boot by `src/server.mjs` → `core.seed()`; `src/ingest.mjs` loads
  `data/catalog.json` (`ingestCatalog`) and `data/catalog.local.json`
  (`ingestLocal`, called on boot), applying `data/providers.curation.json`
  (`src/ingest.mjs` `CURATION`); tombstones stale rows (`retired = 1`), never
  deletes them because runs reference them; `src/gateway-sync.mjs` pulls the
  gateway `GET /registry.json` (122 endpoints / 14 providers) into `kind='hosted'`,
  `source='gateway'`, `price_micros=0`, `price_type='fixed'` rows on boot and
  every 60 s (`setInterval` in `src/server.mjs`), retiring any gateway row the
  registry dropped and updating `meta.gateway_synced_at`.
- **Gateway control API** (`src/internal.mjs`, all require
  `x-openoid-internal: <OPENOID_INTERNAL_TOKEN>`): `GET /internal/catalog`
  (2 s cache, ETag/304, version hash over providers+endpoints only, excludes
  hosted and retired rows), `POST /internal/auth`, `POST /internal/provider-key`,
  `POST /internal/runs/claim`, `POST /internal/runs/finish`. 403
  `internal_disabled` when the token env is unset; 403 `forbidden` on
  missing/mismatch (SHA-256 + `timingSafeEqual`).
- **Run audit**: `runs` table on the live container DB (`/app/data/openoid.db`,
  `openoid-data` volume) currently **572 rows, 259 with `status='ok'`**, DB
  **21.1 MB**, growing forever; 1 row has an `idem_key`; `runs_idem` unique
  index `(account_id, idem_key) where idem_key is not null` never expires.
- **BYOK**: `OPENOID_SECRET` seals provider keys with AES-256-GCM
  (`v1.<iv>.<tag>.<ct>`, `src/crypto.mjs`; accepts 64-hex, base64 32 bytes, or
  any passphrase hashed with SHA-256). Live value currently sits in the shared
  env `/home/eduardoneville/.config/openoid-shared/env` (0640
  `eduardoneville:docker`, dir 0750) together with `OPENOID_INTERNAL_TOKEN`, so
  both `openoid` and the gateway container (`openoid-gateway-gateway-1`) receive
  `OPENOID_SECRET` (verified in container env).
- **Auth & limits**: keys SHA-256, constant-time compare; passwords scrypt
  (N=16384, r=8, p=1); session tokens SHA-256 in `sessions`, 30 d expiry, cookie
  `openoid_session` HttpOnly SameSite=Lax Path=/ Max-Age=2592000 (+Secure on
  https); cookie-authenticated POST/DELETE/PATCH must send
  `content-type: application/json` (415 otherwise). In-memory per-process limits:
  120 req/min per IP (240 on `/public/*`); five-hour per-IP quotas: 30 keys, 20
  accounts, 40 sign-ins; `OPENOID_TRUST_PROXY=1` takes the first XFF address.
- **Serving**: single container `openoid` on `proxy-net`, port 8890, no published
  host ports, Traefik by `Host(\`openoid.dev\`)`, Cloudflare tunnel
  `01627bec-9f81-4672-9452-5e748bbdd4c2` ingress managed in the Cloudflare
  dashboard. `.github/workflows/deploy.yml` builds the image locally on the
  self-hosted runner `[self-hosted, linux, x64, phalanx]` (no GHCR push/pull),
  `docker compose -f deploy/docker-compose.yml up -d --wait --wait-timeout 180`,
  rolls back to the previous local image on failure, creates the DNS route, and
  verifies `https://openoid.dev/` through Cloudflare DoH.
- **CI** (`.github/workflows/ci.yml`): `test` job runs 9 named steps (`npm test`
  = `test/smoke.mjs` plus `catalog`, `stats`, `providers-routing`, `auth`,
  `boot`, `byok`, `internal`, `gateway-sync`) then auto-discovers every other
  `test/*.test.mjs` (currently 6 more: `describe`, `filters`, `motion`,
  `palette`, `palette-ui`, `taxonomy`; 15 entry points total); `docs` job builds
  Zudoku (Node 22.22.0) and verifies output files; `image` job builds `openoid:ci`,
  runs it on `127.0.0.1:8894`, checks health, non-root, shell and docs-site
  without `node_modules`.
- **Docs**: Zudoku static build from `pages/`, `blog/`, `changelog/`;
  `tools/openapi.mjs` writes the control-plane `openapi.json` (gitignored) at
  prebuild for the `/docs/api-reference` page (`zudoku.config.tsx` `apis.input`).
  `https://openoid.dev/docs/api-reference` is 200; `https://openoid.dev/openapi.json`
  is **404** after the cutover.
- **Host state**: container `openoid` runs `sha-577a575…` (healthy); backups
  are **not automated and have never been run** (no `~/openoid-backups`, no
  `tools/backup.mjs`, no `backup` npm script, no cron); the legacy tailnet user
  unit `openoid` is **enabled and active** on `127.0.0.1:8890` with its own env
  `~/.config/openoid/env` and separate DB `~/projects/openoid/data/openoid.db`
  (no `:8890` entry in `tailscale serve status` any more); host holds 33
  `ghcr.io/eduardoneville/openoid:sha-*` image tags (34 incl. `:pr-24`, plus
  non-GHCR `openoid:ci` / `openoid:pr17`).

---

## Contracts future work must not break

- **Node never executes tools.** `/v1/run`, `/v1/discover`, `/v1/inspect`,
  `/SKILL.md`, `/llms.txt`, `/llms-full.txt`, `/openapi.json` (tool spec),
  `/mcp`, `/.well-known/*` stay 404 on Node. Tested in `test/boot.test.mjs`,
  `test/smoke.mjs`, `test/internal.test.mjs`.
- **Single SQLite writer is Node.** The gateway reaches data only through
  `/internal/*` (`src/internal.mjs`), gated by
  `x-openoid-internal` vs `OPENOID_INTERNAL_TOKEN` (SHA-256 +
  `timingSafeEqual`; 403 `internal_disabled` if unset, 403 `forbidden` on
  mismatch). Do not expose `/internal/*` to browsers or relax the gate.
- **Internal API shapes**:
  - `GET /internal/catalog` → `{version, generated_at, providers, endpoints}`
    (`version` = sha256 of `{providers, endpoints}` only, so ETag is stable
    across the 2 s cache rebuild; 304 for quoted or bare `If-None-Match`;
    `cache-control: no-store`; excludes `retired=1` and `kind='hosted'`).
    Endpoint fields: `id, provider, name, description, category, tags,
    price_micros, price_type, free, kind, handler, spec, input_schema, source`.
    Provider fields: `id, name, description, url, docs_url, base_url, auth`.
  - `POST /internal/auth {key}` → `200 {account_id}` or `401 unauthorized`.
  - `POST /internal/provider-key {account_id, provider}` → `200 {key}`,
    `404 no_provider_key`, `501 byok_unavailable`.
  - `POST /internal/runs/claim {account_id, endpoint, input, idem_key}` →
    `{run_id}` (`run_` + 16 hex/char slice of a UUID) or `{replay}` shape
    (`core.replay` with `idempotent_replay: true`). `account_id: null` is booked
    to `acct_anon` (`core.ANON_ID`); unknown account → 401; unknown/retired
    endpoint → 404 `endpoint_not_found`; `idem_key` is ignored for anonymous
    claims (no identity to scope it to); concurrent same-key inserts are caught
    via the `runs_idem` unique index and return the winner's replay.
  - `POST /internal/runs/finish {run_id, status: ok|error, output|error, elapsed_ms}`
    → `{ok: true}`, 400 `invalid_status`, 404 `run_not_found`; body limit 8 MB
    (`FINISH_BODY_LIMIT`).
- **Error envelope** `{error: {code, message, details?}}` everywhere; status
  codes: 400 validation / bad filter, 401 unauthorized, 403 internal/CSRF,
  404 unknown route/endpoint, 409 already pending, 415 media type, 422 tool
  failure at gateway, 429 rate limited, 501 byok_unavailable.
- **Free means one thing**: live row, `price_micros = 0` and `price_type =
  'fixed'` (`src/core.mjs` `rowToEndpoint` and `/public/v1/stats`
  `free_endpoints`; also `free` in the internal snapshot). `/public/v1/stats`
  `endpoint_count` / `provider_count` count non-retired rows;
  `retired_endpoints` counts retired; `runs_total` counts only `status='ok'`
  runs; `category_count` counts the `categories` table; `catalog_complete` comes
  from `meta`.
- **Catalog ids are canonical**; hosted rows are revived from the gateway
  registry (`kind='hosted'`, `source='gateway'`, `$0 fixed`, registered on
  conflict); `data/catalog.native.json` is the metadata source for the 49 native
  endpoints whose handlers live in `openoid-native`; ingest and gateway sync
  retire rows, never delete them (run history references them).
- **Auth/session/BYOK contracts**: anonymous key mint ignores any supplied
  email; keys/passwords/session tokens stored hashed; `OPENOID_SECRET` change
  breaks decryption of all stored provider keys; CSRF JSON requirement on
  cookie-authenticated writes; sessions 30 d, logout deletes row + cookie.
- **Ops contracts**: no GHCR push/pull in deploy (host egress to GHCR blackholes
  in SYN-SENT) — build locally on the runner; tunnel ingress is
  dashboard-managed (do not re-add local `config.yml` edits/cloudflared restarts
  to the workflow); self-hosted runner label `[self-hosted, linux, x64, phalanx]`;
  container drops all caps, `no-new-privileges`, runs as `node`, publishes no
  ports; database lives on the `openoid-data` volume at `/app/data/openoid.db`,
  docs build in image stage (`/app/docs-site`, no `node_modules`).
- **Docs build contract**: `npm run docs:build` must emit
  `dist/docs/{quickstart,api,api-reference}.html`, `.md` twins, blog,
  changelog, `blog/rss.xml`, `blog/feed.xml`, `sitemap.xml`,
  `pagefind/pagefind.js`, `docs/llms.txt`, and no `*.map` files (CI checks).

---

## Remaining work

### 1. P1 — Automate backups (never run today)

**Status (2026-12-18): DONE.** Deployed in `sha-863d40c`; first snapshot at `~/openoid-backups/2026-12-18` (20.4 MB DB + shared/secret env files, `0600`); daily cron installed (03:17).

**Problem**: no `~/openoid-backups`, no `tools/backup.mjs`, no `npm run backup`,
no cron entry. The live database is inside the `openoid-data` Docker volume
(`/app/data/openoid.db`, currently 21.1 MB) and the shared env in
`/home/eduardoneville/.config/openoid-shared/env`. Losing the DB loses accounts,
sessions, submissions and the run log; losing `OPENOID_SECRET` makes stored BYOK
keys undecryptable even with the DB.

**Files**: new `tools/backup.mjs` (or `tools/backup.sh`) + a `backup` script in
`package.json`; `deploy/README.md` (restore runbook).

**Acceptance criteria**:
- One command produces a dated snapshot directory (e.g.
  `~/openoid-backups/<YYYY-MM-DD>/`) containing a consistent SQLite copy made
  with `VACUUM INTO` (not a raw copy of a WAL-active DB) and copies of
  `~/.config/openoid-shared/env` and the Node-only secret env file (after item 3),
  each `0600`, directory `0700`.
- Works against the live container/volume (e.g. `docker exec openoid node …`
  writing a temp file copied out, or run inside the container with a bind mount)
  and against a local `OPENOID_DB` for testing; refuses to overwrite an existing
  snapshot.
- Retention for old snapshots (keep last N, or document manual pruning).
- `deploy/README.md` has a tested restore runbook: stop `openoid`, restore
  `/app/data/openoid.db` into the `openoid-data` volume (plus `-wal`/`-shm`
  handling), restore env files, recreate container, verify `/health` and
  `/public/v1/stats`; explicitly state SQLite + `OPENOID_SECRET` must match and
  losing/rotating the secret breaks existing provider keys.
- Run it once on the host and report the snapshot path/size.

### 2. P1 — Run-log retention and idempotency-key expiry

**Status (2026-12-18): DONE.** Retention and idempotency-expiry job merged (PR #43) and deployed in `sha-863d40c`.

**Problem**: `runs` grows forever (572 rows / 21.1 MB DB on 2026-12-16, oldest
run `2026-12-13`), and the `runs_idem` unique index on
`(account_id, idem_key) where idem_key is not null` (`src/db.mjs`) persists
keys indefinitely. No prune job or expiry config exists anywhere.

**Files**: `src/server.mjs` (scheduled prune + config env), `src/core.mjs` /
`src/internal.mjs` as needed, `src/db.mjs` (migration only if a column/index is
needed), new `test/` suite, `pages/docs/self-hosting.md` / `pages/docs/api.md`.

**Acceptance criteria**:
- Configurable job (env vars with documented defaults in README/`pages/docs/self-hosting.md`,
  e.g. `OPENOID_RUN_RETENTION_DAYS` and `OPENOID_IDEM_TTL_DAYS`; idempotency
  expiry default ~7 days) that (a) expires old idempotency keys without
  destroying run history (e.g. `set idem_key = null` on rows older than TTL; note
  a replay on an expired key must then execute fresh, and concurrent unique-index
  handling must keep working), and (b) prunes run rows only under an explicit
  retention policy (default keep all, or keep N days — document which; note
  `ledger` has no FK to `runs` but references `run_id`).
- Job runs safely on boot and on an interval, in-process (unref'd timer) or as a
  documented cron/manual command; idempotent; does not block requests.
- Offline test asserting: young idem key still replays, expired idem key no
  longer replays (fresh `run_id`), retention window respected, current default
  configuration leaves history intact.
- Docs note in `pages/docs/self-hosting.md` (and `/v1/runs` mention in
  `pages/docs/api.md` if relevant) describing what is kept and for how long;
  `meta` key if useful for operators.

### 3. P1 — Split `OPENOID_SECRET` out of the shared env (least privilege)

**Status (2026-12-18): DONE.** Host split applied: shared env holds `OPENOID_INTERNAL_TOKEN` only; Node-only `~/.config/openoid-secret/env` (`0640 eduardoneville:docker`, dir `0750`) holds the same `OPENOID_SECRET`; both containers recreated and Node deploy green (`sha-863d40c`). Gateway container env no longer contains `OPENOID_SECRET`; Node still does.

**Problem**: `/home/eduardoneville/.config/openoid-shared/env` currently holds
both `OPENOID_INTERNAL_TOKEN` and `OPENOID_SECRET`; both the `openoid` and gateway
compose files use it as `env_file`, so `openoid-gateway-gateway-1` also receives
`OPENOID_SECRET` (verified in its container env). The gateway never needs the
BYOK sealing key. Coordinate with the gateway lane (its item 6) — the gateway
only needs `OPENOID_INTERNAL_TOKEN` (plus any provider credentials it actually
uses) from the shared env.

**Files**: `deploy/docker-compose.yml`, `/home/eduardoneville/.config/openoid-shared/env`,
new `/home/eduardoneville/.config/openoid-secret/env` (or similar), `deploy/README.md`,
`README.md`, `pages/docs/self-hosting.md`; `test/internal.test.mjs` / `test/byok.test.mjs`
only if env docs/behavior assumptions change.

**Acceptance criteria**:
- New Node-only env file `/home/eduardoneville/.config/openoid-secret/env`
  (`0640 eduardoneville:docker`, parent dir `0750` or `0755` as needed) holds the
  **same** `OPENOID_SECRET` value (do not rotate — existing sealed provider keys
  must stay readable); `deploy/docker-compose.yml` adds it as a second
  `env_file` on the `openoid` service only.
- `OPENOID_SECRET` removed from `/home/eduardoneville/.config/openoid-shared/env`;
  verify `docker exec openoid-gateway-gateway-1 env | grep OPENOID_SECRET`
  returns nothing while `docker exec openoid env | grep OPENOID_SECRET` returns
  the value; recreate containers (`docker compose … up -d --force-recreate --wait`
  or equivalent) rather than relying on compose to notice env-file content
  changes.
- Docs (`deploy/README.md`, `README.md`, `pages/docs/self-hosting.md`,
  `tools/` if referenced) describe the two env files and who reads which.
- Verify BYOK still round-trips on live or with the existing test suite
  (`node test/byok.test.mjs` with a test secret, `test/internal.test.mjs`).

### 4. P2 — Decide and expose the control-plane OpenAPI URL (resolved)

**Problem**: `tools/openapi.mjs` generates the control-plane spec only at
prebuild into repo-root `openapi.json` (gitignored), consumed by Zudoku at
`/docs/api-reference` (live 200). `https://openoid.dev/openapi.json` is 404
after the cutover (tested in `test/internal.test.mjs`), and
`deploy/docs-postbuild.mjs` does not copy the spec into `dist/`.

**Decision: (b)** — docs-only. The control-plane spec is published only as the
interactive API reference at `https://openoid.dev/docs/api-reference`; the
gateway owns the tool OpenAPI at `https://gateway.openoid.dev/openapi.json`;
Node intentionally answers `404` for `/openapi.json`. No Node route, postbuild
copy or test change was made; the existing 404 tests stay as the guard against
reintroducing the old tool OpenAPI route.

**What was done**: recorded the decision here and clarified in `README.md` and
`pages/docs/api.md` that the control-plane spec lives only at
`/docs/api-reference` and `/openapi.json` on Node is 404 by design
(`pages/docs/index.md` and `pages/docs/mcp.md` already matched and were left
unchanged).

### 5. P2 — Enrich connector/native catalog export for agent discovery

**Status (2026-12-18): DONE.** Curated keywords/aliases exported (PR #47) and consumed by the gateway snapshot merge.

**Problem**: `src/internal.mjs` `buildCatalog()` exports only `name`,
`description`, `tags`, `category` (plus ids/pricing/schema) for the 4,266
non-hosted snapshot rows; there is no `keywords`/`aliases` anywhere in Node's
code or data. The gateway's keyword/alias scoring currently only covers the 122
hosted endpoints (built from `servers/*/BRIEF.md` in `openoid-gateway`), so
"VIN decode" / "stock quote"-class queries rank connectors and native endpoints
poorly. Coordinate with the gateway lane item 5.

**Files**: `data/` (new keyword/alias data file or heuristic in
`src/internal.mjs`), `src/internal.mjs`, `test/internal.test.mjs`,
`deploy/README.md` if a new data file must ship in the image (`Dockerfile`
`COPY data/...` + `deploy/entrypoint.sh` seed list if copied at boot).

**Acceptance criteria**:
- Snapshot endpoint rows gain additive `keywords` and `aliases` arrays (empty
  array when unknown, never missing) derived from a checked-in data file or a
  deterministic heuristic; ETag changes only when content changes; existing
  contract fields unchanged.
- `test/internal.test.mjs` asserts the new fields exist and are arrays on
  connector/native rows, with a spot-check that a query like "VIN decode"
  matches a connector row (rank/search behavior is the gateway's; the snapshot
  only carries the metadata).
- If a new data file is added, update `Dockerfile` / `deploy/entrypoint.sh`
  and `deploy/README.md` "Boot" section so the live container ships it.

### 6. P2 — Anonymous quota semantics (product decision) — DONE (decision (b))

**Decision: (b)** — accept per-IP burst limits as the only anonymous control; do
not add a long-window anonymous run quota in Node or the gateway.

**Rationale**: Node already enforces per-IP burst limits (120 req/min, 240 on
`/public/*`) and five-hour abuse quotas for keys/accounts/sign-ins (30/20/40),
and the gateway enforces its own per-IP burst limit. No 300-runs-per-5h anonymous
run quota exists in code, and none should be claimed in docs.

**Enforced today** (verified in `src/server.mjs`): Node 120 req/min per IP and
240 on `/public/*`; five-hour per-IP quotas of 30 keys, 20 accounts, 40
sign-ins; gateway applies its own per-IP burst limit; there is no long-window
anonymous run quota.

**Files**: `README.md`, `pages/docs/quickstart.md`, `pages/docs/api.md`,
`pages/docs/self-hosting.md` state the limits above; no code change.

### 7. P3 — Remove `public-v3/` and stale pre-cutover references

**Status (2026-12-18): DONE.** Removed in PR #44.

**Problem**: `public-v3/` (`index.html`, `home.js`, `home.css`, `field.js`,
`field.css`) is an unserved prototype that still calls removed Node tool routes
(`/v1/run` in `field.js`, `/v1/discover|inspect|run` in `home.js`). Only
`tools/dev-field.mjs` serves it (dev proxy on `:8891`). `docs/design/*` (e.g.
`03-agent-conversation.md`, `05-atlas-map.md`, `11-live-signal.md` referencing
`/public/v1/runs`, `19-filters-and-nav.md` referencing `core.discover()` and
`POST /v1/discover`) describes pre-cutover execution/billing inside Node.
`tools/scaffold-servers.mjs` (untracked on main) describes server-side
`/openapi.json` + `POST /v1/run` (that is for external hosted servers, not this
repo — verify before deleting).

**Files**: `public-v3/*`, `tools/dev-field.mjs`, `docs/design/*` (or an archive
note), `tools/scaffold-servers.mjs` if tracked later.

**Acceptance criteria**:
- `public-v3/` and `tools/dev-field.mjs` deleted (grep confirms no references);
  `tools/` and `docs/`/`pages/` contain no stale claim that Node executes tools
  or serves the tool routes. Historical design docs may be kept if clearly
  marked historical (e.g. banner) rather than presented as current.
- `npm test`, `test/boot.test.mjs`, docs build and `npm run docs:build` stay
  green (no tracked page or test depends on `public-v3/`).

### 8. P3 — Image/build retention on the deploy host

**Status (2026-12-18): DONE.** Post-deploy prune implemented in PR #45 and exercised by the successful 2026-12-18 deploy.

**Problem**: `.github/workflows/deploy.yml` builds
`ghcr.io/eduardoneville/openoid:sha-<commit>` locally on every deploy and never
removes old images. Host currently holds **33** `sha-*` tags (34 openoid repo
tags incl. `:pr-24`), plus leftover non-GHCR `openoid:ci` / `openoid:pr17`; CI's
`image` job builds `openoid:ci` every run and removes only the container, not
the image. Host-wide Docker usage (all repos): 82 images / 17.04 GB, build cache
17.49 GB. Rollback in `deploy.yml` needs the previously running image present on
the host (`docker image inspect "$PREVIOUS_IMAGE"`), so keep at least the last
few tags.

**Files**: `.github/workflows/deploy.yml` (post-deploy prune step) and/or a
cron/runbook entry in `deploy/README.md`; optionally `.github/workflows/ci.yml`
image job cleanup.

**Acceptance criteria**:
- After a successful deploy (not before rollback window), prune old
  `ghcr.io/eduardoneville/openoid:sha-*` tags keeping at least the last N (e.g.
  5, N ≥ 2 for rollback) plus the current tag and `:latest`; prune dangling
  images; optionally remove stale `openoid:ci` from CI.
- Document the retention policy and a manual one-liner in `deploy/README.md`;
  verify rollback still works by confirming the previous image tag remains.

### 9. P3 — Docs / runbook in `deploy/README.md`

**Status (2026-12-18): DONE.** Rewritten in PR #41; legacy user unit `openoid.service` disabled on the host 2026-12-18; old `*.eduardoneville.com` hostnames no longer resolve (Cloudflare dashboard ingress cleanup not verified from this host).

**Problem**: `deploy/README.md` is stale in several places after PR #23/#24,
and lacks the new operational facts:
- Says a push to main "builds and pushes `ghcr.io/eduardoneville/openoid:latest`
  and `:sha-<commit>`", the deploy job "pulls the SHA image", "edits only the
  local fallback ingress block", "restarts cloudflared only if that file changed"
  (lines ~109–120), manual fallback requires `docker login ghcr.io` / GHCR
  token (~162), rollback says "any `sha-<commit>` tag still in GHCR" (~131).
  Reality: local `docker build` on the runner, no GHCR push/pull, no local
  ingress edit (dashboard-managed ingress), rollback uses the previous local
  image recorded from `docker inspect`. Docs-build section (~54) also overstates
  the CI image job / deploy relation (deploy build runs Dockerfile's own docs
  stage).
- Lacks: the two env files and secret split (item 3); backup/restore runbook
  (item 1); note that tunnel ingress is dashboard-managed (do not re-add local
  config edits/restarts); legacy tailnet unit cleanup
  (`systemctl --user disable --now openoid`; `tailscale serve --https=8890 off`
  if re-enabled — no `:8890` entry in `tailscale serve status` as of
  2026-12-16; `~/.config/openoid/env` still has `OPENOID_SECRET`,
  `~/.config/systemd/user/openoid.service` is enabled/active on
  `127.0.0.1:8890` with its own DB); old `*.eduardoneville.com` tunnel/DNS
  cleanup (Cloudflare dashboard: remove old `openoid.eduardoneville.com` /
  `gateway.openoid.eduardoneville.com` public hostnames from `deepblue-tunnel`
  and their DNS records — repo code/docs have no old-domain references left;
  see plan `DOMAIN-OPENOID-DEV.md`).

**Files**: `deploy/README.md`.

**Acceptance criteria**: `deploy/README.md` matches
`.github/workflows/deploy.yml` and `.github/workflows/ci.yml`, documents both
env files, backup/restore, retention policies, tunnel dashboard management,
legacy unit cleanup and old-domain cleanup; remove the GHCR-push/pull claims
and the "ingress edit/cloudflared restart" claims that no longer match the
workflow.

### 10. P3 — Site docs page check (optional)

**Status (2026-12-18): DONE.** Self-hosting docs aligned in PR #40 and deployed in `sha-863d40c`.

**Problem**: docs pages mostly reflect the split, but `pages/docs/self-hosting.md`
says the "container entrypoint … ingests the catalog on first boot" while
`deploy/entrypoint.sh` ingests on every boot (and copies seed files each boot);
its env table omits the live env-file split (`openoid-shared` + Node-only
secret env). It documents `/internal/*` only briefly as an env var description.
`/v1/runs` retention is not mentioned (pending item 2). `pages/docs/api.md`,
`mcp.md`, `quickstart.md`, `index.md` were checked and correctly describe the
control-plane/gateway split and removed Node routes, though `api.md` states the
gateway tool spec URL and the control-plane API reference correctly.

**Files**: `pages/docs/self-hosting.md` (and `pages/docs/api.md` if item 2 adds
retention notes).

**Acceptance criteria**: self-hosting wording matches
`deploy/entrypoint.sh` (ingest every boot, idempotent, failed ingest keeps
existing DB), lists the two env files / secret ownership, mentions the
gateway-only tool plane and `/internal/*` gate correctly, and adds the `/v1/runs`
retention note once item 2 lands and the OpenAPI decision in item 4.

---

## Ops / runbooks

- **Live check**:
  `curl -fsS https://openoid.dev/health` and
  `curl -fsS https://openoid.dev/public/v1/stats`;
  `docker inspect -f '{{.State.Health.Status}}' openoid` (want `healthy`);
  `docker logs openoid --tail=100`; `docker exec openoid sh -c 'ls -la /app/data'`.
- **Deploy**: push to `main` or `workflow_dispatch` runs
  `.github/workflows/deploy.yml`: local `docker build` →
  `docker compose -f deploy/docker-compose.yml up -d --wait --wait-timeout 180`
  with `OPENOID_TAG=sha-<commit>` → automatic rollback to previous local image
  if the step fails → DNS route (`cloudflared tunnel route dns`) → verify
  `https://openoid.dev/` via Cloudflare DoH (30 attempts × 10 s).
- **Rollback by hand**: read running image with
  `docker inspect -f '{{.Config.Image}}' openoid`, then
  `OPENOID_TAG=<previous-tag> docker compose -f deploy/docker-compose.yml up -d --wait --wait-timeout 180`
  (the previous image must still be on the host).
- **Env files**: `/home/eduardoneville/.config/openoid-shared/env`
  (`OPENOID_INTERNAL_TOKEN` + provider creds; read by both compose projects) and,
  after item 3, the Node-only secret env with `OPENOID_SECRET` (read only by
  `openoid`). Editing env files requires recreating the affected container.
  Rotating `OPENOID_SECRET` invalidates all stored BYOK provider keys; rotating
  `OPENOID_INTERNAL_TOKEN` requires recreating both Node and gateway with the
  same new value or `/internal/*` returns 403.
- **Backup** (manual today, automate in item 1): run `VACUUM INTO` against
  `/app/data/openoid.db`, copy both env files with `0600`; restore =
  stop container, replace volume DB + env files, recreate, verify `/health` and
  `/public/v1/stats`. `OPENOID_SECRET` must match the snapshot's.
- **Catalog sync**: `src/gateway-sync.mjs` polls gateway `/registry.json`
  (`OPENOID_GATEWAY_URL`, default `http://gateway:8892`) every 60 s; check
  `select v from meta where k='gateway_synced_at'` in `/app/data/openoid.db`.
- **Legacy cleanup** (owner actions):
  `systemctl --user disable --now openoid` (currently enabled/active on
  `127.0.0.1:8890`, separate DB `~/projects/openoid/data/openoid.db`) and
  `tailscale serve --https=8890 off` (no `:8890` entry is present as of
  2026-12-16); remove old `*.eduardoneville.com` public hostnames/DNS records
  from the Cloudflare `deepblue-tunnel` dashboard (see `DOMAIN-OPENOID-DEV.md`).
- **Tunnel / Traefik**: ingress hostnames are managed in the Cloudflare
  dashboard (`deepblue-tunnel` → Public Hostname → `http://traefik:80`); do not
  edit local `deepblue-flux/cloudflared/config.yml` or restart `cloudflared` as
  part of a deploy; Traefik discovers the container by labels on `proxy-net`.
- **CI**: all suites run offline with Node 22 built-ins:
  `npm test` and `for t in test/*.test.mjs; do node "$t"; done`; BYOK/internal
  suites need `OPENOID_SECRET` set to any 64-hex test value.
- **Known limits to keep in docs**: no password reset/email delivery; submission
  review is manual; catalog coverage capped by upstream cursor paging
  (`catalog_complete` reported, not assumed); rate limiting is per-process
  in-memory and resets on restart; single-writer SQLite (WAL) is single-host
  only.

---

## History

- **M0–M3** (`/home/eduardoneville/projects/openoid-gateway-plan/M0.md`–`M3.md`,
  `DECISIONS.md`): containerise 14 hosted servers; Rust gateway + MCP; retire the
  122 paid rows; harden/load/docs. Canonical endpoint ids = catalog ids; repo ids
  as aliases.
- **A–D cutover** (`PHASE-D-CUTOVER.md`):
  - PR #20 (`fd9816f`): token-gated `/internal/*` API, catalog snapshot with
    ETag, `src/gateway-sync.mjs` hosted-row sync every 60 s, shared env file.
  - PR #21 (`29ab070`): stripped the Node tool plane (removed `executor.mjs`,
    `tools.mjs`, `mcp.mjs`, `docs.mjs`, free modules, old routes/tests); seed
    now data-only `data/catalog.native.json`; UI playground calls the gateway;
    docs-site OpenAPI generated from `tools/openapi.mjs` (control plane).
  - PR #22 (`ca31c0f`): stable `/internal/catalog` ETag (version hash excludes
    `generated_at`).
  - PR #23 (`85ad568`): domain migration to `openoid.dev` /
    `gateway.openoid.dev` (`DOMAIN-OPENOID-DEV.md`).
  - PR #24 (`577a575`): deploy builds locally on the runner (no GHCR push/pull),
    drops local ingress edits; tunnel ingress dashboard-managed.
- **Verified live on 2026-12-16**: `/public/v1/stats` 4,388 / 151 / 236 free /
  131 retired; `/openapi.json` 404 on Node, `/docs/api-reference` 200; container
  `openoid` healthy on `sha-577a575`; gateway healthy with `OPENOID_SECRET` still
  in its env; no backups; legacy tailnet unit active.
- **Full record**: `/home/eduardoneville/projects/openoid-gateway-plan/`
  (`00-inventory.md` … `05-migration-risks.md`, `DECISIONS.md`, `M0.md`–`M3.md`,
  `PHASE-D-CUTOVER.md`, `DOMAIN-OPENOID-DEV.md`).
