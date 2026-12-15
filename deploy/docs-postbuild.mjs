// Post-build fixups for the static docs site. Zudoku writes docs .md twins and
// both RSS feeds but not the legacy aliases, and Vite copies the app's public/
// directory into dist/ unless it is removed here.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(full) : [full];
});

// 1. Source maps are most of the build's bytes and nothing in production reads them.
for (const file of walk(dist)) {
  if (file.endsWith('.map')) rmSync(file, { force: true });
}

// 2. Keep the old feed URL alive beside Zudoku's rss.xml.
const rss = path.join(dist, 'blog/rss.xml');
if (existsSync(rss)) cpSync(rss, path.join(dist, 'blog/feed.xml'));

// 3. /docs/llms.txt stays the docs index; the gateway owns the catalog's /llms.txt.
const llms = path.join(dist, 'llms.txt');
if (existsSync(llms)) {
  mkdirSync(path.join(dist, 'docs'), { recursive: true });
  cpSync(llms, path.join(dist, 'docs/llms.txt'));
}

// 4. Zudoku writes .md twins for docs only; blog twins are the post body
//    without frontmatter, at the same slug as the route.
const stripFrontmatter = (raw) => {
  const text = raw.replace(/\r\n?/g, '\n');
  if (!text.startsWith('---\n')) return text;
  const end = text.indexOf('\n---\n', 4);
  return end < 0 ? text : text.slice(end + 5).replace(/^\n+/, '');
};
const blogDir = path.join(root, 'blog');
if (existsSync(blogDir)) {
  mkdirSync(path.join(dist, 'blog'), { recursive: true });
  for (const name of readdirSync(blogDir)) {
    if (!name.endsWith('.md')) continue;
    const slug = name.slice(0, -3).replace(/^\d{4}-\d{2}-\d{2}[-_]/, '');
    writeFileSync(
      path.join(dist, 'blog', `${slug}.md`),
      stripFrontmatter(readFileSync(path.join(blogDir, name), 'utf8')),
    );
  }
}

// 5. Vite copies public/ (the Node app's shell and assets) into dist; drop the
//    app files while keeping the generated sitemap. The root route belongs to
//    the app, so Zudoku's fallback index.html goes too.
const publicDir = path.join(root, 'public');
if (existsSync(publicDir)) {
  for (const file of walk(publicDir)) {
    const rel = path.relative(publicDir, file);
    if (rel === 'sitemap.xml') continue;
    rmSync(path.join(dist, rel), { force: true });
  }
}
rmSync(path.join(dist, 'index.html'), { force: true });
