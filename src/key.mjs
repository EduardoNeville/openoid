import { open, createAccount } from './db.mjs';

const [email] = process.argv.slice(2);
if (!email) {
  console.error('usage: npm run key -- <email>');
  process.exit(2);
}

const db = open(process.env.OPENOID_DB || 'data/openoid.db');
const { id, key } = createAccount(db, { email });

console.log(`account  ${id}`);
console.log(`email    ${email}`);
console.log(`api key  ${key}`);
console.log('\nSend it as: Authorization: Bearer <key>');
