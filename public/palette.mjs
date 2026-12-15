// Command+K palette engine: pure functions, no DOM, no dependencies.
// Rows are palette-index entries: { id, name, provider, category, tags }.

function norm(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function tokensOf(query) {
  return norm(query).trim().split(/\s+/).filter(Boolean);
}

function cmp(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function categoryName(id) {
  return String(id).replace(/-/g, ' ').replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

// Row normalization is memoized because the index is static and search runs per keystroke.
const normalized = new WeakMap();
function fieldsOf(row) {
  let fields = normalized.get(row);
  if (!fields) {
    const name = norm(row.name);
    const provider = norm(row.provider);
    const category = norm(row.category);
    const id = norm(row.id);
    const tags = (Array.isArray(row.tags) ? row.tags : []).map(norm);
    fields = { name, provider, category, id, tags, hay: `${name} ${provider} ${category} ${id} ${tags.join(' ')}` };
    normalized.set(row, fields);
  }
  return fields;
}

// Scores a row for a query: every token must occur in the row; each token scores
// name prefix > name substring > provider substring > tag match > id/category.
function scoreFields(fields, tokens) {
  let score = 0;
  for (const token of tokens) {
    if (fields.name.startsWith(token)) score += 8;
    else if (fields.name.includes(token)) score += 6;
    else if (fields.provider.includes(token)) score += 4;
    else if (fields.tags.some((tag) => tag.includes(token))) score += 2;
    else score += 1;
  }
  return score;
}

// Returns the rows matching every query token, best match first.
export function rank(rows, query) {
  const tokens = tokensOf(query);
  if (!tokens.length) return [];

  const hits = [];
  for (const row of rows) {
    const fields = fieldsOf(row);
    if (!tokens.every((token) => fields.hay.includes(token))) continue;
    hits.push({ row, score: scoreFields(fields, tokens) });
  }

  hits.sort(
    (a, b) => b.score - a.score || cmp(a.row.name ?? '', b.row.name ?? '') || cmp(a.row.id ?? '', b.row.id ?? '')
  );
  return hits.map((hit) => hit.row);
}

// Groups matches by category, with at most `limit` rows per group. An empty
// query returns every category with no rows so the palette can browse them all.
export function search(index, query, { limit = 3 } = {}) {
  const rows = Array.isArray(index) ? index : index?.rows ?? [];
  const cap = Math.max(0, limit);
  const tokens = tokensOf(query);

  if (!tokens.length) {
    const byCategory = new Map();
    for (const row of rows) {
      let group = byCategory.get(row.category);
      if (!group) {
        group = { id: row.category, name: categoryName(row.category), total: 0, items: [] };
        byCategory.set(row.category, group);
      }
      group.total += 1;
    }
    const groups = [...byCategory.values()].sort((a, b) => b.total - a.total || cmp(a.id, b.id));
    return { total: rows.length, groups };
  }

  const matched = rank(rows, query);
  const byCategory = new Map();
  for (const row of matched) {
    let group = byCategory.get(row.category);
    if (!group) {
      group = { id: row.category, name: categoryName(row.category), total: 0, items: [] };
      byCategory.set(row.category, group);
    }
    group.total += 1;
    if (group.items.length < cap) group.items.push(row);
  }

  const groups = [...byCategory.values()].sort((a, b) => b.total - a.total || cmp(a.id, b.id));
  return { total: matched.length, groups };
}
