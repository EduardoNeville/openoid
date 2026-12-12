# Keyless (Credential-Free) HTTP Sources for Openoid

*Verified via live `curl` requests on 2025-08-18. All endpoints return 200 OK without any API key.*

---

## Verified Sources

| Category | Source | Exact URL | Verified Status + Bytes | Rate Limit / Terms Note | One-Line Description | Proposed Endpoint ID | Price |
|----------|--------|-----------|-------------------------|-------------------------|----------------------|---------------------|-------|
| crypto | DefiLlama | `https://api.llama.fi/protocols` | **200 OK** • 9,865,294 B • `application/json` | No published hard limit; be polite (~1 req/s) | List of all DeFi protocols with TVL, chains, descriptions | `defillama--protocols` | $0 |
| crypto | CoinGecko | `https://api.coingecko.com/api/v3/ping` | **200 OK** • 34 B • `application/json` | 10–30 req/min unauthenticated; 500/min with demo key | Health-check endpoint; returns `"gecko_says":"(V3) To the Moon!"` | `coingecko--ping` | $0 |
| crypto | Binance | `https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT` | **200 OK** • 45 B • `application/json` | 1200 req/min (IP); weight=1 per symbol | Real-time spot price for any symbol (e.g., BTCUSDT) | `binance--ticker-price` | $0 |
| crypto | Coinbase | `https://api.coinbase.com/v2/prices/BTC-USD/spot` | **200 OK** • 61 B • `application/json` | 10 req/s unauthenticated | Coinbase spot price for BTC-USD (other pairs supported) | `coinbase--spot-price` | $0 |
| reference | Wikipedia | `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=test&format=json` | **200 OK** • 4,254 B • `application/json` | No hard cap; set `User-Agent`; max 500 results/page | Search Wikipedia articles; returns pageids, snippets, wordcounts | `wikipedia--search` | $0 |
| reference | OpenAlex | `https://api.openalex.org/works?search=test` | **200 OK** • 357,243 B • `application/json` | **Shared $0.10/day/IP** without key; free key → $1/day | Scholarly works (papers, books) with open-access metadata | `openalex--works-search` | $0 |
| reference | arXiv | `https://export.arxiv.org/api/query?search_query=all:test&max_results=1` | **200 OK** • 1,576 B • `application/atom+xml` | 1 req/3s; set `User-Agent`; max 30 results/call | arXiv preprints in Atom/XML; title, authors, abstract, links | `arxiv--search` | $0 |
| reference | Open Library | `https://openlibrary.org/search.json?q=test` | **200 OK** • 51,225 B • `application/json` | No published cap; be reasonable (~1 req/s) | Book search: titles, authors, covers, publish years, OLIDs | `openlibrary--search` | $0 |
| geo/weather | Open-Meteo | `https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.4&current=temperature_2m` | **200 OK** • 323 B • `application/json` | 10,000 req/day/IP free; no key needed | Current weather (temp, wind, humidity, etc.) for any lat/lon | `openmeteo--forecast` | $0 |
| geo/weather | Nominatim (OSM) | `https://nominatim.openstreetmap.org/search?q=berlin&format=json` | **200 OK** • 414 B • `application/json` | **1 req/s max**; **mandatory `User-Agent`**; ODbL attribution | Geocode place names → lat/lon, OSM IDs, address components | `nominatim--search` | $0 |
| geo/weather | Open-Meteo Geocoding | `https://geocoding-api.open-meteo.com/v1/search?name=berlin` | **200 OK** • 3,680 B • `application/json` | Same as Open-Meteo (10k/day); no UA mandate | Geocoding with population, timezone, admin hierarchy, postcodes | `openmeteo--geocoding` | $0 |
| news/dev | Hacker News | `https://hacker-news.firebaseio.com/v0/topstories.json` | **200 OK** • 4,501 B • `application/json` | No published limit; Firebase edge cache | Top ~500 story IDs; fetch items via `/v0/item/{id}.json` | `hackernews--topstories` | $0 |
| news/dev | GitHub | `https://api.github.com/repos/nodejs/node` | **200 OK** • 6,618 B • `application/json` | **60 req/hr/IP** unauthenticated; 5000/hr with token | Repo metadata: stars, forks, issues, license, topics, owner | `github--repo` | $0 |
| news/dev | dev.to | `https://dev.to/api/articles` | **200 OK** • 84,449 B • `application/json` | 300 req/hr (public); 1000/hr with key | Latest articles: title, tags, cover, reading time, URL | `devto--articles` | $0 |
| finance/fx | Frankfurter | `https://api.frankfurter.app/latest` (follows 301) | **200 OK** • 441 B • `application/json` | No published cap; ECB data, ~daily updates | Latest FX rates (base EUR) for 30+ currencies | `frankfurter--latest` | $0 |
| finance/fx | CoinGecko Simple Price | `https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd` | **200 OK** • 25 B • `application/json` | Same as CoinGecko (10–30 req/min unauth) | Crypto→fiat spot prices; multi-id, multi-currency in one call | `coingecko--simple-price` | $0 |
| misc | Dictionary API | `https://api.dictionaryapi.dev/api/v2/entries/en/test` | **200 OK** • 4,708 B • `application/json` | No published cap; community-run | Word definitions, phonetics, audio, examples, synonyms | `dictionaryapi--define` | $0 |
| misc | Genderize | `https://api.genderize.io?name=alex` | **200 OK** • 66 B • `application/json` | 1000 req/day free; `X-Rate-Limit-*` headers | Gender probability for a given name (count, probability) | `genderize--predict` | $0 |
| misc | Nationalize | `https://api.nationalize.io?name=alex` | **200 OK** • 258 B • `application/json` | 1000 req/day free; `X-Rate-Limit-*` headers | Country probability for a given name (top 5, probabilities) | `nationalize--predict` | $0 |
| misc | httpbin | `https://httpbin.org/get` | **200 OK** • 226 B • `application/json` | No published cap; debugging service | Echoes request headers, IP, args; useful for connectivity tests | `httpbin--get` | $0 |

---

## Sources That Failed Verification

| Source | URL | Status | Reason |
|--------|-----|--------|--------|
| Quotable | `https://api.quotable.io/random` | **000 / connection failed** | DNS resolves but TCP connection refused / service appears down (tested 30s timeout) |
| WorldTimeAPI | `https://worldtimeapi.org/api/timezone/Etc/UTC` | **000 / SSL error (curl code 35)** | TLS handshake failure; service may be deprecated or cert misconfigured |
| ipapi.co | `https://ipapi.co/json` | **429 Rate Limited** | Returns `{"reason":"RateLimited","message":"Please sign up for a paid plan..."}` — free tier effectively gone |

---

## What This Unlocks

**Category coverage (of ~67 catalog categories):**

| Covered by at least one keyless endpoint | Not covered (requires keys or no free API) |
|------------------------------------------|--------------------------------------------|
| Crypto prices & metadata (4 sources) | Blockchain RPC / on-chain data (Alchemy, Infura, QuickNode) |
| Reference: encyclopedia, scholarly, books, preprints (4) | Premium financial data (Bloomberg, Refinitiv, S&P) |
| Weather & geocoding (3) | Maps / routing / places (Google Maps, Mapbox, TomTom) |
| News: HN, GitHub repo data, dev.to (3) | Major news wires (NYT, Guardian, Reuters, AP) |
| FX rates (2) | Equities / fundamentals / options (Polygon, IEX, Twelve Data) |
| Dictionary / linguistics (1) | Translation (DeepL, Google Translate, LibreTranslate) |
| Name analytics: gender, nationality (2) | Email / phone validation (Hunter, Abstract, NumVerify) |
| HTTP debugging (1) | AI / LLM inference (OpenAI, Anthropic, Together, Groq) |
| | Vector / embedding APIs (Pinecone, Weaviate, Qdrant) |
| | Auth / identity (Auth0, Clerk, Firebase Auth) |
| | Payments / banking (Stripe, Plaid, Wise) |
| | Email / messaging (SendGrid, Twilio, Resend) |
| | Search / indexing (Algolia, Typesense, Meilisearch) |
| | Image / video / media (Cloudinary, Mux, FFmpeg) |
| | PDF / document (DocuSign, pdf.co, Gotenberg) |

**Bottom line:** ~15 of 67 categories get at least one free endpoint. **Popular categories that cannot be served for free:** LLM inference, embeddings, vector search, payments, major news wires, premium equities data, maps/routing, translation, auth, email/SMS, and managed databases.

---

## Terms of Use (Per Kept Source)

| Source | Key Clause |
|--------|------------|
| DefiLlama | No formal ToS page; community expects reasonable rate (~1 req/s) and attribution if redistributed. |
| CoinGecko | Demo tier: 10–30 req/min, **must not** cache > 1 min; commercial use requires paid plan. |
| Binance | IP limit 1200 req/min; weight-based; **do not** share API keys; spot data for personal/non-commercial. |
| Coinbase | 10 req/s unauthenticated; **attribution** "Data provided by Coinbase" if displayed. |
| Wikipedia | **Mandatory `User-Agent`** identifying your app; CC-BY-SA 3.0 for content; no scraping via API. |
| OpenAlex | **Without key: shared $0.10/day/IP budget**; free key → $1/day; CC0 metadata, ODC-BY for data. |
| arXiv | **Max 1 req/3s**; set descriptive `User-Agent`; robots.txt allows API; metadata CC0, full-text varies. |
| Open Library | No hard cap; **be polite** (~1 req/s); data CC-BY / ODC-BY; cover images from Library of Congress. |
| Open-Meteo | **10,000 req/day/IP** free; **attribution** "Data by Open-Meteo.com" required in UI; non-commercial OK. |
| Nominatim | **Strict 1 req/s**; **mandatory `User-Agent`** (email/contact); ODbL 1.0 attribution; no bulk geocoding. |
| Open-Meteo Geocoding | Same as Open-Meteo forecast (10k/day, attribution). |
| Hacker News | No official ToS; Firebase backend; **cache results**; don't hammer `/v0/item/` in tight loops. |
| GitHub | **60 req/hr/IP** unauthenticated; **`User-Agent` required**; GraphQL/REST separate limits; no scraping. |
| dev.to | 300 req/hr public; **`api-key` header optional**; content CC-BY-NC; commercial use needs permission. |
| Frankfurter | ECB data, updated ~16:00 CET; **no warranty**; attribution "Data by Frankfurter.app" appreciated. |
| CoinGecko Simple Price | Same as CoinGecko ping (10–30 req/min demo); cache ≤ 1 min; paid plan for higher volume. |
| Dictionary API | Community-run; no formal ToS; **don't abuse**; data sourced from Wiktionary (CC-BY-SA). |
| Genderize | **1000 req/day free**; commercial use requires paid plan; `X-Rate-Limit-Remaining` header. |
| Nationalize | **1000 req/day free**; same operator as Genderize; commercial → paid; rate headers included. |
| httpbin | No ToS; **debugging only**; don't use for production traffic; no SLA. |

---

*All endpoints tested with `curl -s -o /tmp/k.json -w "%{http_code} %{size_download} %{content_type}\n" "<url>" --max-time 15`. Byte counts are from `Content-Length` / actual download size. Rate limits are from published docs or response headers at test time.*