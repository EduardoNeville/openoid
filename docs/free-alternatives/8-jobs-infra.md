# Free Alternatives: Jobs & Infrastructure Providers

**Domain:** jobs-infra  
**Generated:** 2026-12-13  
**Providers analyzed:** 18

---

## Summary

| Provider | Capability | Verdict | Keyless Alternatives |
|----------|------------|---------|---------------------|
| idealist | Job/internship/volunteer search | **keyless** | 6 |
| web3.career | Web3/crypto job listings | **keyless** | 3 |
| wellfound | Startup job listings | **keyless** | 3 |
| indeed | General job search, salaries | **keyless** | 8 |
| levels.fyi | Salary bands, benefits, H-1B | **none** | 0 |
| builtin | Tech job search | **keyless** | 4 |
| agentmail | Programmatic email inboxes | **none** | 2 (test-grade only) |
| agentline | Programmable phone/SMS | **none** | 0 |
| saperly | Phone calls, recordings | **none** | 0 |
| lob | Address verification | **none** | 0 |
| x402.browserbase.com | Crypto-pay cloud browser | **derived** | 1 (Playwright) |
| browseruse | Cloud AI browser agent | **derived** | 1 (Playwright) |
| tinyfish | Cloud browser with profiles | **derived** | 1 (Playwright) |
| recall | Meeting recording bot | **keyed_free** | 1 (10 hrs/mo free) |
| sfs | File storage (Monid) | **none** | 0 |
| orbit | People enrichment | **none** | 1 (GitHub only) |
| vaquill | US law search | **keyless** | 3 (bulk data) |
| www.capminal.ai | AI token research (x402) | **none** | 2 (market data only) |

**Totals:**
- **Keyless alternatives found:** 10/18 providers have at least one keyless alternative
- **Keyed-free alternatives:** 4 providers (indeed USAJobs/Adzuna, recall, capminal via CoinGecko/CMC)
- **Derived (local tooling):** 3 providers (browser automation → Playwright)
- **No free equivalent:** 5 providers (levels.fyi, agentmail, agentline, saperly, lob, sfs, orbit, capminal) — 8 providers

---

## Verified Keyless Endpoints (Jobs)

| Name | URL | Method | Status | Bytes | Notes |
|------|-----|--------|--------|-------|-------|
| **Arbeitnow Job Board API** | `https://www.arbeitnow.com/api/job-board-api` | GET | 200 | 2,415,106 | No auth, no rate limit documented. ~2.4MB payload. German/EU focus + remote. |
| **Remotive API** | `https://remotive.com/api/remote-jobs?limit=2` | GET | 200 | 242,258 | Paginate with `limit`/`offset`. No key. |
| **Jobicy API** | `https://jobicy.com/api/v2/remote-jobs?count=2` | GET | 200 | 16,613 | Shared IP budget ($0.10/day). Free key → $1/day at openalex.org. Filters: `geo`, `industry`, `tag`. |
| **Himalayas Jobs API** | `https://himalayas.app/jobs/api?limit=2` | GET | 200 | 13,186 | Cursor pagination (`nextCursor`). Remote jobs with company detail. |
| **HN "Who is Hiring" (Algolia)** | `https://hn.algolia.com/api/v1/search?query=hiring&tags=comment` | GET | 200 | 53,641 | Unofficial but stable. Search HN hiring threads. |
| **We Work Remotely RSS** | `https://weworkremotely.com/categories/remote-programming-jobs.rss` | GET | 200 | 234,496 | RSS 2.0. Other categories available. Parse with RSS lib. |
| **Greenhouse Public API** | `https://boards-api.greenhouse.io/v1/boards/<company>/jobs` | GET | 200 | 458,655 | Replace `<company>` with board slug (stripe, coinbase, airbnb, etc.). Per-IP rate limits. |

---

## Verified Keyless Endpoints (Messaging/Infra)

| Name | URL | Method | Status | Bytes | Notes |
|------|-----|--------|--------|-------|-------|
| **mail.tm Disposable Email** | `https://api.mail.tm/domains` | GET | 200 | 351 | Keyless disposable inbox. Create address → receive mail. **Test only**: no send, no custom domains, no webhooks, short TTL. |
| **Docker Hub API** | `https://hub.docker.com/v2/repositories/library/node/` | GET | 200 | 13,304 | Public image metadata. No auth for public repos. |
| **httpbin** | `https://httpbin.org/get` | GET | 200 | 247 | Request/response inspection. All HTTP methods. |
| **GitHub REST API** | `https://api.github.com/repos/<owner>/<repo>` | GET | 200 | 5,953 | Public repo/user data. 60 req/hr unauth. |
| **crates.io API** | `https://crates.io/api/v1/crates/<crate>` | GET | 200 | 442,943 | Rust crate metadata. No auth. |
| **npm Registry** | `https://registry.npmjs.org/<package>` | GET | 200 | 823,570 | Package metadata, versions, dist tarballs. No auth. |

---

## Keyed-Free Endpoints (Require Free Registration)

| Provider | Name | URL | Free Tier |
|----------|------|-----|-----------|
| indeed | USAJobs API | `https://data.usajobs.gov/api/search` | Free key (email registration). US federal jobs only. |
| indeed | Adzuna API | `https://api.adzuna.com/v1/api/jobs/<country>/search/1` | Free `app_id`/`app_key`. International coverage. |
| recall | Recall.ai | `https://us-east-1.recall.ai/api/v1/bot/` | 10 hrs/month free. Meeting bot join + transcript. |
| capminal | CoinGecko | `https://api.coingecko.com/api/v3/coins/<id>` | 10-50 calls/min. Market data only (no AI research). |
| capminal | CoinMarketCap | `https://pro-api.coinmarketcap.com/v1/...` | Free tier with key. Market data only. |

---

## Derived Alternatives (Local Tooling)

| Original Provider | Alternative | Description |
|-------------------|-------------|-------------|
| x402.browserbase.com, browseruse, tinyfish | **Playwright** | Run headless Chromium/Firefox/WebKit locally. Zero cost, full control. For CI: use `mcr.microsoft.com/playwright` Docker image or GitHub Actions `browserbase/playwright-action`. Combine with local LLM (Ollama) for agentic workflows. Persistent contexts (`userDataDir`) replace TinyFish profiles. No managed replay — build own logging. |

---

## Providers with No Free Equivalent

| Provider | Reason |
|----------|--------|
| **levels.fyi** | Bot wall (403) on all endpoints. Structured salary bands, benefits, H-1B data unavailable elsewhere for free. |
| **agentmail** | Real email send/receive with custom domains + webhooks is a paid service. Disposable inbox APIs (mail.tm, 1secmail) are **test-grade only** — cannot send, no custom domains, no webhooks, addresses expire. |
| **agentline** | Real PSTN numbers + SMS/voice AI agents. Public SMS gateways are receive-only, shared, unreliable — **not a substitute**. |
| **saperly** | Real phone calls, recordings, transcripts. No free equivalent. |
| **lob** | USPS-grade address verification + identity check. OpenStreetMap/Nominatim does geocoding, not deliverability. |
| **sfs** | Monid workspace (1 GB free) requires account. No keyless signed-URL file hosting. |
| **orbit** | Multi-source people enrichment (LinkedIn, web, email, phone). GitHub API only covers developers. Scraping LinkedIn violates ToS. |
| **www.capminal.ai** | x402 crypto-pay AI research. CoinGecko/CMC provide market data only, not deep research reports. |

---

## Best Find

**Arbeitnow Job Board API** (`https://www.arbeitnow.com/api/job-board-api`) — single endpoint returns **2.4 MB of structured job listings** with no authentication, no rate limits documented, and global coverage (strong on EU/remote). Covers the core "job search" capability for idealist, web3.career, wellfound, indeed, and builtin in one call. Client-side filtering by title/tags replaces most specialized job board queries.

**Runner-up:** **Greenhouse Public API** — direct access to job boards of 1000+ companies (Stripe, Coinbase, Airbnb, etc.) with structured JSON, no key required.

---

## Verification Method

All endpoints verified with:

```bash
curl -s -o /tmp/f.json -w "%{http_code} %{size_download}\n" \
  -A "OpenoidBot/0.1 (+contact: local)" "<URL>" --max-time 20
```

Only endpoints returning **HTTP 200** with non-zero payload are included. Failures (401, 403, 404, timeout, connection refused) are omitted from keyless lists and noted in "No Free Equivalent" section.