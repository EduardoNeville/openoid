# Free Alternatives: Commerce & Scraping Providers

**Domain:** commerce-scraping  
**Generated:** 2026-12-13  
**Providers analyzed:** 10

---

## Summary

| Provider | Capability Focus | Verdict | Keyless Alternatives | Keyed-Free | Derived | None |
|----------|------------------|---------|---------------------|------------|---------|------|
| everyinfra | 100+ platform public data (e-commerce, social, apps) | ✅ keyless | 6 | 0 | 0 | 0 |
| anyapi | Multi-source routing (social, e-commerce, jobs, real-estate) | ✅ keyless | 5 | 0 | 0 | 0 |
| mrscraper | Live scraping: Amazon, Walmart, travel, Google, TikTok, YouTube | ❌ none | 0 | 0 | 4 | 1 |
| crawl4ai | 40+ site tools (Amazon, Walmart, Reddit, LinkedIn, GitHub, HN) | ✅ keyless | 6 | 0 | 0 | 0 |
| firecrawl | Scrape/crawl/search/extract agents, anti-bot proxies | ✅ keyless | 3 | 1 | 0 | 0 |
| apify | Actor platform for scraping (Amazon, Maps, Instagram, etc.) | ❌ none | 0 | 0 | 4 | 1 |
| context.dev | Unified web context: scrape, crawl, search, extract, enrich | ✅ keyless | 6 | 0 | 0 | 0 |
| alibaba | AI media generation (not commerce/scraping) | ❌ none | 0 | 0 | 4 | 1 |
| tendata | Global customs trade data (10B+ shipments, importer/exporter) | ❌ none | 0 | 1 | 2 | 1 |
| datalegion | Person/company enrichment (contact, demographic, professional) | ❌ none | 0 | 1 | 4 | 1 |

**Totals:**
- **Providers with keyless alternatives: 5/10** (everyinfra, anyapi, crawl4ai, firecrawl, context.dev)
- **Providers with no credential-free equivalent: 5/10** (mrscraper, apify, alibaba, tendata, datalegion)
- **Keyed-free alternatives available: 3** (Firecrawl free tier, UN Comtrade, OpenCorporates)
- **Total verified keyless endpoints: 26**

---

## Best Finds

| Alternative | Covers | Why It Matters |
|-------------|--------|----------------|
| **r.jina.ai Reader** | firecrawl, crawl4ai, apify, context.dev, anyapi, mrscraper | Single closest free scraper: extracts clean Markdown from any URL. No key, rate-limited. Blocks abused domains. |
| **OpenAlex / Crossref** | anyapi, context.dev, datalegion | 250M+ scholarly works + 130M DOIs. Free, no key (OpenAlex shared IP budget). |
| **Open Food Facts** | everyinfra, alibaba | 3M+ open products (food/FMCG), barcode lookup, no auth. |
| **DummyJSON / Fake Store API** | everyinfra, mrscraper, crawl4ai, firecrawl, alibaba | Rich static test catalogs (100+ products) for prototyping e-commerce scrapers/UIs. |
| **Shopify Public Products JSON** | everyinfra, crawl4ai, firecrawl, context.dev | Instant catalog for any public Shopify store (`/products.json`). No auth. |
| **UPCitemdb (trial)** | everyinfra, mrscraper, alibaba | Structured product data by UPC/EAN (100 req/day trial). |
| **OpenAlex / Crossref** | anyapi, context.dev, datalegion | 250M+ scholarly works + 130M DOIs. Free, no key (OpenAlex shared IP budget). |
| **GitHub API / HN API / Reddit JSON** | crawl4ai, apify, context.dev | Structured public data for code, discussions, communities. No auth. |
| **Wayback Machine Availability** | firecrawl, context.dev | Historical snapshot check. No auth. |

---

## Detailed Provider Mapping

### everyinfra → ✅ keyless (6 alternatives)
- Open Food Facts — global open product DB
- OpenLibrary — 20M+ books
- UPCitemdb trial — barcode product lookup
- Fake Store API — static test catalog
- DummyJSON — richer static test catalog
- Shopify Public Products JSON — live store catalogs

### anyapi → ✅ keyless (5 alternatives)
- OpenAlex — scholarly works graph
- Crossref — DOI metadata
- Google Books API — book metadata (quota-limited)
- r.jina.ai Reader — ad-hoc page extraction
- GitHub API — repo/package metadata
- Wayback Machine — historical snapshots

### mrscraper → ❌ none (4 derived fallbacks)
**Reason:** Targets (Amazon, Walmart, Shein, Lazada, Booking, Expedia, Google, TikTok, YouTube) all employ strong anti-bot. No public keyless APIs exist for live structured data from these platforms. r.jina.ai hits checkpoint pages on Amazon/Walmart.
- r.jina.ai Reader (partial page extraction)
- UPCitemdb trial (barcode product data)
- Fake Store API (static test data)
- DummyJSON (static test data)

### crawl4ai → ✅ keyless (6 alternatives)
- r.jina.ai Reader — markdown extraction
- GitHub API — repo data
- Hacker News API — stories/comments
- Reddit JSON — subreddit listings
- Shopify Public Products JSON — store catalogs
- DummyJSON — test products

### firecrawl → ✅ keyless (3 alternatives + 1 keyed-free)
- r.jina.ai Reader — closest single-page scraper
- Firecrawl Free Tier (keyed) — 500 credits/mo, full feature set
- Wayback Machine — historical availability
- Shopify Public Products JSON — instant catalogs

### apify → ❌ none (4 derived fallbacks)
**Reason:** Apify is an actor runtime platform. Actors target anti-bot sites. No keyless equivalent for actor orchestration, scheduling, proxy rotation.
- r.jina.ai Reader (ad-hoc scraping)
- GitHub API (structured code data)
- Hacker News API (discussions)
- Reddit JSON (communities)

### context.dev → ✅ keyless (6 alternatives)
- r.jina.ai Reader — core scrape-to-markdown
- OpenAlex — research/knowledge graph
- Crossref — sourced publication metadata
- GitHub API — software company/product intel
- Shopify Public Products JSON — product catalog intel
- Wayback Machine — historical crawl

### alibaba → ❌ none (4 derived fallbacks)
**Reason:** Alibaba Cloud Model Studio does AI media generation, not commerce. Alibaba e-commerce (1688, Taobao, Tmall) has no public keyless APIs — all require app keys/OAuth and are behind anti-bot walls.
- UPCitemdb trial (global product DB)
- Open Food Facts (open products)
- Fake Store API (static test)
- DummyJSON (static test)

### tendata → ❌ none (1 keyed-free + 2 derived)
**Reason:** Proprietary customs shipment data (bill of lading level with importer/exporter names). No government publishes this for free.
- UN Comtrade API (keyed-free) — aggregated trade flows, 100 req/hr
- World Bank WITS — aggregated stats (SDMX/XML)
- OEC API — bilateral trade by HS code

### datalegion → ❌ none (1 keyed-free + 4 derived)
**Reason:** Proprietary person/company enrichment (contact, demographic, professional). No public equivalent.
- OpenCorporates API (keyed-free) — company registry, 30 req/min
- Crossref — author/org from publications
- OpenAlex — researcher profiles (academic only)
- GitHub API — developer profiles
- SEC EDGAR — US public company filings/executives

---

## Anti-Bot Reality Check

| Target | Direct HTML | r.jina.ai | Notes |
|--------|-------------|-----------|-------|
| Amazon product page | 301 → 403 | Returns checkpoint page | Requires residential proxy + browser |
| Walmart product page | 307 blocked | Timeout | Heavy anti-bot |
| Best Buy API | 403 (key required) | N/A | Public API deprecated |
| eBay Browse API | 403 | N/A | OAuth required |
| Google Shopping | 404 | N/A | No public endpoint |
| AliExpress | 302 redirect | N/A | Auth required |
| 1688.com | 200 homepage | N/A | Chinese, no public API |

**Conclusion:** Scraping major marketplaces (Amazon, Walmart, Alibaba/1688, eBay) at scale **requires paid proxy/browser infrastructure**. No keyless alternative exists for live pricing, stock, or reviews from these platforms. The verified keyless alternatives above cover:
- Open product databases (Open Food Facts, UPCitemdb)
- Test catalogs (DummyJSON, Fake Store)
- Public storefronts (Shopify `/products.json`)
- Scholarly/public knowledge (OpenAlex, Crossref, GitHub, HN, Reddit)
- Ad-hoc page reading (r.jina.ai)

---

## Files

- **Data:** `data/free-alternatives/4-commerce-scraping.json`
- **Docs:** `docs/free-alternatives/4-commerce-scraping.md`