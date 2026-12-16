// /e/:id answers the query models fan out to: a pure template shared by the
// server shell and client hydration, tested on its own and over a real socket.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open } from '../src/db.mjs';
import * as core from '../src/core.mjs';
import { ingestCatalog, ingestLocal } from '../src/ingest.mjs';
import { endpointPageMeta, escapeHtml } from '../public/views-content.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => {
  const probe = createServer();
  probe.on('error', rej);
  probe.listen(0, '127.0.0.1', () => {
    const { port } = probe.address();
    probe.close(() => res(port));
  });
});

// ------------------------------------------------------------- pure template
const base = {
  id: 'prov--secret_internal_id',
  name: 'Domain Rank',
  free: true,
  provider_id: 'prov',
  provider: { name: 'Acme Data' },
  category: 'seo',
  description: 'Returns domain rank metrics.',
};

{
  const meta = endpointPageMeta(base);
  assert.equal(meta.h1, 'Free Domain Rank API for agents', 'a free endpoint says Free and adds the API for agents suffix');
  assert.equal(meta.title, 'Free Domain Rank API for agents · Openoid', 'title is the need phrase plus the Openoid suffix');
  assert.ok(meta.description.startsWith('Domain Rank: '), 'description answers with what the endpoint does');
  assert.match(meta.description, /Free seo endpoint from Acme Data; call it over MCP or REST\.$/, 'description carries free, category, provider and call paths');
  assert.ok(meta.description.length <= 160, `description is clipped to 160 chars (${meta.description.length})`);
  console.log('✓ pure template: free endpoint');
}

{
  const meta = endpointPageMeta({ ...base, free: false });
  assert.equal(meta.h1, 'Domain Rank API for agents', 'a paid endpoint has no Free prefix');
  assert.equal(meta.title, 'Domain Rank API for agents · Openoid');
  assert.ok(!meta.title.includes('Free'), 'paid title does not say Free');
  assert.match(meta.description, /Paid seo endpoint from Acme Data; call it over MCP or REST\.$/);
  console.log('✓ pure template: paid endpoint');
}

{
  const meta = endpointPageMeta({ ...base, name: 'Instagram API', free: true });
  assert.equal(meta.h1, 'Free Instagram API for agents', 'a name already ending API does not become API API');
  assert.equal(meta.title, 'Free Instagram API for agents · Openoid');
  assert.ok(!/API API/i.test(meta.title), 'no duplicate API token');
  console.log('✓ pure template: name ending API');
}

{
  const long = endpointPageMeta({
    ...base,
    name: 'Cross-Platform Prediction Market Matcher (Polymarket <> Kalshi)',
    free: true,
  });
  assert.ok(long.h1.length <= 55, `long H1 stays within 55 chars (${long.h1.length})`);
  assert.ok(long.title.length <= 65, `long title stays within 65 chars (${long.title.length})`);
  assert.ok(long.h1.endsWith(' API for agents'), 'the need suffix survives the ellipsis');
  assert.match(long.h1, /… API for agents$/i, 'the ellipsis sits before the suffix');
  assert.equal(long.title, `${long.h1} · Openoid`);
  console.log('✓ pure template: long name ellipsis');
}

{
  const meta = endpointPageMeta(base);
  assert.ok(!meta.title.includes(base.id), 'title never falls back to the endpoint id');
  assert.ok(!meta.h1.includes(base.id), 'H1 never falls back to the endpoint id');
  assert.ok(!meta.description.includes(base.id), 'description never falls back to the endpoint id');
  console.log('✓ pure template: id is not the title');
}

{
  const meta = endpointPageMeta({ ...base, description: '' });
  assert.equal(meta.h1, 'Free Domain Rank API for agents');
  assert.ok(meta.description.startsWith('Domain Rank for agents.'), 'missing description falls back to the need phrase');
  assert.match(meta.description, /Free seo endpoint from Acme Data; call it over MCP or REST\.$/);
  assert.ok(meta.description.length <= 160, 'fallback description is clipped');
  console.log('✓ pure template: missing description');
}

{
  const meta = endpointPageMeta({
    ...base,
    name: 'AT&T <script> "API"',
    provider: { name: "O'Reilly & Sons" },
    description: 'Uses <b>bold</b> & "quotes".',
  });
  assert.ok(meta.h1.includes('AT&T <script> "API"'), 'the helper returns plain text so the client can set document.title');
  assert.ok(meta.title.includes('AT&T <script> "API"'), 'title is plain text, not pre-escaped');
  assert.ok(meta.description.includes('<b>bold</b> & "quotes"'), 'description is plain text before HTML insertion');
  const h1Html = escapeHtml(meta.h1);
  const descHtml = escapeHtml(meta.description);
  assert.ok(h1Html.includes('AT&amp;T &lt;script&gt; &quot;API&quot;'), 'H1 escapes &, <, > and quotes for the body');
  assert.ok(descHtml.includes('&lt;b&gt;bold&lt;/b&gt; &amp; &quot;quotes&quot;'), 'description escapes HTML for meta content');
  assert.ok(!h1Html.includes('<script>') && !descHtml.includes('<b>'), 'no raw tag survives escaping');
  console.log('✓ pure template: HTML escaping');
}

// --------------------------------------------------------------- live server
const DIR = mkdtempSync(join(tmpdir(), 'openoid-endpoint-page-'));
const DB = join(DIR, 'openoid.db');
let child;
let logs = '';
try {
  const seeded = open(DB);
  core.seed(seeded);
  ingestCatalog(seeded, { path: join(ROOT, 'data/catalog.json') });
  ingestLocal(seeded, { path: join(ROOT, 'data/catalog.local.json') });
  // A synthetic row proves escaping and the missing-description path over HTTP.
  seeded.prepare('insert or replace into providers (id, name, description, url, docs_url, base_url, auth) values (?,?,?,?,?,?,?)')
    .run('testprov', "O'Reilly & Sons", 'Test provider', null, null, null, null);
  seeded.prepare('insert or replace into categories (id, name, description) values (?,?,?)')
    .run('testcat', 'Test Category', null);
  seeded.prepare(`insert or replace into endpoints
    (id, provider_id, name, description, price_micros, category, tags, input_schema, handler, kind, source, retired, price_type)
    values (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run('testprov--escape', 'testprov', 'AT&T <script> "Search"', 'Uses <b>bold</b> & "quotes".', 0, 'testcat', '[]', '{}', 'http', 'http', 'test', 0, 'fixed');

  const one = (sql, ...args) => seeded.prepare(sql).get(...args)?.id;
  const ids = {
    free: one("select id from endpoints where price_micros = 0 and coalesce(price_type, 'fixed') = 'fixed' and coalesce(retired, 0) = 0 and id = 'compute--uuid'"),
    sec: one("select id from endpoints where provider_id = 'anyapi' and name like 'Sec Edgar%' and coalesce(retired, 0) = 0 limit 1"),
    vin: one("select id from endpoints where provider_id = 'bid.cars' and name like '%VIN%' and coalesce(retired, 0) = 0 limit 1"),
    rank: one("select id from endpoints where provider_id = 'dataforseo' and name like '%Domain Rank%' and coalesce(retired, 0) = 0 limit 1"),
    api: one("select id from endpoints where name like '% API' and coalesce(retired, 0) = 0 limit 1"),
    long: one("select id from endpoints where length(name) > 50 and coalesce(retired, 0) = 0 order by length(name) desc limit 1"),
    escape: 'testprov--escape',
  };
  for (const [label, id] of Object.entries(ids)) assert.ok(id, `fixture id for ${label} exists`);
  seeded.close();

  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ['src/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', OPENOID_DB: DB },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (c) => { logs += c; });
  child.stderr.on('data', (c) => { logs += c; });
  const deadline = Date.now() + 20_000;
  let up = false;
  while (!up && Date.now() < deadline) {
    try {
      if ((await fetch(`${baseUrl}/health`)).ok) up = true;
    } catch { /* still starting */ }
    if (!up) await sleep(150);
  }
  assert.ok(up, `server started:\n${logs.slice(-800)}`);

  for (const [label, id] of Object.entries(ids)) {
    const path = `/e/${encodeURIComponent(id)}`;
    const res = await fetch(`${baseUrl}${path}`);
    const html = await res.text();
    assert.equal(res.status, 200, `${label} endpoint page is 200`);
    assert.match(res.headers.get('content-type') || '', /text\/html/, `${label} page is HTML`);

    const apiRes = await fetch(`${baseUrl}/public/v1/endpoints/${encodeURIComponent(id)}`);
    assert.equal(apiRes.status, 200, `${label} endpoint API is 200`);
    const e = await apiRes.json();
    const meta = endpointPageMeta(e);

    assert.ok(html.includes(`<title>${escapeHtml(meta.title)}</title>`), `${label} title matches the shared template`);
    assert.ok(html.includes(`<meta name="description" content="${escapeHtml(meta.description)}" />`), `${label} description matches the shared template`);
    assert.ok(html.includes(`<h1>${escapeHtml(meta.h1)}</h1>`), `${label} H1 matches the shared template`);
    assert.ok(html.includes(`<link rel="canonical" href="https://openoid.dev${path}" />`), `${label} canonical is unchanged`);
    assert.ok(html.includes('Catalog / endpoint'), `${label} keeps the page context eyebrow`);
    const titleText = /<title>([\s\S]*?)<\/title>/.exec(html)?.[1] || '';
    assert.notEqual(titleText, id, `${label} title is not the raw id`);
    assert.notEqual(titleText, `${id} · Openoid`, `${label} title is not the id with the Openoid suffix`);
    assert.ok(meta.title.length <= 65, `${label} title <= 65 chars`);
    assert.ok(meta.description.length <= 160, `${label} description <= 160 chars`);
  }

  const freeHtml = await (await fetch(`${baseUrl}/e/${encodeURIComponent(ids.free)}`)).text();
  assert.match(freeHtml, /<title>Free .+ for agents · Openoid<\/title>/, 'free endpoint title says Free');
  const secHtml = await (await fetch(`${baseUrl}/e/${encodeURIComponent(ids.sec)}`)).text();
  assert.match(secHtml, /<meta name="description" content="[^"]*Paid equities endpoint from [^;]+; call it over MCP or REST\." \/>/, 'SEC page description says paid/provider/category');

  const escapeHtmlPage = await (await fetch(`${baseUrl}/e/${ids.escape}`)).text();
  assert.ok(escapeHtmlPage.includes('AT&amp;T &lt;script&gt; &quot;Search&quot;'), 'server body escapes the endpoint name');
  assert.ok(escapeHtmlPage.includes('Uses &lt;b&gt;bold&lt;/b&gt; &amp; &quot;quotes&quot;'), 'server meta description is escaped');
  assert.ok(!escapeHtmlPage.includes('<script> "Search"'), 'raw script tag from the name is not emitted');
  assert.match(escapeHtmlPage, /<h1>Free AT&amp;T &lt;script&gt; &quot;Search&quot; API for agents<\/h1>/, 'escaped H1 carries the need phrase');

  // Client hydration uses the same import and template, not a copied string.
  const app = readFileSync(join(ROOT, 'public/app.js'), 'utf8');
  assert.match(app, /import \{[^}]*endpointPageMeta[^}]*\} from '\.\/views-content\.mjs'/, 'app.js imports the shared helper');
  assert.match(app, /const pageMeta = endpointPageMeta\(e\)/, 'viewEndpoint calls the shared helper');
  assert.match(app, /loadedPage = \[pageMeta\.title, pageMeta\.description\]/, 'loadedPage takes the template title and description');
  assert.match(app, /<h1 class="page-title">\$\{esc\(pageMeta\.h1\)\}<\/h1>/, 'viewEndpoint renders the template H1');
  console.log('✓ live /e/:id pages match the shared template (free, paid, long, API, escaping)');
} finally {
  if (child) {
    child.kill('SIGTERM');
    await Promise.race([once(child, 'exit'), sleep(3000)]);
  }
  rmSync(DIR, { recursive: true, force: true });
}

console.log('endpoint page ok - templates, escaping, server HTML and client/server consistency');
