// Backup tool: consistent WAL snapshot via VACUUM INTO, permissions, env copies,
// overwrite refusal, retention pruning and container-mode command path (fake docker).
// Run: node test/backup.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, statSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { open } from '../src/db.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const BACKUP = join(ROOT, 'tools/backup.mjs');
const tempRoot = mkdtempSync(join(tmpdir(), 'openoid-backup-test-'));
const today = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();

const cleanEnv = () => {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith('OPENOID_BACKUP_') || key === 'OPENOID_DB') delete env[key];
  }
  return env;
};

const runBackup = (extraEnv) => spawnSync(process.execPath, [BACKUP], {
  cwd: ROOT,
  encoding: 'utf8',
  env: { ...cleanEnv(), ...extraEnv },
});

const mode = (path) => statSync(path).mode & 0o777;

// --- A WAL-active database with uncheckpointed rows -------------------------
const dbPath = join(tempRoot, 'data/openoid.db');
const db = open(dbPath);
db.exec('pragma wal_autocheckpoint = 0');
db.exec("insert into meta (k, v) values ('backup_marker', 'wal-row')");
db.prepare('insert into providers (id, name, description) values (?,?,?)').run('backup-provider', 'Backup Provider', 'test');
db.prepare(`insert into endpoints (id, provider_id, name, description, price_micros, category, tags, input_schema, handler)
  values (?,?,?,?,?,?,?,?,?)`).run('backup-provider--echo', 'backup-provider', 'Echo', 'test', 0, 'compute', '[]', '{}', 'native');
assert.ok(statSync(`${dbPath}-wal`).size > 0, 'test setup leaves committed rows in the WAL file');

const sharedEnv = join(tempRoot, 'config/openoid-shared/env');
const secretEnv = join(tempRoot, 'config/openoid-secret/env');
mkdirSync(dirname(sharedEnv), { recursive: true });
mkdirSync(dirname(secretEnv), { recursive: true });
const SHARED_MARKER = 'shared-secret-value-marker-123';
const SECRET_MARKER = 'secret-env-value-marker-456';
writeFileSync(sharedEnv, `OPENOID_INTERNAL_TOKEN=${SHARED_MARKER}\nOPENOID_SECRET=${SHARED_MARKER}-byok\n`);
writeFileSync(secretEnv, `OPENOID_SECRET=${SECRET_MARKER}\n`);

const backups = join(tempRoot, 'backups');
const snapshot = join(backups, today);
const base = {
  OPENOID_BACKUP_MODE: 'local',
  OPENOID_BACKUP_DIR: backups,
  OPENOID_DB: dbPath,
  OPENOID_BACKUP_SHARED_ENV: sharedEnv,
  OPENOID_BACKUP_SECRET_ENV: secretEnv,
};

const first = runBackup(base);
assert.equal(first.status, 0, `backup succeeds: ${first.stderr}`);
assert.ok(first.stdout.includes(snapshot), 'reports the snapshot path');
assert.ok(!first.stdout.includes(SHARED_MARKER) && !first.stderr.includes(SHARED_MARKER), 'never prints shared env values');
assert.ok(!first.stdout.includes(SECRET_MARKER) && !first.stderr.includes(SECRET_MARKER), 'never prints secret env values');

assert.equal(mode(snapshot), 0o700, 'snapshot directory is 0700');
const snapDb = join(snapshot, 'openoid.db');
const snapShared = join(snapshot, 'openoid-shared.env');
const snapSecret = join(snapshot, 'openoid-secret.env');
assert.equal(mode(snapDb), 0o600, 'snapshot DB is 0600');
assert.equal(mode(snapShared), 0o600, 'shared env copy is 0600');
assert.equal(mode(snapSecret), 0o600, 'secret env copy is 0600');
assert.equal(readFileSync(snapShared, 'utf8'), readFileSync(sharedEnv, 'utf8'), 'shared env copied verbatim');
assert.equal(readFileSync(snapSecret, 'utf8'), readFileSync(secretEnv, 'utf8'), 'secret env copied verbatim');
assert.ok(!existsSync(`${snapDb}-wal`) && !existsSync(`${snapDb}-shm`), 'VACUUM INTO snapshot has no WAL sidecars');

const snap = new DatabaseSync(snapDb);
assert.equal(snap.prepare('pragma integrity_check').get().integrity_check, 'ok', 'snapshot passes integrity_check');
assert.equal(snap.prepare("select v from meta where k = 'backup_marker'").get().v, 'wal-row', 'WAL-only row is in the snapshot');
assert.equal(snap.prepare('select count(*) c from providers').get().c, 1, 'provider row copied');
assert.equal(snap.prepare('select count(*) c from endpoints').get().c, 1, 'endpoint row copied');
snap.close();

// Simulated restore: copy the snapshot to a fresh location and open it with the app.
const restorePath = join(tempRoot, 'restore/openoid.db');
mkdirSync(dirname(restorePath), { recursive: true });
copyFileSync(snapDb, restorePath);
const restored = open(restorePath);
assert.equal(restored.prepare("select v from meta where k = 'backup_marker'").get().v, 'wal-row', 'restored DB keeps the rows');
assert.equal(restored.prepare('pragma integrity_check').get().integrity_check, 'ok', 'restored DB passes integrity_check');
restored.close();

// --- Refuse to overwrite an existing snapshot -------------------------------
writeFileSync(join(snapshot, 'marker.txt'), 'existing\n');
db.exec("insert into meta (k, v) values ('after_first_backup', 'new-row')");
const second = runBackup(base);
assert.notEqual(second.status, 0, 'second backup on the same day fails');
assert.match(second.stderr, /already exists|refusing to overwrite/, 'explains the overwrite refusal');
assert.equal(readFileSync(join(snapshot, 'marker.txt'), 'utf8'), 'existing\n', 'existing snapshot untouched');
const still = new DatabaseSync(snapDb);
assert.equal(still.prepare("select v from meta where k = 'after_first_backup'").get(), undefined, 'existing snapshot DB not replaced');
still.close();

// --- Missing secret env: warn, keep shared env (pre-split fallback) ----------
const fallbackDir = join(tempRoot, 'backups-fallback');
const fallback = runBackup({
  ...base,
  OPENOID_BACKUP_DIR: fallbackDir,
  OPENOID_BACKUP_SECRET_ENV: join(tempRoot, 'config/missing-secret/env'),
});
assert.equal(fallback.status, 0, `missing secret env still snapshots: ${fallback.stderr}`);
const fallbackSnap = join(fallbackDir, today);
assert.ok(existsSync(join(fallbackSnap, 'openoid-shared.env')), 'shared env copied');
assert.ok(!existsSync(join(fallbackSnap, 'openoid-secret.env')), 'no secret env file invented');
assert.match(fallback.stderr, /OPENOID_SECRET.*shared env/i, 'warns that OPENOID_SECRET is still in shared env');
assert.ok(!fallback.stderr.includes(SHARED_MARKER), 'warning does not print the value');

const noSecretShared = join(tempRoot, 'config/no-secret/env');
mkdirSync(dirname(noSecretShared), { recursive: true });
writeFileSync(noSecretShared, `OPENOID_INTERNAL_TOKEN=${SHARED_MARKER}\n`);
const noSecretDir = join(tempRoot, 'backups-no-secret');
const noSecret = runBackup({
  ...base,
  OPENOID_BACKUP_DIR: noSecretDir,
  OPENOID_BACKUP_SHARED_ENV: noSecretShared,
  OPENOID_BACKUP_SECRET_ENV: join(tempRoot, 'config/missing-secret/env'),
});
assert.equal(noSecret.status, 0, `missing both secret files still snapshots: ${noSecret.stderr}`);
assert.match(noSecret.stderr, /OPENOID_SECRET was not backed up/i, 'warns when no secret env exists');

// --- Retention pruning -------------------------------------------------------
const keepDir = join(tempRoot, 'backups-retention');
mkdirSync(keepDir, { recursive: true });
for (const old of ['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-04']) {
  mkdirSync(join(keepDir, old));
  writeFileSync(join(keepDir, old, 'marker.txt'), `${old}\n`);
}
mkdirSync(join(keepDir, 'keep-me'), { recursive: true });
const retained = runBackup({
  ...base,
  OPENOID_BACKUP_DIR: keepDir,
  OPENOID_BACKUP_KEEP: '3',
});
assert.equal(retained.status, 0, `retention backup succeeds: ${retained.stderr}`);
const afterPrune = readdirSync(keepDir).sort();
assert.deepEqual(afterPrune, [today, '2020-01-03', '2020-01-04', 'keep-me'].sort(), 'keeps the new snapshot plus two newest dated snapshots, ignores non-dated dirs');
assert.match(retained.stdout, /pruned: .*2020-01-02.*2020-01-01/, 'reports pruned snapshots');

const keepOneDir = join(tempRoot, 'backups-keep-one');
mkdirSync(join(keepOneDir, '2020-01-01'), { recursive: true });
const keepOne = runBackup({ ...base, OPENOID_BACKUP_DIR: keepOneDir, OPENOID_BACKUP_KEEP: '1' });
assert.equal(keepOne.status, 0, `keep=1 backup succeeds: ${keepOne.stderr}`);
assert.deepEqual(readdirSync(keepOneDir), [today], 'never prunes the snapshot it just created');

// --- Container mode through a fake docker binary ----------------------------
const fakeDocker = join(tempRoot, 'fake-docker.mjs');
writeFileSync(fakeDocker, `#!/usr/bin/env node
import { copyFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'exec') {
  const [container, prog, ...progArgs] = rest;
  if (container !== 'openoid-test-container') { console.error('unexpected container ' + container); process.exit(2); }
  if (prog === 'node') {
    const r = spawnSync(process.execPath, progArgs, { stdio: 'inherit' });
    process.exit(r.status ?? 1);
  }
  if (prog === 'rm') {
    rmSync(progArgs[progArgs.length - 1], { force: true });
    process.exit(0);
  }
  console.error('unexpected exec ' + prog);
  process.exit(2);
}
if (cmd === 'cp') {
  const [spec, dest] = rest;
  const [container, src] = spec.split(':');
  if (container !== 'openoid-test-container') { console.error('unexpected container ' + container); process.exit(2); }
  copyFileSync(src, dest);
  process.exit(0);
}
console.error('unexpected docker args: ' + process.argv.slice(2).join(' '));
process.exit(2);
`);
chmodSync(fakeDocker, 0o755);

const containerDir = join(tempRoot, 'backups-container');
const container = runBackup({
  ...base,
  OPENOID_BACKUP_MODE: 'container',
  OPENOID_BACKUP_DIR: containerDir,
  OPENOID_BACKUP_DOCKER: fakeDocker,
  OPENOID_BACKUP_CONTAINER: 'openoid-test-container',
  OPENOID_BACKUP_CONTAINER_DB: dbPath,
});
assert.equal(container.status, 0, `container-mode backup succeeds: ${container.stderr}`);
const containerSnapDb = join(containerDir, today, 'openoid.db');
const cdb = new DatabaseSync(containerSnapDb);
assert.equal(cdb.prepare('pragma integrity_check').get().integrity_check, 'ok', 'container-mode snapshot passes integrity_check');
assert.equal(cdb.prepare("select v from meta where k = 'backup_marker'").get().v, 'wal-row', 'container-mode snapshot has the rows');
cdb.close();
assert.equal(mode(containerSnapDb), 0o600, 'container-mode DB is 0600');

const failedDir = join(tempRoot, 'backups-container-fail');
const failed = runBackup({
  ...base,
  OPENOID_BACKUP_MODE: 'container',
  OPENOID_BACKUP_DIR: failedDir,
  OPENOID_BACKUP_DOCKER: fakeDocker,
  OPENOID_BACKUP_CONTAINER: 'wrong-container',
  OPENOID_BACKUP_CONTAINER_DB: dbPath,
});
assert.notEqual(failed.status, 0, 'container-mode failure exits non-zero');
assert.ok(!existsSync(join(failedDir, today)), 'failed snapshot leaves no partial directory');

// --- Invalid configuration fails before creating anything --------------------
const badKeepDir = join(tempRoot, 'backups-bad-keep');
const badKeep = runBackup({ ...base, OPENOID_BACKUP_DIR: badKeepDir, OPENOID_BACKUP_KEEP: '0' });
assert.notEqual(badKeep.status, 0, 'non-positive OPENOID_BACKUP_KEEP is rejected');
assert.ok(!existsSync(badKeepDir), 'invalid config creates no snapshot');

db.close();
console.log(`backup ok - snapshot ${today}, WAL snapshot integrity, env modes, retention, container path`);
