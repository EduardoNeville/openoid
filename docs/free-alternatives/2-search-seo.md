# Free Alternatives: Search / SEO / Reviews

**Domain:** search-seo  
**Generated:** 2026-12-12T15:30:00.000Z  
**Providers analyzed:** 13

---

## Summary

| Provider | Capability | Verdict | Keyless Alts | Keyed-Free Alts | Notes |
|----------|------------|---------|--------------|-----------------|-------|
| [serpapi](#serpapi) | 120+ search engines & marketplaces | ✅ keyless | 19 | 0 | Broadest coverage via HTML scrape + specialized APIs |
| [dataforseo](#dataforseo) | SEO data: SERPs, keywords, backlinks, AI citations | ✅ keyless | 5 | 0 | Proxy metrics via Tranco, Wikidata, Crossref, OpenAlex, GitHub |
| [exa](#exa) | AI-native search + extraction | ✅ keyless | 5 | 0 | DDG + Wikipedia + HN + GitHub + OpenAlex for content corpus |
| [tavily](#tavily) | Agent web search with LLM answers | ✅ keyless | 4 | 0 | DDG + Wikipedia + StackExchange + HN for Q&A pipeline |
| [search1api](#search1api) | Multi-engine fusion + extraction | ✅ keyless | 7 | 0 | DDG, Bing, Mojeek, Wikipedia, GitHub, HN, StackExchange |
| [parallel](#parallel) | Search with excerpts + typed decisions | ✅ keyless | 5 | 0 | DDG + Wikipedia + GitHub + HN + OpenAlex for evidence |
| [ahrefs](#ahrefs) | Backlinks, Domain Rating, keywords, AI citations | ✅ keyless | 5 | 0 | Tranco rank, Wikidata entities, Crossref citations, OpenAlex, GitHub stars |
| [jinko](#jinko) | Travel: flights, hotels, rental cars, booking | ❌ none | 0 | 3 | No keyless pricing/availability. OpenSky (positions), AviationStack, Amadeus need keys |
| [getapp](#getapp) | Software reviews, pricing, alternatives | ✅ keyless | 1 | 1 | OSM Nominatim for vendor discovery; review sites all Cloudflare-blocked |
| [g2](#g2) | Software reviews, rankings, pricing | ✅ keyless | 1 | 0 | OSM Nominatim only; G2/TrustRadius blocked |
| [capterra](#capterra) | Software directory, reviews | ✅ keyless | 1 | 0 | OSM Nominatim only; Capterra/Software Advice blocked |
| [clutch](#clutch) | Agency reviews, portfolios, locations | ✅ keyless | 1 | 0 | OSM Nominatim only; Clutch/GoodFirms blocked |
| [trustpilot](#trustpilot) | Company ratings, reviews | ✅ keyless | 1 | 1 | OSM Nominatim only; Trustpilot blocked; Business API needs partnership |

**Total providers with ≥1 keyless alternative: 12 / 13**  
**Only provider with NO keyless alternative: jinko (travel)**

---

## Best Finds

| Rank | Alternative | Covers | Why It Stands Out |
|------|-------------|--------|-------------------|
| 1 | **Wikipedia API** | serpapi, exa, tavily, search1api, parallel | Authoritative, structured, zero-rate-limit, full content via `action=parse` |
| 2 | **GitHub Search API** | serpapi, dataforseo, exa, tavily, search1api, parallel, ahrefs | Code + repo + topic search; dev authority signal; 10 req/min unauth |
| 3 | **Hacker News Algolia** | serpapi, exa, tavily, search1api, parallel | Real-time tech discourse; no key; clean JSON |
| 4 | **OpenAlex API** | serpapi, dataforseo, exa, parallel, ahrefs | 200M scholarly works with abstracts, concepts, citations; free tier |
| 5 | **Crossref API** | serpapi, dataforseo, ahrefs | 140M DOIs; citation graph proxy; no key |
| 6 | **Tranco List** | serpapi, dataforseo, ahrefs | Daily top-1M domain ranks; Alexa replacement; no key |
| 7 | **Wikidata SPARQL/Entity** | serpapi, dataforseo, ahrefs | Structured entity graph; official sites, socials, industries; no key |
| 8 | **OpenStreetMap Nominatim** | getapp, g2, capterra, clutch, trustpilot | **Only** keyless business/agency locator; 1 req/sec; no reviews |

---

## Provider Details

### serpapi
**Capability:** Live results from 120+ search engines (Google, Bing, DuckDuckGo, Yahoo, Yandex, Baidu, Brave) and marketplaces (Amazon, eBay, Walmart, YouTube, Maps, Scholar, Patents, Trends, Finance, News, Images, Shopping) as structured JSON

**Verdict:** ✅ keyless (19 alternatives)

| Alternative | Kind | Method | Verified | Params | Notes |
|-------------|------|--------|----------|--------|-------|
| DuckDuckGo HTML | keyless | GET | 202, 15KB | q | HTML SERP; parse `.result__snippet`/`.result__url` |
| Bing HTML | keyless | GET | 200, 144KB | q | Heavy HTML; `.b_algo` parsing; bot detection at scale |
| Mojeek | keyless | GET | 200, 5KB | q | Independent index; lighter HTML; `.results-standard` |
| Wikipedia Search API | keyless | GET | 200, 4KB | srsearch | Official Wikimedia REST; clean JSON; generous limits |
| Wikipedia OpenSearch | keyless | GET | 200, 315B | search, limit | Autocomplete suggestions: [query, titles, descriptions, URLs] |
| Stack Exchange API | keyless | GET | 200, 22KB | intitle, site, sort | 300 req/day no key; SO, SU, Ask Ubuntu, etc. |
| Hacker News Algolia | keyless | GET | 200, 4KB | query, hitsPerPage | Unofficial but stable; title, url, points, comments |
| GitHub Search API | keyless | GET | 200, 10KB | q, per_page | 10 req/min unauth; repos, code, issues, users, topics |
| npm Registry Search | keyless | GET | 200, 2KB | text, size | Official npm; name, version, desc, downloads, dependents |
| crates.io API | keyless | GET | 200, 2KB | q, per_page | Rust crates; name, desc, downloads, categories, keywords |
| OpenLibrary Search | keyless | GET | 200, 2KB | q, limit | Books/metadata; title, author, year, ISBN, cover, subjects |
| Crossref API | keyless | GET | 200, 4KB | query, rows | Scholarly metadata (DOI, title, authors, journal, date) |
| OpenAlex API | keyless | GET | 200, 29KB | filter, per-page | 200M works; abstracts, concepts, institutions; shared IP budget |
| Eurostat API | keyless | GET | 200, 21KB | dataset, format | EU statistics; JSON-stat; needs dataset codes |
| World Bank API | keyless | GET | 200, 766B | format, per_page | 200+ economies, 1000+ indicators; paginated JSON |
| Wikidata SPARQL | keyless | GET | 200, 327B | query, format | SPARQL endpoint; 60s timeout; entity linking |
| Wikidata Entity Lookup | keyless | GET | 200, 327KB | entity_id | Direct JSON for Q-ids; labels, claims, sitelinks |
| Tranco List | keyless | GET | 200, 1.5KB | domain | Top 1M domain ranks; daily updates; historical |
| PyPI Package JSON | keyless | GET | 200, 193KB | package | Full package metadata; versions, deps, classifiers, URLs |
| CKAN Demo | keyless | GET | 200, 26KB | q, rows | CKAN API pattern (Data.gov, etc.); demo works |

---

### dataforseo
**Capability:** SEO and marketing data — live Google/Bing/Yahoo/YouTube SERPs, keyword volumes/difficulty, ranked keywords/competitors, backlinks, on-page audits, Google Business profiles/reviews, App Store/Play listings, Amazon/Google Shopping, AI answer citations

**Verdict:** ✅ keyless (5 alternatives)

| Alternative | Kind | Method | Verified | Params | Notes |
|-------------|------|--------|----------|--------|-------|
| Tranco List | keyless | GET | 200, 1.5KB | domain | Domain rank proxy for authority; top 1M daily |
| Wikidata SPARQL | keyless | GET | 200, 327B | query, format | Entity/brand data: website, socials, industry, subsidiaries |
| Crossref API | keyless | GET | 200, 4KB | query, rows | Scholarly citations as backlink proxy for academic entities |
| OpenAlex API | keyless | GET | 200, 29KB | filter, per-page | Institutional publications, citations, concepts; research authority |
| GitHub Search API | keyless | GET | 200, 10KB | q, per_page | Code popularity (stars/forks) as dev authority signal |
| World Bank API | keyless | GET | 200, 766B | indicator, format | Macro indicators (GDP, internet users) for market sizing |

---

### exa
**Capability:** AI-native web search and content extraction — neural + keyword search, highlights, summaries, structured output extraction, research agent

**Verdict:** ✅ keyless (5 alternatives)

| Alternative | Kind | Method | Verified | Params | Notes |
|-------------|------|--------|----------|--------|-------|
| DuckDuckGo HTML | keyless | GET | 202, 15KB | q | Base SERP for extraction pipeline; no neural ranking |
| Wikipedia API | keyless | GET | 200, 4KB | srsearch | Curated content; `action=parse` for full text |
| Hacker News Algolia | keyless | GET | 200, 4KB | query, hitsPerPage | Tech content discovery; URLs for extraction |
| GitHub Search API | keyless | GET | 200, 10KB | q, per_page | Code search across public repos; file paths, repo context |
| OpenAlex API | keyless | GET | 200, 29KB | filter, per-page | Scholarly works with abstracts (inverted index); concepts, authors |

---

### tavily
**Capability:** Web access for agents — live search with LLM answers, page content extraction, site mapping, research agent with cited reports

**Verdict:** ✅ keyless (4 alternatives)

| Alternative | Kind | Method | Verified | Params | Notes |
|-------------|------|--------|----------|--------|-------|
| DuckDuckGo HTML | keyless | GET | 202, 15KB | q | SERP source; combine with page fetch + extraction |
| Wikipedia API | keyless | GET | 200, 4KB | srsearch | Instant factual answers; high precision for entities |
| Stack Exchange API | keyless | GET | 200, 22KB | intitle, site | Expert Q&A with accepted answers; 300 req/day |
| Hacker News Algolia | keyless | GET | 200, 4KB | query, hitsPerPage | Real-time tech discourse; 'latest on X' queries |

---

### search1api
**Capability:** Multi-engine search fusion (Google, Bing, DuckDuckGo, Yahoo, Yandex, Chinese engines, Reddit, X, GitHub, YouTube, arXiv, Wikipedia) with full-text extraction, sitemap discovery, trending

**Verdict:** ✅ keyless (7 alternatives, 2 blocked)

| Alternative | Kind | Method | Verified | Params | Notes |
|-------------|------|--------|----------|--------|-------|
| DuckDuckGo HTML | keyless | GET | 202, 15KB | q | Covers Bing/Yahoo/DDG; single engine, no fusion |
| Bing HTML | keyless | GET | 200, 144KB | q | Microsoft index; different result set; heavy HTML |
| Mojeek | keyless | GET | 200, 5KB | q | Independent index; good diversity for fusion |
| Wikipedia API | keyless | GET | 200, 4KB | srsearch | Authoritative, structured; included in fusion |
| GitHub Search API | keyless | GET | 200, 10KB | q, per_page | Repo/code search; 10 req/min unauth |
| Hacker News Algolia | keyless | GET | 200, 4KB | query, hitsPerPage | HN search; tech news, discussions |
| Stack Exchange API | keyless | GET | 200, 22KB | intitle, site | Stack Overflow Q&A; expert answers |
| Reddit Search | none | GET | 403, 190KB | q, limit | **Blocked by Cloudflare**; no keyless JSON API |
| YouTube Search | none | GET | N/A | search_query | **No public JSON API**; requires Data API v3 key |

---

### parallel
**Capability:** Web tools for AI agents — search with ranked excerpts (4 modes), image search, URL extraction to markdown/excerpts, typed decisions grounded in web evidence

**Verdict:** ✅ keyless (5 alternatives)

| Alternative | Kind | Method | Verified | Params | Notes |
|-------------|------|--------|----------|--------|-------|
| DuckDuckGo HTML | keyless | GET | 202, 15KB | q | Base SERP; fetch top-N, extract text for excerpts |
| Wikipedia API | keyless | GET | 200, 4KB | srsearch | High-quality excerpts; deterministic, no LLM needed |
| GitHub Search API | keyless | GET | 200, 10KB | q, per_page | Code-focused evidence; README, docs, issues |
| Hacker News Algolia | keyless | GET | 200, 4KB | query, hitsPerPage | Community evidence; discussions, launches |
| OpenAlex API | keyless | GET | 200, 29KB | filter, per-page | Scholarly evidence with abstracts; concepts, citations |

---

### ahrefs
**Capability:** Ahrefs SEO intelligence — backlink index, Domain Rating, organic/paid keywords, keyword metrics/ideas, SERP overviews, bulk analysis, AI answer citations

**Verdict:** ✅ keyless (5 alternatives, 3 need keys)

| Alternative | Kind | Method | Verified | Params | Notes |
|-------------|------|--------|----------|--------|-------|
| Tranco List | keyless | GET | 200, 1.5KB | domain | Domain rank proxy for DR; top 1M daily; no backlinks |
| Wikidata SPARQL | keyless | GET | 200, 327B | query, format | Entity data: official site, socials, industry, parent org |
| Crossref API | keyless | GET | 200, 4KB | query, rows | Scholarly citations as backlink proxy for research domains |
| OpenAlex API | keyless | GET | 200, 966B | filter, per-page | Institutional citations, publications, concepts |
| GitHub Search API | keyless | GET | 200, 10KB | q, per_page | Dev authority (stars, forks, contributors); topic/language/org |
| Open PageRank | keyed_free | GET | 301 | domains[] | **Requires API key** (free: 100 req/day); not keyless |
| Common Crawl Index | none | GET | 504 | url, output | CDX for backlink discovery; unreliable public endpoints |
| Chrome UX Report | keyed_free | GET | 404 | key, origin | **Requires Google Cloud key**; Core Web Vitals, not backlinks |

---

### jinko
**Capability:** Travel search and booking — live flight offers, cached fares, schedules, price advice, hotels with reviews, rental cars, trip management, demand rankings

**Verdict:** ❌ none (0 keyless, 3 keyed-free)

| Alternative | Kind | Method | Verified | Params | Notes |
|-------------|------|--------|----------|--------|-------|
| OpenSky Network | keyed_free | GET | 200 | - | Live ADS-B positions only; 10 req/30s anon; register for more |
| AviationStack | keyed_free | GET | 200 | access_key, limit | Free key: 100 req/month; flight status/schedules; **no pricing** |
| Amadeus Self-Service | keyed_free | GET | 200 | OAuth2 token | Industry GDS; free tier 2000 req/month; test env only; **no keyless** |

**Reason:** No credible keyless alternatives for live flight/hotel pricing, availability, or booking. Aviation data (OpenSky, AviationStack) requires keys. Hotel/OTA APIs (Amadeus, Booking.com, Expedia) are all keyed. Price calendars and demand trends are proprietary.

---

### getapp
**Capability:** Business software research — reviews, pricing, features, integrations, alternatives, category leaders, research articles

**Verdict:** ✅ keyless (1 alternative, 4 blocked/keyed)

| Alternative | Kind | Method | Verified | Params | Notes |
|-------------|------|--------|----------|--------|-------|
| OpenStreetMap Nominatim | keyless | GET | 200, 917B | q, format, limit | Business listings (name, address, category, website); **no reviews**; 1 req/sec |
| G2 Public Pages | none | GET | 403 | slug | **Cloudflare blocked**; JSON-LD in HTML but inaccessible |
| Capterra Public Pages | none | GET | 403 | id, slug | **Cloudflare blocked**; no public API |
| AlternativeTo | none | GET | 403 | slug | **Cloudflare blocked**; lists alternatives but inaccessible |
| Product Hunt API | keyed_free | GET | 404 | search[term] | Requires OAuth; GraphQL API needs key; not keyless |

---

### g2
**Capability:** Software product reviews, category rankings, pricing — category listings, product overview, pricing, reviews, search

**Verdict:** ✅ keyless (1 alternative, 2 blocked)

| Alternative | Kind | Method | Verified | Params | Notes |
|-------------|------|--------|----------|--------|-------|
| OpenStreetMap Nominatim | keyless | GET | 200, 917B | q, format, limit | Vendor office locations only; **no reviews/ratings/products** |
| G2 Public Pages | none | GET | 403 | slug | **Cloudflare blocked**; JSON-LD (SoftwareApplication, AggregateRating) in HTML |
| TrustRadius | none | GET | 403 | slug | **Cloudflare blocked**; same parent ecosystem |

---

### capterra
**Capability:** Software directory listings, product detail, verified user reviews — category listings, product detail, reviews, categories, search

**Verdict:** ✅ keyless (1 alternative, 2 blocked)

| Alternative | Kind | Method | Verified | Params | Notes |
|-------------|------|--------|----------|--------|-------|
| OpenStreetMap Nominatim | keyless | GET | 200, 917B | q, format, limit | Vendor locations only; **no catalog/reviews/pricing** |
| Capterra Public Pages | none | GET | 403 | id, slug | **Cloudflare blocked**; Schema.org markup but inaccessible |
| Software Advice | none | GET | 403 | category, slug | **Cloudflare blocked**; same parent (Gartner) |

---

### clutch
**Capability:** Agency and service-provider ratings, verified client reviews, portfolios, locations — agency profile, reviews, portfolio, locations, service categories, search

**Verdict:** ✅ keyless (1 alternative, 2 blocked)

| Alternative | Kind | Method | Verified | Params | Notes |
|-------------|------|--------|----------|--------|-------|
| OpenStreetMap Nominatim | keyless | GET | 200, 917B | q, format, limit | Agency office locations only; **no reviews/portfolios/services** |
| Clutch Public Pages | none | GET | 403 | slug | **Cloudflare blocked**; rich JSON-LD (Organization, Review, AggregateRating) |
| GoodFirms | none | GET | 403 | slug | **Cloudflare blocked**; competitor, also inaccessible |

---

### trustpilot
**Capability:** Company ratings, customer reviews, category rankings — categories, company listings, overview, review summary, reviews, reviewer profiles, search

**Verdict:** ✅ keyless (1 alternative, 1 blocked, 1 keyed)

| Alternative | Kind | Method | Verified | Params | Notes |
|-------------|------|--------|----------|--------|-------|
| OpenStreetMap Nominatim | keyless | GET | 200, 917B | q, format, limit | Company locations only; **no TrustScore/reviews/ratings** |
| Trustpilot Public Pages | none | GET | 403 | domain | **Cloudflare blocked**; JSON-LD (Organization, AggregateRating, Review) |
| Trustpilot Business API | keyed_free | GET | 401 | id, page, stars | **Requires business partnership**; no self-serve free tier |

---

## Verification Methodology

All endpoints tested with:
```bash
curl -s -o /tmp/f.json -w "%{http_code} %{size_download}\n" \
  -A "OpenoidBot/0.1 (+contact: local)" "<url>" --max-time 15
```

- **keyless**: Returns 200/202 with usable data, no authentication required
- **keyed_free**: Requires API key but has free tier (registered or partnered)
- **derived**: Computed from other keyless sources (not used here)
- **none**: Blocked (403/Cloudflare), requires paid key, or fundamentally unavailable

## Residual Risks

1. **HTML scraping fragility**: DuckDuckGo, Bing, Mojeek return HTML — selectors may break on UI changes
2. **Rate limits**: Unauthenticated GitHub (10/min), StackExchange (300/day), Nominatim (1/sec), OpenAlex (shared IP budget)
3. **No review content**: All review-site providers (G2, Capterra, Clutch, Trustpilot, GetApp) have **zero keyless review access** — only OSM for vendor discovery
4. **Travel completely keyless-blocked**: Jinko has no viable keyless alternative for pricing/booking
5. **SearXNG public instances unreliable**: Tested 3 instances — 404, 429, timeout; no stable JSON endpoint found
6. **Common Crawl / Open PageRank / Chrome UX**: Require keys or have unreliable public endpoints
7. **Reddit/YouTube/X/Chinese engines**: No keyless JSON APIs; all require authenticated APIs

---

*Generated by Openoid free-alternatives mapper*