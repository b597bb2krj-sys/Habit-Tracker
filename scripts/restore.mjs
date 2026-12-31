// Puts a backup file into a new, empty database.
// Run: npm run restore -- path/to/backup.json   (needs RESTORE_DATABASE_URL in .env.local)
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { describe, parseBackup, restoreBackup } from '../lib/backup-file.mjs';

const file = process.argv[2], url = process.env.RESTORE_DATABASE_URL;
if (!file || !url) {
  console.error('Usage: npm run restore -- path/to/backup.json   (with RESTORE_DATABASE_URL in .env.local)');
  process.exit(1);
}
const db = new pg.Client({ connectionString: url });
try {
  const backup = parseBackup(await readFile(file, 'utf8'));
  const { people, habits, days } = describe(backup);
  console.log(`Backup from ${backup.takenAt}: ${people} people, ${habits} habits, ${days} days crossed off.`);
  await db.connect();
  await db.query('begin');
  await restoreBackup(async (sql, params) => (await db.query(sql, params)).rows, backup);
  await db.query('commit');
  console.log('Restored, and checked against the backup: everything matches.');
} catch (e) {
  console.error(`Not restored. ${e.message}`);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
