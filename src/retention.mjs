// Run-log retention and idempotency-key expiry. The job runs once on boot and
// then on an unref'd interval from server.mjs; both steps are idempotent.
import { tx } from './db.mjs';

const DAY_MS = 86_400_000;

export const RETENTION_DEFAULTS = { idemTtlDays: 7, runRetentionDays: 0, intervalMinutes: 60 };

const nonNegativeInt = (raw, fallback) => {
  if (raw === undefined || raw === null) return fallback;
  const text = String(raw).trim();
  if (!/^\d+$/.test(text)) return fallback;
  const n = Number(text);
  return Number.isSafeInteger(n) ? n : fallback;
};

const positiveInt = (raw, fallback) => {
  const n = nonNegativeInt(raw, NaN);
  return Number.isSafeInteger(n) && n > 0 ? n : fallback;
};

export function retentionConfig(env = process.env) {
  return {
    idemTtlDays: nonNegativeInt(env.OPENOID_IDEM_TTL_DAYS, RETENTION_DEFAULTS.idemTtlDays),
    runRetentionDays: nonNegativeInt(env.OPENOID_RUN_RETENTION_DAYS, RETENTION_DEFAULTS.runRetentionDays),
    intervalMinutes: positiveInt(env.OPENOID_RETENTION_INTERVAL_MINUTES, RETENTION_DEFAULTS.intervalMinutes),
  };
}

// Expiring a key clears only idem_key; the run row stays. Pruning deletes run
// rows and leaves ledger alone (ledger has no FK, so ledger.run_id can orphan).
export function runRetention(db, config = retentionConfig(), now = Date.now()) {
  const at = new Date(now).toISOString();
  const cutoff = (days) => new Date(now - days * DAY_MS).toISOString();
  let idemExpired = 0;
  let runsPruned = 0;
  tx(db, () => {
    if (config.idemTtlDays > 0) {
      idemExpired = db.prepare('update runs set idem_key = null where idem_key is not null and created_at < ?')
        .run(cutoff(config.idemTtlDays)).changes;
    }
    if (config.runRetentionDays > 0) {
      runsPruned = db.prepare('delete from runs where created_at < ?').run(cutoff(config.runRetentionDays)).changes;
    }
    const setMeta = db.prepare('insert into meta (k, v) values (?, ?) on conflict(k) do update set v = excluded.v');
    setMeta.run('retention_last_run_at', at);
    setMeta.run('retention_last_idem_expired', String(idemExpired));
    setMeta.run('retention_last_runs_pruned', String(runsPruned));
  });
  return { ran_at: at, idem_expired: idemExpired, runs_pruned: runsPruned };
}

export function startRetention(db, config = retentionConfig()) {
  const run = () => {
    try {
      const result = runRetention(db, config);
      if (result.idem_expired || result.runs_pruned) {
        console.log(`[openoid] retention: expired ${result.idem_expired} idempotency key(s), pruned ${result.runs_pruned} run(s)`);
      }
    } catch (err) {
      console.error('[openoid] retention failed', err);
    }
  };
  run();
  const timer = setInterval(run, config.intervalMinutes * 60_000);
  timer.unref?.();
  return timer;
}
