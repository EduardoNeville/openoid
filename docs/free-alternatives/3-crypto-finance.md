# Crypto/Finance Providers — Credential-Free Alternatives

**Generated:** 2026-12-12T14:50:00Z  
**Domain:** crypto-finance  
**Providers analyzed:** 16

---

## Summary

| Metric | Count |
|--------|-------|
| Providers with **keyless** alternative (original or replacement) | 6 |
| Providers with **keyed_free** alternative (demo/free-tier key) | 0 |
| Providers with **derived** alternative (composable from other sources) | 1 |
| Providers with **none** (no viable free alternative) | 9 |
| **x402-paid only** (explicitly paid, not free) | 4 |

**Keyless coverage:** 6/16 providers (37.5%)

---

## Provider-by-Provider

### 1. defillama → **keyless (native)**
| Alternative | Kind | Endpoint | Verified | Notes |
|-------------|------|----------|----------|-------|
| DefiLlama Public API | keyless | `GET https://api.llama.fi/protocols` | ✅ 200, 9.9MB | Full DeFi coverage: protocols, chains, stablecoins, yields, fees, hacks |
| DefiLlama Chains | keyless | `GET https://api.llama.fi/chains` | ✅ 200, 60KB | TVL by chain with token symbols |
| DefiLlama Protocol Fees | keyless | `GET https://api.llama.fi/overview/fees?protocol=uniswap` | ✅ 200, 34MB | Historical fees/revenue per protocol |

> **Note:** DefiLlama *is* the keyless provider — no replacement needed.

---

### 2. blockrun.ai → **none**
- All endpoints return **402 Payment Required** (x402)
- No keyless public API discovered
- Prediction market data (Kalshi, Limitless) not available free elsewhere

---

### 3. api.kadec0.xyz → **none** (but composable)
- All endpoints return **402 Payment Required** (x402)
- **Derived coverage via:**
  - **DefiLlama** → replaces `/v1/defi-tvl` (keyless)
  - **SEC EDGAR** → replaces `/v1/congress-trades` via insider filings (keyless, needs UA)

---

### 4. x402.quicknode.com → **none**
- RPC endpoints require **x402 payment** ($0.001/request)
- No keyless tier on this host
- Public RPCs exist elsewhere but not verified here

---

### 5. nasdaq → **keyless (native)**
| Alternative | Kind | Endpoint | Verified | Notes |
|-------------|------|----------|----------|-------|
| Nasdaq Public API | keyless | `GET https://api.nasdaq.com/api/quote/AAPL/info?assetclass=stocks` | ✅ 200, 1.1KB | Requires `assetclass` param; works with browser UA |

---

### 6. marketbeat → **none**
- No public API (api.marketbeat.com does not resolve)
- **Partial substitutes:**
  - **SEC EDGAR** (keyless) → insider trades, 13F institutional holdings
  - **Alpha Vantage** (keyed_free, demo) → analyst estimates, overview
  - **Twelve Data** (keyed_free, demo) → analyst ratings, quotes

---

### 7. secform4 → **keyless (via SEC EDGAR)**
| Alternative | Kind | Endpoint | Verified | Notes |
|-------------|------|----------|----------|-------|
| SEC EDGAR Company Facts | keyless | `GET https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json` | ✅ 200, 3.9MB | Full XBRL financials + insider flags; needs descriptive UA |
| SEC EDGAR Submissions | keyless | `GET https://data.sec.gov/submissions/CIK0000320193.json` | ✅ 200, 164KB | Form 4, 13D, 13G filing history; same UA requirement |
| SEC EDGAR Full-Text Search | keyless | `GET https://efts.sec.gov/LATEST/search-index?q=form+4+apple` | ✅ 200, 63KB | Search across all filings |

---

### 8. stockanalysis → **none**
- api.stockanalysis.com returns 404; anti-bot protection
- **Substitutes:**
  - **Yahoo Finance Chart** (keyless, browser UA) → quotes, OHLCV, pre/post market
  - **SEC EDGAR** (keyless) → authoritative financial statements
  - **Nasdaq API** (keyless) → IPO calendar, market movers

---

### 9. finviz → **none**
- elite.finviz.com redirects; anti-bot; subscription required
- **Substitutes:**
  - **SEC EDGAR** (keyless) → official Form 4 insider trades
  - **Yahoo Finance** (keyless, browser UA) → screeners, movers, news

---

### 10. yahoo-finance → **keyless (native, with caveat)**
| Alternative | Kind | Endpoint | Verified | Notes |
|-------------|------|----------|----------|-------|
| Yahoo Finance Chart API | keyless | `GET https://query1.finance.yahoo.com/v8/finance/chart/AAPL` | ✅ 200, 36KB | **Requires browser User-Agent**; v7/quote returns 401 |
| Yahoo Finance Search | keyless | `GET https://query1.finance.yahoo.com/v1/finance/search?q=apple` | ✅ 200 | Ticker search with browser UA |

> Works for quotes, charts, history, search — but only with a proper browser UA.

---

### 11. fundmomentum → **none**
- No public API (api.fundmomentum.com does not resolve)
- Proprietary venture fund intelligence

---

### 12. fundable → **none**
- No public keyless API
- Proprietary real-time funding data

---

### 13. fuseai → **none**
- No public keyless API
- Proprietary B2B prospecting data

---

### 14. typesafe → **none**
- No public keyless API
- Proprietary ML decision model

---

### 15. google-trends.use.x402atlas.com → **none** (but RSS exists)
- All endpoints return **402 Payment Required** ($0.01/call via x402)
| Alternative | Kind | Endpoint | Verified | Notes |
|-------------|------|----------|----------|-------|
| Google Trends Public RSS | keyless | `GET https://trends.google.com/trending/rss?geo=US` | ✅ 200, 22KB | Daily/hourly trending searches; `geo` param for country |

---

### 16. surf → **none** (but rich keyless ecosystem exists)
- api.surf.xyz / surf.xyz not resolving
- **Comprehensive keyless crypto alternatives:**

| Alternative | Kind | Endpoint | Verified | Covers |
|-------------|------|----------|----------|--------|
| CoinGecko | keyless | `GET https://api.coingecko.com/api/v3/coins/markets` | ✅ 200, 7.9KB | Prices, market cap, OHLCV, coin details |
| Binance | keyless | `GET https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT` | ✅ 200, 557B | Ticker, klines, depth, exchange info |
| Coinbase | keyless | `GET https://api.exchange.coinbase.com/products/BTC-USD/ticker` | ✅ 200, 187B | Spot ticker, candles, order book |
| Kraken | keyless | `GET https://api.kraken.com/0/public/Ticker?pair=XBTUSD` | ✅ 200, 310B | Ticker, OHLC, order book, trades |
| CoinMarketCap | keyless | `GET https://api.coinmarketcap.com/data-api/v3/cryptocurrency/listing` | ✅ 200, 18KB | Listings, quotes, metadata |
| CoinPaprika | keyless | `GET https://api.coinpaprika.com/v1/tickers/btc-bitcoin` | ✅ 200, 844B | Tickers, coin details, exchanges |
| mempool.space | keyless | `GET https://mempool.space/api/v1/fees/recommended` | ✅ 200, 74B | BTC fees, blocks, mempool, address/tx |
| Blockchain.info | keyless | `GET https://blockchain.info/ticker` | ✅ 200, 3.3KB | BTC prices in 150+ currencies |
| Blockscout | keyless | `GET https://eth.blockscout.com/api/v2/blocks` | ✅ 200, 84KB | EVM chain blocks, txs, addresses |
| Frankfurter | keyless | `GET https://api.frankfurter.dev/v1/latest?from=USD&to=EUR` | ✅ 200, 71B | ECB-sourced FX rates |

---

## Best Find

**SEC EDGAR (data.sec.gov / efts.sec.gov)** — A single keyless source (with only a descriptive User-Agent requirement) replaces **secform4** natively and provides **derived coverage** for **marketbeat**, **finviz**, and **stockanalysis** insider/financial data. It returns authoritative XBRL financials, Form 4 insider trades, 13D/13G filings, and 13F institutional holdings — all free, no key, no x402.

**Runner-up:** **DefiLlama (api.llama.fi)** — Already keyless and covers the DeFi TVL/yields/stablecoins space that `api.kadec0.xyz` monetizes via x402.

---

## x402-Paid Providers (Explicitly Not Free)

| Provider | x402 Price | Notes |
|----------|------------|-------|
| blockrun.ai | ~$0.0085/call (USDC on Base) | Prediction markets |
| api.kadec0.xyz | Varies per endpoint | DeFi TVL, congress trades, utilities |
| x402.quicknode.com | $0.001/request (or $0.0001 via Circle) | RPC access |
| google-trends.use.x402atlas.com | $0.01/call | Google Trends data |

> These are **paid x402 routes** — not free alternatives. Listed here for transparency.