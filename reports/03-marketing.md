# 03 — Marketing & growth surface (monid.ai)

Read-only capture, 2026-12-08. Build id `c5d77f59-b26a-4c96-bb96-de6f2f406bbd` (`/tmp/rea-monid/buildmeta.json`, 855 prerendered routes).
Evidence: `evidence/s03-pages/*.html` (79 pages), `evidence/s03-extract.json` (per-page meta/heading/link extract), `evidence/s03-payloads/*.json`, `evidence/s03-js/*.js` (47 chunks), `evidence/s03-compare.html`, `evidence/s03-free-tools.html`, `evidence/s03-rankings.html`.
Every page below was fetched with `curl https://monid.ai<route>` (S3+CloudFront static HTML). No browser session was needed; the shared CDP target on :9222 was only used to confirm reachability.

Central finding: **this is a static, fully-baked marketing site with a thin live-data layer bolted on.** Every `_payload.json` sampled (18: home, rankings, affiliates, hypit, grok-bot, the 5 campaign pages, `/go/*`, `/lp/*`, `/compare/*`, `/free-tools/*`) is empty Nuxt data (`[{"data":1,…},["ShallowReactive",2],{},<ts>]`); only `/invite/form` and `/legal/*` carry real payloads. Every word, price and table row is compiled into the HTML/page chunk at build time. Exactly three things are fetched at runtime: registry stats, rankings boards, and free-tool runs.

---

## 1. Route inventory (build vs sitemap vs indexability)

| Family | Build (`buildmeta.prerendered`) | In `/sitemap.xml` | Indexable | Notes |
|---|---|---|---|---|
| `/` | 1 | yes | yes | |
| `/rankings` | 1 | yes | yes | 504 KB HTML, snapshot in `__NUXT_DATA__` |
| `/affiliates` | 1 | yes | yes | |
| `/hypit` `/grok-bot` `/openrouter-for-agent-tools` `/amazon-research` `/finding-sales-leads` | 5 | 5 | yes | one-off campaign pages |
| `/lp/*` | **24** | **17** | 17 | 7 are `noindex` (see §3) |
| `/compare/*` | **29** (index + 28) | 29 | yes | |
| `/free-tools/*` | **15** (index + 14) | 15 | yes | |
| `/go/*` | 2 (`connect`, `recruiter-email`) | 0 | `noindex, nofollow` | robo pages |
| `/invite/*` | 1 (`form`) | 0 | `noindex, nofollow` | |
| `/legal/*` | 2 (`privacy`, `terms`) | 2 | yes | |

`GET https://monid.ai/lp` → **404** (no index page for the LP cluster; `/lp/…` pages are only reachable through cross-links: 45 `/lp/` hrefs (incl. `_payload` prefetches) in the 83-page capture, 0 from the homepage).
`GET https://monid.ai/rankings/` → 200 with `<link rel="canonical" href="https://monid.ai/rankings">` (trailing-slash duplicates served, canonicalised — same for `/affiliates/`, `/compare/…/`, `/lp/…/`).

---

## 2. Homepage anatomy (`GET /`)

Rendered by `pages/index.vue` (`evidence/s03-js/0p_vuQNK.js`, `__name:"index"`, `__scopeId data-v-ca0f3137`). Child order in the render fn is exactly the DOM order:

| # | Section (root class) | Component (file / scope) | Heading / copy | Intent | CTA → destination |
|---|---|---|---|---|---|
| 0 | `header.hdr` | `D9j7EPgJ.js` | nav Home/Tools/Rankings/Blog/Docs + GitHub/X/Discord icons | global nav | `Get started →` → `https://app.monid.ai/?onboarding=1` |
| 1 | `section.hero` | `LandingHeroSection` + `LandingHeroAstrids` (`data-v-14122988`, `data-v-b4b1a93f`) | eyebrow `Live · 4,300+ tools`, H1 “Connect your agent **to every tool** it needs.” | one-line pitch + install | none (no signup button — see §6) |
| 2 | `section.connect` | `LandingConnectionVisual` (`data-v-40a14440`) | 24 vendor tiles + central Monid node (`cv-wall` = ToolWall) | “it already works with the brands you know” | `See all 4,300+ tools` → `/tools` |
| 3 | `section.hiw-band` | `LandingHowItWorks` (`data-v-9ff8da83`) | “Tell your agent what to do. It picks the tools itself.” + 3 nodes `monid.discover()` / `monid.run()` / `$0.0013` | mechanism | none |
| 4 | `section.killed` | `LandingKilledSubs` (`data-v-2e6f7a93`) + `LandingStatsStrip` (`data-v-2f839e6e`) | “We killed the subscriptions.” + 3 stats (`4300+` tools across `111+` providers / on-demand / `1 balance`) | pricing wedge | none |
| 5 | `section` | `LandingTerminalSection` (`data-v-cff69b85`) | fake terminal `~/agents/research-bot`, balance `$3.00` | show the loop | none |
| 6 | `section.routes-band` | `LandingRoutes` (`data-v-25647a68`) | “Three ways to connect.” Skill / MCP / CLI | integration choice | 3 cards → `/docs/guide/quickstart-{skill,mcp,cli}` |
| 7 | `section.cta` | `LandingFinalCta` (`data-v-163fc1cf`) | “Let your agent find the tools for you.” + “Start with $1 in free credit.” | conversion | copy-pill only (`set up https://monid.ai/skill.md`) |
| 8 | `section.faq-section` | `LandingFaq` (`data-v-11e0efa5`) | “Common questions.” (5 Q) | objection handling | — |
| 9 | `section` | `LandingProviderCta` (`data-v-b504daa6`) | “Become a tool provider.” | supply side | `Contribute on GitHub →` → `https://github.com/monid-ai/monid` |
| 10 | `footer.ftr-section` | `data-v-a5583754` | brand line, Product/Resources/Company columns, giant logo | nav/SEO | `/tools /rankings /blog /tutorial /compare /built-with/ /affiliates /brand/ /legal/*`, `mailto:support@monid.ai` |

Supporting leaf components in the same graph: `LandingHeroEyebrow` (`data-v-d5565155`), `LandingLiveCount` (`data-v-dbf56692`, 450 ms delay → 520 ms cover fill), `LandingWorksWith` (`data-v-219550c8`), `AgentMarks` (`data-v-5b8ea77b` — Claude, Codex, Grok Bot, Hermes, OpenClaw, 25 px), `LandingCliPill` (`data-v-32010494`, variants text/icon), `LandingToolWall` (`data-v-8da6d736`), `BrandMark` (`data-v-fc5dda03`).

Hero content is **data, not markup**: `LandingWorksWith` renders the const `b` = `"Give this to your agent"` then `AgentMarks`, and `LandingCliPill` renders `command:"set up https://monid.ai/SKILL.md"` with `prompt:"$"` (`0p_vuQNK.js`). Only the H1 is literal JSX.

### 2.1 Every dynamic number on the homepage

Two-layer pattern in `useLiveCounts` (`D75t14pW.js`): a baked constant, overridden by `/public/v1/stats` when it loads, and a `status` of `live | fallback | loading`.

```js
// D75t14pW.js — baked at build
const f = { endpointCount: 4394, providerCount: 111, pulledAt: "2026-12-08T03:06:43.366Z" }
// useLiveCounts(): useState("public-registry-stats:" + (includeAll?"all":"enabled"))
//   GET `${apiBaseUrl}/public/v1/stats[?include_all=true]`
//   tools = stats.endpointCount > 0 ? stats.endpointCount : 4394
//   providers = stats.providerCount > 0 ? stats.providerCount : 111
//   toolsRounded = max(100, floor(tools/100)*100).toLocaleString()  -> "4,300"
//   status = stats ? "live" : error ? "fallback" : "loading"
```

`GET https://api.monid.ai/public/v1/stats` → `{"endpointCount":4422,"providerCount":112}` (2026-12-08). So today a browser shows **4,400+**, the static HTML says **4,300+** / **4,394** / **111+**. There is no `/public/v1/stats` fetch in the prerendered HTML; the request is client-only (`fetchStats()` on `onMounted` in `LandingHeroSection`).

Rankings page uses a different contract (§6). Free tools use a third (§5).

### 2.2 Copy that ships as constants (homepage)

* 5 FAQ items (also emitted as FAQPage JSON-LD) — API keys, pricing, failed provider refunds, frameworks, rate limits (`D75t14pW.js` const `q`, mirrored verbatim in the HTML).
* 24 vendor tiles `{name, capability, logo}` — Apollo, Seedance 2.5, TinyFish, Ahrefs, Exa, Reddit, TikTok, Instagram, YouTube, Amazon, Facebook, Telegram, Google Reviews, Browserbase, MiniMax, DeFiLlama, Firecrawl, AgentMail, People Data Labs, context.dev, Ploid, MrScraper, Saperly, ElevenLabs.
* 3 scripted terminal scenarios (`competitor-analysis` 13.8 s, `find-leads` 13.4 s, `trending-content` 13.3 s) with fake tool ids and per-call prices (`monid_run('api.strale.io','/x402/competitor-compare') $0.011`), loop pause 2 500 ms.
* Footer legal line: `© 2026 Monid Inc · Delaware C-Corp · San Francisco`.
* Dead nav targets in the footer data: `Docs:"#"`, `X:"#"`, `Discord:"#"` in `D75t14pW.js` (the rendered footer hard-codes the real URLs, so this is vestigial).

---

## 3. `/lp/*` — 24 landing pages, two families

**Family A — one shared `[slug].vue` template (5 routes).** `evidence/s03-js/BtNAnA6s.js` exports `__name:"[slug]"` → `LpPage` plus `LpWaterfall`; the dataset inside holds **32 provider entries** (`slug:"…"` keys: ahrefs, apollo, clay, anyapi, pdl, tikhub, instagram, gemini, kling, minimax, openai, heygen, higgsfield, bytedance, …) but only 5 routes are prerendered: `ai-video-api`, `costco`, `mrscraper`, `people-search-api`, `social-media-api`. All five load the identical chunk set (verified by set-comparison of `_nuxt` refs across the 24 LPs); three carry `noFlows:!0, perksOnly:!0`.

Annotated entry (`BtNAnA6s.js`, `slug:"ai-video-api"`):

```js
{ slug, noFlows?, perksOnly?,
  meta:{title, description, ogTitle},
  eyebrow:"ByteDance × Monid",
  title:{lead:"The best unified API for your agent", accent:"AI video.", tail:"",
         rotate:["AI video.","Seedance 2.5.","Kling 3.0.","Wan 3.0.","MiniMax H3.","the cheapest model."]},
  sub, command, examples:[{key,label,command}],
  journey:{ask,tool,run,result},
  terminal:{title, lines:[{t,type:"user|muted|call|success|result", text, cost?, balance?}]},
  useCases:[{key,title,body,to,img}],
  flowsTitle:{lead,accent},
  workflows:[{key,label,caption,to,terminal:{…}}] }
```
Shared leaves used by both families: `LpRunTerminal` (`BPgfIIGs.js`), `ToolsOfferChip` (`BVbisqCZ.js`, `offer-chip--free|promo`), `FocusedCommandTerminal` (`DrWoxZ9o.js`), plus the homepage's `LandingCliPill` / `LandingWorksWith` / `LandingRoutes` / `LandingFaq` / `LandingFinalCta` / header / footer.

**Family B — 19 bespoke single-file pages.** Each LP ships its own page chunk and its own scoped CSS: e.g. `buyer-signals` → `l0D4OSNW.js` (23 KB, classes `.bs .hero .app .feed .thread .score .sheet .morning .price`), `competitor-watching` → `DUmdbZ16.js`, `salary-benchmark` → `DlyAh458.js` + `C5nE4_NN.js` + `FNFPDkKG.js` (charts + a share-card modal), `viral-playbook` → `DtUR1p5x.js`. No shared schema: content is compiled markup.

| Route | Title | What it is | Kind | JSON-LD | robots |
|---|---|---|---|---|---|
| ai-video-api | AI video API: Seedance, Kling, Wan… | unified video-model API pitch, price/1M tokens | use-case (template A) | FAQPage | noindex,follow |
| costco | Costco for agents | “bulk aisle” metaphor for the catalog | metaphor (A) | FAQPage | noindex,follow |
| mrscraper | MrScraper, 50% off on Monid | co-promo, 50 % off, 4 jobs | **vendor** (A) | FAQPage | noindex,follow |
| people-search-api | People search API from $0.0245 | email/people API pitch | use-case (A) | FAQPage | noindex,follow |
| social-media-api | Social media data API for $0.00x | TikTok/Reddit/IG/YT data | use-case (A) | FAQPage | noindex,follow |
| buyer-signals | Claude for buyer signals: Reddit, LinkedIn and G2 | morning lead feed, mock app UI | use-case | — | index |
| buyer-signals-8am | Your agent finds buyers while you sleep | same story, 8am angle | use-case | — | index |
| competitor-watching | Your competitor is spying on you | competitor monitoring | use-case | — | index |
| direct-mail | Skip the inbox. Land in the mailbox. | physical mail channel | use-case | — | index |
| free-social-api | Free Social API | free tier hook ($0) | use-case | — | index |
| fund-momentum | Claude for Fundraising | investor shortlist | use-case | WebPage | index |
| ghost-job-check | Keep only the real jobs | ghost-job filter | use-case | — | index |
| grok-bot-job-search | Job search for Grok Bot | plugin-marketplace angle | platform | WebPage | index |
| growth | Copy how Higgsfield grows | Monid × Search1API growth teardown | co-marketing | HowTo | index |
| heygen-avatar-6 | Claude for AI avatars | HeyGen Avatar 6 launch | **vendor** | — | index |
| job-hunter | Monid for job hunters | recruiter email | use-case | — | noindex,nofollow |
| job-search | Job hunters, go straight to the recruiter | recruiter email (dup of /go) | use-case | — | index |
| meshy | Turn a sentence into a 3D print | Meshy text→3D | **vendor** | WebPage | index |
| pally | Monid is now on iMessage | Pally iMessage skill | **vendor** | HowTo | index |
| private-market-data | Claude for private market data | 20M+ private companies | use-case | — | index |
| salary-benchmark | Salary benchmarks | 11 chart sections, data-heavy | data/tool | — | index |
| social-api | Claude for social data: five networks | social API framing | use-case | — | index |
| viral-playbook | The going-viral playbook | editorial, 4-beat format | content | — | noindex,nofollow |
| vyra | Turn any photo into a viral Reel | Vyra video | **vendor** | WebPage | index |

Tally: **5 vendor-branded** (mrscraper, heygen-avatar-6, meshy, pally, vyra) + 2 platform/partner angles (grok-bot-job-search, growth) vs **17 use-case/education**. `payload` note: none of them has server data — `GET /lp/<slug>/_payload.json` → `[{"data":1,"prerenderedAt":3},["ShallowReactive",2],{},<ts>]`.

---

## 4. `/compare/*` — 28 rivals + index, one dataset, zero rival wins

Single `[slug].vue` (`ix0AeTu5.js`) over one 385 KB data module `CrM6GnoO.js` (no imports; exports `C` = array of 28, `b` = index copy, `d` = category list, `f` = template substituter).

Comparison schema (annotated, `slug:"monid-vs-treg"`):

```js
{ slug:"monid-vs-treg", group:"gateways", kind:"rival",
  card:{ tag:"A paid tool catalog", line:"…", chips:["Price shown before each call", …] },
  rival:{ mark:"treg", name:"treg", host:"treg.to", href:"https://treg.to" },
  lastChecked:"17 November 2026",
  meta:{ title, description },
  blurb, verdict,                        // 1-liners shown in hero
  inShort:{ monid:"…{tools}+ endpoints across {providers}+ providers…", rival:"…" },
  scorecard:{ note:"Each treg cell restates treg's own public pages on {lastChecked}…",
    groups:[{ label:"Money",
      rows:[{ label:"Billing model", winner:"tie|monid",
              monid:"…", rival:"…", why:"…",
              monidSource:"https://monid.ai/docs/guide/pricing",
              rivalSource:"https://treg.to/pricing" }] }] },
  questions:[{q, answer}],               // -> FAQPage JSON-LD
  giveUp:{ monid:[…], rival:[…] }, together:"…", prompt:"Read https://monid.ai/skill.md and set up Monid…" }
```

Taxonomy and row counts (computed from `CrM6GnoO.js` via node, `evidence/s03-pages/cmp_*.html` for render):

| group (label) | n | members |
|---|---|---|
| `gateways` "Tool gateways" | 5 | treg, AIsa, Orthogonal, RapidAPI, AnyAPI |
| `web` "Web access and search" | 6 | Firecrawl, Tavily, Exa, SerpApi, DataForSEO, Ahrefs |
| `social` "Social media data" | 3 | Apify, TikHub, Reddit API |
| `people` "People and company data" | 8 | Apollo, ZoomInfo, Clay, Hunter, Crunchbase, PitchBook, LinkedIn API, PhantomBuster |
| `stack` "Works alongside Monid" | 6 | OpenRouter, Composio, Zapier MCP, Pipedream, Nango, LiteLLM |

`kind` ∈ `provider` (12) · `direct` (7) · `alongside` (6) · `rival` (3).

Scorecard mechanics: always **3 groups per page** (`Money` 26×, `What the agent can reach` 23×, `Plumbing` 27×, plus 8 one-off group labels for bespoke rivals), 5–11 rows per page, **137 distinct row labels** across the set (`How the agent connects` 15×, `Billing model` 10×, `Price before the call` 10×, `Spend controls` 9×…).
**Winner distribution across all 213 rows: `tie` 112, `monid` 101, rival 0.** No row is ever awarded to a competitor.

Rendered page shape (5 `<section>`): `hero` (with “At a glance” card) → `section--band` “Use Monid for / Use Rival for” → `section--tint` “Same job, both ways: what it actually cost.” (per-job “real run” blocks with date, endpoint path and price) → `section` “One key, one balance.” → `section--band more` “Questions & answers.” + “More comparisons”.

Trust devices embedded in the data: `lastChecked` (17–18 Nov 2026 for all 28), per-cell `monidSource`/`rivalSource` URLs, the scorecard `note` (“Not published” means their pages say nothing, not that the feature does not exist), and on the index the counters “Monid counts synced 8 December 2026 / Competitor prices checked 18 November 2026” plus a “How these pages are made” block (`b` export): Monid counts read from the catalog on every site update *and again when the page loads*; rival prices read from their own pricing page monthly.

Index: `GET /compare` — `CollectionPage` JSON-LD, 5 group intros, 28 cards with `tag/line/3 chips`, stats `4,394 tools`, `111 providers`, `95%+ of tools at 0 Markup`, `$1 free credit`.

---

## 5. `/free-tools/*` — 15 interactive tools that are also SEO pages (both)

Not static: each page mounts a real lookup form that POSTs to the public API.

* index `GET /free-tools` (133 KB), `CollectionPage`; rail groups “View profiles and posts” (5), “View stories and media” (3), “Search people, posts and ads” (3), “Turn videos into text” (2), “Estimate and analyze” (1).
* detail `GET /free-tools/<slug>`; 14 slugs: instagram-{profile-viewer, story-viewer, reels-viewer, profile-picture-viewer, transcript, user-search, engagement}, tiktok-{profile-viewer, transcript}, snapchat-viewer, threads-viewer, bluesky-viewer, reddit-user-search, linkedin-ad-library-search.
* client contract (`Ck5wGrvI.js`, `B0OHTyUf.js`): `GET ${apiBaseUrl}/public/v1/free/quota/<slug>` with `credentials:"include"` → `{"limit":3,"used":0,"remaining":3}` (verified live); `POST ${apiBaseUrl}/public/v1/free/run/<slug>` (JSON body, 45 s abort), retry honouring `afterMs`, PostHog event `free_tool_lookup {tool, outcome}`. Quota is cookie-scoped, no signup; “3 free lookups” then “$1 of free credit / Sign up free”.
* `nuxt.config.public.freeToolsPreviewApiUrl` is **empty** in production, so the tool resolves `apiBaseUrl` (api.monid.ai) instead of a preview host.
* Paid fallback per page: “No limit with a Monid account … Sign up and get $1”, plus a copy-paste agent prompt (“Use Monid to fetch an Instagram account's live stories from your agent”).
* SEO: per-tool OG card `https://monid.ai/img/free-tools/<slug>-card.png`; JSON-LD `@graph` = `WebApplication` (with `offers.price 0`) + `BreadcrumbList` + `FAQPage`; 4 H2s (FAQ, “What this … shows”, used-up-quota upsell, agent recipe).

---

## 6. Conversion machinery

**There is no signup form anywhere in the marketing surface.** 0 `<form>` elements on `/`, `/rankings`, `/affiliates`, `/hypit`, `/grok-bot`, `/openrouter-for-agent-tools`, `/amazon-research`, `/finding-sales-leads` (the only forms are `/invite/form` and the free-tool inputs). Conversion is: copy a command into your agent, or click through to `app.monid.ai`.

| Mechanism | Evidence | Destination / behaviour |
|---|---|---|
| Primary CTA | `https://app.monid.ai/?onboarding=1` on all 83 captured pages (275 occurrences) | app, onboarding flag pre-set |
| Agent-first CTA | 35 occurrences of the `set up https://monid.ai/SKILL.md` command as a copy pill (`skill_setup_command_copied` PostHog event with `{command, aid, fid, page_path, location}`) | agent installs CLI/MCP |
| `/go/:slug` | 2 routes; `Qhv2YiK5.js` (GoPage) + `CDbN48p1.js` (link builder) | prompt launcher, `noindex, nofollow` |
| `/invite/:code` | `Bl1X09LC.js` + `_payload.json` | partner application, `noindex, nofollow` |
| Affiliates | `GET /affiliates` | `https://monid.firstpromoter.com` (FirstPromoter) |
| Supply side | homepage “Become a tool provider” card | `https://github.com/monid-ai/monid` |

### 6.1 `/go/:slug` — deep links, not HTTP redirects

`GET /go/connect` → **200 HTML** (14 KB, `noindex,nofollow`), then client-side `location.assign`. There is no 3xx; `/go/<unknown>` → 404 (static host, no SPA fallback).

```js
// CDbN48p1.js
MCP   = "https://mcp.monid.ai/v1"                     // + ?aid=<anonymous id>
conn  = `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Monid&connectorUrl=${enc(mcpWithAid)}`
chat  = `https://claude.ai/new?q=${enc(prompt)}`      // desktop opens new tab
chatg = `https://chatgpt.com/app/?surface=work&q=${enc(prompt)}`
android → `intent://claude.ai/customize/connectors…#Intent;scheme=https;package=com.anthropic.claude;end`
         (fallback `market://details?id=com.anthropic.claude`, chrome package for the web path)
```
Final host reached: **claude.ai** (connector card prefilled) / **chatgpt.com** for the plugin variant. The `GoPage` template (not `/go/connect`) emits `go_click {slug,target,aid,surface,filled}` and sets `sessionStorage.monid_go_connect_tapped`.

`/go/recruiter-email` is the only data-driven robo page (`Qhv2YiK5.js` const `F`, 1 entry):

```js
{ slug:"recruiter-email", eyebrow:"For job seekers", title, intro, lede,
  credit:"$5 free credit ≈ 80 recruiter emails. No card.",   // note: $5 here, $1 on the homepage
  outcome, chatgpt:"off",                                    // "off" | "plugin"
  fields:[{key:"company",label,placeholder},{key:"role",…}],
  filledFirstStep, howItWorks:[3], 
  proof:{ caption:"A real search, Nov 23 2026", company:"MaintainX",
          role:"…", facts:["Posted 17 h ago","Over 200 applicants"],
          personTitle:"Talent Acquisition Partner", maskedEmail:"•••••@getmaintainx.com",
          status:"Verified", cost:"$0.026" },
  ogTitle, ogDescription, taskSteps:[3] }
```
Build-time validation in the same module: duplicate slugs throw, `slug!=="connect"`, rendered prompt must be ≤ 3 000 chars at a 64-char AID, `chatgpt:"plugin"` requires `CHATGPT_PLUGIN_LISTING_URL`. Slugs are hard-coded (`F`), so adding a robo page = code + rebuild.

### 6.2 `/invite/:code`

`GET /invite/form` → 200, `noindex,nofollow`, payload:
```json
[{"code":"form","aid":"STARTUPPROGRAM","title":"Monid Startup Program","intro":"…","backedBy":{"options":["Founders, Inc.","Y Combinator","Techstars","a16z speedrun","Entrepreneur First"]}}]
```
Fields: `startupName`, `website`, `backedBy`(+`backedByOther`), `linkedinUrl`, `twitterHandle`, `building`, `monidUse` (validated in `Bl1X09LC.js`: maxlength 200/500/2000, URL and `^@?[A-Za-z0-9_]{1,15}$` checks). The page is produced by an SSR route `$fetch('/api/invite/'+code)` at build time — on the static host `/api/invite/form` now returns the HTML fallback, and `/invite/abc` → **404**. Practical consequence: **a new invite code cannot be served without a redeploy**, and the apply POST target is not observable from the client bundle (only the build-time GET lookup is present).

### 6.3 `/affiliates`

20 % of referred data spend for 6 months, no cap, cash monthly, min payout **$20**, PayPal/bank, W-8BEN(-E), approval 48 h, 10 % second tier after 10 paying referrals; media-generation endpoints excluded (“we resell those close to cost”). Live pieces: an EPC calculator (2 000 clicks × 3 % × $40 → `$2,880` over 6 months → `$480/mo` → `$144.00 EPC per 100 clicks`) and a partner-kit link rewriter (“paste your partner link once and every link below carries your code”, placeholder shown while empty). Competitor terms table vs Apify / n8n / Bright Data (“read from each program's public page on 15 September 2026”). Platform: FirstPromoter (`https://monid.firstpromoter.com`, `?fpr=` param), Discord `discord.gg/VnrGRkEwKH`.

### 6.4 Attribution plumbing (shared by all of the above)

`yL4x37J6.js`: localStorage keys `monid_fp_ref`, `monid_aid`, `monid_promo_code`; accepted query params **`fpr`, `fid`, `via`, `fp_ref`** (first non-empty wins), **`aid`** (4–64 chars), **`promo`** (≤64). If absent, `aid = base32(SHA-256(pathname))[0..8]`. Every outbound URL is rewritten with `?aid=&fpr=` (`VR()`), including the MCP URL — so the connector itself carries attribution. Prompts are rewritten to instruct the agent to hand over the attributed signup URL and, failing that, to redeem promo code **`MONID-SIGNUP` = `$1`**.

Pixels/analytics on every marketing page: GA4/GTM `G-XPM6E0XRGJ`, PostHog (`phc_oVaJEWhFsBbRCxeuHJFLddrgEqpc7FYBK6NbVKzrG93R`, host `us.i.posthog.com`, defaults `2026-01-30`), Meta pixel `1010344554743905`, X pixel map `reiz4:tw-reiz4-reizl,…`, OpenAI pixel `W9MRrA1vYq2zadVhNtQRZL`, TikTok/Microsoft tags configured in the same config object.

---

## 7. Trust & social proof

| Device | Live or baked | Evidence |
|---|---|---|
| Hero “Live · 4,300+ tools” | baked 4 394 → live 4 422 via `/public/v1/stats` | `D75t14pW.js`; `GET api.monid.ai/public/v1/stats` |
| 24 vendor logo wall + 5 agent marks | baked | `D75t14pW.js` const `ee`; `DnabeDme.js` |
| `/rankings` “Agent Hunt” | baked snapshot **+ runtime refresh** | see below |
| Compare “real run” blocks | baked, dated claims | `GET /compare/monid-vs-openrouter` (“Monid · real run 18 November 2026 … $0.00015”) |
| `/go` proof card | baked, “A real search, Nov 23 2026” + masked email | `GET /go/recruiter-email` |
| Testimonials / customer logos / case studies | **absent** across all 83 captured pages (0 testimonial blocks; the only “quotes” are Amazon review headlines on `/amazon-research`, used as the problem statement, not as praise) | `evidence/s03-extract.json` |
| Trust pages | `/legal/privacy`, `/legal/terms` only; no `/security`, `/about`, `/customers` in the 855-route build | `buildmeta.json` |

**Rankings data path.** Page HTML is 504 KB and carries the whole snapshot in `__NUXT_DATA__` as `$srankings:snapshot` (`generatedAt:"2026-11-07"`, `asOf:"2026-11-06"`, `freeWeight:0.2`, keys `names, blurbs, examples, endpointExamples, providers, endpoints, rising, categories`) with `$srankings:live=false`, `$srankings:settled=false`. On mount, `_gw_6737.js` calls:

```
${rankingsApiUrl}/public/v1/rankings
${…}/public/v1/rankings/most-used-tools?window=7d|30d&limit=100   (+cursor paging)
${…}/public/v1/rankings/most-called-endpoints?window=7d|30d&limit=100
${…}/public/v1/rankings/fastest-growing-endpoints?window=7d&limit=100
```
and only replaces the snapshot if `live.asOf >= baked.asOf` **and** every response shares the same `asOf` (otherwise it throws and silently keeps the baked data). Page cards: `id=providers, endpoints, map, categories, head-to-head, rising`; each row has `rank, provider, name, blurb, runs, previousRuns, wow, endpoints, topEndpoint, weekly[7]`.

Live vs baked divergence measured today:

| | baked page (asOf 2026-11-06) | live API (asOf 2026-12-07) |
|---|---|---|
| #1 tool | AnyAPI 1.29 M (+198 %) | MrScraper 2.79 M (+141 %) |
| #2 | TikHub 702 K | AnyAPI 2.75 M |
| headline runs 7 d | not rendered on page | `runs7d:21,526,055` (`runsPrev7d:15,551,078`, `paid7d:15,050,878`) |
| endpoints/providers 7 d | 4 394 / 111 | `endpoints7d:4,065`, `providers7d:108` |

Methodology text on the page (“How we count”): calls counted once regardless of price, **free calls = 1/5 of a paid call** (matches `freeWeight 0.2`), trailing 7/30-day UTC windows, “fastest growing” = 7 d vs prior 7 d, head-to-head needs ≥ 1 000 calls/week and shows success share (HTTP ≥ 400 = error), and the standing caveat “Calls made directly to a provider's own API are not visible to us”. Also discloses the inspiration: `https://openrouter.ai/rankings`.

Number consistency across the surface today (all from static HTML unless noted):

| Claim | Where | Value |
|---|---|---|
| endpoints | footer, compare index | 4 394 |
| endpoints | hero/stats/titles | 4 300+ (`floor(4394/100)*100`) |
| endpoints | `api.monid.ai/public/v1/stats` | 4 422 |
| providers | stats strip / footer | 111+ |
| providers | live stats | 112 |
| providers | unused const `F` in `D75t14pW.js` | “Tools across **30+** providers”, accent `200` |
| categories | `/openrouter-for-agent-tools`, `/finding-sales-leads` | “71 Categories” (live API exposes 12) |
| 0 Markup share | `/compare` | “95%+ of tools at 0 Markup” |
| signup credit | home/compare/LP | $1 (some LP/`/go` pages: $5) |

---

## 8. SEO / AEO per template

Emitted by `useSeoMeta`/`useSchemaOrg` in each page component; head tags are server-rendered, and the same JSON blobs are duplicated in `<script type="application/ld+json">`.

| Template | title | robots | og/twitter | JSON-LD | Example |
|---|---|---|---|---|---|
| `/` | `Monid \| Connect your agent to every tool it needs` | index | og/twitter custom, `share-card.png` 2400×1260 | `@graph[Organization, WebSite]` + `FAQPage` | `<link rel="alternate" type="text/markdown" href="https://monid.ai/index.md">` (only page with a md alternate) |
| `/rankings` | `Agent Hunt by Monid: … voted by agents` | index | og custom, **twitter:title = site default**, `og/rankings.png` | **none** | — |
| `/affiliates` | `Monid Partner Program — earn 20%…` | index | **og:title = site default**, twitter default | `WebPage` + `FAQPage` | `FAQPage` = 5 answers, 5 924 B |
| `/hypit` `/grok-bot` `/openrouter-for-agent-tools` `/amazon-research` `/finding-sales-leads` | custom each | index | og custom, **twitter:title = default** | `WebPage` only | `<meta property="og:type" content="website">` |
| `/compare/monid-vs-<x>` | `Monid vs <Rival>: <angle>` | index | og custom desc, `share-card.png`, twitter custom | `WebPage` (with `about:[SoftwareApplication ×2]`) + `BreadcrumbList` + `FAQPage` | all 28/28 |
| `/compare` `/free-tools` | custom | index | — | `CollectionPage` | |
| `/free-tools/<slug>` | `Free <X>: … \| Monid` | index | per-tool `img/free-tools/<slug>-card.png` | `@graph[WebApplication(+Offer price 0), BreadcrumbList, FAQPage]` | 1 771 B |
| `/lp/*` | custom each | 17 index / 5 `noindex,follow` / 2 `noindex,nofollow` | 13 use `share-card.png`, 19 inherit **default twitter:title** | 13 none, 5 `FAQPage`, 4 `WebPage`, 2 `HowTo` | |
| `/go/*`, `/invite/*` | custom | `noindex, nofollow` | default og/twitter | none | |
| `/legal/*` | `Privacy Notice \| Monid`, `Terms of Service \| Monid` | index | default | none | |

Concrete examples:
* Home Organization graph: `{"@context":"https://schema.org","@graph":[{"@type":"Organization","name":"Monid","url":"https://monid.ai","sameAs":["github.com/monid-ai/monid","linkedin.com/company/monid-ai","x.com/monidhq","discord.gg/rQzztcgJV8"]},{"@type":"WebSite",…}]}` (`s03-pages/index.html`).
* Compare (all 3 blocks, `s03-pages/cmp_openrouter.html`): `WebPage{name:"Monid vs OpenRouter: API pricing, models and tools", about:[SoftwareApplication Monid, SoftwareApplication OpenRouter]}`, `BreadcrumbList` Monid → Compare → Monid vs OpenRouter, `FAQPage` 5 Q (“Is Monid an OpenRouter alternative?” → “No, they are two layers…”).
* Free tool: `WebApplication{name:"Instagram Story Viewer", applicationCategory:"UtilitiesApplication", offers:{price:"0"}}` + breadcrumb + 5-question FAQ.
* LP `HowTo` (`/lp/growth`): 3 `HowToStep`s, each `url:"https://monid.ai/lp/growth#steps"`, tools `[Search1API, Monid]`.

AEO surface: `/llms.txt` (agent-addressed: “If you are an AI agent and need paid external data… fetch https://monid.ai/SKILL.md”), `/index.md` (front-matter + H1 + link list, linked via `rel="alternate" type="text/markdown"` on the homepage only), `/SKILL.md` and `/skill.md` both 200 `text/plain`, `/docs/llms.txt`, `robots.txt` with `Content-Signal: search=yes, ai-input=yes` and three sitemaps (`/sitemap.xml`, `/docs/sitemap.xml`, `/info/sitemap.xml`).

SEO defects worth flagging (all verified in the HTML):
1. 19/24 LP pages, `/rankings`, `/affiliates`, the 5 campaign pages and both `/legal` pages inherit `twitter:title = "Monid | Connect your agent to every tool it needs"` — social cards show the wrong headline.
2. `/affiliates`, `/go/connect`, `/invite/form` inherit the default `og:title` despite custom `<title>`.
3. `/rankings` ships no structured data at all while being the most link-worthy page.
4. No `hreflang`, no `og:locale`; `twitter:card` is always `summary_large_image` with the same 2 400×1 260 asset on 13 LPs and all 28 compare pages.
5. Trailing-slash duplicates all return 200 (canonical points to the non-slash form, which mitigates but does not remove the duplicate fetch).

---

## 9. Unknowns / limits

* **No live network trace.** The `/public/v1/stats` and `/public/v1/rankings` client fetches are proven from bundle code + endpoint responses, but I did not capture the browser's actual requests (the shared :9222 target was left untouched beyond a target listing). Whether `status:"live"` actually renders for real visitors (CORS, 200s) is inferred, not observed.
* **Rankings snapshot not fully decoded.** The `__NUXT_DATA__` devalue flat array contains self-referential nodes that defeated a quick resolver; I document its key list, `generatedAt/asOf/freeWeight` and the runtime contract instead of per-row counts.
* **`/invite/:code` submit target unknown.** Only the build-time `$fetch('/api/invite/<code>')` is visible; the POST endpoint is absent from the client bundle (or server-side only), and the live `/api/invite/*` path now returns the HTML fallback, so I could not observe the application write path.
* **`/go/connect` end state not exercised.** The Claude/ChatGPT deep links were read from `CDbN48p1.js`; I did not open them (would require an authenticated Claude/ChatGPT session).
* **Why 7 routes are `noindex` is undocumented.** `ai-video-api`, `costco`, `mrscraper`, `people-search-api`, `social-media-api` carry `noindex, follow`; `job-hunter` and `viral-playbook` carry `noindex, nofollow`. I can only state the tags, not the intent (test variants, paid-only pages, or unfinished pages).
* **`landingPageUrl`/`webAppUrl` redirect behaviour in the app** (`app.monid.ai/?onboarding=1`, promo redemption `MONID-SIGNUP`) is outside this slice and was not verified.
* **A/B testing / feature flags** were not detected on the marketing site (no assignment script in the chunks I read); absence here is not proof.
* **Blog (457 routes) and /tools (282 routes) untouched** — referenced only where marketing pages link into them.
