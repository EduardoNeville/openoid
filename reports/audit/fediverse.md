# Audit — fediverse / media free endpoints

- Worktree: `/home/eduardoneville/projects/openoid-audit`, branch `audit/free-modules`
- Scope: `mastodon--tag-timeline`, `lemmy--communities`, `peertube--videos`, `openverse--images`
- Suite: `test/audit/fediverse.test.mjs` (`node test/audit/fediverse.test.mjs`), shared harness `test/audit/harness.mjs`
- Dispatch emulated as the server does it: `core.validateInput(endpoint.input, input)` → handler. A schema violation is raised as `invalid_input` before the handler runs; handlers are otherwise called unmodified.
- Network: up during the run (0 skips). Upstream responses are treated as data only.
- Result (clean run): **93 cases — 84 pass / 9 fail / 0 skip.** Each failure below is reproducible with the listed input.
- Stability: a rerun during a burst of Openverse `429`/WAF responses gave 82 pass / 9 fail / 2 skip (and one gave 76/9/9). The suite retries Openverse data cases and then skips them — a rate limit is a skip, not a failure. The defect cases below were reproduced in every run.

## Per-endpoint results

| endpoint | cases | pass | fail | max latency* | max payload* | defects |
|---|---|---|---|---|---|---|
| `mastodon--tag-timeline` | 27 | 26 | 1 | 1.72 s | 9.6 KB | D2 |
| `lemmy--communities` | 22 | 20 | 2 | 0.30 s | 2.4 KB | D1 |
| `peertube--videos` | 21 | 16 | 5 | 0.54 s | 4.0 KB | D1, D3 |
| `openverse--images` | 23 | 22 | 1 | 2.11 s | 5.3 KB | D1, D4 |

\* max over all audit runs (live upstream, varies). Every case is under the 5 s latency flag and the 64 KB payload cap; the largest response was 9.6 KB (20 Mastodon posts, text already trimmed to 280 chars).

Coverage per endpoint: happy path with value/type assertions, missing required field, wrong field type, numeric boundaries (1 / minimum / maximum / maximum+1), hostile text (`empty, whitespace, unicode, emoji, rtl, html, sql, newlines, 5000 chars, url-ish`), SSRF-shaped instance values, nonexistent host, JSON-error host, envelope holes (`undefined`/`NaN`), latency, payload size, determinism, state leak after a failed call. No endpoint in this group declares an `enum`, so the outside-enum case is N/A (noted under Unknowns).

## DEFECTS

### D1 — [high] upstream 4xx/5xx error bodies are reported as an empty success
- **Endpoints:** `lemmy--communities` (2 failing cases), `peertube--videos` (3 failing cases), `openverse--images` (its one failing case is shared with D4 — schema gap plus this root cause). Same root cause.
- **Symptom:** `jsonDoc` never looks at `doc.status` (it is returned by `fetchDoc` and dropped). Any upstream JSON error body is treated as a payload and the handlers' `(d.x || [])` fallback turns it into `count: 0` plus an empty list. The caller cannot distinguish "no communities" from "wrong host / 404 / 404 rate limit".
- **Exact inputs and observed vs expected**
  - `lemmy--communities {"instance":"mastodon.social","limit":1}` → observed `{"instance":"mastodon.social","count":0,"communities":[]}`; upstream is `HTTP 404 {"error":"Not Found"}`. Expected `upstream_error` (or `not_found`).
  - `lemmy--communities {"instance":"api.github.com","limit":1}` → observed `{"count":0,"communities":[]}`; upstream is `HTTP 404 {"message":"Not Found", …}`. Expected `upstream_error`.
  - `peertube--videos {"instance":"mastodon.social","count":1}` → observed `{"count":0,"videos":[]}`; upstream `HTTP 404 {"error":"Not Found"}`. Expected `upstream_error`.
  - `peertube--videos {"instance":"api.github.com","count":1}` → observed `{"count":0,"videos":[]}`; upstream `HTTP 404 {"message":"Not Found"}`. Expected `upstream_error`.
  - `openverse--images {"q":"   ","page_size":2}` → observed `{"query":"   ","total":null,"images":[]}`; upstream `HTTP 400 {"detail":{"q":["This field may not be blank."]}}`. Expected `invalid_input` (blank query) or `total: 0`.
  - Consequence for all four: an upstream `429` is also indistinguishable from "zero results", so retry/back-off logic downstream has nothing to key on.
- **src:** `src/free-social.mjs:19-25` (`jsonDoc` ignores `doc.status`), consumed at `:165`, `:175`, `:184`.
- **Suggested fix:** after `fetchDoc`, branch on status: `404 → ToolError('not_found', …)`, other `4xx/5xx → ToolError('upstream_error', 'upstream returned HTTP ' + status)`, and only then parse. Belt-and-braces: `if (!Array.isArray(d)) throw …` in the Mastodon handler and `Array.isArray(d.communities)` / `Array.isArray(d.data)` / `Array.isArray(d.results)` guards before mapping.

### D2 — [high] Mastodon handler throws an untyped `TypeError` on a JSON error body (5xx / `internal_error` to the caller)
- **Endpoint:** `mastodon--tag-timeline`
- **Symptom:** the result of `jsonDoc` is used as an array without a type check. A host that answers with a JSON object (any 404/401/500 JSON error, e.g. a Mastodon-compatible host behind auth) crashes the handler with `TypeError: (d || []).map is not a function`. `core.run` maps non-`ToolError`s to `500 internal_error` and the message leaks the internal expression.
- **Exact input:** `mastodon--tag-timeline {"tag":"ai","instance":"api.github.com","limit":1}`
- **Observed vs expected:** observed `TypeError: (d || []).map is not a function`, surfaced as HTTP 500 `internal_error`; expected a typed `upstream_error`/`not_found` (upstream is `HTTP 404 {"message":"Not Found"}`). Note `count: (d || []).length` would also have been `undefined`, i.e. a hole in the envelope, had the `.map` not thrown first.
- **src:** `src/free-social.mjs:155-156` (count + `posts: (d || []).map(...)`); the same unchecked pattern as D1.
- **Suggested fix:** `if (!Array.isArray(d)) throw new ToolError('upstream_error', 'upstream did not return a timeline');` before building the output; or fix D1 in `jsonDoc` which removes the input class for all three fediverse handlers.

### D3 — [med] `channel` is always missing from `peertube--videos` output
- **Endpoint:** `peertube--videos`
- **Symptom:** PeerTube's video object exposes the channel name as `channel.displayName` (camelCase), not `channel.display_name`. The mapped field is `undefined`, so `JSON.stringify` drops the key — 0/20 videos carry the documented `channel` field. It is a silent hole, not an error.
- **Exact input:** `peertube--videos {"count":5}` (also fails at `count=1` and `count=20`)
- **Observed vs expected:** observed `video.channel === undefined` for every row (verified against `https://framatube.org/api/v1/videos?count=2`: `channel.displayName = "Videosophie"`); expected a non-empty string.
- **src:** `src/free-social.mjs:176`
- **Suggested fix:** `channel: v.channel?.displayName ?? v.channel?.display_name ?? null` (and keep the key present with `null` when upstream omits it).

### D4 — [med] `openverse--images` accepts a blank query and returns `total: null` as a success
- **Endpoint:** `openverse--images`
- **Symptom:** `q` is only typed `string` in the schema (`src/free-social.mjs:99`), no `minLength`/trim. A whitespace query is sent upstream, Openverse answers `400`, and D1 turns that into a success whose `total` is `null` instead of a number. The type of `total` therefore changes with the input, and a caller cannot tell a failed query from zero results.
- **Exact input:** `openverse--images {"q":"   ","page_size":2}`
- **Observed vs expected:** observed `{"query":"   ","total":null,"images":[]}`; expected `invalid_input` (blank/whitespace query) or a well-formed empty result with `total: 0`.
- **src:** `src/free-social.mjs:99` (schema), `:182-184` (request/`total`), plus D1 in `jsonDoc`.
- **Suggested fix:** `q: { type: 'string', minLength: 1, pattern: '\\S' }` and `validateInput`'s trim, plus the status check from D1 so an upstream 400 is never a success.

### D5 — [low] instance / query length is unbounded; hostname safety is delegated to the fetcher
- **Endpoints:** `mastodon--tag-timeline`, `lemmy--communities`, `peertube--videos` (instance), `openverse--images` (q)
- **Symptom (a):** the handler guard `^[a-z0-9.-]+$/i` has no length bound, so a 5000-char instance passes it and is sent to the DNS resolver; the resulting `dns_failure` message echoes the whole 5000-char string back.
  - Input: `lemmy--communities {"instance":"aaaa…(5000)…","limit":1}` → observed `dns_failure: cannot resolve aaaa…` (typed — so this is a cap/echo nit, not a crash).
  - `openverse--images {"q":"a"×5000}` is likewise accepted and answered `200` with 0 results.
- **Symptom (b):** `localhost`, `127.0.0.1`, `169.254.169.254` and `0x7f000001` pass the handler regex and are only stopped one layer down by `assertPublicUrl` (`blocked_target`, verified). `https://evil.com/` and `evil.com@internal` are rejected by the handler with `invalid_input`. Required contract holds today, but the handler itself has no host allowlist/IP-literal check, so any future caller of the handler that skips `fetchDoc` gets SSRF.
- **src:** `src/free-social.mjs:151`, `:161`, `:171` (guards), `:99` (openverse `q`); SSRF second layer `src/tools.mjs:52-77` (`assertPublicUrl`).
- **Suggested fix:** one small helper `assertInstance(host)`: length ≤ 253, RFC-1123 label regex, reject IP literals and `localhost`/`localhost.`; reuse it in all three handlers. Add `maxLength: 256` to `q`.

## What passed (evidence, not prose)

- **Contract for instance safety:** `https://evil.com/` → `invalid_input`; `evil.com@internal` → `invalid_input`; `localhost`, `127.0.0.1`, `169.254.169.254`, `0x7f000001` → `blocked_target` (never fetched).
- **Typed failures for impossible hosts:** `nope-zzz.invalid` → `dns_failure` (not an empty success) on all three fediverse endpoints; `example.com` and other non-fediverse hosts → `upstream_invalid`, never an HTML page parsed as data.
- **Schema validation:** required fields, wrong types, `limit`/`count`/`page_size` `0` and `21`, Mastodon `tag` at 60/61 chars and an emoji tag, and undeclared properties all give `invalid_input`.
- **Text abuse:** 40 hostile values across `tag`, `instance` and `q` — no crash, no untyped error, no HTML in results, no input echoed into an error message (`<`, `>`, quotes, newlines are rejected before any echo).
- **Envelope:** keys, types and dates checked on every result; no `undefined`/`NaN` except D3's `channel`; no secrets or PII in the payloads (only already-public post/channel/image metadata).
- **Caps/latency:** worst case in a suite run 495 ms (`mastodon`), 2.1 s observed once (`openverse`); largest payload 9.5 KB — both inside 5 s / 64 KB.
- **Determinism / state:** identical calls produce identical key/type shapes; a failed call does not change the next successful call's shape.

## Unknowns / limits

- **Redirect SSRF is untested.** `assertPublicUrl` validates the URL it is given, but `fetchDoc` then fetches with `redirect: 'follow'` and never re-checks the destination (`src/tools.mjs:79-88`). A public host that 302s to `169.254.169.254` would be fetched. Code-read only — no controlled redirect host was used, so this is not counted as a reproduced defect.
- `api.openverse.org` sits behind a WAF: queries containing `<script>` or SQL-ish text always get `403 + text/html`, asserted as the typed `upstream_invalid` (no HTML parsed as data) — those two cases cannot prove search semantics. Bursts of Openverse calls also start returning HTML `429`-ish pages; the suite retries data cases (3 attempts, 2 s apart) and then skips them, while the four defect cases stay strict.
- Live data: value assertions are range/type based (subscribers ≥ 0, duration ≥ 0, licence id shape, ≥ 80 % of Openverse rows carry a creator — 20/20 in every run). Individual titles/creators change between runs.
- Upstream `429`s are swallowed by D1, so rate-limit handling cannot be observed from the handler; the suite's own retry (`live`) never fires.
- Not exercised live: instance with a port, IPv6 literals, trailing-dot hosts, `q` just under/over Openverse's own page limits.
- One 1.5 s (Mastodon) and one 2.1 s (Openverse) call were seen in earlier runs; both stay under the 5 s flag but show the spread of upstream latency.
- `enum` checks: N/A for this group — none of the four schemas declares an `enum`.
- This audit wrote no `src/`, `data/` or endpoint change; only the two files below. Note: `src/free.mjs` and `src/free-registry.mjs` were being edited concurrently by another lane during this audit (`input_schema` export + guarded JSON parsing for other clusters). `src/free-social.mjs` was untouched at 16:09, before this suite's first run, and the 9 failures reproduced unchanged after those edits.
