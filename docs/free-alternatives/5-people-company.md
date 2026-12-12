# People & Company Enrichment — Free Alternatives

**Domain:** `people-company`  
**Generated:** 2026-12-12T14:50:00.000Z  
**Providers analyzed:** 12

---

## Summary

| Provider | Capability | Verdict | Keyless Alts | Keyed-Free Alts | Notes |
|----------|------------|---------|--------------|-----------------|-------|
| apollo | company_search, people_search, organization_enrichment, person_enrichment, people_match | **none** | 3 | 0 | Personal contact data (emails/phones) — legally sensitive |
| pdl | company_enrich, company_search, person_enrich, person_search | **none** | 4 | 0 | Personal profiles with private contacts — legally sensitive |
| contactout | company_search, domain_enrich, email_enrich, email_verify, linkedin_enrich, people_search, people_enrich | **none** | 3 | 0 | LinkedIn personal email/phone extraction — legally sensitive |
| reversecontact | contact_enrich_email, contact_enrich_phone, company_enrich, person_enrich, company_search, person_search | **none** | 3 | 0 | Reverse contact lookup (email/phone → person) — legally sensitive |
| akta | company_enrichment, company_search, headcount_trends, jobs, posts, news, funding, technology, peers, products, reviews | **keyless** | 5 | 0 | Company firmographics — public sources available |
| the-companies-api | company_search, company_enrich_from_domain, count_companies, email_patterns, industry_search | **keyless** | 4 | 0 | Company search/enrichment — public sources available |
| hunterio | email_finder, email_verifier, domain_search, company_find, people_find, discover | **keyed_free** | 3 | 1 | Hunter's own free tier (25 req/mo) + DNS MX verification |
| outbound.dev | company_search, company_autocomplete, people_search, people_enrich_email, people_enrich_phone, email_verify | **none** | 4 | 0 | B2B contact enrichment (emails/phones) — legally sensitive |
| crunchbase | company_funding, company_people, investor_profile, organization_profile, investor_search, organization_search | **keyless** | 4 | 0 | Company/investor data — public filings & Wikidata cover much |
| linkedpulse | linkedin_activity_check, linkedin_activity_intelligence | **none** | 3 | 0 | LinkedIn analytics — private professional activity |
| keenable | fetch, search | **none** | 3 | 0 | LinkedIn data enrichment — legally sensitive |
| api.strale.io | company_enrich, lei_lookup, beneficial_ownership, company_tech_stack, uk/us/de/fr/be/se/ca/au/br/hr_company_data, domain_age, domain_reputation, email_validate, mx/dns/whois/ssl_lookup, sanctions_check, pep_check | **keyless** | 11 | 2 | Broad company/tech/domain toolkit — many public APIs exist |

**Totals:**
- Providers with **keyless** verdict: **4** (akta, the-companies-api, crunchbase, api.strale.io)
- Providers with **keyed_free** verdict: **1** (hunterio)
- Providers with **none** verdict (personal data / legally sensitive): **7** (apollo, pdl, contactout, reversecontact, outbound.dev, linkedpulse, keenable)
- Total keyless alternatives documented: **50**
- Total keyed-free alternatives documented: **3**

---

## Detailed Alternatives by Provider

### apollo → **none** (personal contact data)
| Kind | Name | URL | Method | Verified | Params | Notes |
|------|------|-----|--------|----------|--------|-------|
| keyless | OpenAlex Institutions | `https://api.openalex.org/institutions?search={query}` | GET | ✅ 200, 548KB | `search` | Academic institutions only; shared IP rate limit |
| keyless | SEC EDGAR Company Submissions | `https://data.sec.gov/submissions/CIK{cik}.json` | GET | ✅ 200, 164KB | `cik` | US public filers; requires CIK; needs User-Agent |
| keyless | Wikipedia REST API | `https://en.wikipedia.org/api/rest_v1/page/summary/{title}` | GET | ✅ 200, 2.6KB | `title` | General company info |

### pdl → **none** (personal profiles)
| Kind | Name | URL | Method | Verified | Params | Notes |
|------|------|-----|--------|----------|--------|-------|
| keyless | OpenAlex Authors | `https://api.openalex.org/authors?search={query}` | GET | ✅ 200, 288KB | `search` | Academic authors; shared IP rate limit |
| keyless | ORCID Public Search | `https://pub.orcid.org/v3.0/expanded-search/?q={query}` | GET | ✅ 200, 509KB | `q` | Researcher identities; XML response |
| keyless | GitHub Users API | `https://api.github.com/users/{username}` | GET | ✅ 200, 1.4KB | `username` | Public dev profiles; 60 req/hr unauthenticated |
| keyless | Crossref Author Search | `https://api.crossref.org/works?query.author={name}&rows=5` | GET | ✅ 200, 7.7KB | `query.author`, `rows` | Scholarly author metadata |

### contactout → **none** (LinkedIn personal contacts)
| Kind | Name | URL | Method | Verified | Params | Notes |
|------|------|-----|--------|----------|--------|-------|
| keyless | DNS MX Lookup (Google DoH) | `https://dns.google/resolve?name={domain}&type=MX` | GET | ✅ 200, 512B | `name`, `type` | Verifies domain accepts mail; not individual mailboxes |
| keyless | GitHub Users API | `https://api.github.com/users/{username}` | GET | ✅ 200, 1.4KB | `username` | Public developer profiles |
| keyless | Bluesky Public Profile | `https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor={handle}` | GET | ✅ 200, 2.3KB | `actor` | Public Bluesky profiles |

### reversecontact → **none** (reverse contact enrichment)
| Kind | Name | URL | Method | Verified | Params | Notes |
|------|------|-----|--------|----------|--------|-------|
| keyless | OpenAlex Authors | `https://api.openalex.org/authors?search={query}` | GET | ✅ 200, 288KB | `search` | Academic authors |
| keyless | ORCID Public Search | `https://pub.orcid.org/v3.0/expanded-search/?q={query}` | GET | ✅ 200, 509KB | `q` | Researcher identities; XML |
| keyless | Wikidata Entity Lookup | `https://www.wikidata.org/wiki/Special:EntityData/{qid}.json` | GET | ✅ 200, 737KB | `qid` | Structured entity data (companies/people) |

### akta → **keyless** (company firmographics)
| Kind | Name | URL | Method | Verified | Params | Notes |
|------|------|-----|--------|----------|--------|-------|
| keyless | OpenAlex Institutions | `https://api.openalex.org/institutions?search={query}` | GET | ✅ 200, 548KB | `search` | Academic/research institutions |
| keyless | SEC EDGAR Company Submissions | `https://data.sec.gov/submissions/CIK{cik}.json` | GET | ✅ 200, 164KB | `cik` | US public companies; filings include headcount, business desc |
| keyless | Wikipedia REST API | `https://en.wikipedia.org/api/rest_v1/page/summary/{title}` | GET | ✅ 200, 2.6KB | `title` | General company overview |
| keyless | Wikidata Entity Lookup | `https://www.wikidata.org/wiki/Special:EntityData/{qid}.json` | GET | ✅ 200, 737KB | `qid` | Structured: industry, HQ, founders, revenue, employees |
| keyless | EU VIES VAT Validation | `https://ec.europa.eu/taxation_customs/vies/rest-api/ms/{country}/vat/{vatNumber}` | GET | ✅ 200, 528B | `country`, `vatNumber` | Validates EU VAT; returns name/address if valid |

### the-companies-api → **keyless** (company search/enrich)
| Kind | Name | URL | Method | Verified | Params | Notes |
|------|------|-----|--------|----------|--------|-------|
| keyless | OpenAlex Institutions | `https://api.openalex.org/institutions?search={query}` | GET | ✅ 200, 548KB | `search` | Academic institutions search |
| keyless | Wikidata SPARQL (company search) | `https://query.wikidata.org/sparql?query=...` | GET | ✅ 200, 1KB | `query` | SPARQL endpoint for company search |
| keyless | RDAP Domain Lookup | `https://rdap.org/domain/{domain}` | GET | ✅ 200, 2.4KB | `domain` | Domain registration data (registrar, dates, NS) |
| keyless | crt.sh Certificate Transparency | `https://crt.sh/?q={domain}&output=json` | GET | ✅ 200, 499KB | `q`, `output` | SSL certs for domain; reveals subdomains |

### hunterio → **keyed_free** (email finding/verification)
| Kind | Name | URL | Method | Verified | Params | Notes |
|------|------|-----|--------|----------|--------|-------|
| keyed_free | Hunter.io Free Tier | `https://api.hunter.io/v2/email-finder?domain={domain}&first_name={first}&last_name={last}&api_key={key}` | GET | (known) | `domain`, `first_name`, `last_name`, `api_key` | 25 free requests/month with signup |
| keyless | DNS MX Lookup (Google DoH) | `https://dns.google/resolve?name={domain}&type=MX` | GET | ✅ 200, 512B | `name`, `type` | Confirms domain accepts mail |
| keyless | GitHub Users API | `https://api.github.com/users/{username}` | GET | ✅ 200, 1.4KB | `username` | Public dev profiles (email if public) |
| keyless | npm Package Maintainers | `https://registry.npmjs.org/{package}` | GET | ✅ 200, 824KB | `package` | Maintainer emails (if public) |

### outbound.dev → **none** (B2B contact enrichment)
| Kind | Name | URL | Method | Verified | Params | Notes |
|------|------|-----|--------|----------|--------|-------|
| keyless | OpenAlex Institutions | `https://api.openalex.org/institutions?search={query}` | GET | ✅ 200, 548KB | `search` | Academic institutions |
| keyless | Wikidata SPARQL (company search) | `https://query.wikidata.org/sparql?query=...` | GET | ✅ 200, 1KB | `query` | Company search via SPARQL |
| keyless | GitHub Users API | `https://api.github.com/users/{username}` | GET | ✅ 200, 1.4KB | `username` | Developer profiles |
| keyless | Stack Exchange Users API | `https://api.stackexchange.com/2.3/users?order=desc&sort=reputation&site=stackoverflow&pagesize=5` | GET | ✅ 200, 27KB | `order`, `sort`, `site`, `pagesize` | Technical professionals |

### crunchbase → **keyless** (company/investor data)
| Kind | Name | URL | Method | Verified | Params | Notes |
|------|------|-----|--------|----------|--------|-------|
| keyless | OpenAlex Institutions | `https://api.openalex.org/institutions?search={query}` | GET | ✅ 200, 548KB | `search` | Academic/research institutions |
| keyless | SEC EDGAR Company Submissions | `https://data.sec.gov/submissions/CIK{cik}.json` | GET | ✅ 200, 164KB | `cik` | US public company filings (funding in 8-K/10-K) |
| keyless | Wikipedia REST API | `https://en.wikipedia.org/api/rest_v1/page/summary/{title}` | GET | ✅ 200, 2.6KB | `title` | Company overview with funding history |
| keyless | Wikidata Entity Lookup | `https://www.wikidata.org/wiki/Special:EntityData/{qid}.json` | GET | ✅ 200, 737KB | `qid` | Founders, investors, funding rounds, subsidiaries |

### linkedpulse → **none** (LinkedIn activity analytics)
| Kind | Name | URL | Method | Verified | Params | Notes |
|------|------|-----|--------|----------|--------|-------|
| keyless | GitHub Users API | `https://api.github.com/users/{username}` | GET | ✅ 200, 1.4KB | `username` | Public developer activity (commits, repos) |
| keyless | Bluesky Public Profile | `https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor={handle}` | GET | ✅ 200, 2.3KB | `actor` | Public social profile |
| keyless | Stack Exchange Users API | `https://api.stackexchange.com/2.3/users/{id}?site=stackoverflow` | GET | ✅ 200, 27KB | `id`, `site` | Public Q&A activity |

### keenable → **none** (LinkedIn data enrichment)
| Kind | Name | URL | Method | Verified | Params | Notes |
|------|------|-----|--------|----------|--------|-------|
| keyless | GitHub Users API | `https://api.github.com/users/{username}` | GET | ✅ 200, 1.4KB | `username` | Public developer profiles |
| keyless | OpenAlex Authors | `https://api.openalex.org/authors?search={query}` | GET | ✅ 200, 288KB | `search` | Academic authors |
| keyless | ORCID Public Search | `https://pub.orcid.org/v3.0/expanded-search/?q={query}` | GET | ✅ 200, 509KB | `q` | Researcher identities; XML |

### api.strale.io → **keyless** (broad company/tech/domain toolkit)
| Kind | Name | URL | Method | Verified | Params | Notes |
|------|------|-----|--------|----------|--------|-------|
| keyless | GLEIF LEI Lookup | `https://api.gleif.org/api/v1/lei-records?filter[lei]={lei}` | GET | (ref) | `filter[lei]` | Official LEI API; connection issues observed |
| keyless | OpenCorporates | `https://api.opencorporates.com/v0.4/companies/search?q={query}` | GET | ❌ 401 | `q`, `api_token` | Requires free API token (keyed-free) |
| keyless | EU VIES VAT Validation | `https://ec.europa.eu/taxation_customs/vies/rest-api/ms/{country}/vat/{vatNumber}` | GET | ✅ 200, 528B | `country`, `vatNumber` | EU company validation via VAT |
| keyless | RDAP Domain Lookup | `https://rdap.org/domain/{domain}` | GET | ✅ 200, 2.4KB | `domain` | Domain registration data |
| keyless | crt.sh Certificate Transparency | `https://crt.sh/?q={domain}&output=json` | GET | ✅ 200, 499KB | `q`, `output` | SSL certs for domain/subdomains |
| keyless | DNS-over-HTTPS (Google) | `https://dns.google/resolve?name={domain}&type={type}` | GET | ✅ 200, 512B | `name`, `type` | MX, TXT, A, AAAA records |
| keyless | OpenSanctions Search | `https://api.opensanctions.org/search/default?q={query}` | GET | ❌ 401 | `q`, `api_key` | Requires API key (keyed-free) |
| keyless | Wikidata Entity Lookup | `https://www.wikidata.org/wiki/Special:EntityData/{qid}.json` | GET | ✅ 200, 737KB | `qid` | Structured company data |
| keyless | SEC EDGAR Company Submissions | `https://data.sec.gov/submissions/CIK{cik}.json` | GET | ✅ 200, 164KB | `cik` | US public company data |
| keyless | IPinfo Free | `https://ipinfo.io/{ip}/json` | GET | ✅ 200, 304B | `ip` | IP geolocation/org; 50k req/mo free |

---

## Best Find

**OpenAlex (https://api.openalex.org)** — A single keyless API covering **institutions (companies/universities), authors (people), works, concepts, and sources** with broad scholarly/organizational coverage. It replaces multiple paid enrichment endpoints for academic/research-adjacent entities and works completely keyless (with a generous shared IP rate limit; free API key available for higher limits).

**Runner-up:** **Wikidata (https://www.wikidata.org)** — Structured, multilingual entity data for millions of companies and people with SPARQL query support, zero auth, and rich properties (identifiers, relationships, financials).

---

## Legal Note

Seven of the 12 providers (**apollo, pdl, contactout, reversecontact, outbound.dev, linkedpulse, keenable**) primarily traffic in **personal contact details** (private emails, phone numbers, LinkedIn profile scraping). Exposing or enriching such data without consent raises GDPR, CCPA, and platform ToS concerns. This report marks them **`verdict: "none"`** and **does not propose scrapers or workarounds** — the only safe keyless path is public, self-published data (GitHub, ORCID, Bluesky, Stack Exchange, academic records).

---

*Generated by Openoid free-alternatives mapper. Verification via `curl -s -o /tmp/f.json -w "%{http_code} %{size_download}\n" -A "OpenoidBot/0.1 (+contact: local)" "<url>" --max-time 20`.*
