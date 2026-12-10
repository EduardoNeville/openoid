import { open, createAccount, topUp } from './db.mjs';
import { seed, stats } from './core.mjs';

const db = open(process.env.OPENOID_DB || 'data/openoid.db');
const seeded = seed(db);

const email = process.argv[2] || 'owner@local';
const usd = Number(process.argv[3] || 5);
const existing = db.prepare('select id from accounts where email = ?').get(email);

let account;
if (existing) {
  topUp(db, existing.id, Math.round(usd * 1e6), 'seed-topup');
  account = { id: existing.id, key: '(unchanged - key is only shown once; delete the account to rotate)' };
} else {
  account = createAccount(db, { email, balanceMicros: Math.round(usd * 1e6) });
}

console.log(JSON.stringify({ seeded, account, stats: stats(db) }, null, 2));
