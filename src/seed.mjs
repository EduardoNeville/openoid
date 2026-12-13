import { open, createAccount } from './db.mjs';
import { seed, stats } from './core.mjs';
import { ingestLocal } from './ingest.mjs';

const db = open(process.env.OPENOID_DB || 'data/openoid.db');
const seeded = seed(db);
const local = ingestLocal(db);

const email = process.argv[2] || 'owner@local';
const existing = db.prepare('select id from accounts where email = ?').get(email);

// The key is only shown once, so an existing account keeps it and only a new
// address mints one.
const account = existing
  ? { id: existing.id, key: '(unchanged - the key is only shown once; delete the account to rotate)' }
  : createAccount(db, { email });

console.log(JSON.stringify({ seeded, local, account, stats: stats(db) }, null, 2));
