// Gives someone a new recovery code when they've lost both their password and their code.
// Run: npm run recovery-code -- their-username   (needs DATABASE_URL in .env.local)
import { createHash, randomInt } from 'node:crypto';
import pg from 'pg';

const username = process.argv[2]?.trim().toLowerCase();
if (!username || !process.env.DATABASE_URL) {
  console.error('Usage: npm run recovery-code -- their-username   (with DATABASE_URL in .env.local)');
  process.exit(1);
}
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const code = Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join('')).join('-');
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rowCount } = await db.query('update users set recovery_hash = $1 where username = $2', [createHash('sha256').update(code.replaceAll('-', '')).digest('hex'), username]);
await db.end();
console.log(rowCount ? `New recovery code for ${username}: ${code}` : `No account called ${username}.`);
process.exitCode = rowCount ? 0 : 1;
