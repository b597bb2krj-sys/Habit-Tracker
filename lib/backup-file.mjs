// The backup file format, shared by the app (which writes it) and the restore script (which reads it).
import { TABLES, USER_COLUMNS } from './tables.mjs';

const FORMAT = 'habit-tracker-backup';

/** Reads everyone's data in one go, so the backup is a single consistent moment. Changes nothing. */
export async function makeBackup(query, now = new Date()) {
  const columns = USER_COLUMNS.map((c) => (c === 'created_at' ? 'created_at::text' : c)).join(', ');
  const users = await query(`select ${columns} from users order by created_at, id`);
  return JSON.stringify({ format: FORMAT, version: 1, takenAt: now.toISOString(), people: users.length, users });
}

/** Checks a file before anything is done with it. Throws if it is damaged, cut short or not a backup. */
export function parseBackup(text) {
  let b;
  try { b = JSON.parse(text); } catch { throw new Error('This file is damaged or is not a backup.'); }
  if (b?.format !== FORMAT || !Array.isArray(b.users)) throw new Error('This file is not a habit tracker backup.');
  if (b.version !== 1) throw new Error('This backup was made by a newer version of the app. Use the restore script from that version.');
  if (b.users.length !== b.people || !b.users.every((u) => USER_COLUMNS.every((c) => c in u))) throw new Error('This backup is incomplete.');
  return b;
}

/** Puts a backup into an EMPTY database. Run it inside a transaction. */
export async function restoreBackup(query, backup) {
  for (const sql of TABLES) await query(sql);
  await query('lock table users in exclusive mode');
  const [{ n }] = await query('select count(*)::int as n from users');
  if (n) throw new Error(`That database already has ${n} account(s) in it. Nothing was changed. Restore into a new, empty database.`);
  const places = USER_COLUMNS.map((c, i) => `$${i + 1}${c === 'state' ? '::jsonb' : ''}`).join(', ');
  for (const u of backup.users)
    await query(`insert into users (${USER_COLUMNS.join(', ')}) values (${places})`, USER_COLUMNS.map((c) => (c === 'state' && u.state !== null ? JSON.stringify(u.state) : u[c])));
  // Read it all back and compare before anything is kept.
  const again = JSON.parse(await makeBackup(query));
  const same = (list) => JSON.stringify(list.map((u) => ({ ...u, created_at: Date.parse(u.created_at), state: sorted(u.state) })).sort((a, b) => (a.id < b.id ? -1 : 1)));
  if (same(again.users) !== same(backup.users)) throw new Error('The restored data does not match the backup. Nothing was changed.');
}
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);

export function describe(backup) {
  const habits = backup.users.flatMap((u) => u.state?.habits ?? []);
  return { people: backup.people, habits: habits.length, days: habits.reduce((n, h) => n + Object.keys(h.days).length, 0) };
}
