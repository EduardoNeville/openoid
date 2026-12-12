// Home — product landing page with live stats.
// Fetches /public/v1/stats, /public/v1/categories, /public/v1/providers at load.
// Numbers are live; on fetch failure, show a dash.

const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const usd = (m) => {
  if (m === null || m === undefined) return '—';
  if (m === 0) return 'free';
  if (m < 1000) return `$${(m / 1e6).toFixed(4)}`;
  return `$${(m / 1e6).toFixed(3)}`;
};

async function fetchJson(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status}`);
    return await res.json();
  } catch {
    return null;
  }
}

function fmt(n) {
  return n === null || n === undefined ? '—' : Number(n).toLocaleString();
}

function renderStats(stats, categories, providers) {
  const endpointCount = stats?.endpoint_count ?? null;
  const providerCount = stats?.provider_count ?? null;
  const categoryCount = stats?.category_count ?? null;
  const freeEndpoints = stats?.free_endpoints ?? null;
  const connectorProviders = providers?.items?.filter(p => p.connector === true).length ?? null;

  const heroN = document.getElementById('hero-n');
  if (heroN) heroN.textContent = fmt(endpointCount);
  const heroP = document.getElementById('hero-p');
  if (heroP) heroP.textContent = fmt(providerCount);
  const heroCta = document.getElementById('hero-cta-n');
  if (heroCta) heroCta.textContent = `${fmt(endpointCount)} tools`;

  $('#stat-endpoints .value').textContent = fmt(endpointCount);
  $('#stat-providers .value').textContent = fmt(providerCount);
  $('#stat-categories .value').textContent = fmt(categoryCount);
  $('#stat-free .value').textContent = fmt(freeEndpoints);
  $('#stat-connectors .value').textContent = fmt(connectorProviders);
}

async function boot() {
  // Fetch all three endpoints in parallel
  const [stats, categories, providers] = await Promise.all([
    fetchJson('/public/v1/stats'),
    fetchJson('/public/v1/categories'),
    fetchJson('/public/v1/providers'),
  ]);

  renderStats(stats, categories, providers);
}

function render() {
  view.innerHTML = `
    <div class="home">
      <header class="home-header">
        <h1>One API, <span id="hero-n">…</span> priced endpoints, <span id="hero-p">…</span> providers</h1>
        <p class="subline">Search the catalog, inspect the schema, run the call — billed per use, refunded on failure.</p>
        <div class="cta-row">
          <a class="btn primary" href="/field" data-nav="field">Browse the <span id="hero-cta-n">catalog</span></a>
          <a class="btn ghost" href="/openapi.json" target="_blank" rel="noopener">Read the API</a>
        </div>
      </header>

      <section class="stats-strip" aria-label="Live catalog statistics">
        <article class="stat-card" id="stat-endpoints">
          <div class="value">—</div>
          <div class="label">Endpoints</div>
        </article>
        <article class="stat-card" id="stat-providers">
          <div class="value">—</div>
          <div class="label">Providers</div>
        </article>
        <article class="stat-card" id="stat-categories">
          <div class="value">—</div>
          <div class="label">Categories</div>
        </article>
        <article class="stat-card" id="stat-free">
          <div class="value">—</div>
          <div class="label">Free endpoints</div>
        </article>
        <article class="stat-card" id="stat-connectors">
          <div class="value">—</div>
          <div class="label">Connectors</div>
        </article>
      </section>

      <section class="section" aria-labelledby="how-it-works">
        <h2 id="how-it-works">How it works</h2>
        <div class="steps">
          <article class="step">
            <header class="step-head">
              <span class="step-num">1</span>
              <h3 class="step-title">Discover</h3>
            </header>
            <div class="step-body">
              <p>Search ranked endpoints by natural-language query.</p>
              <pre><code>curl -X POST ${location.origin}/v1/discover \
  -H "Authorization: Bearer \$KEY" \
  -H "Content-Type: application/json" \
  -d '{"query": "page metadata"}'</code></pre>
            </div>
          </article>

          <article class="step">
            <header class="step-head">
              <span class="step-num">2</span>
              <h3 class="step-title">Inspect</h3>
            </header>
            <div class="step-body">
              <p>Read the authoritative input schema and price for one endpoint.</p>
              <pre><code>curl -X POST ${location.origin}/v1/inspect \
  -H "Authorization: Bearer \$KEY" \
  -H "Content-Type: application/json" \
  -d '{"endpoint": "webgraph--page_meta"}'</code></pre>
            </div>
          </article>

          <article class="step">
            <header class="step-head">
              <span class="step-num">3</span>
              <h3 class="step-title">Run</h3>
            </header>
            <div class="step-body">
              <p>Execute the endpoint. Price debited upfront, refunded in full on failure. <code>Idempotency-Key</code> prevents double billing.</p>
              <pre><code>curl -X POST ${location.origin}/v1/run \
  -H "Authorization: Bearer \$KEY" \
  -H "Idempotency-Key: demo-1" \
  -H "Content-Type: application/json" \
  -d '{"endpoint": "webgraph--page_meta", "input": {"url": "https://example.com"}}'</code></pre>
            </div>
          </article>
        </div>
      </section>

      <section class="section" aria-labelledby="free-to-use">
        <h2 id="free-to-use">Free to use</h2>
        <div class="feature-grid">
          <article class="feature">
            <h3>No markup</h3>
            <p>The router adds <strong>$0 markup</strong>. You pay the provider's price exactly as listed in the catalog — 4,463 endpoints, 118 providers, 67 categories.</p>
          </article>
          <article class="feature">
            <h3>Credential transparency</h3>
            <p>Some endpoints need your provider key (e.g., <code>TIKHUB_API_TOKEN</code>, <code>DATAFORSEO_*</code>, <code>APIFY_TOKEN</code>); 267 endpoints need nothing at all. The catalog shows <code>credential_required</code> and <code>configured</code> per provider so a missing key is never mistaken for a broken endpoint.</p>
          </article>
          <article class="feature">
            <h3>Free tier</h3>
            <p>The free tier includes a $0.50 trial credit on signup, a shared demo account capped at $10, and 11 native endpoints that run locally with zero upstream cost.</p>
          </article>
        </div>
      </section>

      <section class="section" aria-labelledby="byok">
        <h2 id="byok">Bring your own key</h2>
        <div class="feature-grid">
          <article class="feature">
            <h3>Your keys, your control</h3>
            <p>Add a provider credential in the UI or via <code>POST /v1/keys/{provider}</code> and that provider's endpoints unlock immediately.</p>
          </article>
          <article class="feature">
            <h3>Secure storage</h3>
            <p>Keys are stored as SHA-256, compared in constant time, and never leave this instance.</p>
          </article>
          <article class="feature">
            <h3>No vendor lock-in</h3>
            <p>You bring your own vendor accounts. Openoid is the router, not the provider.</p>
          </article>
        </div>
      </section>

      <section class="section" aria-labelledby="for-agents">
        <h2 id="for-agents">For agents</h2>
        <div class="feature-grid">
          <article class="feature">
            <h3>MCP server</h3>
            <p>Attach the MCP server: <code>node src/mcp.mjs</code> with <code>OPENOID_API_KEY</code> set — five tools (<code>discover</code>, <code>inspect</code>, <code>run</code>, <code>wallet</code>, <code>runs</code>) over stdio.</p>
          </article>
          <article class="feature">
            <h3>REST API</h3>
            <p>Or call the REST API directly: <code>POST /v1/discover</code>, <code>POST /v1/inspect</code>, <code>POST /v1/run</code> — no SDK required.</p>
          </article>
          <article class="feature">
            <h3>Agent-ready contracts</h3>
            <p>Every endpoint validates input against its JSON Schema before the network call; failures return structured errors, not vendor-specific HTML.</p>
          </article>
        </div>
      </section>

      <section class="section" aria-labelledby="who-for">
        <h2 id="who-for">Who it is for</h2>
        <div class="audience-grid">
          <article class="audience">
            <h3>Agent builders</h3>
            <p>Give your agent a priced, metered toolbox it can call without managing 118 vendor accounts.</p>
          </article>
          <article class="audience">
            <h3>Researchers and analysts</h3>
            <p>Run SEC ownership graphs, SERP scrapes, or social-media pulls from one console, pay per call, audit every spend.</p>
          </article>
          <article class="audience">
            <h3>Self-hosters</h3>
            <p>One binary, Node built-ins only, SQLite persistence, systemd service. Runs on a $5 VPS.</p>
          </article>
        </div>
      </section>

      <section class="section" aria-labelledby="faq">
        <h2 id="faq">FAQ</h2>
        <div class="faq">
          <details>
            <summary>What is this?</summary>
            <div class="answer">A self-hosted marketplace and metered gateway for 4,463 HTTP endpoints across 118 providers. One key, per-call billing, full refund on failure.</div>
          </details>
          <details>
            <summary>How is it different from calling vendors directly?</summary>
            <div class="answer">Single wallet, single auth, unified schemas, charge-then-refund metering, SSRF guard, and an MCP server — no per-vendor integration code.</div>
          </details>
          <details>
            <summary>Is it free?</summary>
            <div class="answer">The software is free. Endpoints cost what the provider charges (1,000 µUSD = $0.001). 267 endpoints are free; signup grants $0.50 trial credit; demo account caps at $10.</div>
          </details>
          <details>
            <summary>Where do my keys go?</summary>
            <div class="answer">Hashed with SHA-256, stored in local SQLite, compared in constant time. Never logged, never forwarded, never leave this machine.</div>
          </details>
          <details>
            <summary>What happens if a run fails?</summary>
            <div class="answer">The price is refunded in full automatically. The ledger records the debit, the failure, and the refund. <code>Idempotency-Key</code> returns the original result instead of billing twice.</div>
          </details>
          <details>
            <summary>Can I self-host?</summary>
            <div class="answer">Yes. <code>node src/seed.mjs owner@local 5 && node src/ingest.mjs && node src/server.mjs</code>. Node 20+, zero runtime dependencies, SQLite file, systemd-ready.</div>
          </details>
          <details>
            <summary>Is there a rate limit?</summary>
            <div class="answer">Per-process, in-memory, 60 requests/minute by default. Restarting resets it. Not distributed — single-host only.</div>
          </details>
          <details>
            <summary>How many endpoints?</summary>
            <div class="answer">4,463 total: 11 native (no credentials), 7 MobyRick SEC endpoints (credential-free), 4,445 catalog endpoints (harvested from monid's ODP API, 99.8% coverage).</div>
          </details>
        </div>
      </section>

      <footer class="home-foot">
        Openoid — one key, 4,463 priced endpoints, auditable metering, runs on your machine.
      </footer>
    </div>
  `;

  // Fetch and populate live stats after render
  boot();
}

// Expose for router
window.homeRender = render;