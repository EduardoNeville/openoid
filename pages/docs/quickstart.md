---
title: Quickstart
description: "Mint a free anonymous key, then discover, inspect and run a hosted tool in three calls."
---

One free key and three calls: `discover` to search the catalog, `inspect` to read the
authoritative input schema, `run` to execute the tool and get typed JSON back. Browsing the
catalog never needs a key, and the $0 endpoints run without one.

Connecting from a client instead? The per-client Claude, Cursor and VS Code install paths are
on the [MCP server](/docs/mcp) page.

## Mint a free key

A key is anonymous: no password, no card, no account page to visit. The email is optional and
the key is not tied to it. It is stored only as a hash, so copy it when it is returned, it is
shown once.

```bash
curl -s -X POST https://openoid.dev/v1/keys \
  -H 'content-type: application/json' -d '{}'
```

The answer is `201` and carries the key:

```json
{
  "account_id": "acct_e03fa44f-35f",
  "api_key": "ok_...",
  "note": "the key is shown once"
}
```

## Discover, inspect, run

Put the key in `KEY` and send it as a bearer token. Each of the three calls answers `200`.

```bash
KEY=ok_...

curl -s -X POST https://gateway.openoid.dev/v1/discover \
  -H "Authorization: Bearer $KEY" -H 'content-type: application/json' \
  -d '{"query":"page metadata"}'

curl -s -X POST https://gateway.openoid.dev/v1/inspect \
  -H "Authorization: Bearer $KEY" -H 'content-type: application/json' \
  -d '{"endpoint":"webgraph--page_meta"}'

curl -s -X POST https://gateway.openoid.dev/v1/run \
  -H "Authorization: Bearer $KEY" -H 'idempotency-key: demo-1' \
  -H 'content-type: application/json' \
  -d '{"endpoint":"webgraph--page_meta","input":{"url":"https://example.com"}}'
```

`discover` returns ranked entries; `inspect` returns one entry with the JSON Schema the input
is checked against; `run` returns the run id, the output and `elapsed_ms`:

```json
{
  "run_id": "run_3c0162f3-bb35-4d",
  "status": "ok",
  "endpoint": "webgraph--page_meta",
  "cost_micros": 0,
  "cost_usd": 0,
  "elapsed_ms": 178,
  "output": {
    "url": "https://example.com/",
    "status": 200,
    "bytes": 577,
    "truncated": false,
    "meta": {
      "title": "Example Domain",
      "description": null,
      "canonical": null,
      "lang": null,
      "og": {},
      "twitter": {},
      "jsonld_types": [],
      "h1": [],
      "h2": []
    }
  }
}
```

`cost_micros` is what this call costs you here, which is always zero. The price in the catalog
is what the provider charges upstream, and you pay that provider directly when its endpoint
needs an account of its own.

## Run a $0 endpoint without a key

The 236 endpoints priced at $0 answer without any key, under the gateway's own per-IP burst
limit: try the tools before you mint anything. There is no long-window anonymous run quota.

```bash
curl -s -X POST https://gateway.openoid.dev/v1/run \
  -H 'content-type: application/json' \
  -d '{"endpoint":"wikipedia--search","input":{"q":"parchment","limit":2}}'
```

A keyed endpoint called without a key answers `401` instead of running; minting a key is free.

## Status codes

| code | what it means |
|---|---|
| 400 | the request or the input does not match the endpoint's JSON Schema; `details.issues` names each field |
| 401 | a missing or unknown key on a keyed endpoint, or a paid endpoint called anonymously; mint one above, keys are free |
| 404 | no such endpoint or route; browse the catalog for the ids that exist |
| 409 | `already_pending` on publish: that repository already has a submission waiting for review |
| 422 | the tool itself failed, or its provider has no credential on this instance; nothing was returned, and a failed call costs nothing |
| 429 | rate limited; the site enforces 120 req/min per IP (240 on `/public/*`) and five-hour per-IP quotas of 30 keys, 20 accounts and 40 sign-ins, and the gateway enforces its own per-IP burst limit; there is no long-window anonymous run quota |
| 503 | `upstream_unavailable`: the gateway could not reach the site's control plane to record the run (fail-closed audit) |

Read the error body rather than retrying blind: `{"error":{"code":"...","message":"...","details":{...}}}`.
