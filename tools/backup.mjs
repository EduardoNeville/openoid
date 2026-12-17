#!/usr/bin/env node
// Daily snapshot of the Openoid SQLite DB and env files.
// The DB is copied with VACUUM INTO (consistent with an active WAL), never a raw file copy.
// Env file contents are never printed.
import { DatabaseSync } from 'node:sqlite';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const DEFAULT_KEEP = 14;
const DATE_DIR = /^\d{4}-\d{2}-\d{2}$/;
const VACUUM_INTO_SCRIPT = `
const { DatabaseSync } = require('node:sqlite');
const { existsSync } = require('node:fs');
const [src, dst] = process.argv.slice(1);
if (!existsSync(src)) {
  console.error('source database not found: ' + src);
  process.exit(1);
}
const db = new DatabaseSync(src);
try {
  db.exec('pragma busy_timeout = 10000');
  db.exec("vacuum into '" + dst.replace(/'/g, "''") + "'");
} finally {
  db.close();
}
`.trim();

function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function readConfig(env = process.env) {
  const date = localDate();
  const mode = env.OPENOID_BACKUP_MODE || 'container';
  if (mode !== 'local' && mode !== 'container') {
    throw new Error(`OPENOID_BACKUP_MODE must be "local" or "container", got "${mode}"`);
  }
  const keep = Number(env.OPENOID_BACKUP_KEEP ?? DEFAULT_KEEP);
  if (!Number.isInteger(keep) || keep < 1) {
    throw new Error('OPENOID_BACKUP_KEEP must be a positive integer');
  }
  const snapshotRoot = env.OPENOID_BACKUP_DIR || join(homedir(), 'openoid-backups');
  return {
    date,
    mode,
    keep,
    snapshotRoot,
    snapshotDir: join(snapshotRoot, date),
    dbPath: env.OPENOID_DB || 'data/openoid.db',
    container: env.OPENOID_BACKUP_CONTAINER || 'openoid',
    containerDb: env.OPENOID_BACKUP_CONTAINER_DB || '/app/data/openoid.db',
    docker: env.OPENOID_BACKUP_DOCKER || 'docker',
    sharedEnv: env.OPENOID_BACKUP_SHARED_ENV || join(homedir(), '.config/openoid-shared/env'),
    secretEnv: env.OPENOID_BACKUP_SECRET_ENV || join(homedir(), '.config/openoid-secret/env'),
  };
}

function vacuumLocal(source, target) {
  if (!existsSync(source) || !statSync(source).isFile()) {
    throw new Error(`source database not found: ${source}`);
  }
  const db = new DatabaseSync(source);
  try {
    db.exec('pragma busy_timeout = 10000');
    db.exec(`vacuum into '${target.replace(/'/g, "''")}'`);
  } finally {
    db.close();
  }
}

function docker(cfg, args) {
  return execFileSync(cfg.docker, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function vacuumContainer(cfg, target) {
  const tmp = `/tmp/openoid-backup-${cfg.date}-${randomUUID().slice(0, 8)}.db`;
  try {
    docker(cfg, ['exec', cfg.container, 'node', '-e', VACUUM_INTO_SCRIPT, cfg.containerDb, tmp]);
    docker(cfg, ['cp', `${cfg.container}:${tmp}`, target]);
  } finally {
    try {
      docker(cfg, ['exec', cfg.container, 'rm', '-f', tmp]);
    } catch { /* temp cleanup is best effort */ }
  }
}

function checkIntegrity(snapshot) {
  const db = new DatabaseSync(snapshot);
  try {
    const row = db.prepare('pragma integrity_check').get();
    if (row?.integrity_check !== 'ok') {
      throw new Error(`snapshot integrity_check failed: ${row?.integrity_check}`);
    }
  } finally {
    db.close();
  }
}

function hasSecret(file) {
  try {
    return readFileSync(file, 'utf8').split('\n')
      .some((line) => /^\s*(export\s+)?OPENOID_SECRET\s*=/.test(line));
  } catch {
    return false;
  }
}

function copyEnvFile(source, target, label, warnings, warnIfMissing = true) {
  if (!existsSync(source) || !statSync(source).isFile()) {
    if (warnIfMissing) warnings.push(`${label} not found at ${source}`);
    return false;
  }
  copyFileSync(source, target);
  chmodSync(target, 0o600);
  return true;
}

function copyEnvFiles(cfg, snapshotDir, warnings) {
  const copied = [];
  const sharedTarget = join(snapshotDir, 'openoid-shared.env');
  if (copyEnvFile(cfg.sharedEnv, sharedTarget, 'shared env', warnings)) copied.push('openoid-shared.env');

  const secretTarget = join(snapshotDir, 'openoid-secret.env');
  if (copyEnvFile(cfg.secretEnv, secretTarget, 'secret env', warnings, false)) {
    copied.push('openoid-secret.env');
  } else if (hasSecret(cfg.sharedEnv)) {
    warnings.push(`secret env not found at ${cfg.secretEnv}; OPENOID_SECRET is still in the shared env (saved as openoid-shared.env) until the secret split`);
  } else {
    warnings.push(`OPENOID_SECRET was not backed up: no secret env at ${cfg.secretEnv}`);
  }
  return copied;
}

function pruneOld(cfg) {
  const dated = readdirSync(cfg.snapshotRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && DATE_DIR.test(entry.name))
    .map((entry) => entry.name)
    .sort()
    .reverse();
  const keep = new Set(dated.slice(0, cfg.keep));
  keep.add(cfg.date);
  const removed = [];
  for (const name of dated) {
    if (keep.has(name)) continue;
    rmSync(join(cfg.snapshotRoot, name), { recursive: true, force: true });
    removed.push(name);
  }
  return removed;
}

function backup(env = process.env) {
  const cfg = readConfig(env);
  if (existsSync(cfg.snapshotDir)) {
    throw new Error(`snapshot already exists: ${cfg.snapshotDir} (refusing to overwrite)`);
  }
  mkdirSync(cfg.snapshotRoot, { recursive: true });
  mkdirSync(cfg.snapshotDir, { mode: 0o700 });
  chmodSync(cfg.snapshotDir, 0o700);

  try {
    const snapshotDb = join(cfg.snapshotDir, 'openoid.db');
    if (cfg.mode === 'local') vacuumLocal(cfg.dbPath, snapshotDb);
    else vacuumContainer(cfg, snapshotDb);
    chmodSync(snapshotDb, 0o600);
    checkIntegrity(snapshotDb);

    const warnings = [];
    const envFiles = copyEnvFiles(cfg, cfg.snapshotDir, warnings);
    const pruned = pruneOld(cfg);
    return {
      snapshotDir: cfg.snapshotDir,
      mode: cfg.mode,
      dbBytes: statSync(snapshotDb).size,
      envFiles,
      pruned,
      warnings,
    };
  } catch (err) {
    rmSync(cfg.snapshotDir, { recursive: true, force: true });
    throw err;
  }
}

try {
  const result = backup();
  for (const warning of result.warnings) console.error(`warning: ${warning}`);
  console.log(`snapshot: ${result.snapshotDir}`);
  console.log(`database: openoid.db (${result.dbBytes} bytes, mode ${result.mode})`);
  console.log(`env: ${result.envFiles.length ? result.envFiles.join(', ') : 'none'}`);
  if (result.pruned.length) console.log(`pruned: ${result.pruned.join(', ')}`);
} catch (err) {
  const detail = err.stderr ? `\n${String(err.stderr).trim()}` : '';
  console.error(`backup failed: ${err.message}${detail}`);
  process.exitCode = 1;
}
