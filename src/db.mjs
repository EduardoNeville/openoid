import { DatabaseSync } from 'node:sqlite';
import { randomUUID, createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const SCHEMA = `
create table if not exists providers (
  id text primary key,
  name text not null,
  description text not null,
  url text,
  docs_url text,
  base_url text,
  auth text
);

create table if not exists categories (
  id text primary key,
  name text not null,
  description text
);

create table if not exists endpoints (
  id text primary key,
  provider_id text not null references providers(id),
  name text not null,
  description text not null,
  price_micros integer not null,
  category text not null,
  tags text not null default '[]',
  input_schema text not null,
  handler text not null,
  kind text not null default 'native',
  spec text,
  source text,
  upstream_id text,
  retired integer not null default 0,
  price_type text
);

create table if not exists meta (
  k text primary key,
  v text
);

create table if not exists accounts (
  id text primary key,
  email text unique,
  key_hash text unique not null,
  key_prefix text not null,
  balance_micros integer not null default 0,
  created_at text not null
);

create table if not exists sessions (
  id text primary key,
  account_id text not null references accounts(id),
  token_hash text unique not null,
  created_at text not null,
  expires_at text not null,
  last_seen_at text not null
);

create table if not exists submissions (
  id text primary key,
  account_id text not null references accounts(id),
  name text not null,
  repo_url text not null,
  homepage_url text,
  transport text not null,
  tools_json text not null,
  needs_provider_key integer not null default 0,
  license text not null,
  notes text,
  status text not null default 'pending',
  created_at text not null
);

create index if not exists sessions_account on sessions(account_id);
create index if not exists submissions_account on submissions(account_id, created_at desc);

create table if not exists runs (
  id text primary key,
  account_id text not null references accounts(id),
  endpoint_id text not null references endpoints(id),
  status text not null,
  cost_micros integer not null,
  input text not null,
  output text,
  error text,
  idem_key text,
  created_at text not null,
  finished_at text,
  elapsed_ms integer
);

create unique index if not exists runs_idem on runs(account_id, idem_key) where idem_key is not null;

create table if not exists ledger (
  id integer primary key autoincrement,
  account_id text not null references accounts(id),
  delta_micros integer not null,
  reason text not null,
  run_id text,
  created_at text not null
);

create table if not exists provider_keys (
  account_id text not null references accounts(id),
  provider_id text not null,
  sealed text not null,
  key_last4 text not null,
  created_at text not null,
  primary key (account_id, provider_id)
);

create index if not exists runs_account on runs(account_id, created_at desc);
create index if not exists ledger_account on ledger(account_id, id desc);
`;

// Columns added after v0.1 - applied in place so an existing database upgrades.
const MIGRATIONS = [
  // The production SQLite volume predates publishing: add the columns in place.
  ['accounts', 'password_hash', 'text'],
  ['accounts', 'publisher_name', 'text'],
  ['providers', 'base_url', 'text'],
  ['providers', 'auth', 'text'],
  ['endpoints', 'kind', "text not null default 'native'"],
  ['endpoints', 'spec', 'text'],
  ['endpoints', 'source', 'text'],
  ['endpoints', 'upstream_id', 'text'],
  ['endpoints', 'retired', 'integer not null default 0'],
  ['endpoints', 'price_type', 'text'],
  ['provider_keys', 'account_id', 'text not null'],
  ['provider_keys', 'provider_id', 'text not null'],
  ['provider_keys', 'sealed', 'text not null'],
  ['provider_keys', 'key_last4', 'text not null'],
  ['provider_keys', 'created_at', 'text not null'],
];

function migrate(db) {
  for (const [table, column, decl] of MIGRATIONS) {
    const cols = db.prepare(`pragma table_info(${table})`).all().map((c) => c.name);
    if (!cols.includes(column)) db.exec(`alter table ${table} add column ${column} ${decl}`);
  }
  // Ensure provider_keys table exists with primary key (SQLite doesn't support ALTER TABLE ADD PRIMARY KEY)
  const pkCols = db.prepare(`pragma table_info(provider_keys)`).all().map((c) => c.name);
  if (!pkCols.length) {
    db.exec(`create table provider_keys (
      account_id text not null references accounts(id),
      provider_id text not null,
      sealed text not null,
      key_last4 text not null,
      created_at text not null,
      primary key (account_id, provider_id)
    )`);
  }
  db.exec('create index if not exists endpoints_provider on endpoints(provider_id)');
  db.exec('create index if not exists endpoints_category on endpoints(category)');
  db.exec('create index if not exists endpoints_source on endpoints(source)');
}

export function open(path = 'data/openoid.db') {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('pragma journal_mode = wal');
  db.exec('pragma foreign_keys = on');
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

export function tx(db, fn) {
  db.exec('begin immediate');
  try {
    const out = fn();
    db.exec('commit');
    return out;
  } catch (err) {
    try { db.exec('rollback'); } catch { /* already rolled back */ }
    throw err;
  }
}

export const nowIso = () => new Date().toISOString();

export function hashKey(key) {
  return createHash('sha256').update(key).digest('hex');
}

export function newKey(prefix = 'ok') {
  const raw = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '').slice(0, 16);
  return `${prefix}_${raw}`;
}

export function createAccount(db, { email = null, balanceMicros = 0, prefix = 'ok', passwordHash = null } = {}) {
  const key = newKey(prefix);
  const id = `acct_${randomUUID().slice(0, 12)}`;
  db.prepare(
    'insert into accounts (id, email, key_hash, key_prefix, balance_micros, created_at, password_hash) values (?,?,?,?,?,?,?)'
  ).run(id, email, hashKey(key), key.slice(0, 10), balanceMicros, nowIso(), passwordHash);
  return { id, key };
}
