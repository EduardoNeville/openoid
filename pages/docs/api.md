---
title: API
description: "The three POST routes, their request and response shapes, idempotent retries, and the read-only catalog that needs no key."
---

The tool REST surface is three JSON calls and no SDK at the gateway
(`https://gateway.openoid.dev`): discover, inspect, run. Each one takes an
`application/json` body and answers with JSON; send the key from the site's `POST /v1/keys` as
`Authorization: Bearer <key>`.

The site (`https://openoid.dev`) serves the catalog and the control plane:
`GET /public/v1/*`, `POST /v1/keys`, `GET /v1/runs`, `POST /v1/provider-keys`,
`POST /v1/accounts`, `POST/DELETE /v1/sessions`, `/v1/me`, `POST /v1/publish`.

## POST /v1/discover

Searches the catalog by need. An empty `query` returns the whole catalog, cheapest first.

| field | rule |
|---|---|
| `query` | free text, matched against the name, description, tags, category and id |
| `category` | one category id, e.g. `web` |
| `provider` | one provider id, e.g. `webgraph` |
| `tag` | one tag, e.g. `seo` |
| `limit` | 1 to 200, default 20 |
| `offset` | default 0 |

```bash
curl -s -X POST https://gateway.openoid.dev/v1/discover \
  -H "Authorization: Bearer $KEY" -H 'content-type: application/json' \
  -d '{"query":"page metadata"}'
```

```json
{
  "total": 1347,
  "count": 20,
  "offset": 0,
  "items": [
    {
      "id": "webgraph--page_meta",
      "provider_id": "webgraph",
      "name": "Page metadata",
      "description": "Title, description, canonical, Open Graph, Twitter card, JSON-LD types and top headings for one page.",
      "price_micros": 1000,
      "price_usd": 0.001,
      "category": "web",
      "tags": ["no-markup", "seo", "scraping"],
      "free": false,
      "score": 13,
      "matched": ["page", "metadata"]
    }
  ]
}
```

`total` is every match, `count` is how many this page carries. Each item also carries
`input_schema`, `handler`, `kind`, `source`, `price_type` and `request`; `score` and `matched`
explain the ranking and are zero and empty when the query is empty.

## POST /v1/inspect

Returns one endpoint with the input schema that will be enforced on `run`. Call it before you
call `run`: the schema is authoritative, and nothing else in the catalog is.

```bash
curl -s -X POST https://gateway.openoid.dev/v1/inspect \
  -H "Authorization: Bearer $KEY" -H 'content-type: application/json' \
  -d '{"endpoint":"webgraph--page_meta"}'
```

```json
{
  "id": "webgraph--page_meta",
  "provider_id": "webgraph",
  "name": "Page metadata",
  "description": "Title, description, canonical, Open Graph, Twitter card, JSON-LD types and top headings for one page.",
  "price_micros": 1000,
  "price_usd": 0.001,
  "category": "web",
  "tags": ["no-markup", "seo", "scraping"],
  "input_schema": {
    "additionalProperties": false,
    "type": "object",
    "required": ["url"],
    "properties": {
      "url": {
        "type": "string",
        "format": "uri",
        "description": "Absolute http(s) URL"
      }
    }
  },
  "free": false,
  "provider": {
    "id": "webgraph",
    "name": "Webgraph",
    "description": "Turn any live page into structured facts: clean text, social metadata, framework fingerprints and well-known discovery files."
  }
}
```

The body is the `discover` item, without `score` and `matched`, plus the `provider` object. An
unknown id answers `404 endpoint_not_found`.

## POST /v1/run

Executes one endpoint. `input` defaults to `{}` and must satisfy the schema `inspect` returned.

```bash
curl -s -X POST https://gateway.openoid.dev/v1/run \
  -H "Authorization: Bearer $KEY" -H 'idempotency-key: demo-1' \
  -H 'content-type: application/json' \
  -d '{"endpoint":"webgraph--page_meta","input":{"url":"https://example.com"}}'
```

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

`output` is whatever the tool returns, typed by the endpoint. `cost_micros` is what the call
costs you here and is always zero; the catalog price is what the provider charges upstream, and
that provider is paid directly where its endpoint needs an account. Every call is written to the
run log, which is what `GET /v1/runs` and `GET /v1/runs/{id}` read back. A tool failure answers
`422` with the tool's own code in `error.code`; a call that fails costs nothing. A self-hosted
instance can prune old run rows (`OPENOID_RUN_RETENTION_DAYS`); the default keeps all history.

## Idempotency-Key

Send an `Idempotency-Key` header, or `idempotency_key` in the body, on any call you might retry.
The key is scoped to the account that sent it: the first call runs, and a repeat with the same
key returns the recorded run instead of executing twice, with `idempotent_replay: true` and the
same `run_id`. Keys expire after 7 days by default (`OPENOID_IDEM_TTL_DAYS` on self-hosted
instances, `0` disables expiry): after expiry a retry executes fresh with a new `run_id`, while
the earlier run remains in the run log.

```bash
curl -s -X POST https://gateway.openoid.dev/v1/run \
  -H "Authorization: Bearer $KEY" -H 'idempotency-key: demo-1' \
  -H 'content-type: application/json' \
  -d '{"endpoint":"webgraph--page_meta","input":{"url":"https://example.com"}}'
```

## Input validation

Every `run` is checked against the endpoint's JSON Schema before any network call, so a bad
input never reaches a provider and never costs anything. `required`, the declared types,
`additionalProperties: false` and the documented formats (`uri`, `email`, `uuid`, `date`,
`date-time`) are enforced. A mismatch answers `400 invalid_input` with one issue per field:

```json
{
  "error": {
    "code": "invalid_input",
    "message": "input does not match the endpoint schema",
    "details": {
      "issues": [
        { "path": "url", "message": "is required" }
      ]
    }
  }
}
```

Nested object schemas and `anyOf`/`items` are not enforced; read the schema and the description
as the contract rather than assuming a deep check.

## The read-only catalog

Five GET routes answer without a key, at 240 requests per minute per IP instead of 120
(Node also enforces five-hour per-IP quotas of 30 keys, 20 accounts and 40 sign-ins, the
gateway applies its own per-IP burst limit, and there is no long-window anonymous run quota):

| route | answers |
|---|---|
| `GET /public/v1/stats` | `endpoint_count`, `provider_count`, `category_count`, `free_endpoints`, `runs_24h`, `catalog_complete` |
| `GET /public/v1/endpoints` | search: `q`, `category`, `provider`, `tag`, `limit` (default 50), `offset` |
| `GET /public/v1/endpoints/{id}` | one entry, schema included |
| `GET /public/v1/providers` | per provider: `connector`, `credential_required`, `configured` |
| `GET /public/v1/categories` | per category: `endpoint_count`, `from_micros` |

```bash
curl -s 'https://openoid.dev/public/v1/endpoints?q=page+metadata&limit=3'
```

The list route is the `discover` search with `input_schema` and `spec` stripped, so browse with
it and switch to `/public/v1/endpoints/{id}` or the gateway's `/v1/inspect` for the schema. `configured` tells
you whether this instance holds the credential a connector needs, which is why a missing key is
never mistaken for a broken endpoint.

Every error is `{"error":{"code":"…","message":"…","details":{…}}}`.

## OpenAPI specs

The gateway's tool surface is published as
[OpenAPI](https://gateway.openoid.dev/openapi.json); the gateway owns
`/openapi.json` for tool routes. The site control-plane spec is published only
as the interactive [API reference](/docs/api-reference) (generated at docs
build time from `tools/openapi.mjs`). Node intentionally returns `404` for
`/openapi.json`; the old tool OpenAPI route is not reintroduced.
