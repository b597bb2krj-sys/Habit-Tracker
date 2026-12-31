// Takes real backups of an in-memory Postgres and restores them into another one.
import { PGlite } from '@electric-sql/pglite';
import { NextRequest } from 'next/server';
import { beforeEach, expect, test, vi } from 'vitest';
import { describe as summary, makeBackup, parseBackup, restoreBackup } from '@/lib/backup-file.mjs';
import { TABLES } from '@/lib/tables.mjs';

const db = new PGlite();
type Run = (sql: string, params?: unknown[]) => Promise<any[]>;
const inTx = <T,>(d: PGlite, use: (q: Run) => Promise<T>) => d.transaction((tx) => use(async (sql, params) => (await tx.query(sql, params)).rows)) as Promise<T>;
vi.mock('@/lib/db', () => ({ transaction: (use: (q: Run) => Promise<unknown>) => inTx(db, use) }));

let files: Map<string, { text: string; uploadedAt: Date; access: string }>;
let corrupt = false;
vi.mock('@vercel/blob', () => ({
  put: async (p: string, text: string, o: { access: string }) => void files.set(p, { text, uploadedAt: new Date(), access: o.access }),
  get: async (p: string) => ({ statusCode: 200, stream: new Response(corrupt ? 'cut sh' : files.get(p)!.text).body }),
  list: async ({ cursor }: { cursor?: string }) => {
    const all = [...files].map(([pathname, f]) => ({ pathname, ...f })), at = Number(cursor ?? 0);
    return { blobs: all.slice(at, at + 10), hasMore: at + 10 < all.length, cursor: String(at + 10) };
  },
  del: async (ps: string[]) => ps.forEach((p) => files.delete(p)),
}));
Object.assign(process.env, { DATABASE_URL: 'test', INVITE_CODE: 'x', CRON_SECRET: 'a-long-random-secret' });
const { GET } = await import('@/app/api/backup/route');
const { expired } = await import('@/lib/backup');
const run = (auth = 'Bearer a-long-random-secret') => GET(new NextRequest('http://localhost/api/backup', { headers: { authorization: auth } }));

const state = { version: 1, theme: { bg: '#8fd3ff', mark: '#0b4fd6' }, categories: [{ id: 'c1', name: 'Café 📚' }], habits: [{ id: 'h', name: 'It\'s "fun"', goal: 7, cat: 'c1', created: 1.5, days: { '2026-12-30': 1, '2026-12-29': 1 } }] };
beforeEach(async () => {
  files = new Map();
  corrupt = false;
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
  for (const sql of TABLES) await db.exec(sql);
  await db.exec('delete from users');
  await db.query(`insert into users (username, password_hash, recovery_hash, state) values ('ana', 'p1', 'r1', $1), ('ben', 'p2', 'r2', null)`, [JSON.stringify(state)]);
});
const rows = async (d: PGlite) => (await d.query('select id, username, password_hash, recovery_hash, state, created_at::text from users order by username')).rows;

test('a backup is private, and restores exactly into an empty database', async () => {
  const before = await rows(db);
  const res = await run();
  expect(await res.json()).toMatchObject({ people: 2, habits: 1, days: 2 });
  const [saved] = files.values();
  expect(saved.access).toBe('private');
  const fresh = new PGlite();
  await inTx(fresh, (q) => restoreBackup(q, parseBackup(saved.text)));
  expect(await rows(fresh)).toEqual(before);
  expect(await rows(db)).toEqual(before); // taking the backup changed nothing
});
test('a restore never touches a database that has accounts in it', async () => {
  const text = await inTx(db, (q) => makeBackup(q));
  await db.exec(`update users set password_hash = 'newer'`);
  const before = await rows(db);
  await expect(inTx(db, (q) => restoreBackup(q, parseBackup(text)))).rejects.toThrow(/already has 2/);
  expect(await rows(db)).toEqual(before);
});
test('only Vercel can start a backup', async () => {
  for (const auth of ['', 'Bearer wrong', 'Bearer undefined']) expect((await run(auth)).status).toBe(401);
  delete process.env.CRON_SECRET;
  for (const auth of ['', 'Bearer ', 'Bearer undefined']) expect((await run(auth)).status).toBe(401);
  process.env.CRON_SECRET = 'a-long-random-secret';
  expect(files.size).toBe(0);
});
test('damaged or cut-short files are refused', async () => {
  const text = await inTx(db, (q) => makeBackup(q));
  expect(summary(parseBackup(text))).toEqual({ people: 2, habits: 1, days: 2 });
  const b = JSON.parse(text);
  for (const bad of ['', text.slice(0, -20), '{}', JSON.stringify({ ...b, users: b.users.slice(1) }), JSON.stringify({ ...b, version: 2 })]) expect(() => parseBackup(bad)).toThrow();
});
const day = 24 * 60 * 60 * 1000;
const age = (n: number, from = 1) => { for (let i = from; i <= n; i++) files.set(`backups/old-${i}`, { text: '', access: 'private', uploadedAt: new Date(Date.now() - i * day - 1000) }); };
test('backups older than 30 days are cleared out, but the newest 7 always stay', async () => {
  age(45);
  await run();
  expect(files.size).toBe(30); // today and the 29 before it
  const old = Array.from({ length: 10 }, (_, i) => ({ pathname: String(i), uploadedAt: new Date(Date.now() - (100 + i) * day) }));
  expect(expired(old, new Date())).toEqual(['7', '8', '9']);
});
test('old backups are kept if the new one is bad, or the database is suddenly empty', async () => {
  age(45);
  corrupt = true;
  expect((await run()).status).toBe(503);
  expect(files.size).toBe(46);
  corrupt = false;
  await db.exec('delete from users');
  expect((await run()).status).toBe(200);
  expect([...files.keys()].filter((k) => k.includes('old'))).toHaveLength(45);
});
