// Ingest metadata for the HTTP-connector catalog: for each upstream provider,
// where its public API lives and how it wants a credential. The gateway owns
// execution; Node only writes these fields onto catalog rows for the snapshot
// and the exported registry.
//
// auth.env names the process env var that holds the secret. The secret itself is
// never written to the database or to a response. `in: 'none'` marks a documented
// credential-free API.
//
// base_url is the documented request prefix, so path-style prefixes (/v1, /v2,
// /gateway) are part of it. Providers not listed here resolve to
// DEFAULT_PROVIDER_CONFIG and therefore carry no connector metadata.
export const PROVIDER_CONFIG = {
  // 930 endpoints — Authorization: Bearer <token>; docs: "#api-token-introduction"
  tikhub: {
    base_url: 'https://api.tikhub.io',
    auth: { in: 'bearer', env: 'TIKHUB_API_TOKEN' },
    docs_url: 'https://docs.tikhub.io/',
  },
  // 797 endpoints — POST https://api.everyinfra.com/api/v1/social, Bearer key
  everyinfra: {
    base_url: 'https://api.everyinfra.com',
    auth: { in: 'bearer', env: 'EVERYINFRA_API_KEY' },
    docs_url: 'https://everyinfra.com/en/docs',
  },
  // 334 endpoints — POST /v1/run/{sku}, Bearer key
  anyapi: {
    base_url: 'https://api.getanyapi.com',
    auth: { in: 'bearer', env: 'ANYAPI_KEY' },
    docs_url: 'https://getanyapi.com/docs',
    // monid path is the sku; the real route is POST /v1/run/<sku>
    path_rewrite: { add_prefix: '/v1/run' },
  },
  // 216 endpoints — HTTP Basic; env value is base64("login:password") from
  // https://app.dataforseo.com/api-access, not the account password.
  dataforseo: {
    base_url: 'https://api.dataforseo.com',
    auth: { in: 'header', name: 'authorization', prefix: 'Basic ', env: 'DATAFORSEO_AUTH_B64' },
    docs_url: 'https://docs.dataforseo.com/v3/auth/',
  },
  // 188 endpoints — Bearer sk_live_ key; /x402/* paths also answer a paid 402
  'api.strale.io': {
    base_url: 'https://api.strale.io',
    auth: { in: 'bearer', env: 'STRALE_API_KEY' },
    docs_url: 'https://api.strale.io/openapi.json',
  },
  // 185 endpoints — x-api-key header, /v1 prefix
  scrapecreators: {
    base_url: 'https://api.scrapecreators.com/v1',
    auth: { in: 'header', name: 'x-api-key', env: 'SCRAPECREATORS_API_KEY' },
    docs_url: 'https://docs.scrapecreators.com',
  },
  // 176 endpoints — Authorization: Bearer <key>, /api prefix
  litescrape: {
    base_url: 'https://api.litescrape.com',
    auth: { in: 'bearer', env: 'LITESCRAPE_API_KEY' },
    docs_url: 'https://litescrape.com/docs',
    path_rewrite: { add_prefix: '/api' },
  },
  // 130 endpoints — free hosts never read a key; Pro is pro-api.llama.fi + x-api-key.
  // The catalog carries the Pro paths, so each row's free host and path are
  // decided per endpoint in data/providers.curation.json.
  defillama: {
    base_url: 'https://api.llama.fi',
    auth: { in: 'none' },
    docs_url: 'https://api-docs.defillama.com',
    // monid prefixes its own /api; llama.fi serves at the root
    path_rewrite: { strip_prefix: '/api' },
  },
  // 124 endpoints — api_key query parameter
  serpapi: {
    base_url: 'https://serpapi.com',
    auth: { in: 'query', name: 'api_key', env: 'SERPAPI_API_KEY' },
    docs_url: 'https://serpapi.com/search-api',
  },
  // 105 endpoints — Authorization: Bearer sk- key, /gateway prefix
  surf: {
    base_url: 'https://api.asksurf.ai/gateway',
    auth: { in: 'bearer', env: 'SURF_API_KEY' },
    docs_url: 'https://docs.asksurf.ai/data-api/overview',
  },
  // 62 endpoints — token query parameter (Bearer header also accepted)
  apify: {
    base_url: 'https://api.apify.com/v2',
    auth: { in: 'query', name: 'token', env: 'APIFY_TOKEN' },
    docs_url: 'https://docs.apify.com/api/v2',
  },
  // api.kadec0.xyz is absent on purpose: all 57 routes answer an x402 payment
  // challenge, so no route is free and there is no key scheme to configure. Its
  // catalog rows are retired by data/providers.curation.json and it resolves to
  // DEFAULT_PROVIDER_CONFIG, which cannot run.
  // 7 curated endpoints — public SEC disclosure API, no credential; the
  // stdio MCP server proxies the same routes (docs/mcp.md in that repo).
  mobyrick: {
    base_url: 'https://mobyrick.eduardoneville.com',
    auth: { in: 'none' },
    docs_url: 'https://github.com/EduardoNeville/mobyrick/blob/master/docs/mcp.md',
  },
};

// Unknown providers stay unconfigured: no base_url, no credential, no call.
export const DEFAULT_PROVIDER_CONFIG = null;
