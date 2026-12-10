import { open, createAccount } from './db.mjs';

const [email, usd = '5'] = process.argv.slice(2);
if (!email) {
  console.error('usage: npm run key -- <email> [usd]');
  process.exit(2);
}

const db = open(process.env.OPENOID_DB || 'data/openoid.db');
const { id, key } = createAccount(db, { email, balanceMicros: Math.round(Number(usd) * 1e6) });

console.log(`account  ${id}`);
console.log(`email    ${email}`);
console.log(`balance  $${Number(usd).toFixed(2)}`);
console.log(`api key  ${key}`);
console.log('\nSend it as: Authorization: Bearer <key>');
