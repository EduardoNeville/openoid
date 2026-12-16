# /e/{id} endpoint pages: before/after audit

Sample audit for issue #34 (`Per-endpoint pages as query-fan-out answers`).
The 20 rows below are active catalog endpoints generated offline from
`data/catalog.json` (through `ingestCatalog`) and `data/catalog.local.json`
(through `ingestLocal`), inspected with `core.inspect()`, and templated with
`endpointPageMeta()` from `public/views-content.mjs`. No live host, database or
external service was touched.

| Endpoint id | Name | Free | Old title | Old H1 | New title | New H1 | New description |
|---|---|---|---|---|---|---|---|
| `tranco--rank` | Domain Rank | yes | Domain Rank · tranco · Openoid | Domain Rank | Free Domain Rank API for agents · Openoid | Free Domain Rank API for agents | Domain Rank: Tranco rank for a domain, with the list date. A free stand-in for a proprietary Domain… Free seo endpoint from Tranco; call it over MCP or REST. |
| `dataforseo--backlinks_bulk_ranks` | Bulk Domain Ranks | no | Bulk Domain Ranks · dataforseo · Openoid | Bulk Domain Ranks | Bulk Domain Ranks API for agents · Openoid | Bulk Domain Ranks API for agents | Bulk Domain Ranks: Rank (0-1000, PageRank-like) for a list of domains, subdomains, or… Paid ecommerce endpoint from DataForSEO; call it over MCP or REST. |
| `dataforseo--labs_domain_rank_overview` | Domain Rank Overview | no | Domain Rank Overview · dataforseo · Openoid | Domain Rank Overview | Domain Rank Overview API for agents · Openoid | Domain Rank Overview API for agents | Domain Rank Overview: Ranking overview of a target domain: organic and paid keyword… Paid ecommerce endpoint from DataForSEO; call it over MCP or REST. |
| `anyapi--v1_run_sec_filings` | Sec Edgar Filings | no | Sec Edgar Filings · anyapi · Openoid | Sec Edgar Filings | Sec Edgar Filings API for agents · Openoid | Sec Edgar Filings API for agents | Sec Edgar Filings: Create Sec Edgar Filings via AnyAPI, Takes ticker Company stock ticker… Paid equities endpoint from AnyAPI; call it over MCP or REST. |
| `mobyrick--search` | SEC reporting-owner search | no | SEC reporting-owner search · mobyrick · Openoid | SEC reporting-owner search | SEC reporting-owner search API for agents · Openoid | SEC reporting-owner search API for agents | SEC reporting-owner search: Find a person or entity among SEC reporting owners by name,… Paid finance endpoint from MobyRick; call it over MCP or REST. |
| `bid_cars--get_vehicle_by_vin` | Look up vehicle by VIN | no | Look up vehicle by VIN · bid.cars · Openoid | Look up vehicle by VIN | Look up vehicle by VIN API for agents · Openoid | Look up vehicle by VIN API for agents | Look up vehicle by VIN: Look up a vehicle listing by its VIN (Vehicle Identification… Paid automotive endpoint from Bid.Cars; call it over MCP or REST. |
| `compute--uuid` | UUID generator | yes | UUID generator · compute · Openoid | UUID generator | Free UUID generator API for agents · Openoid | Free UUID generator API for agents | UUID generator: Generate up to 100 random version-4 UUIDs. Free, because it is a local… Free compute endpoint from Compute; call it over MCP or REST. |
| `mobyrick--coverage` | Build coverage and health | yes | Build coverage and health · mobyrick · Openoid | Build coverage and health | Free Build coverage and health API for agents · Openoid | Free Build coverage and health API for agents | Build coverage and health: Store counts, quarters covered, filer and submission totals,… Free finance endpoint from MobyRick; call it over MCP or REST. |
| `openmeteo--forecast` | Weather Forecast | yes | Weather Forecast · openmeteo · Openoid | Weather Forecast | Free Weather Forecast API for agents · Openoid | Free Weather Forecast API for agents | Weather Forecast: Current weather conditions including temperature, humidity, and wind for… Free weather endpoint from Open-Meteo; call it over MCP or REST. |
| `openmeteo--geocoding` | Geocoding Search | yes | Geocoding Search · openmeteo · Openoid | Geocoding Search | Free Geocoding Search API for agents · Openoid | Free Geocoding Search API for agents | Geocoding Search: Search for places by name and get coordinates, timezone, population, and… Free geo endpoint from Open-Meteo; call it over MCP or REST. |
| `exa--search` | Exa Search API | no | Exa Search API · exa · Openoid | Exa Search API | Exa Search API for agents · Openoid | Exa Search API for agents | Exa Search API: Search the web with Exa's neural + keyword search. Supports search types ('auto',… Paid search endpoint from Exa; call it over MCP or REST. |
| `apify--apify_instagram_api_scraper` | Instagram API | no | Instagram API · apify · Openoid | Instagram API | Instagram API for agents · Openoid | Instagram API for agents | Instagram API: Instagram API Scraper is a web scraping Actor for extracting structured… Paid instagram endpoint from Apify; call it over MCP or REST. |
| `surf--prediction_market_matching_pairs` | Cross-Platform Prediction Market Matcher (Polymarket <> Kalshi) | no | Cross-Platform Prediction Market Matcher (Polymarket <> Kal… | Cross-Platform Prediction Market Matcher (Polymarket <> Kalshi) | Cross-Platform Prediction Market… API for agents · Openoid | Cross-Platform Prediction Market… API for agents | Cross-platform prediction market pair matcher, finds the same event listed on both Polymarket and… Paid crypto endpoint from Surf; call it over MCP or REST. |
| `tikhub--api_v1_douyin_billboard_fetch_hot_account_fans_interest_acco` | Read Billboard Fetch Hot Account Fans Interest Account List | no | Read Billboard Fetch Hot Account Fans Interest Account List… | Read Billboard Fetch Hot Account Fans Interest Account List | Read Billboard Fetch Hot Account Fans… API for agents · Openoid | Read Billboard Fetch Hot Account Fans… API for agents | Read Read Billboard Fetch Hot Account Fans Interest Account List via TikHub, Takes sec_uid… Paid douyin endpoint from TikHub; call it over MCP or REST. |
| `smolmachine--machines_id_usage` | Machine Usage & Cost | no | Machine Usage & Cost · smolmachine · Openoid | Machine Usage & Cost | Machine Usage & Cost API for agents · Openoid | Machine Usage & Cost API for agents | Machine Usage & Cost: Read a single machine's settled meter for the CALENDAR MONTH to… Paid compute endpoint from Smol Machines; call it over MCP or REST. |
| `dataforseo--google_business_questions` | Google Business Q&A | no | Google Business Q&A · dataforseo · Openoid | Google Business Q&A | Google Business Q&A API for agents · Openoid | Google Business Q&A API for agents | Google Business Q&A: Questions and answers posted on a business's Google profile, found by… Paid ecommerce endpoint from DataForSEO; call it over MCP or REST. |
| `alibaba--v1_image_qwen_image_3_0` | Generate and Edit Images (Fast) | no | Generate and Edit Images (Fast) · alibaba · Openoid | Generate and Edit Images (Fast) | Generate and Edit Images (Fast) API for agents · Openoid | Generate and Edit Images (Fast) API for agents | Generate and Edit Images (Fast): Generate images from a text prompt, or edit/compose from up… Paid ai endpoint from Alibaba Cloud; call it over MCP or REST. |
| `agentline--place_calls` | Place Outbound Call | no | Place Outbound Call · agentline · Openoid | Place Outbound Call | Place Outbound Call API for agents · Openoid | Place Outbound Call API for agents | Place Outbound Call: Place an outbound call from a number you own; the number's AI… Paid agentic phone endpoint from AgentLine; call it over MCP or REST. |
| `surf--market_fear_greed` | Fear & Greed Index History | no | Fear & Greed Index History · surf · Openoid | Fear & Greed Index History | Fear & Greed Index History API for agents · Openoid | Fear & Greed Index History API for agents | Fear & Greed Index History: Returns Bitcoin Fear & Greed Index history. Included fields: index… Paid crypto endpoint from Surf; call it over MCP or REST. |
| `github--repo` | GitHub Repository Info | yes | GitHub Repository Info · github · Openoid | GitHub Repository Info | Free GitHub Repository Info API for agents · Openoid | Free GitHub Repository Info API for agents | GitHub Repository Info: Fetch public repository metadata including stars, forks, license, topics,… Free dev endpoint from GitHub; call it over MCP or REST. |

## Methodology

- **Query fan-out framing.** Titles and H1s now read as the need an assistant
  would fan out to (`Free Domain Rank API for agents`, `Sec Edgar Filings API
  for agents`) instead of the raw endpoint name or `name · provider · Openoid`.
  The endpoint id is never the title.
- **One shared template.** `public/views-content.mjs` exports
  `endpointPageMeta(endpoint)`, used by `src/server.mjs` (`entityMeta()`) for
  the static shell and `public/app.js` (`viewEndpoint()`) for client hydration.
  Both sides therefore produce the same title, H1 and description.
- **Deterministic fields.** The free prefix comes from the same `free` flag the
  catalog uses (`$0` and fixed `price_type`); existing `API` names avoid
  `API API`; long names clip with an ellipsis before `API for agents · Openoid`
  (title `<= 65` chars, H1 `<= 55`); descriptions carry what the endpoint does,
  free/paid, category, provider and `MCP or REST`, clipped to 160 chars.
- **Escaping.** The helper returns plain text for the client; the server escapes
  title, description and body H1 when inserting them into the shell.

## Examples covered

- **Free domain rank** — `tranco--rank` (the free `Domain Rank` row) and the
  paid `dataforseo--backlinks_bulk_ranks` / `dataforseo--labs_domain_rank_overview`
  rows.
- **SEC filings** — `anyapi--v1_run_sec_filings` and `mobyrick--search`.
  (`api_kadec0_xyz--v1_sec_edgar` is retired by provider curation, so it is not
  in the active catalog sample.)
- **VIN decode** — `bid_cars--get_vehicle_by_vin` (`Look up vehicle by VIN`).
- **Free endpoints** — `compute--uuid`, `mobyrick--coverage`,
  `openmeteo--forecast`, `openmeteo--geocoding`, `tranco--rank`, `github--repo`.
- **Names already ending API** — `exa--search` (`Exa Search API`) and
  `apify--apify_instagram_api_scraper` (`Instagram API`).
- **Long names** — `surf--prediction_market_matching_pairs` and
  `tikhub--api_v1_douyin_billboard_fetch_hot_account_fans_interest_acco`.
- **Special characters** — `smolmachine--machines_id_usage` (`&`),
  `dataforseo--google_business_questions` (`Q&A`) and
  `surf--market_fear_greed` (`&`), which the server escapes in HTML.
- **Price shapes** — free, fixed, metered, starting_at and quote rows are all
  represented by the selected endpoints.
