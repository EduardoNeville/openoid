---
title: Runnability is the column nobody ships
description: "A listing is not a run: 3,097 endpoints need a provider credential, 1,210 have no connector at all, and the catalog reports both states separately."
date: 2026-12-12
---

> **Historical note (pre-cutover, 2026-12-12).** This post describes the catalog before the gateway
> cutover. Node no longer executes tools and has no `/v1/run` route; tool calls now go to
> `https://gateway.openoid.dev`, and the handlers live in the gateway and `openoid-native`.

## Every catalog counts rows, none count runs

A tool marketplace's front page is a number. The number is real and it is the least useful fact on
the page: the only question a caller has is whether the thing runs when it calls it. This catalog's
own split makes the point — 4,501 rows, 194 of them runnable with no account at all — and no row
count would have told you that.

The row count here is 4,501 endpoints, from 152 providers, across 74 subjects. Of those, 305 cost
nothing to run. Those four numbers come from `/public/v1/stats` verbatim. What follows is what they
do not tell you.

## A listing needs two more fields than a listing

An endpoint is callable when two independent things are true: something here knows how to talk to
the provider — a connector with a base URL and an auth scheme — and, if the provider wants a
credential, that credential is present in this process. README puts the rule in one line: "A catalog
endpoint only runs when its provider has a connector **and** a credential."

They fail differently and get different fixes, so the catalog reports them separately.
`GET /public/v1/providers` returns, per provider, `connector`, `credential_required` and
`configured`. The README's own framing of why: "so a missing key is never mistaken for a broken
endpoint."

## What this instance actually reports

Fetch both endpoints and add up `endpoint_count` per state:

- 152 providers, of which **13 have a connector**, covering **3,291 endpoints**.
- **3 providers are configured**: defillama (130 endpoints), api.kadec0.xyz (57) and mobyrick (7) —
  **194 endpoints** that run with no account of any kind, because all three report
  `credential_required: false`.
- **10 providers require a credential**, covering **3,097 endpoints**, and **none of the ten is
  configured**. tikhub (911), everyinfra (797) and anyapi (334) carry 2,042 of them.
- **139 providers have no connector**, covering **1,210 endpoints**.

So 68.8% of the catalog is listed, priced and not runnable here, and another 26.9% is not addressed
to anything. The honest summary is 4,501 listed, 194 runnable with no account, 3,291 runnable with
the right credentials in the environment. Only the first is a marketing number.

## Three ways a listed endpoint fails, reproduced

These are real responses from the local instance, not descriptions of them.

Calling a tikhub endpoint with a valid key returns:

```json
{ "error": { "code": "provider_not_configured",
  "message": "missing credential TIKHUB_API_TOKEN",
  "details": { "reason": "missing_credential", "env": "TIKHUB_API_TOKEN" } } }
```

Calling a mrscraper endpoint, whose provider has no connector at all, returns the same code with a
different cause:

```json
{ "error": { "code": "provider_not_configured",
  "message": "mrscraper has no upstream base_url",
  "details": { "reason": "no_base_url" } } }
```

`src/executor.mjs` raises that code in seven places, before the fetch: no base URL; no
auth scheme; an auth style it does not implement; a header or query scheme with no parameter name; an
auth scheme with no environment variable named; a required credential that is absent; and a refusal to
send a query credential over plain http. The `details.reason` is what distinguishes them, which is why
it is a field and not prose.

The third failure is not a runnability failure and must not look like one. Calling the same tikhub
endpoint with an empty body returns `invalid_input` and a per-field issue: input is validated against
the endpoint's JSON Schema before the connector runs. A schema error means your body is wrong;
`provider_not_configured` means this deployment cannot reach the provider.

## What "$0" buys

The 305 free endpoints are not all the same kind of free. They are 265 harvested catalog rows with
`price_micros: 0`, 39 native handlers in `src/catalog.mjs`, and one local row. The native ones run
here, with no key, under a per-IP limit:

```bash
curl -s -X POST http://127.0.0.1:8890/v1/run \
  -H 'content-type: application/json' \
  -d '{"endpoint":"coingecko--ping","input":{}}'
```

That answers with a `run_id`, `status: "ok"`, an `output` object and `cost_usd: 0`, anonymously: no
key, no account, no credential in the environment. It is the shape the whole catalog is supposed to
have, and it is 305 rows out of 4,501.

The 265 harvested zeros are a different promise: priced at zero by the provider, still needing the
provider's connector. Zero price and zero setup are two axes.

## Why this is the column that matters most

An agent choosing from a list has no way to recover from a row that looks runnable and is not. It
spends a call, gets a structured error, then retries or gives up. In a harness that plans three tool
calls ahead, one unrunnable row invalidates the plan. A human reading a catalog can shrug; a program
cannot.

That is the argument for putting runnability in the result, not in the docs: `connector` says
whether this deployment can reach the provider, `credential_required` whether the caller brings a
key, `configured` whether this process already holds one.

## What this post does not claim

`catalog_complete: true` describes the harvest, not runnability: upstream paging stops after roughly
200 to 300 documents per provider, and the catalog is 99.8% of what the enumerator can reach. One
endpoint is retired here. These numbers are one deployment on one day, and `curl` on the two public
routes reproduces all of them.
