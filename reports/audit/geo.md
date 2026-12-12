# Audit — geo/weather free endpoints

Worktree: `/home/eduardoneville/projects/openoid-audit` @ branch `audit/free-modules`
Suite: `test/audit/geo.test.mjs` — `node test/audit/geo.test.mjs` (exit 1 when cases fail, by design)
Run: 2026-12-12, Node v24.21.0, live upstreams (no 429s hit; 0 skips), two consecutive runs with identical results.

**Total: 29 cases — 21 pass, 8 fail, 0 skip.** Max latency 3577 ms (that case issues 10 sequential Nominatim calls; worst single call 1.4 s). Largest payload 7.6 KB (Nominatim, `limit=50` → 20 items), all well under 64 KB. No handler returned NaN, undefined in place of a documented scalar, or leaked secrets/PII.

| Endpoint | Cases | Pass | Fail | Max latency | Defects |
|---|---|---|---|---|---|
| `openmeteo--forecast` | 10 | 7 | 3 | 142 ms | D1, D2, D7 |
| `openmeteo--geocoding` | 9 | 7 | 2 | 819 ms (10-call loop; 401 ms worst single) | D2, D3 |
| `nominatim--search` | 10 | 7 | 3 | 3577 ms (10-call loop; 1401 ms worst single) | D2, D4, D5, D6 |

What held up: coordinate bounds are enforced on input (`−90/90`, `−180/180`; ±0.0001 rejected) and respected on output; `current.temperature_2m` is a plausible °C number with matching `current_units`; geocoding returns ISO-3166 alpha-2 country codes and in-bounds lat/lon; the Nominatim limiter really does return `rate_limited` ("Nominatim allows only 1 request per second") on a second call inside 1 s, and that message states the limit; attribution (`licence`) is present; repeated calls return identical shapes; `encodeURIComponent` on every interpolated field means no query injection reached a URL or an error message (checked `q`, `name`, `current` with `"`, `'`, `<>`, newlines).

---

## DEFECTS

### D1 [high] `openmeteo--forecast` — upstream error body is parsed as a forecast and returned as `{}`

- Symptom: Open-Meteo answers HTTP 400 with `{"error":true,"reason":...}` for an unknown `current` variable. The handler ignores `doc.status` and `data.error`, copies seven undefined keys, and returns `{}` — a *successful* empty object with every documented key missing.
- Input: `{ "latitude": 0, "longitude": 0, "current": "bogus_var_xyz" }`
- Observed: `{}` (2 bytes), `latitude`/`longitude`/`current` all `undefined`.
- Expected: typed `ToolError('upstream_error', <reason>)`, or `invalid_input` — anything but a silent success.
- Repro blast radius: 9 of 10 `NASTY_INPUTS` in `current` (whitespace, unicode, emoji, rtl, html, sql, newlines, 5000 chars, url-ish) return `{}` too; only `current: ""` returns a 200 (see D7).
- File: `src/free.mjs:365-369` (handler), `src/free.mjs:224-235` (`parseOpenMeteoForecast`); root cause `src/tools.mjs:82-100` — `fetchDoc` exposes `status` and nothing ever checks it.
- Suggested fix: in the handler/parser, `if (doc.status >= 400 || data.error) throw new ToolError('upstream_error', String(data.reason || \`open-meteo ${doc.status}\`))`, before mapping fields.

### D2 [high] all three endpoints — non-JSON upstream body throws raw `SyntaxError` with no `.code`

- Symptom: a 500/HTML error page (or an empty body) is fed straight to `JSON.parse`. The thrown `SyntaxError` has `code === undefined`, so it escapes the project's typed-error contract; any caller switching on `err.code` (`executor.mjs`, MCP tool results, the gateway) treats it as a crash, and the HTML body is being *parsed as data* rather than rejected as an upstream failure.
- Input: upstream stubbed to `500 text/html` `<html><body><h1>500 Internal Server Error</h1></body></html>` while calling `runHandler('openmeteo--forecast', {latitude:1,longitude:1})` (same via a `{latitude:1,longitude:1}` geocoding `{name:'berlin'}` and nominatim `{q:'lima'}` call).
- Observed: `SyntaxError: Unexpected token '<', "<html><bod"... is not valid JSON`, `err.code === undefined`.
- Expected: `ToolError('upstream_error', ...)` (or `upstream_invalid`), never a `SyntaxError`.
- File: `src/tools.mjs:82-100` (`fetchDoc` returns `status`/`contentType`/`text`, no guard), `src/free.mjs:209`, `:225`, `:238` (three bare `JSON.parse` calls).
- Suggested fix: one shared helper — `const parseJson = (doc) => { if (doc.status >= 400) throw new ToolError('upstream_error', ...); if (!/json/i.test(doc.contentType)) throw new ToolError('upstream_invalid', ...); try { return JSON.parse(doc.text) } catch { throw new ToolError('upstream_invalid', ...) } }` — and route the three parsers through it. This single fix clears D2, D3-xml, D4, D5.

### D3 [med] `openmeteo--geocoding` — `format` is a free string; bad formats yield `[]` or binary garbage

- Symptom: `format` has no enum, so any string reaches the URL. `format=xml` → upstream 400 `{"error":true,"reason":"...from invalid String value xml."}` → handler returns `[]`, indistinguishable from "no matches". `format=protobuf` → binary body → `SyntaxError` with raw protobuf bytes pasted into the message.
- Input: `{ "name": "berlin", "format": "xml" }` and `{ "name": "berlin", "format": "protobuf" }`
- Observed: `[]` (3 bytes) for `xml`; `SyntaxError: Unexpected token '�', "\u0012\u0006B"...` (no `.code`) for `protobuf`.
- Expected: `invalid_input` at the schema boundary (`format` ∈ {`json`}), or a typed `upstream_error` — plus a documented format list.
- File: `src/free.mjs:552` (schema has no `enum`), `src/free.mjs:371-375` (handler), `src/free.mjs:237-250` (parser).
- Suggested fix: `format: { type: 'string', enum: ['json'], default: 'json' }`; if protobuf is ever wanted, decode it explicitly and reject unknown values.

### D4 [med] `nominatim--search` — `format=geojson` makes the parser throw `TypeError`

- Symptom: `geojson`/`geocodejson` are legitimate Nominatim formats that return a JSON *object*, but `parseNominatim` calls `data.slice`. Free-string `format` lets a caller reach a shape the parser cannot handle.
- Input: `{ "q": "lima", "format": "geojson" }`
- Observed: `TypeError: data.slice is not a function`, `err.code === undefined` (untyped crash).
- Expected: `invalid_input` for an unsupported format, or a correct FeatureCollection mapping. Never a `TypeError`.
- File: `src/free.mjs:778` (schema, no `enum`), `src/free.mjs:208-222` (`parseNominatim` assumes an array), `src/free.mjs:473-478`.
- Suggested fix: `format: { enum: ['json', 'jsonv2'] }`; add `if (!Array.isArray(data)) throw new ToolError('upstream_error', ...)` in the parser (also covers D5).

### D5 [med] `nominatim--search` — a 400 "Nothing to search for" becomes a `TypeError`, reason lost

- Symptom: Nominatim rejects a blank query with HTTP 400 and `{"error":{"code":400,"message":"Nothing to search for."}}`. The handler ignores the status, the object hits `data.slice`, and the useful upstream message is discarded.
- Input: `{ "q": "   " }` (also reachable via any `q` that upstream refuses)
- Observed: `TypeError: data.slice is not a function` (untyped).
- Expected: `invalid_input` (blank query) or `upstream_error` carrying `"Nothing to search for."`.
- File: `src/free.mjs:208-210`, `src/free.mjs:473-478`.
- Suggested fix: reject a blank `q` after trim in the handler; check `doc.status >= 400` and surface `data.error.message`.

### D6 [low] `nominatim--search` — documented `limit` max 50 is silently truncated to 20

- Symptom: the schema advertises `limit` up to 50 and the URL forwards it, but `parseNominatim` hard-slices to 20. A caller asking for 50 gets 20 with no signal.
- Input: `{ "q": "a", "limit": 50 }`
- Observed: 20 items (7.6 KB) — measured twice; the upstream was asked for 50.
- Expected: 20 documented (schema `maximum: 20`), or 50 returned.
- File: `src/free.mjs:779` (schema `maximum: 50`), `src/free.mjs:210` (`data.slice(0, 20)`).
- Suggested fix: `maximum: 20` in the schema, or slice to `limit`.

### D7 [low] `openmeteo--forecast` — `current: ""` returns a `current` block with no weather variables

- Symptom: the default parameter only applies to `undefined`, so an empty string is forwarded as `current=`. Open-Meteo answers 200 with `current: {time, interval}` only — a partially-populated envelope where the documented `temperature_2m` and `current_units.temperature_2m` are absent. Same silent-degradation family as D1, one step less severe.
- Input: `{ "latitude": 48.85, "longitude": 2.35, "current": "" }`
- Observed: 200-shaped object, 234 B, `current = {"time":"...","interval":900}`, no measurements.
- Expected: `invalid_input` (empty variable list) or the default variable set.
- File: `src/free.mjs:365` (default only covers `undefined`), `src/free.mjs:531` (schema allows any string incl. `""`).
- Suggested fix: `current = String(current || DEFAULT).trim() || DEFAULT` in the handler, or `minLength: 1` plus an enum of supported variables.

---

## Unknowns / limits

- **Handlers were called directly**, so schema bypasses are visible: `NaN`/`Infinity` latitude reach `fetchDoc` and also return `{}` (the gateway's `validateInput` rejects non-finite numbers, so this is only reachable from in-process callers). Not counted as a separate defect.
- **D2 is proven with a stubbed `fetch`**, not against a real 5xx — Open-Meteo/Nominatim were healthy during the run. The stub reproduces the exact body/status a maintenance page serves, and the code path is identical (no status check exists). Confidence high; still a simulated upstream.
- **No 429 from any upstream was observed**, so real rate-limit handling is untested. `live()` retries once, but no case exercised it. The Nominatim limiter is a separate, local 1 req/s gate and was verified.
- **Nominatim's 1 req/s limiter is module-global state** (`src/free.mjs:136-144`). A rejected call does *not* consume the slot, so a caller polling every 900 ms never gets through even though each call is cheap — acceptable, but it means the suite's Nominatim cases must be spaced 1.1 s apart to test anything else (documented in the test file).
- `latitude: 90` comes back as `89.94727` and `longitude: 180` as `-180`: upstream grid snapping/wrapping, not a defect — only the bound is asserted.
- Geocoding returns `[]` for a name with no matches (upstream 200 `{generationtime_ms}`). Treated as a correct "no results", not a silent failure; the distinction from D3 was verified against the raw upstream body.
- No fault injection on the **DB/executor layer** (outside this group); audit covers handlers plus `validateInput` only. Payload trimming happens in the parsers, and no parser produced anything above 7.6 KB, so the 64 KB cap was never approached.
- Timezone/DST correctness of `current.time` was not validated beyond "parses as a date" (Open-Meteo returns local time without an offset unless `timezone` is requested; `utc_offset_seconds` is asserted finite only).
