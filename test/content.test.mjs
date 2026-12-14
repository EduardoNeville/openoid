// The content surfaces: the markdown renderer, the two collections, and the routes
// that serve them. Boots one real server on a free port, so a broken route fails
// here rather than in production. No network: everything is 127.0.0.1.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { render, list, get, feed, docsIndex, markdownSource } from '../src/content.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => {
  const probe = createServer();
  probe.on('error', rej);
  probe.listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => res(port)); });
});

// ------------------------------------------------------------ the renderer
const out = render([
  '## A heading',
  '',
  'Text with **bold**, `code <x>`, and a [link](https://example.com).',
  '',
  '### Sub',
  '',
  '- one',
  '- two',
  '',
  '<script>alert(1)</script>',
  '',
  '[bad](javascript:alert(1))',
].join('\n'));

assert.match(out.html, /<h2 id="a-heading">/, 'a level-2 heading gets an id');
assert.match(out.html, /<h3 id="sub">/, 'a level-3 heading gets an id');
assert.equal(out.toc.length, 2, 'the toc collects both headings');
assert.deepEqual(out.toc.map((t) => t.level), [2, 3], 'the toc keeps the levels');
assert.match(out.html, /<strong>bold<\/strong>/, 'bold renders');
assert.match(out.html, /<code>code &lt;x&gt;<\/code>/, 'inline code is escaped');
assert.doesNotMatch(out.html, /<script>/, 'raw HTML never passes through');
assert.match(out.html, /&lt;script&gt;/, 'raw HTML is shown as text instead');
assert.doesNotMatch(out.html, /href="javascript:/, 'a javascript: link is refused');
assert.match(out.html, /href="https:\/\/example.com"/, 'an https link survives');
assert.doesNotMatch(out.html, /<h1/, 'markdown never emits an h1: the page owns it');

// ------------------------------------------------------------ the collections
const posts = list('blog');
const docs = list('docs');
assert.ok(posts.length >= 3, `3 blog posts expected, found ${posts.length}`);
assert.ok(docs.length >= 5, `5 docs pages expected, found ${docs.length}`);
const dates = posts.map((p) => p.date);
assert.deepEqual(dates, [...dates].sort().reverse(), 'posts sort newest first');
const orders = docs.map((d) => Number(d.order));
assert.deepEqual(orders, [...orders].sort((a, b) => a - b), 'docs sort by order ascending');
for (const entry of [...posts, ...docs]) {
  assert.ok(entry.title && entry.title.trim().length >= 2, `${entry.slug} has a title`);
  assert.ok(entry.description && entry.description.length > 20, `${entry.slug} has a description`);
  assert.ok(entry.html.includes('<h2 id='), `${entry.slug} renders headings`);
  assert.ok(entry.minutes >= 1, `${entry.slug} reports a reading time`);
}
assert.equal(get('blog', posts[0].slug)?.slug, posts[0].slug, 'get finds a post by slug');
assert.equal(get('blog', 'nope'), null, 'get returns null for an unknown slug');

const src = markdownSource('docs', docs[0].slug);
assert.ok(src && !src.startsWith('---'), 'markdownSource drops the frontmatter');
assert.ok(src.includes('##'), 'markdownSource keeps the body');

const rss = feed('https://example.test');
assert.match(rss, /^<\?xml/, 'the feed is an XML document');
assert.equal((rss.match(/<item>/g) || []).length, posts.length, 'the feed has one item per post');
assert.match(rss, /<link>https:\/\/example\.test\/blog\//, 'feed links use the origin it was given');

const index = docsIndex('https://example.test');
assert.equal(index.trim().split('\n').length, docs.length, 'the docs index lists every page');
assert.match(index, /https:\/\/example\.test\/docs\//, 'the docs index links absolutely');

// ------------------------------------------------------------ the routes
const port = await freePort();
const child = spawn(process.execPath, ['src/server.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
  stdio: 'ignore',
});
const base = `http://127.0.0.1:${port}`;
const getText = async (path) => {
  const res = await fetch(base + path);
  return { status: res.status, type: res.headers.get('content-type') || '', body: await res.text() };
};
try {
  let up = false;
  for (let i = 0; i < 60 && !up; i++) {
    try { await fetch(base + '/health'); up = true; } catch { await sleep(100); }
  }
  assert.ok(up, 'the server booted');

  const page = await getText('/blog');
  assert.equal(page.status, 200, '/blog answers');
  assert.match(page.body, /class="post-item"/, '/blog renders the ruled list');
  assert.ok(page.body.includes(posts[0].title), '/blog contains the newest title');

  const post = await getText(`/blog/${posts[0].slug}`);
  assert.equal(post.status, 200, 'a post answers');
  assert.ok(post.body.includes('<h2 id='), 'the post is server-rendered, not a shell');

  const md = await getText(`/blog/${posts[0].slug}.md`);
  assert.equal(md.status, 200, 'the markdown twin answers');
  assert.match(md.type, /text\/markdown/, 'the twin is served as markdown');

  const docsPage = await getText('/docs');
  assert.equal(docsPage.status, 200, '/docs answers');
  assert.equal((docsPage.body.match(/class="doc-card"/g) || []).length, docs.length, '/docs lists every page');

  const docPage = await getText(`/docs/${docs[0].slug}`);
  assert.match(docPage.body, /class="doc-side"/, 'a docs page has its sidebar');
  assert.match(docPage.body, /class="doc-toc"/, 'a docs page has its table of contents');

  const cats = await getText('/categories');
  assert.equal(cats.status, 200, '/categories answers');
  // Derived, never hardcoded: the row count must equal what the API reports for the
  // same database, so a seeded test DB and the full catalog both pass.
  const catJson = JSON.parse((await getText('/public/v1/categories')).body);
  assert.ok(catJson.count > 0, 'the catalog has subjects');
  assert.equal((cats.body.match(/<tr>/g) || []).length - 1, catJson.count,
    `the categories table has one row per subject the API reports (${catJson.count})`);
  const withProviders = catJson.items.find((c) => Array.isArray(c.providers) && c.providers.length);
  if (withProviders) {
    assert.ok(cats.body.includes(withProviders.providers[0]),
      'a subject with providers names at least one in the rendered table');
  }

  const brand = await getText('/brand');
  assert.equal(brand.status, 200, '/brand answers');
  assert.match(brand.body, /class="swatch"/, '/brand shows the palette');

  const feedRes = await getText('/blog/feed.xml');
  assert.match(feedRes.type, /rss\+xml/, 'the feed has its own content type');

  const skills = await getText('/.well-known/agent-skills/index.json');
  const skill = JSON.parse(skills.body).skills?.[0];
  assert.match(skill?.sha256 || '', /^[a-f0-9]{64}$/, 'the skill manifest carries a real digest');

  const content = await getText('/public/v1/content/blog');
  assert.equal(JSON.parse(content.body).count, posts.length, 'the JSON collection matches the files');

  const sitemap = await getText('/sitemap.xml');
  assert.ok(sitemap.body.includes('/blog/') && sitemap.body.includes('/docs/'), 'the sitemap lists the new pages');

  const missing = await fetch(base + '/blog/nope');
  assert.equal(missing.status, 404, 'an unknown slug is a 404, not a crash');
} finally {
  child.kill('SIGKILL');
}

console.log('content ok - renderer, collections, feed, and every content route');
