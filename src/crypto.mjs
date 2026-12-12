import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';

let _key = null;
let _configured = false;

function parseSecret() {
  const raw = process.env.OPENOID_SECRET;
  if (!raw) return null;
  // Accept 64-char hex (32 bytes) or base64 (44 chars for 32 bytes)
  if (/^[0-9a-f]{64}$/i.test(raw)) return Buffer.from(raw, 'hex');
  if (/^[A-Za-z0-9+/]{43}=?$/.test(raw) || /^[A-Za-z0-9+/]{44}$/.test(raw)) {
    try {
      const buf = Buffer.from(raw, 'base64');
      if (buf.length === 32) return buf;
    } catch { /* fall through */ }
  }
  // Derive from any string using SHA-256 so operators can use a passphrase
  return createHash('sha256').update(raw).digest();
}

function getKey() {
  if (_key) return _key;
  _key = parseSecret();
  _configured = !!_key;
  return _key;
}

export function isConfigured() {
  getKey(); // initializes _configured
  return _configured;
}

function assertConfigured() {
  if (!isConfigured()) {
    const err = new Error('BYOK encryption is not configured');
    err.code = 'byok_unavailable';
    throw err;
  }
}

/**
 * Encrypt plaintext with AES-256-GCM.
 * Returns "v1.<iv b64>.<tag b64>.<ct b64>"
 */
export function seal(plaintext) {
  assertConfigured();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', _key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('base64')}.${tag.toString('base64')}.${ct.toString('base64')}`;
}

/**
 * Decrypt a value produced by seal().
 * Returns the original plaintext string.
 */
export function open(sealed) {
  assertConfigured();
  if (typeof sealed !== 'string' || !sealed.startsWith('v1.')) {
    const err = new Error('Invalid sealed format');
    err.code = 'byok_invalid_format';
    throw err;
  }
  const parts = sealed.split('.');
  if (parts.length !== 4) {
    const err = new Error('Invalid sealed format');
    err.code = 'byok_invalid_format';
    throw err;
  }
  const [, ivB64, tagB64, ctB64] = parts;
  let iv, tag, ct;
  try {
    iv = Buffer.from(ivB64, 'base64');
    tag = Buffer.from(tagB64, 'base64');
    ct = Buffer.from(ctB64, 'base64');
  } catch {
    const err = new Error('Invalid sealed encoding');
    err.code = 'byok_invalid_format';
    throw err;
  }
  if (iv.length !== 12 || tag.length !== 16) {
    const err = new Error('Invalid sealed parameters');
    err.code = 'byok_invalid_format';
    throw err;
  }
  const decipher = createDecipheriv('aes-256-gcm', _key, iv);
  decipher.setAuthTag(tag);
  let pt;
  try {
    pt = Buffer.concat([decipher.update(ct), decipher.final()]);
  } catch (e) {
    const err = new Error('Authentication failed');
    err.code = 'byok_auth_failed';
    throw err;
  }
  return pt.toString('utf8');
}

// Never expose the key
export const __testOnly = { getKey: () => _key };