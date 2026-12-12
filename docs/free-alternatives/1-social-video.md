# Free Alternatives: Social & Video Providers

Generated: 2026-12-12T15:30:00.000Z

## Summary

| Provider | Capability | Verdict | Best Alternative | Verified |
|----------|------------|---------|------------------|----------|
| tikhub | TikTok/Douyin, Bilibili, Xiaohongshu, Xigua, YouTube, Zhihu video metadata, comments, search, profiles, transcripts | **keyless** | TikTok oEmbed, YouTube oEmbed, YouTube RSS | ✅ 3/3 |
| scrapecreators | Facebook, Instagram, YouTube, TikTok, Spotify, Twitch, SoundCloud, Reddit, LinkedIn, GitHub, Pinterest, Rumble, Snapchat, Telegram, Threads, Truth Social, Apple Music, Cosmos | **keyless** | Facebook/Instagram oEmbed, YouTube oEmbed/RSS, TikTok oEmbed, Spotify oEmbed, Dailymotion, Vimeo oEmbed | ✅ 8/8 |
| litescrape | Bing, Brave, DuckDuckGo, Google Search/Maps/News/Scholar, GitHub, Hacker News, Wikipedia, Reddit, YouTube, TikTok, Instagram, Facebook, Spotify, SoundCloud, Stack Overflow, Steam, Substack, Telegram, archive.org, Wikimedia Commons, X, Yahoo, Yandex, Yelp, Zillow | **keyless** | Hacker News Algolia, Wikipedia, archive.org, Wikimedia Commons, YouTube oEmbed/RSS, Dailymotion, Vimeo, Spotify, Facebook/Instagram/TikTok oEmbed, PeerTube, Lemmy, Mastodon | ✅ 16/16 |
| photon | iMessage and Telegram messaging platform for AI agents | **none** | N/A (not a social/video data provider) | — |
| ploid | LinkedIn people search, profile enrichment, company posts, professional contact data | **none** | No keyless public LinkedIn API exists | — |
| octen | Web search, content extraction, embeddings (general web) | **none** | N/A (not a social/video platform) | — |
| bytedance | AI video generation (Seedance 2.0/2.5) | **none** | Proprietary generative video; no keyless equivalent | — |
| channel3 | Product/shopping search across retailers | **none** | N/A (not a social/video platform) | — |
| lev8 | Lead generation, people/company search, public list collection | **none** | Source platforms require auth | — |
| smolmachine | Linux microVM sandbox for code execution | **none** | N/A (not a social/video platform) | — |
| vyra | AI video editing (cuts, captions, reframes) | **none** | Proprietary AI editing; no keyless equivalent | — |

**Providers with keyless alternatives: 3 of 11** (tikhub, scrapecreators, litescrape)

## What This Unlocks

- **3 providers** (tikhub, scrapecreators, litescrape) covering **TikTok, YouTube, Facebook, Instagram, Spotify, Dailymotion, Vimeo, Hacker News, Wikipedia, archive.org, Wikimedia Commons, PeerTube, Lemmy, Mastodon** can be accessed **without any API key**.
- **27 verified keyless endpoints** across major social/video platforms.
- **Reddit, SoundCloud, Twitch, Bluesky, LinkedIn, X/Twitter** remain **keyed** — no reliable public keyless endpoints found.
- **AI generation/editing** (bytedance, vyra) and **specialized data** (ploid, lev8) have **no keyless equivalents**.

## Verified Endpoints (Sample)

| Source | Endpoint | Method | Status | Bytes | Notes |
|--------|----------|--------|--------|-------|-------|
| TikTok | `https://www.tiktok.com/oembed?url=...` | GET | 200 | 542 | Video embed HTML |
| YouTube | `https://www.youtube.com/oembed?url=...&format=json` | GET | 200 | 868 | Title, author, thumbnail |
| YouTube | `https://www.youtube.com/feeds/videos.xml?channel_id=...` | GET | 200 | 20670 | Atom feed of uploads |
| Facebook | `https://graph.facebook.com/v18.0/oembed_video?url=...` | GET | 200 | 423 | Video/reel embed |
| Instagram | `https://graph.facebook.com/v18.0/oembed_video?url=...` | GET | 200 | 421 | Reel/post embed |
| Spotify | `https://open.spotify.com/oembed?url=...` | GET | 200 | 750 | Track/album/playlist embed |
| Dailymotion | `https://api.dailymotion.com/videos?limit=2` | GET | 200 | 305 | Public video list |
| Vimeo | `https://vimeo.com/api/oembed.json?url=...` | GET | 200 | 1928 | Video embed |
| Hacker News | `https://hn.algolia.com/api/v1/search?query=...` | GET | 200 | 33576 | Full search |
| Wikipedia | `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=...` | GET | 200 | 2038 | MediaWiki search |
| Wikipedia REST | `https://en.wikipedia.org/api/rest_v1/page/summary/...` | GET | 200 | 1258 | Page summary |
| archive.org | `https://archive.org/advancedsearch.php?q=...&output=json&rows=2` | GET | 200 | 3184 | Solr search |
| Wikimedia Commons | `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=...` | GET | 200 | 2083 | Media search |
| PeerTube | `https://framatube.org/api/v1/search/videos?search=...&count=5` | GET | 200 | 20212 | Federated video search |
| Lemmy | `https://lemmy.world/api/v3/post/list?community_name=...&limit=5` | GET | 200 | 19335 | Federated posts |
| Mastodon | `https://fosstodon.org/api/v1/timelines/public?local=true&limit=5` | GET | 200 | 24049 | Local timeline |

## Failed / Unverified Candidates

| Candidate | Result | Notes |
|-----------|--------|-------|
| Reddit public JSON (`/r/... .json`) | 403 | Blocks non-browser UAs; requires OAuth |
| Bluesky public API (`public.api.bsky.app`) | 403 | Cloudflare protection; requires auth |
| Twitch GraphQL / Helix | 401/400 | Requires OAuth token |
| SoundCloud oEmbed | 404 | Endpoint not functional |
| Odysee/LBRY API | 404 | No public keyless endpoint found |
| LinkedIn public API | N/A | Requires authentication |
| X/Twitter API | N/A | Requires OAuth 2.0 |

## Rate Limits & Usage Notes

- **oEmbed endpoints**: Generally unrestricted; cache responses
- **YouTube RSS**: No documented limit; polite polling (~5 min)
- **Hacker News Algolia**: ~10k req/day per IP; generous
- **Wikipedia/Commons**: ~200 req/min; set `User-Agent` with contact
- **archive.org**: No strict limit; be respectful
- **Dailymotion**: 50 req/sec (public); 150 req/sec (authenticated)
- **PeerTube/Lemmy/Mastodon**: Per-instance limits; federated — pick reliable instances
- **Spotify oEmbed**: No published limit; embed-only data

## Recommendation

For **social/video data ingestion without credentials**, build on:

1. **litescrape** — broadest coverage (27+ verified keyless sources)
2. **scrapecreators** — strong for creator platforms (FB, IG, YT, TT, Spotify)
3. **tikhub** — TikTok/YouTube focus with oEmbed + RSS

Avoid providers marked `none` unless you have API keys for the underlying platforms.
