/**
 * Pure description cleaning and generation functions.
 * No I/O, no side effects.
 */

// Known abbreviations to expand in human names
const ABBREV = new Map([
  ['info', 'Information'],
  ['cfg', 'Config'],
  ['config', 'Config'],
  ['del', 'Delete'],
  ['delete', 'Delete'],
  ['get', 'Get'],
  ['set', 'Set'],
  ['add', 'Add'],
  ['rm', 'Remove'],
  ['rmv', 'Remove'],
  ['upd', 'Update'],
  ['updt', 'Update'],
  ['lst', 'List'],
  ['list', 'List'],
  ['srch', 'Search'],
  ['search', 'Search'],
  ['find', 'Find'],
  ['qry', 'Query'],
  ['query', 'Query'],
  ['fetch', 'Fetch'],
  ['sync', 'Sync'],
  ['async', 'Async'],
  ['auth', 'Auth'],
  ['authz', 'Authorization'],
  ['authn', 'Authentication'],
  ['cred', 'Credential'],
  ['token', 'Token'],
  ['sess', 'Session'],
  ['usr', 'User'],
  ['user', 'User'],
  ['acct', 'Account'],
  ['acc', 'Account'],
  ['org', 'Organization'],
  ['orgs', 'Organizations'],
  ['proj', 'Project'],
  ['projects', 'Projects'],
  ['repo', 'Repository'],
  ['repos', 'Repositories'],
  ['pkg', 'Package'],
  ['pkgs', 'Packages'],
  ['dep', 'Dependency'],
  ['deps', 'Dependencies'],
  ['env', 'Environment'],
  ['envs', 'Environments'],
  ['svc', 'Service'],
  ['svcs', 'Services'],
  ['api', 'API'],
  ['apis', 'APIs'],
  ['url', 'URL'],
  ['uri', 'URI'],
  ['id', 'ID'],
  ['ids', 'IDs'],
  ['uuid', 'UUID'],
  ['key', 'Key'],
  ['keys', 'Keys'],
  ['secret', 'Secret'],
  ['secrets', 'Secrets'],
  ['pwd', 'Password'],
  ['pass', 'Password'],
  ['email', 'Email'],
  ['eml', 'Email'],
  ['msg', 'Message'],
  ['msgs', 'Messages'],
  ['notif', 'Notification'],
  ['notifs', 'Notifications'],
  ['evt', 'Event'],
  ['evts', 'Events'],
  ['log', 'Log'],
  ['logs', 'Logs'],
  ['err', 'Error'],
  ['errs', 'Errors'],
  ['exc', 'Exception'],
  ['db', 'Database'],
  ['dbs', 'Databases'],
  ['tbl', 'Table'],
  ['tbls', 'Tables'],
  ['col', 'Column'],
  ['cols', 'Columns'],
  ['idx', 'Index'],
  ['idxs', 'Indexes'],
  ['qry', 'Query'],
  ['qrys', 'Queries'],
  ['mut', 'Mutation'],
  ['muts', 'Mutations'],
  ['sub', 'Subscription'],
  ['subs', 'Subscriptions'],
  ['res', 'Resource'],
  ['resp', 'Response'],
  ['req', 'Request'],
  ['params', 'Parameters'],
  ['param', 'Parameter'],
  ['args', 'Arguments'],
  ['arg', 'Argument'],
  ['opt', 'Option'],
  ['opts', 'Options'],
  ['settings', 'Settings'],
  ['setting', 'Setting'],
  ['pref', 'Preference'],
  ['prefs', 'Preferences'],
  ['perm', 'Permission'],
  ['perms', 'Permissions'],
  ['role', 'Role'],
  ['roles', 'Roles'],
  ['grp', 'Group'],
  ['grps', 'Groups'],
  ['team', 'Team'],
  ['teams', 'Teams'],
  ['mem', 'Member'],
  ['mems', 'Members'],
  ['inv', 'Invitation'],
  ['invs', 'Invitations'],
  ['tpl', 'Template'],
  ['tpls', 'Templates'],
  ['sch', 'Schedule'],
  ['schs', 'Schedules'],
  ['cron', 'Cron'],
  ['job', 'Job'],
  ['jobs', 'Jobs'],
  ['task', 'Task'],
  ['tasks', 'Tasks'],
  ['wkfl', 'Workflow'],
  ['wkfls', 'Workflows'],
  ['pipe', 'Pipeline'],
  ['pipes', 'Pipelines'],
  ['bld', 'Build'],
  ['blds', 'Builds'],
  ['deploy', 'Deploy'],
  ['deploys', 'Deploys'],
  ['rel', 'Release'],
  ['rels', 'Releases'],
  ['ver', 'Version'],
  ['vers', 'Versions'],
  ['chg', 'Change'],
  ['chgs', 'Changes'],
  ['diff', 'Diff'],
  ['diffs', 'Diffs'],
  ['patch', 'Patch'],
  ['patches', 'Patches'],
  ['mr', 'MergeRequest'],
  ['pr', 'PullRequest'],
  ['cmmt', 'Commit'],
  ['br', 'Branch'],
  ['brs', 'Branches'],
  ['tag', 'Tag'],
  ['tags', 'Tags'],
  ['iss', 'Issue'],
  ['lbl', 'Label'],
  ['lbls', 'Labels'],
  ['ml', 'Milestone'],
  ['mls', 'Milestones'],
  ['wiki', 'Wiki'],
  ['wikis', 'Wikis'],
  ['pg', 'Page'],
  ['pgs', 'Pages'],
  ['doc', 'Document'],
  ['docs', 'Documents'],
  ['file', 'File'],
  ['files', 'Files'],
  ['dir', 'Directory'],
  ['dirs', 'Directories'],
  ['img', 'Image'],
  ['imgs', 'Images'],
  ['vid', 'Video'],
  ['vids', 'Videos'],
  ['aud', 'Audio'],
  ['auds', 'Audios'],
  ['pdf', 'PDF'],
  ['csv', 'CSV'],
  ['json', 'JSON'],
  ['xml', 'XML'],
  ['yaml', 'YAML'],
  ['yml', 'YAML'],
  ['txt', 'Text'],
  ['md', 'Markdown'],
  ['html', 'HTML'],
  ['css', 'CSS'],
  ['js', 'JavaScript'],
  ['ts', 'TypeScript'],
  ['py', 'Python'],
  ['go', 'Go'],
  ['rs', 'Rust'],
  ['java', 'Java'],
  ['cpp', 'C++'],
  ['c', 'C'],
  ['sh', 'Shell'],
  ['bash', 'Bash'],
  ['zsh', 'Zsh'],
  ['ps', 'PowerShell'],
  ['bat', 'Batch'],
  ['cmd', 'Command'],
  ['sql', 'SQL'],
  ['nosql', 'NoSQL'],
  ['redis', 'Redis'],
  ['mongo', 'MongoDB'],
  ['pg', 'PostgreSQL'],
  ['mysql', 'MySQL'],
  ['sqlite', 'SQLite'],
  ['http', 'HTTP'],
  ['https', 'HTTPS'],
  ['ws', 'WebSocket'],
  ['wss', 'WebSocket Secure'],
  ['grpc', 'gRPC'],
  ['rpc', 'RPC'],
  ['rest', 'REST'],
  ['graphql', 'GraphQL'],
  ['gql', 'GraphQL'],
  ['soap', 'SOAP'],
  ['xmlrpc', 'XML-RPC'],
  ['jsonrpc', 'JSON-RPC'],
  ['oauth', 'OAuth'],
  ['oidc', 'OIDC'],
  ['saml', 'SAML'],
  ['jwt', 'JWT'],
  ['jwk', 'JWK'],
  ['jws', 'JWS'],
  ['jwe', 'JWE'],
  ['ssl', 'SSL'],
  ['tls', 'TLS'],
  ['cert', 'Certificate'],
  ['certs', 'Certificates'],
  ['ca', 'CA'],
  ['cas', 'CAs'],
  ['pub', 'Public'],
  ['priv', 'Private'],
  ['pubkey', 'PublicKey'],
  ['privkey', 'PrivateKey'],
  ['sig', 'Signature'],
  ['sigs', 'Signatures'],
  ['enc', 'Encryption'],
  ['dec', 'Decryption'],
  ['hash', 'Hash'],
  ['hashes', 'Hashes'],
  ['hmac', 'HMAC'],
  ['aes', 'AES'],
  ['rsa', 'RSA'],
  ['ecdsa', 'ECDSA'],
  ['ed25519', 'Ed25519'],
  ['sha', 'SHA'],
  ['md5', 'MD5'],
  ['bcrypt', 'Bcrypt'],
  ['scrypt', 'Scrypt'],
  ['pbkdf2', 'PBKDF2'],
  ['argon2', 'Argon2'],
  ['totp', 'TOTP'],
  ['hotp', 'HOTP'],
  ['mfa', 'MFA'],
  ['2fa', '2FA'],
  ['sso', 'SSO'],
  ['ldap', 'LDAP'],
  ['ad', 'ActiveDirectory'],
  ['kerberos', 'Kerberos'],
  ['radius', 'RADIUS'],
  ['tacacs', 'TACACS'],
  ['dns', 'DNS'],
  ['dhcp', 'DHCP'],
  ['ntp', 'NTP'],
  ['snmp', 'SNMP'],
  ['smtp', 'SMTP'],
  ['imap', 'IMAP'],
  ['pop3', 'POP3'],
  ['ftp', 'FTP'],
  ['sftp', 'SFTP'],
  ['ssh', 'SSH'],
  ['scp', 'SCP'],
  ['rsync', 'Rsync'],
  ['tar', 'Tar'],
  ['gz', 'Gzip'],
  ['zip', 'Zip'],
  ['rar', 'Rar'],
  ['7z', '7Zip'],
  ['bz2', 'Bzip2'],
  ['xz', 'XZ'],
  ['lz4', 'LZ4'],
  ['zstd', 'Zstd'],
  ['avro', 'Avro'],
  ['parquet', 'Parquet'],
  ['orc', 'ORC'],
  ['protobuf', 'Protobuf'],
  ['proto', 'Protobuf'],
  ['thrift', 'Thrift'],
  ['capnp', 'Cap\'n Proto'],
  ['flatbuf', 'FlatBuffers'],
  ['msgpack', 'MessagePack'],
  ['cbor', 'CBOR'],
  ['bson', 'BSON'],
  ['ubjson', 'UBJSON'],
  ['ion', 'Ion'],
  ['toml', 'TOML'],
  ['ini', 'INI'],
  ['conf', 'Config'],
  ['dotenv', 'Dotenv'],
]);

function expandAbbrev(word) {
  const lower = word.toLowerCase();
  return ABBREV.get(lower) || word;
}

function toTitleCase(str) {
  return str
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w, i) => {
      if (i === 0) return expandAbbrev(w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
      const lower = w.toLowerCase();
      if (['of', 'the', 'a', 'an', 'and', 'or', 'but', 'for', 'nor', 'on', 'at', 'to', 'from', 'by', 'in', 'with', 'as', 'is'].includes(lower)) {
        return lower;
      }
      return expandAbbrev(w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    })
    .join(' ');
}

/**
 * Strip markdown, HTML, boilerplate headings, collapse whitespace.
 * Keep at most first 2 sentences, hard cap 280 chars, never end mid-word.
 */
export function cleanText(s) {
  if (!s || typeof s !== 'string') return '';
  let text = s;

  // Remove ### and ## headings and their content
  text = text.replace(/##+\s*(Purpose|Parameters|Return|Response|Request|Example|Examples|Note|Notes|Warning|Warnings|Error|Errors|See Also|See also|References?|Reference)\s*:?/gi, '');
  text = text.replace(/##+\s*[^\n]*/g, '');

  // Remove boilerplate phrases anywhere in text
  text = text.replace(/\bReturns? the\b/gi, '');
  text = text.replace(/\bThis endpoint\b/gi, '');
  text = text.replace(/^:\s*/, '');

  // Remove **bold** and *italic*
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1');
  text = text.replace(/\*([^*]+)\*/g, '$1');

  // Remove pipes/tables (markdown tables) - only separator lines
  text = text.replace(/^\s*\|\s*[-:]+\s*\|.*$/gm, '');
  text = text.replace(/\|/g, ' ');

  // Remove HTML tags
  text = text.replace(/<[^>]+>/g, ' ');

  // Remove markdown links/images but keep text
  text = text.replace(/!?\[([^\]]+)\]\([^)]+\)/g, '$1');

  // Remove JSON array brackets in param examples but keep other brackets
  text = text.replace(/\[\s*"[^"]*"\s*(,\s*"[^"]*"\s*)*\]/g, ' ');

  // Remove backticks
  text = text.replace(/`([^`]+)`/g, '$1');

  // Remove bullet points markers
  text = text.replace(/^[\s]*[-*+]\s+/gm, '');
  text = text.replace(/^\s*\d+\.\s+/gm, '');

  // Collapse whitespace
  text = text.replace(/\s+/g, ' ').trim();

  // Split into sentences (simple heuristic)
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const firstTwo = sentences.slice(0, 2).join(' ').trim();

  // Hard cap at 280 chars, never mid-word
  if (firstTwo.length <= 280) return firstTwo;
  const capped = firstTwo.slice(0, 280);
  const lastSpace = capped.lastIndexOf(' ');
  return lastSpace > 0 ? capped.slice(0, lastSpace) : capped.slice(0, 280);
}

/**
 * Build a short Title Case name from the path.
 * Drop /api, /v1, {placeholders}, ids; take last 1-2 meaningful segments.
 * Expand known abbreviations. Never return string containing / or _.
 */
export function humanName(endpoint) {
  const path = endpoint.path || endpoint.name || '';
  const method = (endpoint.method || 'GET').toUpperCase();
  const existingName = endpoint.name || '';

  // If existing name is already human (no / or _), use it as base
  const isHuman = (s) => s && !s.includes('/') && !s.includes('_') && s.length > 2 && !s.startsWith('/');
  if (isHuman(existingName) && !existingName.startsWith('/')) {
    return toTitleCase(existingName.replace(/[_-]/g, ' ')).slice(0, 100);
  }

  // Extract segments from path
  const segments = path
    .split('/')
    .map(s => s.trim())
    .filter(s => s && !s.startsWith('{') && !s.startsWith(':') && !/^\d+$/.test(s))
    .filter(s => !['api', 'v1', 'v2', 'v3', 'v4', 'rest', 'graphql', 'grpc'].includes(s.toLowerCase()));

  if (segments.length === 0) {
    // Fallback: category + method
    const cat = endpoint.category || 'Uncategorized';
    const verb = methodVerb(method);
    return toTitleCase(`${verb} ${cat}`).slice(0, 100);
  }

  // Take last 1-2 meaningful segments
  const meaningful = segments.slice(-2);
  let name = meaningful.join(' ');

  // Clean up: replace separators, expand abbreviations
  name = name.replace(/[_-]/g, ' ');
  name = toTitleCase(name);

  // Prepend verb from method if name doesn't start with one
  const verb = methodVerb(method);
  const startsWithVerb = ['Get', 'Create', 'Update', 'Delete', 'List', 'Search', 'Find', 'Fetch', 'Add', 'Remove', 'Set', 'Call', 'Execute', 'Run', 'Trigger', 'Submit', 'Send', 'Receive', 'Read', 'Write', 'Post', 'Put', 'Patch'].some(v => name.startsWith(v));
  if (!startsWithVerb) {
    name = `${verb} ${name}`;
  }

  return name.slice(0, 100);
}

function methodVerb(method) {
  switch (method) {
    case 'GET': return 'Read';
    case 'POST': return 'Create';
    case 'DELETE': return 'Delete';
    case 'PATCH':
    case 'PUT': return 'Update';
    default: return 'Call';
  }
}

/**
 * From input_schema: "Takes username (required), limit." or "No input." Cap 90 chars.
 */
export function paramSummary(endpoint) {
  const input = endpoint.input;
  if (!input || typeof input !== 'object') return 'No input.';

  const { schema } = normalizeInputForSummary(input);
  const props = schema.properties || {};
  const required = new Set(schema.required || []);

  if (Object.keys(props).length === 0) return 'No input.';

  const parts = [];
  for (const [name, spec] of Object.entries(props)) {
    const req = required.has(name) ? ' (required)' : '';
    const desc = spec.description ? ` ${spec.description}` : '';
    parts.push(`${name}${req}${desc}`);
    if (parts.join(', ').length > 80) break;
  }

  let summary = `Takes ${parts.join(', ')}.`;
  if (summary.length > 90) {
    summary = summary.slice(0, 87).trim();
    const lastSpace = summary.lastIndexOf(' ');
    if (lastSpace > 0) summary = summary.slice(0, lastSpace);
    summary += '...';
  }
  return summary;
}

// Simplified normalizeInput for summary (no I/O, no notes)
function normalizeInputForSummary(input) {
  if (!input || typeof input !== 'object') {
    return { schema: { type: 'object', properties: {}, required: [] } };
  }

  const keys = Object.keys(input);
  const grouped = keys.filter(k => ['queryParams', 'queryparams', 'query', 'body', 'bodyParams', 'bodyparams', 'json', 'requestBody', 'pathParams', 'pathparams', 'path', 'headers', 'header', 'headerParams'].includes(k));

  if (!grouped.length && input.type === 'object' && input.properties) {
    return {
      schema: {
        type: 'object',
        properties: input.properties,
        required: Array.isArray(input.required) ? input.required : [],
      },
    };
  }

  const properties = {};
  const required = new Set();

  for (const key of keys) {
    const block = input[key];
    if (!block || typeof block !== 'object') continue;
    for (const [name, spec] of Object.entries(block.properties || {})) {
      properties[name] = spec;
    }
    for (const name of block.required || []) required.add(name);
  }

  return { schema: { type: 'object', properties, required: [...required] } };
}

/**
 * One sentence: verb from method, human name, provider name, param summary.
 * Must be unique per endpoint when path is unique.
 */
export function summarize(endpoint, providerName) {
  const method = (endpoint.method || 'GET').toUpperCase();
  const verb = methodVerb(method);
  const hName = humanName(endpoint);
  const pName = providerName || endpoint.provider_id || 'Unknown';
  const params = paramSummary(endpoint);

  let sentence = `${verb} ${hName} via ${pName} — ${params}`;
  // Cap at 320 chars
  if (sentence.length > 320) {
    sentence = sentence.slice(0, 317).trim();
    const lastSpace = sentence.lastIndexOf(' ');
    if (lastSpace > 0) sentence = sentence.slice(0, lastSpace);
    sentence += '...';
  }
  return sentence;
}

/**
 * If provider description is short (<30 chars) or boilerplate, synthesize from top categories and endpoint count.
 */
export function providerDescription(provider, endpoints) {
  const existing = provider.description || '';
  const STOPWORDS = new Set([
    'api', 'rest', 'graphql', 'service', 'platform', 'data', 'integration',
    'unified', 'multi', 'social', 'search', 'analytics', 'marketing', 'seo',
    'ecommerce', 'finance', 'crypto', 'defi', 'blockchain', 'ai', 'llm',
    'scraping', 'web', 'automation', 'infrastructure', 'cloud', 'database',
    'storage', 'queue', 'event', 'email', 'sms', 'auth', 'security', 'log',
    'metric', 'monitor', 'dashboard', 'report', 'map', 'geo', 'location',
    'weather', 'news', 'feed', 'content', 'post', 'comment', 'review',
    'product', 'order', 'payment', 'transaction', 'pricing', 'plan',
    'model', 'prediction', 'vector', 'embedding', 'rag', 'ml', 'serverless',
    'devops', 'ci', 'cd', 'pipeline', 'workflow', 'orchestration',
    'notification', 'push', 'identity', 'access', 'permission', 'role',
    'policy', 'compliance', 'audit', 'trace', 'alert', 'visualization',
    'chart', 'graph', 'navigation', 'route', 'direction', 'distance',
    'timezone', 'forecast', 'article', 'blog', 'rating', 'recommendation',
    'personalization', 'index', 'rank', 'score', 'match', 'similar', 'related',
    'trend', 'popular', 'feature', 'catalog', 'inventory', 'billing', 'invoice',
    'subscription', 'discount', 'coupon', 'promo', 'loyalty', 'reward',
    'point', 'badge', 'achievement', 'gamification', 'leaderboard', 'ranking',
    'competition', 'tournament', 'game', 'player', 'team', 'league', 'season',
    'schedule', 'fixture', 'result', 'statistic', 'insight', 'intelligence',
    'bi', 'kpi', 'dimension', 'filter', 'segment', 'cohort', 'funnel',
    'retention', 'churn', 'conversion', 'attribution', 'roi', 'ltv', 'cac',
    'arr', 'mrr', 'revenue', 'profit', 'margin', 'cost', 'expense', 'budget',
    'forecast', 'actual', 'variance', 'analysis', 'simulation', 'optimization',
    'decision', 'action', 'process', 'task', 'job', 'step', 'stage', 'phase',
    'gate', 'approval', 'review', 'rule', 'condition', 'trigger', 'signal',
    'message', 'webhook', 'callback', 'connector', 'adapter', 'bridge',
    'gateway', 'proxy', 'balancer', 'cdn', 'edge', 'origin', 'cache',
    'stream', 'topic', 'partition', 'replica', 'cluster', 'node', 'pod',
    'container', 'deployment', 'release', 'build', 'test', 'lint', 'scan',
    'vulnerability', 'patch', 'update', 'upgrade', 'rollback', 'scale', 'autoscale',
    'hpa', 'vpa', 'autoscaler', 'pool', 'machine', 'instance', 'region', 'zone',
    'availability', 'network', 'subnet', 'firewall', 'dns', 'ssl', 'tls',
    'certificate', 'secret', 'config', 'configmap', 'volume', 'persistent',
    'claim', 'storage', 'class', 'backup', 'snapshot', 'restore', 'disaster',
    'recovery', 'business', 'continuity', 'high', 'failover', 'replication',
    'sharding', 'indexing', 'query', 'explain', 'analyze', 'vacuum', 'reindex',
    'statistics', 'estimate', 'rows', 'bytes', 'blocks', 'pages', 'buffers',
    'hit', 'ratio', 'miss', 'eviction', 'write', 'read', 'latency',
    'throughput', 'iops', 'bandwidth', 'connection', 'transaction', 'isolation',
    'lock', 'deadlock', 'wait', 'block', 'queue', 'lag', 'slot', 'wal',
    'checkpoint', 'bgwriter', 'autovacuum', 'launcher', 'worker', 'backend',
    'frontend', 'pooler', 'bouncer', 'pgbouncer', 'pgpool', 'haproxy', 'nginx',
    'envoy', 'traefik', 'caddy', 'apache', 'lighttpd', 'varnish', 'squid',
    'keepalived', 'vrrp', 'heartbeat', 'pacemaker', 'corosync', 'drbd', 'iscsi',
    'nfs', 'smb', 'cifs', 'gluster', 'ceph', 'rook', 'longhorn', 'openebs',
    'rancher', 'k3s', 'k8s', 'kubernetes', 'docker', 'containerd', 'crio',
    'podman', 'buildah', 'skopeo', 'crane', 'kaniko', 'buildkit', 'buildx',
    'dockerfile', 'compose', 'swarm', 'stack', 'label', 'annotation', 'taint',
    'toleration', 'affinity', 'selector', 'topology', 'spread', 'priority',
    'preemption', 'qos', 'resource', 'limit', 'request', 'quota', 'range',
    'namespace', 'cluster', 'role', 'binding', 'subject', 'user', 'group',
    'account', 'token', 'signing', 'kubeconfig', 'context', 'auth', 'authorization',
    'authentication', 'admission', 'validating', 'mutating', 'initializer',
    'controller', 'operator', 'crd', 'custom', 'resource', 'definition',
    'version', 'conversion', 'finalizer', 'owner', 'reference', 'field',
    'metadata', 'name', 'uid', 'generation', 'scope', 'namespaced', 'singular',
    'plural', 'categories', 'served', 'default', 'subresources', 'scale',
    'status', 'conditions', 'observed', 'generation', 'ready', 'available',
    'progressing', 'degraded', 'paused', 'suspended', 'failed', 'succeeded',
    'completed', 'running', 'pending', 'terminating', 'terminated', 'unknown',
    'error', 'warning', 'info', 'debug',
  ]);
  const words = existing.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const isBoilerplate = existing.length < 30 || words.some(w => STOPWORDS.has(w));
  if (isBoilerplate) {
    const catCounts = new Map();
    for (const e of endpoints) {
      if (e.provider_id === provider.id) {
        const cat = e.category || 'uncategorized';
        catCounts.set(cat, (catCounts.get(cat) || 0) + 1);
      }
    }
    const topCats = [...catCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([cat]) => toTitleCase(cat))
      .join(', ');
    const count = endpoints.filter(e => e.provider_id === provider.id).length;
    return `${provider.name || provider.id} provides ${count} endpoints across ${topCats}.`;
  }
  return existing.slice(0, 2000);
}

/**
 * Returns new catalog with names/descriptions replaced and description_source field.
 * Dedupes identical descriptions by appending endpoint subject.
 */
export function describeCatalog(catalog) {
  const providers = [...(catalog.providers || [])];
  const endpoints = [...(catalog.endpoints || [])];
  const categories = [...(catalog.categories || [])];

  // Build provider map for name lookup
  const providerMap = new Map(providers.map(p => [p.id, p]));

  // First pass: clean descriptions and generate names
  const descGroups = new Map(); // cleaned description -> [endpoint indices]
  const endpointResults = endpoints.map((e, idx) => {
    const provider = providerMap.get(e.provider_id) || { name: e.provider_id, description: '' };
    const cleanedDesc = cleanText(e.description || '');
    const isBoilerplate = /###\s*(Purpose|Parameters|Return)/i.test(e.description || '') ||
      /^(Returns? the|This endpoint)/i.test((e.description || '').trim()) ||
      cleanedDesc.length < 30;
    const needsDerived = isBoilerplate || (e.name && e.name.startsWith('/'));

    let newName = e.name;
    let newDesc = e.description;
    let source = 'upstream';

    if (needsDerived) {
      newName = humanName(e);
      newDesc = summarize(e, provider.name);
      source = 'derived';
    } else if (cleanedDesc !== (e.description || '')) {
      newDesc = cleanedDesc;
      source = 'cleaned';
    }

    // Track for deduplication
    const key = newDesc.toLowerCase().trim();
    if (!descGroups.has(key)) descGroups.set(key, []);
    descGroups.get(key).push(idx);

    return { ...e, name: newName, description: newDesc, description_source: source };
  });

  // Second pass: deduplicate descriptions
  for (const [desc, indices] of descGroups) {
    if (indices.length > 1) {
      for (let i = 0; i < indices.length; i++) {
        const idx = indices[i];
        const e = endpoints[idx];
        const res = endpointResults[idx];
        if (res.description_source === 'derived' || res.description_source === 'cleaned') {
          // Append distinguishing context from path/tags
          const pathParts = (e.path || '').split('/').filter(s => s && !s.startsWith('{') && !s.startsWith(':') && !/^\d+$/.test(s));
          const context = pathParts.slice(-1)[0] || e.category || `endpoint ${i + 1}`;
          res.description = `${res.description} (${context})`;
          if (res.description.length > 320) {
            res.description = res.description.slice(0, 317).trim() + '...';
          }
        }
      }
    }
  }

  // Update provider descriptions
  const newProviders = providers.map(p => ({
    ...p,
    description: providerDescription(p, endpoints),
  }));

  return {
    ...catalog,
    providers: newProviders,
    endpoints: endpointResults,
    categories,
  };
}