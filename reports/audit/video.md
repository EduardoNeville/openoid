# Audit — video / oEmbed cluster (5 credential-free endpoints)

Worktree `/home/eduardoneville/projects/openoid-audit` · branch `audit/free-modules` · HEAD `01a4cb4`.
This audit wrote only the two files below; `src/` was **not** touched by it. Note that `src/free.mjs` and
`src/free-registry.mjs` were being edited concurrently while the suite ran — the tally below was re-confirmed
against that tree, and `free-social.mjs` (the module under audit) is clean at HEAD.
Suite: `test/audit/video.test.mjs` — `node test/audit/video.test.mjs` (harness `test/audit/harness.mjs`).
45 cases, **33 pass / 12 fail / 0 skip**, reproduced twice on 2026-12-12. Each handler is called through the
same gate the gateway uses (`core.mjs:256-259` `validateInput` → handler), which is the path both
`server.mjs` and `mcp.mjs:90` take.

| endpoint | cases | pass | fail | skip | max latency | max payload | defects |
|---|---|---|---|---|---|---|---|
| `youtube--video-metadata` | 10 | 7 | 3 | 0 | 213 ms | 317 B | D2, D5, D6 |
| `youtube--channel-uploads` | 7 | 6 | 1 | 0 | 110 ms | 2 656 B | D3, D4 (code-read) |
| `tiktok--oembed` | 10 | 5 | 5 | 0 | 362 ms | 180 B | **D1**, D2, D5, D6 |
| `vimeo--oembed` | 10 | 7 | 3 | 0 | 192 ms | 328 B | D2, D5, D6 |
| `dailymotion--videos` | 8 | 8 | 0 | 0 | 3 697 ms¹ | 3 188 B | D7 (low) |

¹ that is the 10-call `NASTY_INPUTS` loop end to end; the slowest single call was ~950 ms (`search=a&limit=1.5`,
which Dailymotion answers slowly). Nothing exceeded the 5 s case budget or the 64 KB payload cap.

What held up everywhere: `invalid_input` for missing / wrong-typed / undeclared / non-URL / over-long input;
`UC…` pattern enforcement for `channel_id` (all 10 boundary rows correct); typed errors, no stack traces and no
HTML error page parsed as data under `NASTY_INPUTS`; no undefined/NaN in any payload; no credential-shaped keys
or values echoed back; `published` parses and uploads are newest-first; identical calls return identical shapes;
`encodeURIComponent` on every value that reaches a query string (quote/newline/`<script>` payloads never appear
raw in a result or an error message).

## DEFECTS

### D1 · [high] `tiktok--oembed` | returns an all-null "success" for every URL — it has no video metadata at all

**Input** `{"url":"https://www.tiktok.com/@scout2015/video/6718335390845095173"}` (the endpoint's own schema example)

**Observed**
`{"url":"https://www.tiktok.com/@scout2015/video/6718335390845095173","title":null,"author":null,"author_url":null,"thumbnail":null,"width":"325","height":"578","provider":"TikTok"}`
**Expected** a non-empty `title` / `author` / `thumbnail` (the endpoint description promises "Title, author and
thumbnail for one public TikTok video URL") or a typed error. The endpoint is advertised but delivers none of
the three fields it names.

Root cause: TikTok's oEmbed response now carries only `version,type,width,height,html,provider_url,provider_name,
embed_product_id,embed_type` — no `title`, `author_name`, `thumbnail_url`. Verified with `curl` for four video ids
(`6718335390845095173`, `7106594312292203822`, `7040510566761045294`, `7284263953701629226`) and two user agents
(`OpenoidBot/0.1` and a Chrome UA, no cookies): every response is metadata-free. `oembed()` maps the missing keys to
`null` via `?? null`, so this is indistinguishable from a deleted video.
Separately, `width`/`height` are strings (`"325"`, `"578"`) while the same keys are integers for YouTube/Vimeo —
the oEmbed spec types them as integers, so typed clients break.

- **file**: `src/free-social.mjs:28-37` (`oembed`, `d.title ?? null`), description at `src/free-social.mjs:62`
- **fix**: in `oembed()`, require the payload to actually carry the field the endpoint advertises and fail loudly:
  `if (!d.title && !d.thumbnail_url) throw new ToolError('upstream_error', 'TikTok oEmbed returned no video metadata');`
  (provider-specific gate, otherwise YouTube/Vimeo regress). Coerce `width`/`height` with `Number(...) || null`.
  If verified again and still empty, retire the endpoint — an all-null payload is worse than a 501.

### D2 · [med] all three oEmbed endpoints | an upstream 404/400/429 is reported as `upstream_invalid` ("non-JSON body"), never as `not_found`, and 429s are never retried

**Inputs** `{"url":"https://www.youtube.com/watch?v=aaaaaaaaaaa"}` (deleted) · `{"url":"https://vimeo.com/999999999999"}` (unknown)
**Observed** `ToolError { code: 'upstream_invalid', message: 'upstream returned a non-JSON body' }`
**Expected** `not_found` (the video does not exist) or `upstream_error` with the status.

Neither `fetchDoc` (`src/tools.mjs:76-100`) nor `jsonDoc` (`src/free-social.mjs:19-26`) looks at `doc.status`, so
a 404 HTML page or a plain-text `Bad Request` body reaches `JSON.parse` and the parse failure is what gets reported.
Consequences: the caller cannot tell "video deleted" from "provider is broken"; the provider's status is lost; and
`live()` in the harness — which retries on `/429|rate|throttl/` in code+message — can never see a rate limit, so a
provider 429 surfaces as a garbage-data error and is not retried.

- **file**: `src/free-social.mjs:19-26` (`jsonDoc`); root: `src/tools.mjs:91-100` returns `status` but nobody checks it
- **fix**: in `jsonDoc`, before parsing: `if (doc.status === 404) throw new ToolError('not_found', 'upstream has no such resource');`
  `if (!doc.ok && doc.status !== 0) throw new ToolError('upstream_error', \`upstream responded ${doc.status}\`);`
  Keep the parse-failure branch for real garbage. Do not put the upstream body in the message (it may be an HTML page).

### D3 · [med] `youtube--channel-uploads` | a nonexistent channel returns `count: 0` instead of `not_found`

**Input** `{"channel_id":"UCzzzzzzzzzzzzzzzzzzzzzz"}` (schema-valid: `UC` + 22 chars)
**Observed** `200`-equivalent success `{"channel_id":"UCzzzzzzzzzzzzzzzzzzzzzz","count":0,"videos":[]}`
(upstream is a `404 text/html` YouTube error page; the `<entry>` regex finds nothing and the status is ignored)
**Expected** `not_found` — a 404 feed is not "a channel with no uploads". Today a typo'd channel id and a genuinely
empty channel are the same answer, which is a silent empty success at a trust boundary.

- **file**: `src/free-social.mjs:108-114`
- **fix**: after `fetchDoc`, `if (doc.status === 404) throw new ToolError('not_found', 'no such channel');`
  `if (!doc.ok) throw new ToolError('upstream_error', \`feed responded ${doc.status}\`);`
  and treat a body without `<feed` as `upstream_error` (a 200 HTML interstitial is possible).

### D4 · [low] `youtube--channel-uploads` | a real zero view count is reported as `null`

**Input** any entry with `views="0"` · **Observed** `views: null` · **Expected** `views: 0`
`Number((m[1].match(/views="(\d+)"/) || [])[1] || 0) || null` collapses `0` into `null`, so "no views yet" and
"views unavailable" are indistinguishable. Code-read only: no 0-view video appeared in the audited feed.

- **file**: `src/free-social.mjs:119`
- **fix**: `const raw = (m[1].match(/views="(\d+)"/) || [])[1]; views: raw === undefined ? null : Number(raw),`

### D5 · [low-med] all three oEmbed endpoints | no host/path check — any http(s) URL is relayed, so a non-video URL is `upstream_invalid` (or, for TikTok, a fake success) instead of `invalid_input`

**Inputs** `{"url":"https://www.youtube.com/channel/UCBa659QWEk1AI4Tg--mrJ2A"}` · `{"url":"https://vimeo.com/about"}` ·
`{"url":"https://www.tiktok.com/@scout2015"}` · `{"url":"https://www.tiktok.com/@scout2015/video/6718335390845095173"}` sent to `youtube--video-metadata`
**Observed** YouTube/Vimeo: `upstream_invalid`; TikTok: `200` success with every field null (a YouTube URL to the
TikTok endpoint also "succeeds" all-null) · **Expected** `invalid_input` for a URL that is not a video for *this* provider.
The schema validates `format: uri` only, and the handlers never parse the input, so the provider choice is unenforced.
Not a security hole (the URL becomes a query parameter on a fixed vendor host, not a fetch target), but it costs an
upstream round trip and returns the wrong error class for a client.

- **file**: `src/free-social.mjs:28` and `:104-130` (handler bodies)
- **fix**: per-provider regex on the input before calling `oembed`, e.g. YouTube `/(^|\.)youtu\.be\/|youtube\.com\/(watch\?v=|shorts\/|embed\/)/`,
  Vimeo `/vimeo\.com\/\d+/`, TikTok `/tiktok\.com\/@[^/]+\/video\/\d+/` → `throw new ToolError('invalid_input', 'url must be a <provider> video URL')`.

### D6 · [low] all three oEmbed endpoints | the caller's URL is echoed back untrimmed

**Input** `{"url":"  https://vimeo.com/76979871  "}` (leading/trailing spaces survive `format: uri`, because WHATWG
`new URL()` trims) · **Observed** success with `"url":"  https://vimeo.com/76979871  "` · **Expected** the normalized
URL (`u.href`) or `invalid_input`. Two spellings of the same video therefore return two different `url` values, and
the raw string is what gets re-encoded into the upstream query.

- **file**: `src/free-social.mjs:29` (`url,` — the raw input)
- **fix**: return `new URL(url).href`, or `.trim()` the value in the handler.

### D7 · [low / informational] `dailymotion--videos` | the handler silently re-clamps `limit`; only the schema rejects out-of-range values

**Input** `{"search":"a","limit":0}` → returns 1 row; `{"search":"a","limit":1.5}` → sends `limit=1.5` upstream
(Dailymotion answered with 1 row) · **Observed** success at handler level; **Expected** (if the handler is ever called
off-gate) `invalid_input`. Through the gateway the schema rejects both, so the served endpoint is correct — this is
noted because the same `Math.min(20, Math.max(1, Number(x)))` idiom is copy-pasted across the free modules and a
future direct-invocation path would bypass the only guard.

- **file**: `src/free-social.mjs:133`
- **fix**: `const n = Math.trunc(Number(limit));` before clamping, or let the schema be the only guard and drop the clamp.

## Unknowns / limits

- **TikTok may be UA-gated, not permanently metadata-free.** Four ids and two user agents all returned the same
  metadata-free body from this host, but that could be bot-gating on egress. Re-verify from another host (or with a
  `Referer`) before deleting the endpoint; the D1 fix (fail when the payload is empty) is safe either way.
- Only 404 (deleted) and 400 (bad id) upstream replies were exercised. YouTube answers `401/403` for private videos
  and Dailymotion `429` under load; both take the same unchecked path as D2 but were not observed live.
- The suite talks to live upstreams. One mid-run outage produced 11 pass / 34 fail with `fetch_failure`; `live()`
  retries only on 429/rate/throttle, so an outage is reported as failures, not skips. Re-run before filing upstream bugs.
- Dailymotion search is fuzzy: `search=zzzzqqqqxxxx-no-such-video-987654321` returned 5 unrelated rows in one run and
  0 in another. The suite therefore asserts "well-formed rows or a clean empty list", never emptiness.
- Dailymotion's own records contain mojibake (`search=a` → titles like `A?A?A?A?…`). Confirmed at the source with
  `curl` (`content-type: application/json; charset=UTF-8`), so it is not our decoding: `readCapped` + `toString('utf8')`
  round-trips CJK/emoji correctly through this pipeline.
- D4 is code-read only (no 0-view video in the audited feed); every other defect was observed in a live case.
- `dailymotion--videos` discards the API's `total`/`has_more`, so the documented "search" response cannot be paginated.
  Not a defect against the current description, but a gap if a caller expects totals.
- Handler-direct calls bypass `validateInput`; this suite routes through the gate so it reflects what the API serves.
  If any future transport calls `ALL_FREE_HANDLERS` directly, D7 becomes reachable and the schemas stop protecting anything.
