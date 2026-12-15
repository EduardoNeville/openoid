# 20 Taxonomy from Live Catalog

Source: live API `http://127.0.0.1:8890/public/v1` fetched 2026-12-14: 4,501 endpoints, 74 categories, 152 providers. `data/catalog.json` is stale (4,445 endpoints, 64 categories, 113 providers; the 10 API categories absent from it are `debug`, `demographics`, `dev`, `infrastructure`, `jobs`, `reference`, `seo`, `social-media`, `weather`, `web`). All values below are from the API.

Definitions: **Floor** = min positive `price_micros` (µUSD; 1 USD = 1,000,000 µUSD), `—` = all rows $0. **Free** = API `free:true` (`price_micros=0` and `price_type='fixed'`; src/core.mjs:49), 40 rows total. **$0** = `price_micros=0`, 305 rows (213 `price_type=free`, 52 `quote`, 40 fixed zero). **CredReq** = rows whose provider reports `credential_required:true` (10 providers, 3,097 rows). **Conn** = rows whose provider reports `connector:true` (13 providers, 3,291 rows). **Conf** = rows whose provider reports `configured:true` (3 providers, 194 rows: defillama 130, api.kadec0.xyz 57, mobyrick 7). All 40 `free:true` rows and all 213 `price_type=free` rows come from providers with `credential_required:false`.

## 1-2. All 74 subjects, sorted by endpoint count

| Subject (id) | Group | EPs | Prov | Floor µUSD | Free | $0 | CredReq | Conf | Top providers (n) | Dominant tags (n) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| Scrapers (`scrapers`) | Web Scraping & Browser | 1023 | 9 | 90 | 0 | 4 | 997 | 0 | tikhub 378, everyinfra 349, anyapi 99 | social-media 903, tiktok 256, youtube 117, search 91 |
| Douyin (`douyin`) | Social Platforms | 364 | 3 | 556 | 0 | 0 | 364 | 0 | tikhub 298, everyinfra 61, anyapi 5 | scrapers 364, social-media 364 |
| Company Search & Enrichment (`company-enrichment`) | Company, People & Jobs | 313 | 24 | 500 | 1 | 11 | 218 | 0 | api.strale.io 188, akta 23, datalegion 9 | lead-generation 312, strale 188, news 32, funding-data 20 |
| Crypto (`crypto`) | Finance & Crypto | 285 | 11 | 990 | 5 | 5 | 105 | 130 | defillama 130, surf 96, blockrun.ai 36 | defi 91, onchain-data 66, blockrun 36, token-prices 28 |
| E-commerce (`ecommerce`) | Commerce & Marketplaces | 279 | 10 | 36 | 0 | 1 | 251 | 0 | dataforseo 168, everyinfra 27, anyapi 15 | social-media 213, travel 181, web 181, search 169 |
| Data (`data`) | Data & Developer Tools | 274 | 30 | 90 | 0 | 8 | 139 | 0 | everyinfra 52, litescrape 27, anyapi 25 | scrapers 146, jobs 81, social-media 78, lead-generation 59 |
| Lead Gen (`lead-generation`) | Company, People & Jobs | 215 | 25 | 50 | 0 | 33 | 98 | 0 | anyapi 50, sft 18, contactout 18 | scrapers 99, people-enrichment 95, linkedin 76, social-media 57 |
| Instagram (`instagram`) | Social Platforms | 168 | 9 | 100 | 0 | 6 | 161 | 0 | tikhub 55, anyapi 38, everyinfra 38 | social-media 168, scrapers 164, web 7, lead-generation 4 |
| Gen AI (`ai`) | Media & Gen-AI | 159 | 21 | 1000 | 2 | 28 | 0 | 0 | topaz 23, kling 20, lmarena 13 | video-generation 44, image-generation 30, speech 25, model-benchmarks 22 |
| Reddit (`reddit`) | Social Platforms | 77 | 7 | 280 | 0 | 0 | 73 | 0 | everyinfra 25, tikhub 24, anyapi 12 | scrapers 77, social-media 77, web 4 |
| Search & SEO (`search`) | Search, Ads & Research | 75 | 8 | 200 | 0 | 7 | 0 | 0 | ahrefs 35, context.dev 15, firecrawl 13 | web 39, seo 35, web-extraction 32, context-dev 15 |
| Facebook (`facebook`) | Social Platforms | 74 | 7 | 390 | 0 | 1 | 72 | 0 | anyapi 26, everyinfra 17, scrapecreators 15 | scrapers 74, social-media 74, web 2 |
| Bilibili (`bilibili`) | Social Platforms | 71 | 2 | 556 | 0 | 0 | 71 | 0 | tikhub 52, everyinfra 19 | scrapers 71, social-media 71 |
| Stocks & Funds (`equities`) | Finance & Crypto | 63 | 8 | 480 | 0 | 0 | 16 | 0 | nasdaq 20, marketbeat 14, everyinfra 10 | finance 63, scrapers 16, social-media 10 |
| App Stores (`app-stores`) | Search, Ads & Research | 62 | 7 | 120 | 0 | 1 | 59 | 0 | dataforseo 23, everyinfra 16, litescrape 7 | search 62, scrapers 39, social-media 39, web 26 |
| uncategorized (`uncategorized`) | Data & Developer Tools | 58 | 2 | 5000 | 0 | 0 | 0 | 57 | api.kadec0.xyz 57, www.capminal.ai 1 | — |
| 3D Generation (`3d-generation`) | Media & Gen-AI | 57 | 2 | 1000 | 0 | 4 | 0 | 0 | meshy 36, tripo 21 | ai 57 |
| Hotels (`hotels`) | Travel, Maps & Cars | 55 | 7 | 600 | 0 | 7 | 33 | 0 | everyinfra 18, mrscraper 14, jinko 8 | travel 55, scrapers 47, social-media 18, web 14 |
| Maps & Places (`maps`) | Travel, Maps & Cars | 51 | 6 | 20 | 0 | 0 | 49 | 0 | litescrape 16, everyinfra 13, serpapi 10 | scrapers 51, search 51, social-media 13, web 2 |
| Kuaishou (`kuaishou`) | Social Platforms | 50 | 2 | 556 | 0 | 0 | 50 | 0 | tikhub 38, everyinfra 12 | scrapers 50, social-media 50 |
| Amazon (`amazon`) | Commerce & Marketplaces | 46 | 9 | 100 | 0 | 0 | 43 | 0 | everyinfra 15, dataforseo 10, anyapi 6 | ecommerce 46, scrapers 36, social-media 26, search 16 |
| Pinterest (`pinterest`) | Social Platforms | 43 | 4 | 790 | 0 | 0 | 43 | 0 | everyinfra 35, scrapecreators 5, anyapi 2 | scrapers 43, social-media 43 |
| Automotive (`automotive`) | Travel, Maps & Cars | 41 | 5 | 10000 | 0 | 0 | 0 | 0 | aaa-gas-prices 13, carfax 11, bid.cars 10 | data 41, bid-cars 10, cars-com 4 |
| News (`news`) | Media & Gen-AI | 40 | 12 | 120 | 2 | 3 | 27 | 0 | everyinfra 9, tikhub 7, serpapi 7 | news-search 36, scrapers 28, social-media 16, toutiao 13 |
| Browser Automation (`browser-automation`) | Web Scraping & Browser | 36 | 4 | 10000 | 0 | 22 | 0 | 0 | x402.browserbase.com 12, browseruse 10, tinyfish 8 | compute 36, web 36, search 14, browserbase 12 |
| Company Reviews (`company-reviews`) | Company, People & Jobs | 36 | 8 | 600 | 0 | 0 | 21 | 0 | serpapi 10, everyinfra 7, trustpilot 7 | lead-generation 36, scrapers 19, social-media 10, search 6 |
| Agentic Messaging (`agentic-messaging`) | Agent & Communication | 36 | 1 | — | 0 | 36 | 0 | 0 | photon 36 | phone 36 |
| Agentic Email (`agentic-email`) | Agent & Communication | 35 | 1 | 1000 | 0 | 29 | 0 | 0 | agentmail 35 | email 35 |
| Image Search (`image-search`) | Search, Ads & Research | 32 | 6 | 90 | 0 | 3 | 31 | 0 | everyinfra 11, serpapi 9, anyapi 4 | search 32, scrapers 31, social-media 11, web-search 1 |
| AI Search (`ai-search`) | Search, Ads & Research | 30 | 9 | 350 | 0 | 0 | 20 | 0 | serpapi 8, anyapi 4, dataforseo 4 | search 30, scrapers 20, web 9, ecommerce 7 |
| Flights (`flights`) | Travel, Maps & Cars | 29 | 4 | 1000 | 0 | 12 | 5 | 0 | jinko 22, serpapi 4, mrscraper 2 | travel 29, scrapers 7, web 2, hotels 1 |
| Compute (`compute`) | Data & Developer Tools | 29 | 4 | 100 | 1 | 28 | 0 | 0 | smolmachine 12, videonest 9, sfs 6 | virtual-machines 12, video-hosting 9, deterministic 2, free 1 |
| Finance (`finance`) | Finance & Crypto | 26 | 6 | 1000 | 4 | 4 | 0 | 7 | secform4 11, mobyrick 7, finviz 5 | insider-trading 16, sec 7, free 4, no-markup 3 |
| Agentic Phone (`agentic-phone`) | Agent & Communication | 25 | 2 | 1000 | 0 | 17 | 0 | 0 | agentline 13, saperly 12 | phone 25 |
| Ads (`ads`) | Search, Ads & Research | 24 | 6 | 400 | 0 | 0 | 22 | 0 | scrapecreators 12, anyapi 4, everyinfra 4 | search 24, scrapers 23, social-media 16, facebook 8 |
| Funding & Investors (`funding-data`) | Company, People & Jobs | 20 | 2 | 1000 | 0 | 0 | 0 | 0 | fundable 12, fundmomentum 8 | lead-generation 20, people-enrichment 4 |
| PiPiXia (`pipixia`) | Social Platforms | 17 | 1 | 1000 | 0 | 0 | 17 | 0 | tikhub 17 | scrapers 17, social-media 17 |
| eBay (`ebay`) | Commerce & Marketplaces | 17 | 4 | 1000 | 0 | 0 | 17 | 0 | anyapi 6, everyinfra 5, litescrape 3 | ecommerce 17, scrapers 17, social-media 5 |
| Lemon8 (`lemon8`) | Social Platforms | 16 | 1 | 1000 | 0 | 0 | 16 | 0 | tikhub 16 | scrapers 16, social-media 16 |
| Bluesky (`bluesky`) | Social Platforms | 13 | 4 | 1000 | 0 | 0 | 13 | 0 | everyinfra 5, litescrape 3, scrapecreators 3 | scrapers 13, social-media 13 |
| Compensation (`compensation`) | Company, People & Jobs | 11 | 3 | 1000 | 0 | 0 | 3 | 0 | levels.fyi 8, everyinfra 2, litescrape 1 | lead-generation 11, levels-fyi 8, scrapers 3, data 2 |
| AliExpress (`aliexpress`) | Commerce & Marketplaces | 11 | 3 | 850 | 0 | 0 | 11 | 0 | everyinfra 6, anyapi 3, litescrape 2 | ecommerce 11, scrapers 11, social-media 6 |
| social media (`social-media`) | Social Platforms | 8 | 7 | — | 8 | 8 | 0 | 0 | youtube 2, dailymotion 1, lemmy 1 | free 8, no-markup 8, fediverse 3, video 3 |
| Car Rentals (`car-rentals`) | Travel, Maps & Cars | 8 | 1 | — | 0 | 8 | 0 | 0 | jinko 8 | travel 8, flights 4, hotels 4 |
| Web (`web`) | Web Scraping & Browser | 7 | 4 | 1000 | 2 | 2 | 0 | 0 | webgraph 4, jina 1, openverse 1 | no-markup 7, scraping 3, free 2, research 2 |
| Cosmos (`cosmos`) | Social Platforms | 7 | 1 | 1880 | 0 | 0 | 7 | 0 | scrapecreators 7 | scrapers 7, social-media 7 |
| Hacker News (`hackernews`) | Social Platforms | 7 | 2 | 1000 | 0 | 0 | 7 | 0 | anyapi 4, litescrape 3 | scrapers 7, social-media 7 |
| Address Verification (`address-verification`) | Company, People & Jobs | 6 | 1 | 1000 | 0 | 0 | 0 | 0 | lob 6 | data 6, email 6 |
| Geocoding (`geo`) | Travel, Maps & Cars | 6 | 5 | 1000 | 2 | 2 | 2 | 0 | serpapi 2, nominatim 1, openmeteo 1 | search 4, free 2, no-markup 2, geocoding 2 |
| Link in Bio (`link-in-bio`) | Social Platforms | 5 | 1 | 1880 | 0 | 0 | 5 | 0 | scrapecreators 5 | scrapers 5, social-media 5 |
| Rumble (`rumble`) | Social Platforms | 5 | 1 | 1880 | 0 | 0 | 5 | 0 | scrapecreators 5 | scrapers 5, social-media 5 |
| 1688 (`1688`) | Commerce & Marketplaces | 5 | 2 | 1000 | 0 | 0 | 4 | 0 | everyinfra 4, mrscraper 1 | ecommerce 5, scrapers 5, social-media 4, travel 1 |
| Academic Search (`academic-search`) | Search, Ads & Research | 5 | 4 | 1000 | 0 | 1 | 4 | 0 | serpapi 2, apify 1, litescrape 1 | search 5, scrapers 4, bilibili 1, data 1 |
| Reference (`reference`) | Search, Ads & Research | 5 | 5 | — | 5 | 5 | 0 | 0 | crossref 1, dictionaryapi 1, openalex 1 | free 5, no-markup 5, research 1, dictionary 1 |
| Apple Music (`apple-music`) | Social Platforms | 4 | 1 | 1880 | 0 | 0 | 4 | 0 | scrapecreators 4 | data 4, scrapers 4, social-media 4 |
| Patents (`patents`) | Search, Ads & Research | 4 | 3 | 850 | 0 | 0 | 4 | 0 | serpapi 2, anyapi 1, litescrape 1 | scrapers 4, search 4 |
| Kwai (`kwai`) | Social Platforms | 3 | 1 | 1880 | 0 | 0 | 3 | 0 | scrapecreators 3 | scrapers 3, social-media 3 |
| Company News (`company-news`) | Company, People & Jobs | 3 | 3 | 500 | 0 | 0 | 1 | 0 | akta 1, context.dev 1, surf 1 | news 3, lead-generation 1, context-dev 1, search 1 |
| Agents (`agents`) | Media & Gen-AI | 3 | 3 | 1000 | 0 | 0 | 0 | 0 | exa 1, ploid 1, fuseai 1 | ai 3, lead-generation 2, search 1 |
| Search & discovery (`seo`) | Search, Ads & Research | 3 | 2 | 500 | 1 | 1 | 0 | 0 | sitedata 2, tranco 1 | no-markup 3, seo 3, free 1, agents 1 |
| Kick (`kick`) | Social Platforms | 2 | 1 | 1880 | 0 | 0 | 2 | 0 | scrapecreators 2 | scrapers 2, social-media 2 |
| Nextdoor (`nextdoor`) | Social Platforms | 2 | 1 | 1389 | 0 | 0 | 2 | 0 | everyinfra 2 | scrapers 2, social-media 2 |
| Demographics (`demographics`) | Company, People & Jobs | 2 | 2 | — | 2 | 2 | 0 | 0 | genderize 1, nationalize 1 | free 2, no-markup 2, names 2 |
| Academic Papers (`academic-papers`) | Search, Ads & Research | 2 | 2 | 130 | 0 | 0 | 1 | 0 | crawl4ai 1, anyapi 1 | scrapers 2, search 2, web 1 |
| Phone & Messaging (`phone`) | Agent & Communication | 2 | 1 | 20000 | 0 | 1 | 0 | 0 | saperly 2 | sms 2 |
| Developer (`dev`) | Data & Developer Tools | 2 | 2 | — | 2 | 2 | 0 | 0 | devto 1, github 1 | free 2, no-markup 2, articles 1, github 1 |
| Infrastructure (`infrastructure`) | Data & Developer Tools | 2 | 1 | 500 | 0 | 0 | 0 | 0 | netintel 2 | no-markup 2, ops 2, security 1 |
| jobs (`jobs`) | Company, People & Jobs | 1 | 1 | — | 1 | 1 | 0 | 0 | arbeitnow 1 | free 1, no-markup 1, jobs 1 |
| Alibaba.com (`alibaba-com`) | Commerce & Marketplaces | 1 | 1 | 840 | 0 | 0 | 1 | 0 | anyapi 1 | ecommerce 1, scrapers 1 |
| AutoZone (`autozone`) | Commerce & Marketplaces | 1 | 1 | 1000 | 0 | 0 | 0 | 0 | mrscraper 1 | ecommerce 1, scrapers 1, travel 1, web 1 |
| CVS (`cvs`) | Commerce & Marketplaces | 1 | 1 | 1000 | 0 | 0 | 0 | 0 | mrscraper 1 | ecommerce 1, scrapers 1, travel 1, web 1 |
| Weather (`weather`) | Travel, Maps & Cars | 1 | 1 | — | 1 | 1 | 0 | 0 | openmeteo 1 | free 1, no-markup 1, weather 1 |
| Email & Communication (`email`) | Agent & Communication | 1 | 1 | 500000 | 0 | 0 | 0 | 0 | recall 1 | meetings 1 |
| Debug (`debug`) | Data & Developer Tools | 1 | 1 | — | 1 | 1 | 0 | 0 | httpbin 1 | free 1, no-markup 1, debug 1 |

## 3-4. Proposed two-level taxonomy (10 groups) and counts

| Group | Subj | EPs | % of 4,501 | Prov | Floor µUSD | Free | $0 | CredReq | Conn | Conf | Data signal |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Web Scraping & Browser | 3 | 1066 | 23.7% | 17 | 90 | 2 | 28 | 997 | 997 | 0 | scrapers 1,023 = 22.7% alone; browser-automation 36 tagged compute 36/web 36; web 7 tagged no-markup 7/scraping 3 |
| Social Platforms | 19 | 936 | 20.8% | 16 | 100 | 8 | 15 | 915 | 915 | 0 | all 19 subjects carry social-media or platform tags; douyin 364/364, instagram 168/168, reddit 77/77, facebook 74/74 tagged scrapers+social-media; 915/936 credReq |
| Company, People & Jobs | 9 | 607 | 13.5% | 44 | 50 | 4 | 47 | 341 | 341 | 0 | company-enrichment 313 tagged lead-generation 312; company-reviews 36/36, funding-data 20/20, compensation 11/11 tagged lead-generation; 341/607 credReq |
| Commerce & Marketplaces | 8 | 361 | 8% | 11 | 36 | 0 | 1 | 327 | 327 | 0 | ecommerce 279; amazon 46/46 tagged ecommerce; ebay 17/17, aliexpress 11/11, 1688 5/5 tagged ecommerce; 327/361 credReq; 0 free |
| Travel, Maps & Cars | 7 | 191 | 4.2% | 17 | 20 | 3 | 30 | 89 | 89 | 0 | hotels 55/55, flights 29/29, car-rentals 8/8 tagged travel; maps 51/51 tagged scrapers+search; automotive 41/41 tagged data; geo 6 + weather 1 |
| Finance & Crypto | 3 | 374 | 8.3% | 24 | 480 | 9 | 9 | 121 | 258 | 137 | crypto 285 (defi 91, onchain-data 66); equities 63/63 tagged finance; finance 26; 137/374 configured (DefiLlama 130 + MobyRick 7); 9 free |
| Media & Gen-AI | 4 | 259 | 5.8% | 36 | 120 | 4 | 35 | 27 | 27 | 0 | ai 159 (video-generation 44, image-generation 30, speech 25); 3d-generation 57/57 tagged ai; news 40 (news-search 36); agents 3 |
| Search, Ads & Research | 10 | 242 | 5.4% | 27 | 90 | 6 | 18 | 141 | 141 | 0 | search 75; ai-search 30/30, image-search 32/32, app-stores 62/62, ads 24/24 tagged search; academic-search 5, academic-papers 2, reference 5 (all 5 free), patents 4, seo 3 |
| Agent & Communication | 5 | 99 | 2.2% | 5 | 1000 | 0 | 83 | 0 | 0 | 0 | agentic-messaging 36/36 tagged phone; agentic-email 35/35 tagged email; agentic-phone 25/25 tagged phone; 83/99 are price_type=free but free:true=0 |
| Data & Developer Tools | 6 | 366 | 8.1% | 40 | 90 | 4 | 39 | 139 | 196 | 57 | data 274 (scrapers 146, jobs 81, social-media 78); uncategorized 58 (0 tags); compute 29 (virtual-machines 12, video-hosting 9); dev 2, infrastructure 2, debug 1 |

Constraint check: 10 groups; every one of the 74 subjects appears once (74 assigned, 74 unique, 0 missing/extra); endpoints sum 4,501; smallest Agent & Communication 99 (2.2%, floor 90.02), largest Web Scraping & Browser 1,066 (23.7%, ceiling 1,125.25); middle 8 groups range 191–936 (4.2%–20.8%).

## 5. Subjects that do not fit cleanly

- **`scrapers` dominates its group and the catalog:** 1,023 endpoints = 22.7%; 997/1,023 credReq; only 9 providers; top 3 = 826 (80.7%; tikhub 378, everyinfra 349, anyapi 99); 0 free. Its group at 1,066 has 59 endpoints of headroom to the 25% cap.
- **`uncategorized` carries no signal:** 58 endpoints, 2 providers (api.kadec0.xyz 57, www.capminal.ai 1), 0 tags; rows include Time, Usgs Quakes, Weather, Base64 Encode Url, Author Search. Forced into Data & Developer Tools.
- **`data` is a residual bucket:** 274 endpoints, 30 providers; top tags scrapers 146, jobs 81, social-media 78, lead-generation 59, real-estate 46 (no real-estate category exists in the 74). Forced into Data & Developer Tools.
- **`ecommerce` is polluted by misfiled SEO rows:** 279 endpoints; dataforseo provides 168 (60.2%) including Backlink Anchors, Backlink List, Bulk Backlink Counts; top tags social-media 213, travel 181, web 181, search 169, finance 168 are provider cross-tags; 0 free.
- **`geo` is mislabeled:** 6 endpoints, only 2 geocoding (nominatim 1, openmeteo 1); the other 4 are serpapi Resolve Search Location, serpapi Get Route Directions, cloro Search Google, ahrefs AI Answer Citations (tags: search 4, geocoding 2). `weather` is 1 endpoint (openmeteo). Both sit in Travel, Maps & Cars where weather/geo are not top-of-mind.
- **`app-stores` and `ads` are Search-tagged, not Commerce/Social:** app-stores 62/62 tagged search (dataforseo 23, everyinfra 16, litescrape 7); ads 24/24 search, 23/24 scrapers, 16/24 social-media. Both placed in Search, Ads & Research. `company-reviews` 36/36 tagged lead-generation, placed in Company, People & Jobs.
- **Long tail:** 18 of 74 subjects have ≤3 endpoints (33 endpoints, 0.7%): debug 1, email 1, jobs 1, weather 1, alibaba-com 1, autozone 1, cvs 1, dev 2, demographics 2, infrastructure 2, phone 2, academic-papers 2, nextdoor 2, kick 2, agents 3, company-news 3, kwai 3, seo 3; 25 subjects have ≤5 endpoints (66 endpoints, 1.5%). They cannot form groups of their own; phone 2, email 1, jobs 1, weather 1, debug 1 are absorbed into larger groups.
- **Free-state gap:** API `free:true` = 40; `$0` = 305; `price_type=free` = 213 but all `free:false`; 24 of 305 $0 rows are from credential_required providers; 281 of 305 $0 rows are outside credential_required; only 1 $0 row is from a configured provider. A UI filtering on `free` shows 40 endpoints; filtering on `$0` shows 305.

## Machine-readable proposal

```json
{
  "total_endpoints": 4501,
  "total_subjects": 74,
  "groups": [
    {"id": "web-scraping", "name": "Web Scraping & Browser", "endpoints": 1066, "providers": 17, "price_floor_micros": 90, "free_flag": 2, "subjects": ["scrapers", "browser-automation", "web"]},
    {"id": "social", "name": "Social Platforms", "endpoints": 936, "providers": 16, "price_floor_micros": 100, "free_flag": 8, "subjects": ["douyin", "instagram", "reddit", "facebook", "bilibili", "kuaishou", "pinterest", "pipixia", "lemon8", "bluesky", "social-media", "cosmos", "hackernews", "link-in-bio", "rumble", "apple-music", "kwai", "kick", "nextdoor"]},
    {"id": "company-people", "name": "Company, People & Jobs", "endpoints": 607, "providers": 44, "price_floor_micros": 50, "free_flag": 4, "subjects": ["company-enrichment", "lead-generation", "company-reviews", "funding-data", "compensation", "address-verification", "company-news", "demographics", "jobs"]},
    {"id": "commerce", "name": "Commerce & Marketplaces", "endpoints": 361, "providers": 11, "price_floor_micros": 36, "free_flag": 0, "subjects": ["ecommerce", "amazon", "ebay", "aliexpress", "1688", "alibaba-com", "autozone", "cvs"]},
    {"id": "travel-maps-auto", "name": "Travel, Maps & Cars", "endpoints": 191, "providers": 17, "price_floor_micros": 20, "free_flag": 3, "subjects": ["hotels", "maps", "flights", "car-rentals", "geo", "weather", "automotive"]},
    {"id": "finance-crypto", "name": "Finance & Crypto", "endpoints": 374, "providers": 24, "price_floor_micros": 480, "free_flag": 9, "subjects": ["crypto", "equities", "finance"]},
    {"id": "media-ai", "name": "Media & Gen-AI", "endpoints": 259, "providers": 36, "price_floor_micros": 120, "free_flag": 4, "subjects": ["ai", "3d-generation", "news", "agents"]},
    {"id": "search-ads-research", "name": "Search, Ads & Research", "endpoints": 242, "providers": 27, "price_floor_micros": 90, "free_flag": 6, "subjects": ["search", "ai-search", "image-search", "app-stores", "academic-search", "academic-papers", "reference", "patents", "seo", "ads"]},
    {"id": "agent-comms", "name": "Agent & Communication", "endpoints": 99, "providers": 5, "price_floor_micros": 1000, "free_flag": 0, "subjects": ["agentic-messaging", "agentic-email", "agentic-phone", "phone", "email"]},
    {"id": "data-dev", "name": "Data & Developer Tools", "endpoints": 366, "providers": 40, "price_floor_micros": 90, "free_flag": 4, "subjects": ["data", "uncategorized", "compute", "dev", "infrastructure", "debug"]}
  ]
}
```
