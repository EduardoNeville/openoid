# Audit — AI / compute (pollinations--image, openrouter-models--list, compute--hash, compute--uuid)

Worktree: `/home/eduardoneville/projects/openoid-audit` (branch `audit/free-modules`)
Date: 2026-12-12 · Node 24.21 · network online · suite: `test/audit/ai.test.mjs` (345 lines, no framework)

**Result: 24 cases — 21 pass, 3 fail, 0 skip.** (ms column is from one `AUDIT_JSON` run; live latency and pollinations image bytes vary with the upstream cache.)

Method: each case runs through a route-level `invoke()` that applies `validateInput(endpoint.input, …)` first (same as `src/core.mjs:258`) and then calls the handler, so schema edges and handler behaviour are both exercised. `compute--hash` / `compute--uuid` are native catalog rows (`src/catalog.mjs`) with handlers in `src/tools.mjs`; the harness's free registry does not contain them, so the suite resolves those two from `ENDPOINTS` + `HANDLERS`. Live cases retry once on rate-limit and turn a persistent 429 into a skip; none occurred. Payload size is asserted ≤ 64 KB and handler ms is recorded per endpoint.

## pollinations--image — 9 cases, 7 pass / 2 fail, max case 1193 ms (max handler 231–285 ms across runs)

| Case | Status | ms |
|---|---|---|
| happy: real image bytes, sane envelope | pass | 259 |
| blank / non-ASCII prompts are not silently emptied | **fail** | 1193 |
| schema rejects an empty prompt | **fail** | 1 |
| missing prompt is invalid_input | pass | 1 |
| wrong types and extra fields are invalid_input | pass | 1 |
| width/height boundaries 127/128/1024/1025 | pass | 1 |
| quotes/newlines/angles cannot inject URL or error | pass | 417 |
| 5000-char prompt does not crash | pass | 122 |
| same input twice gives the same URL and shape | pass | 467 |

Defects: 1 high (below). Payload ≈ 0.3 KB; content_type `image/jpeg`, bytes 4–10 KB (>1000). URL is stable for a repeated prompt; `width`/`height` are enforced 128..1024 and cannot be injected via `model`/`prompt`; 5000-char prompt served a 16 KB image with the prompt intact.

## openrouter-models--list — 7 cases, 6 pass / 1 fail, max case 223 ms (max handler 166–234 ms across runs)

| Case | Status | ms |
|---|---|---|
| happy: clean free catalogue, default limit 20 | pass | 166 |
| free_only=true with limit 50 returns only free models | pass | 84 |
| free_only=false honours limit 50 and shape | pass | 65 |
| pricing values are finite numbers | **fail** | 87 |
| limit=1 returns exactly one model | pass | 70 |
| limit boundaries, bad types, extra fields | pass | 1 |
| repeat call keeps shape and types | pass | 223 |

Defects: 1 low (below). 466 models total / 14 free at audit time; `free_only=true` returned exactly the 14 zero-priced models (all `prompt` and `completion` = 0) and no paid model; `limit` 1 and 50 work, 0/51/-1/1.5 and wrong types are `invalid_input`; default limit 20 caps the free list at 14. Payload for 50 rows ≈ 9.4 KB.

## compute--hash — 4 cases, 4 pass / 0 fail, max 2 ms

| Case | Status | ms |
|---|---|---|
| happy: known preimages digest correctly | pass | 2 |
| missing text is invalid_input | pass | 1 |
| wrong types, enum misses, extra field are invalid_input | pass | 0 |
| empty and NASTY texts hash exactly and deterministically | pass | 2 |

Matches independent vectors: sha256("hello")=2cf24d…9824, sha1("abc")=a9993e…d89d, md5("abc")=900150…7f72, sha512 length 128; sha256("")=e3b0c4…b855, `input_chars` 0. Every NASTY input (empty, whitespace, unicode, emoji, RTL, HTML, SQL, newlines, 5000 chars, url-ish) hashed exactly as `createHash('sha256')`, was repeatable, and returned only `algorithm`/`input_chars`/`digest` (no input echoed). Enum is case-sensitive at the schema (`SHA256` rejected although the handler lowercases it).

## compute--uuid — 4 cases, 4 pass / 0 fail, max 1 ms

| Case | Status | ms |
|---|---|---|
| happy: one v4 uuid by default | pass | 1 |
| count=100 returns 100 unique v4 uuids | pass | 1 |
| count boundaries and bad types | pass | 1 |
| calls are independent and never repeat | pass | 1 |

All 100 match the v4 regex and are unique; two independent 50-uuid calls share no value; `count` 1 and 100 accepted, 0/101/-1/1.5/"5"/null and unknown fields are `invalid_input`; payload ~3.8 KB for 100. Defect: catalog tags the endpoint "deterministic" (metadata, low, below).

# DEFECTS

**[high] pollinations--image | blank or non-ASCII prompts collapse to an empty prompt; the endpoint returns a generic image instead of rejecting, and echoes a different prompt | `{"prompt":""}`, `{"prompt":"   "}`, `{"prompt":"مرحبا بالعالم"}`, `{"prompt":"日本語 café naïve"}`, `{"prompt":"🔥🧪 test"}` | observed: 200-equivalent image/jpeg 10,417 B and 5,810 B (sizes vary with the upstream cache) with `prompt:""` for the blank/whitespace/RTL prompts; `prompt:"caf na ve"` and `prompt:"test"` for the others — a 200-equivalent success whose image does not match what was asked. expected: `invalid_input` when nothing survives cleaning, and Unicode preserved (e.g. `prompt:"日本語 café naïve"`) because `encodeURIComponent` can carry it | `src/free-ai.mjs:10` (`clean()` replaces every non-ASCII character and all punctuation), `:26` (no `minLength`), `:52` (URL uses `clean(prompt)`), `:62` (echo uses `clean(prompt)`) | reject when `clean(prompt)` is empty (throw `invalid_input`), stop stripping non-ASCII (strip only control chars and rely on `encodeURIComponent`), add `minLength: 1` to the schema, and echo the caller's prompt unchanged.

**[low] openrouter-models--list | `pricing.prompt` / `pricing.completion` are upstream strings, not JSON numbers | `{"free_only":false,"limit":50}` | observed: 50/50 rows with `typeof pricing.prompt === "string"`, e.g. `openai/gpt-6.3-astra: prompt="0.000008"`; free rows expose `"0"`. expected: finite numbers (`0.000008`) so callers can compare/sum without coercion | `src/free-ai.mjs:91` | map to `Number(...)` (preserve `null` when `pricing` is absent, guard `NaN`); keep the zero-price filter as is.

**[low] compute--uuid | catalog metadata calls the endpoint "deterministic" while it returns random v4 UUIDs | `{}` (catalog row, not a handler case) | observed: `tags: ['free', 'deterministic']` and two calls share no UUID; expected: no "deterministic" tag (the family description already says "random version-4 UUIDs") | `src/catalog.mjs:184` | drop `deterministic` (or use `random`); only `compute--hash` is deterministic.

# Unknowns / limits

- **No upstream not-found path in this group.** None of the four endpoints takes an id/domain/symbol, so "nonsense id → `not_found`" is N/A. `pollinations` treats any text prompt as valid; an unknown `model` returns an HTML body from upstream and the handler converts it to a clean typed `upstream_invalid` (not a crash and no echo) — tested via the injection case. `openrouter` has no input that can force a 4xx; its upstream-failure branch is unexercised.
- **Image dimensions are not verified.** `image.width`/`image.height` are the requested values; the actual decoded JPEG dimensions were not checked (no image decoder in the suite). Pollinations has served sizes other than requested in the past.
- **Blank-prompt live case depends on upstream.** Offline, the live cases skip and only the schema case fails; the suite's online gate probes open-meteo, not Pollinations. A persistent 429 becomes a skip; other 5xx surfaces as a failure by design.
- **Prompt length ceiling.** 5000 chars (URL 5070) succeeded. Longer prompts were not tested; they would likely surface as a typed `fetch_failure`/`upstream_invalid`, but that is unverified.
- **Free filtering ignores non-token prices.** `isFree` checks only `prompt` and `completion`; the 14 free models currently have no other non-zero pricing fields, but upstream also exposes `request`, `image`, `audio`, `web_search`, etc. A model free per token but paid per request would be listed as free.
- **`input_chars` on compute--hash is UTF-16 length**, not code points or bytes (`` `🔥🧪 test` `` reports 7). No contract states which unit; not filed as a defect.
- **Direct handler calls bypass validation.** `hash({})` (handler only) digests the literal "undefined", and `uuid({count:'abc'})` clamps to 1; the route always validates first (`src/core.mjs:258`), so this is not reachable through the API and is not a route defect.
- **No determinism issue** for pollinations (same prompt → same URL and content_type; bytes may vary with the upstream cache) or openrouter (same shape/types; counts may drift as the catalogue changes). No 429s, no >5 s call, no payload >64 KB, no secrets/PII in any output observed.

Reproduce: `node test/audit/ai.test.mjs` (set `AUDIT_JSON=/tmp/ai.json` for per-case JSON; exit code 1 on failure).
