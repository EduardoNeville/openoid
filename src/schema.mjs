// ODP ships parameters as a bundle of groups, e.g.
//   { queryParams: {type:'object', properties:{...}, required:[...]},
//     pathParams:  {...}, body: {...} }
// Our validator understands one flat object schema, so this module flattens the
// groups AND reports where each parameter belongs, so ingest can build a request
// spec. Anything we cannot enforce is dropped and counted, never silently kept.

const GROUPS = {
  query: ['queryParams', 'queryparams', 'query'],
  body: ['body', 'bodyParams', 'bodyparams', 'json', 'requestBody'],
  path: ['pathParams', 'pathparams', 'path'],
  header: ['headers', 'header', 'headerParams'],
};

const KEEP_TYPES = new Set(['string', 'integer', 'number', 'boolean', 'array', 'object']);
const KEEP_KEYS = new Set(['type', 'description', 'enum', 'default', 'minimum', 'maximum', 'pattern', 'format']);
// Formats the validator actually enforces. Anything else is dropped, not faked.
const KEEP_FORMATS = new Set(['uri', 'email', 'uuid', 'date', 'date-time']);

const groupOf = (key) => Object.keys(GROUPS).find((g) => GROUPS[g].includes(key)) || null;

function normalizeType(type, notes) {
  if (Array.isArray(type)) {
    // Union types ("string|number|boolean") are common in this catalog; our
    // validator checks a single type, so we enforce presence but not type.
    notes.union_types += 1;
    return null;
  }
  if (typeof type === 'string' && KEEP_TYPES.has(type)) return type;
  if (type) notes.unknown_types += 1;
  return null;
}

function normalizeProperty(spec, notes) {
  if (!spec || typeof spec !== 'object') return { type: 'string' };
  const out = {};
  for (const [k, v] of Object.entries(spec)) if (KEEP_KEYS.has(k)) out[k] = v;
  const isUnion = Array.isArray(spec.type);
  const type = normalizeType(spec.type, notes);
  if (type) out.type = type; else delete out.type;

  if (typeof out.format === 'string') {
    if (!KEEP_FORMATS.has(out.format)) { delete out.format; notes.dropped_format = (notes.dropped_format || 0) + 1; }
  }

  if (typeof out.description === 'string' && out.description.length > 300) {
    out.description = out.description.slice(0, 297) + '...';
  }
  if (Array.isArray(out.enum)) {
    const usable = out.enum.filter((v) => ['string', 'number', 'boolean'].includes(typeof v));
    if (!usable.length || usable.length > 50) { delete out.enum; notes.dropped_enum += 1; } else out.enum = usable;
  }
  for (const n of ['minimum', 'maximum']) {
    if (out[n] !== undefined && typeof out[n] !== 'number') { delete out[n]; notes.dropped_bounds += 1; }
  }
  if (typeof out.pattern === 'string') {
    if (out.pattern.length > 200) { delete out.pattern; notes.dropped_pattern += 1; }
    else { try { new RegExp(out.pattern); } catch { delete out.pattern; notes.dropped_pattern += 1; } }
  }
  for (const k of Object.keys(spec)) {
    if (!KEEP_KEYS.has(k)) notes.dropped_keywords[k] = (notes.dropped_keywords[k] || 0) + 1;
  }
  // A union keeps no type at all: presence is enforced, the member type is not.
  // Defaulting it to string would reject the numbers and booleans the catalog allows.
  if (!out.type && !out.enum && !isUnion) out.type = 'string';
  return out;
}

/**
 * @param {unknown} input the ODP `attributes.input` value
 * @returns {{schema: object, placement: {query: string[], body: string[], path: string[], header: string[]}, flat: boolean, notes: object}}
 */
export function normalizeInput(input) {
  const notes = { union_types: 0, unknown_types: 0, dropped_enum: 0, dropped_bounds: 0, dropped_pattern: 0, dropped_keywords: {}, groups: [] };
  const placement = { query: [], body: [], path: [], header: [] };

  if (!input || typeof input !== 'object') {
    return { schema: { type: 'object', properties: {} }, placement, flat: false, notes };
  }

  // Already a flat object schema: leave placement to the caller (method decides).
  const keys = Object.keys(input);
  const grouped = keys.filter((k) => groupOf(k));
  if (!grouped.length && input.type === 'object' && input.properties) {
    const properties = {};
    for (const [name, spec] of Object.entries(input.properties)) properties[name] = normalizeProperty(spec, notes);
    return {
      schema: { type: 'object', properties, required: Array.isArray(input.required) ? input.required : [] },
      placement,
      flat: true,
      notes,
    };
  }

  const properties = {};
  const required = new Set();
  for (const key of keys) {
    const group = groupOf(key);
    if (!group) { notes.unknown_groups = (notes.unknown_groups || 0) + 1; continue; }
    const block = input[key];
    if (!block || typeof block !== 'object') continue;
    notes.groups.push({ group, key, count: Object.keys(block.properties || {}).length });
    for (const [name, spec] of Object.entries(block.properties || {})) {
      if (properties[name]) { notes.collisions = (notes.collisions || 0) + 1; }
      properties[name] = normalizeProperty(spec, notes);
      placement[group].push(name);
    }
    for (const name of block.required || []) required.add(name);
  }

  return {
    schema: { type: 'object', properties, required: [...required] },
    placement,
    flat: false,
    notes,
  };
}

/** Human-readable coverage summary for a set of normalizeInput() notes. */
export function summarizeNotes(all) {
  const total = all.length;
  const merged = { union_types: 0, unknown_types: 0, dropped_enum: 0, dropped_bounds: 0, dropped_pattern: 0, dropped_format: 0, dropped_keywords: {}, collisions: 0 };
  for (const n of all) {
    for (const k of ['union_types', 'unknown_types', 'dropped_enum', 'dropped_bounds', 'dropped_pattern', 'dropped_format', 'collisions']) {
      merged[k] += n[k] || 0;
    }
    for (const [k, v] of Object.entries(n.dropped_keywords || {})) merged.dropped_keywords[k] = (merged.dropped_keywords[k] || 0) + v;
  }
  return { schemas: total, ...merged };
}
