## Who we are

Openoid is a self-hosted router that aggregates 4,463 endpoints from 118 providers — scraping, social data, enrichment, crypto, e-commerce, and gen-AI — behind one API key. You pay per call at the vendor's published price with no markup. It runs on your machine (Node built-ins only) and exposes the same catalog over REST, MCP, and a web UI.

## What it does

**Discover → Inspect → Run** — a three-step loop you can script or drive from the UI.

1. **Discover** — search the catalog by keyword, category, or provider; results are ranked by runnability and price.
2. **Inspect** — fetch the authoritative JSON Schema, price model (fixed / metered / quote), and runnability status for any endpoint.
3. **Run** — execute the call; the price is debited before the handler runs and refunded in full on failure. `Idempotency-Key` prevents double-billing.

Example: you need TikTok video metadata. `discover` with `"TikTok video"` returns `tikhub--~api~v1~tiktok~web~fetch_one_video` ($0.001). `inspect` shows it takes `{ "url": "string", "format": "json" }`. `run` with that input returns the parsed video object and debits 1,000 µUSD.

## Who it is for

| Audience | Job they hire it for |
|---|---|
| **Agent builders** | Give an LLM agent a single MCP server (`openoid`) that unlocks 4,463 priced tools without managing 118 vendor keys. |
| **Data engineers** | Pull structured data (e.g., `defillama--~api~protocols` for TVL, `everyinfra--~airbnb~search` for listings) into pipelines with per-call cost visibility. |
| **Security researchers** | Run credential-free probes (`webgraph--page_meta`, `webgraph--tech_fingerprint`, `mobyrick--coverage`) at $0 or fractions of a cent. |

## Why not just call the vendors directly

1. **One key, one bill** — 118 providers become one wallet; you top up once and see every µUSD in a queryable ledger.
2. **Unified contracts** — every endpoint validates input against its JSON Schema before the network call; failures return structured errors, not vendor-specific HTML.
3. **Metering you can audit** — charge-then-refund with `Idempotency-Key` means no silent double-billing and a full receipt for every run.
4. **Trade-off: you self-host** — no managed SLA, no auto-scaling, and you must supply provider credentials (e.g., `TIKHUB_API_TOKEN`, `DATAFORSEO_*`) yourself. The router adds no markup, but it also adds no uptime guarantee.

## Free to use

The router adds **$0 markup** on every endpoint. Three tiers of "free":

- **11 native endpoints** (page metadata, tech fingerprint, DNS, hashing, UUIDs, sitemap/robots/feed parsing, header/redirect audits, agent-discovery probes) — run with no upstream key.
- **7 MobyRick endpoints** (`mobyrick--search`, `--person`, `--entity_graph`, `--changes`, `--moves`, `--walk`, `--coverage`) — credential-free, prices $0–$0.003.
- **4,445 catalog endpoints** — free *to call through Openoid*, but 4,432 require the provider's own API key (you bring your own `ANYAPI_KEY`, `APIFY_TOKEN`, etc.). The router does not gate them; the upstream does.

## How you connect

- **REST**: `curl -X POST https://openoid.eduardoneville.com/v1/run -H "Authorization: Bearer $KEY" -H "Idempotency-Key: $UUID" -d '{"endpoint":"tikhub--~api~v1~tiktok~web~fetch_one_video","input":{"url":"https://tiktok.com/..."}}'`
- **MCP**: Add to your agent config — `"openoid": { "command": "node", "args": ["/path/to/src/mcp.mjs"], "env": { "OPENOID_API_KEY": "ok_..." } }`
- **CLI**: `npx openoid run tikhub--~api~v1~tiktok~web~fetch_one_video '{"url":"https://tiktok.com/..."}' --key $KEY`

## What belongs above the fold

Ordered list of the 6 elements and their y-offset at 1440×900 (first CTA above 700 px):

1. **One-line value proposition** — "4,463 endpoints, 118 providers, one key, no markup" — at **y = 96 px**
2. **Live search box** (local, 2.8 ms over 4,456 rows) — at **y = 150 px**
3. **First runnable tool row** (e.g., `webgraph--page_meta` at $0.01) — at **y = 210 px**
4. **Three connection badges** (REST · MCP · CLI) with one-liner copy targets — at **y = 320 px**
5. **Wallet balance + "Get a key" button** (demo key at $10, signup at $0.50) — at **y = 480 px**
6. **Trust signals** (charge-then-refund, SSRF guard, SHA-256 key storage, ledger audit) — at **y = 620 px**

First call-to-action ("Get a demo key") sits at **y = 480 px** — well above the 700 px fold.

## What must never be on the home page

Four anti-patterns observed in real marketplace teardowns (RapidAPI, Apify, Eden AI, Replicate, Hugging Face, Monid):

1. **Hero carousels** — rotate claims nobody reads; push the first real tool below the fold.
2. **Logo walls** — 118 provider logos convey zero information about runnability or price.
3. **Unlabeled icons** — a magnifying glass, a lightning bolt, a cube — without text, they are a memory test.
4. **Fake urgency** — "Only 3 seats left", "Price increases in 10 min", pulse animations on CTAs — the catalog prices are public and fixed.