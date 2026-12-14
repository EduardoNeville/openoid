// Executor for HTTP-connector catalog endpoints: one upstream request built from
// a frozen spec, a provider record and validated input.
//
//   executeHttp({ spec, provider, input }) -> { status, url, body }
//
// Errors are ToolError (src/tools.mjs) so core.mjs keeps the code and refunds:
//   provider_not_configured | upstream_error | timeout | blocked_target | invalid_spec
import { assertPublicUrl, ToolError } from './tools.mjs';
import { PROVIDER_CONFIG, DEFAULT_PROVIDER_CONFIG } from './providers.config.mjs';

const USER_AGENT = 'OpenoidBot/0.1 (+self-hosted; contact: local)';
const MAX_BYTES = 1_000_000;
const TIMEOUT_MS = 20_000;
const MAX_REDIRECTS = 5;

const fail = (code, message, details) => new ToolError(code, message, details);

async function readCapped(res) {
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body ?? []) {
    const buf = Buffer.from(chunk);
    chunks.push(buf);
    size += buf.length;
    if (size >= MAX_BYTES) return { text: Buffer.concat(chunks).subarray(0, MAX_BYTES).toString('utf8'), truncated: true };
  }
  return { text: Buffer.concat(chunks).toString('utf8'), truncated: false };
}

const redact = (href, secret) => (secret ? href.split(secret).join('[redacted]').split(encodeURIComponent(secret)).join('[redacted]') : href);

export async function executeHttp({ spec, provider, input, credential = null }) {
  const p = provider || {};
  const s = spec || {};
  const cfg = PROVIDER_CONFIG[p.id] ?? DEFAULT_PROVIDER_CONFIG ?? null;
  // A curated endpoint may live on a sibling host (DefiLlama serves its free API
  // from four origins), so the spec can pin its own base.
  const baseUrl = s.base_url || p.base_url || cfg?.base_url || null;
  const auth = p.auth ?? cfg?.auth ?? null;
  const fields = input && typeof input === 'object' ? input : {};

  // ------------------------------------------------------------ configuration
  if (!baseUrl) throw fail('provider_not_configured', `${p.id || 'provider'} has no upstream base_url`, { reason: 'no_base_url' });
  if (!auth) throw fail('provider_not_configured', `${p.id || 'provider'} has no auth scheme`, { reason: 'no_auth' });

  const style = auth.in;
  if (!['header', 'query', 'bearer', 'none'].includes(style)) {
    throw fail('provider_not_configured', `unsupported auth style ${style}`, { reason: 'unsupported_auth_style' });
  }
  let secret = null;
  if (style === 'header' || style === 'query') {
    if (!auth.name) throw fail('provider_not_configured', `${p.id} auth has no ${style} name`, { reason: 'no_auth_param_name' });
  }
  if (style !== 'none') {
    if (!auth.env) throw fail('provider_not_configured', `${p.id} auth has no env var configured`, { reason: 'no_auth_env' });
    // Prefer account credential (BYOK), fall back to environment variable
    secret = credential ?? process.env[auth.env];
    if (!secret) throw fail('provider_not_configured', `missing credential ${auth.env}`, { reason: 'missing_credential', env: auth.env });
  }

  // ------------------------------------------------------------ spec
  const method = String(s.method || '').toUpperCase();
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'].includes(method)) {
    throw fail('invalid_spec', 'unsupported spec.method', { method: s.method ?? null });
  }
  if (typeof s.path !== 'string' || !s.path) throw fail('invalid_spec', 'spec.path must be a non-empty string', { path: s.path ?? null });
  for (const key of ['query', 'body', 'pathParams']) {
    if (s[key] != null && !Array.isArray(s[key])) throw fail('invalid_spec', `spec.${key} must be an array`, { field: key });
  }
  const queryNames = s.query ?? [];
  const bodyNames = s.body ?? [];
  const pathNames = s.pathParams ?? [];
  const queryMap = s.queryMap ?? null;
  if (queryMap !== null && (typeof queryMap !== 'object' || Array.isArray(queryMap))) {
    throw fail('invalid_spec', 'spec.queryMap must be an object', { field: 'queryMap' });
  }

  // ------------------------------------------------------------ URL
  let suffix = s.path.startsWith('/') ? s.path : `/${s.path}`;
  for (const name of pathNames) {
    const value = fields[name];
    if (value === undefined || value === null || value === '') {
      throw fail('invalid_spec', `missing path parameter ${name}`, { param: name });
    }
    const encoded = encodeURIComponent(String(value));
    suffix = suffix.split(`{${name}}`).join(encoded).split(`:${name}`).join(encoded);
  }
  if (/\{[^}]+\}/.test(suffix)) throw fail('invalid_spec', 'spec.path has an unresolved placeholder', { path: s.path });

  let url;
  try {
    url = new URL(baseUrl.replace(/\/+$/, '') + suffix);
  } catch {
    throw fail('invalid_spec', 'base_url + spec.path is not a valid URL', { base_url: baseUrl, path: s.path });
  }
  for (const name of queryNames) {
    const value = fields[name];
    if (value === undefined || value === null) continue;
    // A curated endpoint may expose the tool's parameter name while the upstream
    // uses another (MobyRick's MCP `query` is the HTTP `q`).
    const param = typeof queryMap?.[name] === 'string' && queryMap[name] ? queryMap[name] : name;
    for (const item of Array.isArray(value) ? value : [value]) url.searchParams.append(param, String(item));
  }

  // ------------------------------------------------------------ request head
  const headers = { 'user-agent': USER_AGENT, accept: 'application/json, */*' };
  if (style === 'header') headers[auth.name] = `${auth.prefix ?? ''}${secret}`;
  else if (style === 'bearer') headers.authorization = `Bearer ${secret}`;
  else if (style === 'query') {
    // shortcut: plain-http base_url is rejected rather than allowed, so the key
    // never travels in clear text; upgrade path is a TLS-terminating proxy.
    if (url.protocol !== 'https:') {
      throw fail('provider_not_configured', 'refusing to send a query credential over plain http', { reason: 'insecure_query_auth', base_url: baseUrl });
    }
    url.searchParams.set(auth.name, secret);
  }

  let payload;
  if (method !== 'GET' && bodyNames.length) {
    payload = {};
    for (const name of bodyNames) if (fields[name] !== undefined) payload[name] = fields[name];
    headers['content-type'] = 'application/json';
  }

  // ------------------------------------------------------------ request
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let current = url;
  let httpMethod = method;
  let res;
  for (let hop = 0; ; hop++) {
    await assertPublicUrl(current);
    try {
      res = await fetch(current, {
        method: httpMethod,
        headers,
        body: payload ? JSON.stringify(payload) : undefined,
        redirect: 'manual',
        signal,
      });
    } catch (err) {
      if (err.name === 'TimeoutError' || err.name === 'AbortError') {
        throw fail('timeout', `upstream did not answer within ${TIMEOUT_MS}ms`, { url: redact(current.href, secret) });
      }
      throw fail('upstream_error', 'upstream request failed', { status: 0, body: `${err.name}: ${err.message}` });
    }

    const location = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (!location) break;
    await res.body?.cancel().catch(() => {});
    if (hop >= MAX_REDIRECTS) throw fail('upstream_error', 'too many upstream redirects', { status: res.status, body: '' });
    const next = new URL(location, current);
    // Same-origin only: a cross-origin redirect would hand the credential to a host we did not vet.
    if (next.origin !== current.origin) {
      throw fail('upstream_error', 'refusing a cross-origin redirect', { status: res.status, body: `location: ${location}`.slice(0, 500) });
    }
    if (current.protocol === 'https:' && next.protocol !== 'https:') {
      throw fail('upstream_error', 'refusing an https to http downgrade', { status: res.status, body: `location: ${location}`.slice(0, 500) });
    }
    if (httpMethod !== 'GET' && (res.status === 301 || res.status === 302 || res.status === 303)) {
      httpMethod = 'GET';
      payload = undefined;
      delete headers['content-type'];
    }
    current = next;
  }

  // ------------------------------------------------------------ response
  let text = '';
  let truncated = false;
  try {
    ({ text, truncated } = await readCapped(res));
  } catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') throw fail('timeout', `upstream body exceeded ${TIMEOUT_MS}ms`, { url: redact(current.href, secret) });
    throw fail('upstream_error', 'reading the upstream body failed', { status: res.status, body: `${err.name}: ${err.message}` });
  }

  if (!res.ok) throw fail('upstream_error', `upstream responded ${res.status}`, { status: res.status, body: text.slice(0, 500) });

  let body = text;
  if (!truncated) {
    const head = text.trimStart()[0];
    if (head === '{' || head === '[') {
      try { body = JSON.parse(text); } catch { body = text; }
    }
  }
  return { status: res.status, url: redact(current.href, secret), body };
}
