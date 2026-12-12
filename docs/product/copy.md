# Hero

## One API, 4,463 priced endpoints, 118 providers

Search the catalog, inspect the schema, run the call — billed per use, refunded on failure.

---

# How it works

### 1. Discover
Search ranked endpoints by natural-language query.

```bash
curl -X POST https://openoid.eduardoneville.com/v1/discover \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{"query": "page metadata"}'
```

### 2. Inspect
Read the authoritative input schema and price for one endpoint.

```bash
curl -X POST https://openoid.eduardoneville.com/v1/inspect \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{"endpoint": "webgraph--page_meta"}'
```

### 3. Run
Execute the endpoint. Price debited upfront, refunded in full on failure. `Idempotency-Key` prevents double billing.

```bash
curl -X POST https://openoid.eduardoneville.com/v1/run \
  -H "Authorization: Bearer $KEY" \
  -H "Idempotency-Key: demo-1" \
  -H "Content-Type: application/json" \
  -d '{"endpoint": "webgraph--page_meta", "input": {"url": "https://example.com"}}'
```

---

# Free to use

The router adds no markup. You pay the provider's price exactly as listed in the catalog — 4,463 endpoints, 118 providers, 67 categories.

Three states, and the catalog never blurs them:

- **Runs with no credential.** These work the moment you have an account: the native endpoints plus the credential-free sources (Open-Meteo, Wikipedia, arXiv, OpenAlex, Hacker News, Frankfurter, CoinGecko, DefiLlama and friends). No provider key anywhere.
- **Priced $0 but keyed.** The provider charges nothing per call, but still requires a free account and an API key. The row says `credential_required`.
- **Paid, and keyed.** Your key, the provider's price, no markup from us.

A `$0.00` price is never used as a synonym for "free to run". Each provider reports `connector`, `credential_required` and `configured` separately, so a missing key is never mistaken for a broken endpoint.

On top of that: a $0.50 trial credit on signup, a shared demo account capped at $10 for trying the playground, and bring-your-own-key so an existing provider key unlocks that provider's endpoints on this instance.

---

# Bring your own key

Add a provider credential in the UI or via `POST /v1/keys/{provider}` and that provider's 2,420 endpoints unlock immediately. Keys are stored as SHA-256, compared in constant time, and never leave this instance.

---

# For agents

Attach the MCP server: `node src/mcp.mjs` with `OPENOID_API_KEY` set — five tools (`discover`, `inspect`, `run`, `wallet`, `runs`) over stdio. Or call the REST API directly: `POST /v1/discover`, `POST /v1/inspect`, `POST /v1/run` — no SDK required.

---

# Who it is for

**Agent builders** — give your agent a priced, metered toolbox it can call without managing 118 vendor accounts.

**Researchers and analysts** — run SEC ownership graphs, SERP scrapes, or social-media pulls from one console, pay per call, audit every spend.

**Self-hosters** — one binary, Node built-ins only, SQLite persistence, systemd service. Runs on a $5 VPS.

---

# FAQ

**What is this?**  
A self-hosted marketplace and metered gateway for 4,463 HTTP endpoints across 118 providers. One key, per-call billing, full refund on failure.

**How is it different from calling vendors directly?**  
Single wallet, single auth, unified schemas, charge-then-refund metering, SSRF guard, and an MCP server — no per-vendor integration code.

**Is it free?**  
The software is free. Endpoints cost what the provider charges (1,000 µUSD = $0.001). 267 endpoints are free; signup grants $0.50 trial credit; demo account caps at $10.

**Where do my keys go?**  
Hashed with SHA-256, stored in local SQLite, compared in constant time. Never logged, never forwarded, never leave this machine.

**What happens if a run fails?**  
The price is refunded in full automatically. The ledger records the debit, the failure, and the refund. `Idempotency-Key` returns the original result instead of billing twice.

**Can I self-host?**  
Yes. `node src/seed.mjs owner@local 5 && node src/ingest.mjs && node src/server.mjs`. Node 22.5+, zero runtime dependencies, SQLite file, systemd-ready.

**Is there a rate limit?**  
Per-process, in-memory, 60 requests/minute by default. Restarting resets it. Not distributed — single-host only.

**How many endpoints?**  
4,463 total: 11 native (no credentials), 7 MobyRick SEC endpoints (credential-free), 4,445 catalog endpoints (harvested from monid's ODP API, 99.8% coverage).

---

# Footer line

Openoid — one key, 4,463 priced endpoints, auditable metering, runs on your machine.