// Aggregate data/free-alternatives/*.json into a provider-by-provider free
// coverage matrix. Read-only over the research files; writes one report.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const DIR = 'data/free-alternatives';
const OUT = 'docs/free-alternatives/00-coverage.md';
const VERDICTS = ['keyless', 'derived', 'keyed_free', 'none'];

if (!existsSync(DIR)) {
  console.log(`no research yet at ${DIR}`);
  process.exit(0);
}

const files = readdirSync(DIR).filter((f) => f.endsWith('.json')).sort();
const clusters = [];
const all = [];

for (const file of files) {
  let doc;
  try {
    doc = JSON.parse(readFileSync(`${DIR}/${file}`, 'utf8'));
  } catch (err) {
    console.error(`skip ${file}: ${err.message}`);
    continue;
  }
  const providers = Array.isArray(doc.providers) ? doc.providers : [];
  const counts = Object.fromEntries(VERDICTS.map((v) => [v, 0]));
  for (const p of providers) {
    const verdict = VERDICTS.includes(p.verdict) ? p.verdict : 'none';
    counts[verdict] += 1;
    const best = (p.alternatives || []).find((a) => a.verified && a.verified.status === 200) || null;
    all.push({ ...p, verdict, cluster: doc.domain || file.replace('.json', ''), best, file });
  }
  clusters.push({ file, domain: doc.domain || file, total: providers.length, counts });
}

const total = all.length;
const totals = Object.fromEntries(VERDICTS.map((v) => [v, all.filter((p) => p.verdict === v).length]));
const covered = totals.keyless + totals.derived;
const pct = total ? ((covered / total) * 100).toFixed(0) : '0';

const lines = [];
lines.push('# Free-alternative coverage');
lines.push('');
lines.push(`Generated from ${files.length} research files covering **${total} paid providers**.`);
lines.push('');
lines.push(`**${covered} of ${total} (${pct}%) have a credential-free path**: ` +
  `${totals.keyless} keyless, ${totals.derived} derived from public data. ` +
  `${totals.keyed_free} need a free-tier signup. ${totals.none} have no free route.`);
lines.push('');
lines.push('## By cluster');
lines.push('');
lines.push('| cluster | providers | keyless | derived | keyed free | none |');
lines.push('|---|---|---|---|---|---|');
for (const c of clusters) {
  lines.push(`| ${c.domain} | ${c.total} | ${c.counts.keyless} | ${c.counts.derived} | ${c.counts.keyed_free} | ${c.counts.none} |`);
}
lines.push('');

for (const verdict of ['keyless', 'derived']) {
  const rows = all.filter((p) => p.verdict === verdict);
  if (!rows.length) continue;
  lines.push(`## ${verdict === 'keyless' ? 'Keyless alternatives (verified)' : 'Derived from public data'}`);
  lines.push('');
  lines.push('| provider | capability | source | verified | notes |');
  lines.push('|---|---|---|---|---|');
  for (const p of rows.sort((a, b) => a.provider.localeCompare(b.provider))) {
    const a = p.best || (p.alternatives || [])[0] || {};
    const v = a.verified ? `${a.verified.status} · ${a.verified.bytes}B` : '—';
    lines.push(`| ${p.provider} | ${(p.capability || '').slice(0, 60)} | ${a.name || '—'} ${a.url ? `<${a.url}>` : ''} | ${v} | ${(a.notes || '').slice(0, 70)} |`);
  }
  lines.push('');
}

const none = all.filter((p) => p.verdict === 'none');
if (none.length) {
  lines.push('## No free route (and why)');
  lines.push('');
  lines.push('| provider | reason |');
  lines.push('|---|---|');
  for (const p of none.sort((a, b) => a.provider.localeCompare(b.provider))) {
    lines.push(`| ${p.provider} | ${(p.reason_if_none || 'not stated').slice(0, 110)} |`);
  }
  lines.push('');
}

writeFileSync(OUT, lines.join('\n'));
console.log(lines.slice(0, 14).join('\n'));
console.log(`\nWritten to ${OUT}`);
console.log(`keyless ${totals.keyless} | derived ${totals.derived} | keyed_free ${totals.keyed_free} | none ${totals.none} | total ${total}`);
