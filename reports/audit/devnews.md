# Audit — DEV/NEWS free endpoints (5 of 38)

Suite: `test/audit/devnews.test.mjs` · run `node test/audit/devnews.test.mjs`
Tree: branch `audit/free-modules`, `src/free.mjs` **modified while this audit ran** (`parseJson()` was
added to every parser mid-run). Findings below are against the working tree as it stood at the final run;
line numbers are from that revision. Route layer not exercised — handlers are called through
`runHandler()`, which validates against the endpoint schema first, like the gateway.

Last run: **15 pass, 7 fail, 0 skip (22 cases)** while GitHub quota allowed the two live github cases.
When the anonymous quota is already exhausted the same suite reports **14 pass, 6 fail, 2 skip** (the two
live `github--repo` cases skip); the 4 deterministic github defects still fail there, because they are
modelled with a stubbed `fetch` and cost no quota.

| endpoint | cases | pass | fail | skip | max latency | max payload | defects |
|---|---|---|---|---|---|---|---|
| hackernews--topstories | 2 | 2 | 0 | 0 | 366 ms | 0.2 KB | 0 |
| hackernews--search | 5 | 5 | 0 | 0 | 657 ms (slow run: 2047 ms) | 3.8 KB | 0 |
| github--repo | 7 | 2 | 5 | 0 (2 when quota out) | 1060 ms live / 0 ms cached | 0.5 KB | 5 open |
| devto--articles | 5 | 3 | 2 | 0 | 131 ms (case 11484 ms with pacing) | 8.5 KB | 2 open |
| httpbin--get | 3 | 3 | 0 | 0 | 621 ms | 0.3 KB | 0 code, 1 note |

Case time ≈ latency + pacing (dev.to is paced at 1.1 s/call to stay under its burst limit, so the
per-case `ms` is inflated for the abuse/loop cases). Nothing exceeded 5 s and nothing exceeded 64 KB.

What is actually asserted per endpoint (all 10 mandated families, per endpoint):
happy-path values and field types; missing required field and wrong types → `invalid_input`; numeric
min-1/min/max/max+1 and an out-of-enum value; all 10 `NASTY_INPUTS`; upstream failure → typed error;
documented keys present with no `undefined`/`NaN`; payload ≤ 64 KB and < 5 s; same input twice → same
shape; hostile text never echoed raw in an error message or in the URL we build.

Upstream answers that a live audit cannot summon (404, 500, non-array bodies) are modelled by stubbing
`globalThis.fetch` for that case only, so the assertions stay deterministic and quota-free. The stub is
restored in a `finally`; no other case touches it.

---

## DEFECTS

### 1. [high] github--repo | a 404 from GitHub becomes a successful, empty repo payload
- input: `{"owner":"nope-nope-xyz-9f","repo":"nope"}`
- observed: `{"owner":{},"cached":false}` — HTTP-200-equivalent success, every documented field absent.
  expected: typed `not_found` (or `upstream_error`) and no data.
- same class: any non-2xx JSON body — a 403 rate-limit body (`{"message":"API rate limit exceeded…"}`)
  and a 5xx `{"message":…}` body also parse into the same empty object, so a rate-limit looks like an
  empty repo. A 5xx **HTML** body does throw `upstream_error` (via the new `parseJson`).
- file:line: `src/free.mjs:444-455` (handler) — root cause `src/tools.mjs:79-101` `fetchDoc()` returns
  `status` but no caller ever checks it.
- fix: in `fetchDoc`, after the fetch: `if (res.status === 404) throw new ToolError('not_found', …);
  if (res.status === 429) throw new ToolError('rate_limited', …); if (res.status >= 400) throw new
  ToolError('upstream_error', \`upstream returned ${res.status}\`)`. One check fixes every free endpoint.

### 2. [med] github--repo | owner `..` escapes `/repos/` — the request hits a different GitHub API
- input: `{"owner":"..","repo":"search"}`
- observed: built URL `https://api.github.com/search` (captured at `fetch`), body parsed as repo data.
  expected: `invalid_input`/`not_found`; the URL must stay under `https://api.github.com/repos/`.
- also `{"owner":".","repo":"rate_limit"}` → `https://api.github.com/repos/rate_limit`.
- file:line: `src/free.mjs:449` — `encodeURIComponent()` does not touch `.` or `..` path segments and
  `new URL()` then normalises them away.
- fix: validate segments before building: `const seg = (s) => { if (!/^[A-Za-z0-9._-]{1,100}$/.test(s) || s === '.' || s === '..') throw new ToolError('invalid_input', 'owner/repo must be a plain name'); return s; }`
  (or add `pattern` to both schema properties so `validateInput` rejects it).

### 3. [med] github--repo | the cache changes the response shape it returns
- input: same repo twice inside 10 min, e.g. `{"owner":"sindresorhus","repo":"got"}`
- observed with quota available (live, and reproduced by the suite while quota allowed): fresh
  `"owner":{"login":"sindresorhus","avatar_url":"…"},"cached":false`
  — cached `"owner":"sindresorhus","repo":"got",…,"cached":true` (owner becomes a string, an undocumented
  `repo` key appears, the owner object disappears).
  expected: identical shape, only `cached` flips.
- suite case: `github--repo: second call inside 10 min is cached, faster and same shape` — fails on
  `cached payload keys differ from fresh (fresh=…owner… cached=…owner,repo…)`.
- file:line: `src/free.mjs:446-447` returns `{...githubCache.data, cached:true}` where
  `src/free.mjs:452` stored `{...parsed, owner, repo}` with `owner`/`repo` = the raw input strings,
  shadowing `parsed.owner` (the object).
- fix: cache `parsed` only and key the cache by `owner/repo`:
  `githubCache.set(`${owner}/${repo}`, { data: parsed, expires })`; return `{ ...cached.data, cached: true }`.

### 4. [med] github--repo | documented keys silently disappear when the upstream field is absent
- input: a repo without a licence, e.g. `{"owner":"octocat","repo":"Spoon-Knife"}` (live, observed) or a
  404-shaped/stubbed body with no `license`.
- observed: `license` key is **absent** from the JSON (`"license type undefined"`); `topics`/`description`
  behave the same way. expected: `"license": null` — the endpoint description promises the field.
- file:line: `src/free.mjs:208-225` `parseGitHubRepo` emits `data.license?.spdx_id` → `undefined`, which
  `JSON.stringify` drops.
- fix: `license: data.license?.spdx_id ?? null`, `description: data.description ?? null`,
  `topics: data.topics ?? []`.

### 5. [low] devto--articles | `per_page` above 20 is silently truncated
- input: `{"per_page":100}` (schema says 1…100)
- observed: 20 articles (`parseDevTo` slices 20). expected: up to 100, or a schema maximum of 20.
- file:line: `src/free.mjs:197` (`data.slice(0, 20)`) vs the schema at `src/free.mjs:466-471`.
- fix: pass the requested count into the parser (`slice(0, per_page)`) — and see defect 6 first.

### 6. [low] devto--articles | a JSON body that is not an array still crashes the mapper
- input: `{"tag":"javascript","per_page":3}` with upstream body `{"status":200}` (stub, HTTP 200)
- observed: `TypeError: data.slice is not a function`, `code=undefined` → the gateway reports
  `internal_error`/500. expected: typed `upstream_error`.
- file:line: `src/free.mjs:197`.
- fix: `if (!Array.isArray(data)) throw new ToolError('upstream_error', 'dev.to returned a non-array body');`
  (the same guard the parent just added to `parseNominatim`).

### 7. [note] httpbin--get | echoes the gateway's egress IP and request headers
- input: `{}` → `{"origin":"2a0d:…","headers":{"User-Agent":"OpenoidBot/0.1 …"}}`. Documented behaviour
  for a debug echo, no credentials/tokens observed (asserted), but it does disclose the host's egress IP
  to anonymous callers. If that matters, strip `origin` or return `"0.0.0.0"` when the caller is
  unauthenticated. `src/free.mjs:344-352`.

### Fixed during this audit (for the record)
dev.to's 404 body `{"error":"Not Found"}` and its 429 `Retry later` body used to raise untyped
`TypeError`/`SyntaxError` (500). The `parseJson()` helper added to `src/free.mjs` mid-audit now maps both
to `upstream_error`; the corresponding cases pass. Defect 6 is the remaining hole in that guard.

---

## Unknowns / limits

- **github--repo live cases skip when the quota is gone**: anonymous quota is 60/h and repeated audit runs
  exhaust it (`rate_limit` returned `remaining: 4`). The run quoted above had quota and confirmed the
  two mandated live facts: fresh 1060 ms `cached:false` → repeat 0 ms `cached:true` (caching works and is
  faster), and a repo without a licence really does drop the `license` key. `ghRoom()` skips instead of
  misreporting a 403 body as a defect.
- **429/quota is a skip, not a failure**: dev.to's burst limiter answers plain-text `Retry later`; the
  suite paces calls and retries once, and `abuse()` treats a residual rate limit as a skip.
- **Live data is not pinned**: HN ids/points and dev.to articles change; only shape, types, ranges and
  the tag predicate are asserted. `hackernews--search` titles are checked to differ from the query, not to
  match a fixed string.
- **No maxLength on search text**: a 5000-char `query` goes upstream as a ~5.5 KB URL and Algolia answers
  400 → typed `upstream_invalid`. Typed, but the schema should cap `query`/`tag` length (not scored as a
  defect because the failure is clean).
- **httpbin.org availability**: its own 5xx is not reproducible on demand. If it returns a JSON error body
  it inherits defect 1 (parsed as data); a non-JSON 5xx becomes `upstream_error` via `parseJson`.
- **Route/HTTP layer not tested** (status codes, headers, auth): out of scope for this group; handler-level
  results only. Case `ms` includes dev.to pacing, so use the per-endpoint `max` line printed by the suite,
  not the case total, for latency comparisons.
- **No 64 KB or 5 s breach observed** in any endpoint; the largest payload was dev.to at 8.5 KB
  (`per_page=100`, itself truncated to 20 by defect 5).
