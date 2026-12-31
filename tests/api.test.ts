// Runs the real API routes against a real Postgres that lives in memory.
import { PGlite } from '@electric-sql/pglite';
import { NextRequest } from 'next/server';
import { beforeEach, expect, test, vi } from 'vitest';

const db = new PGlite();
vi.mock('@/lib/db', () => ({
  transaction: (use: (q: unknown) => Promise<unknown>) => db.transaction((tx) => use(async (sql: string, params?: unknown[]) => (await tx.query(sql, params)).rows)),
}));
Object.assign(process.env, { DATABASE_URL: 'test', INVITE_CODE: 'family-invite' });
const { POST: accountRoute } = await import('@/app/api/account/route');
const habits = await import('@/app/api/habits/route');
const { GET: exportRoute } = await import('@/app/api/export/route');

beforeEach(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await db.exec('drop table if exists users, sessions, attempts cascade');
  vi.resetModules();
  // The tables are made once per server start, so make them again by hand here.
  const { withDb } = await import('@/lib/schema');
  await withDb(async () => {});
});

type Who = { name: string; cookie: string; code: string };
async function acct(action: string, fields: Record<string, string> = {}, cookie = '', ip = '1.1.1.1') {
  const res = await accountRoute(new NextRequest('http://localhost/api/account', { method: 'POST', headers: { 'content-type': 'application/json', cookie, 'x-forwarded-for': ip }, body: JSON.stringify({ action, ...fields }) }));
  return { status: res.status, body: await res.json(), cookie: res.headers.get('set-cookie')?.split(';')[0] ?? '', raw: res.headers.get('set-cookie') ?? '' };
}
async function join(name: string): Promise<Who> {
  const r = await acct('signup', { invite: 'family-invite', username: name, password: `${name}-password` });
  expect(r.status).toBe(200);
  return { name, cookie: r.cookie, code: r.body.recoveryCode };
}
async function call(who: Pick<Who, 'name' | 'cookie'>, ops?: unknown) {
  const headers = { 'content-type': 'application/json', cookie: who.cookie, 'x-user': who.name };
  const req = new NextRequest('http://localhost/api/habits', ops ? { method: 'POST', headers, body: JSON.stringify({ ops }) } : { headers });
  const res = await (ops ? habits.POST(req) : habits.GET(req));
  return { status: res.status, body: await res.json() };
}
const add = (name: string) => [{ type: 'save', habit: { id: name, name, goal: 7, cat: '', created: 1 } }];
const NOBODY = { name: '', cookie: '' };

test('each person only ever sees their own habits', async () => {
  const ana = await join('ana');
  const ben = await join('ben');
  await call(ana, add('Walk'));
  await call(ben, add('Read'));
  await call(ana, [{ type: 'mark', id: 'Walk', day: '2026-12-29', on: true }]);
  expect((await call(ana)).body.habits).toMatchObject([{ name: 'Walk', days: { '2026-12-29': 1 } }]);
  expect((await call(ben)).body.habits).toMatchObject([{ name: 'Read', days: {} }]);
  // Claiming to be someone else gets nowhere.
  expect((await call({ name: 'ana', cookie: ben.cookie })).status).toBe(401);
});
test('nobody gets in without signing in', async () => {
  expect((await call(NOBODY)).status).toBe(401);
  expect((await call({ name: 'ana', cookie: 'habit=made-up' }, add('x'))).status).toBe(401);
});
test('only invited people can join, and each username is used once', async () => {
  const f = { username: 'ana', password: 'long-enough' };
  expect((await acct('signup', { ...f, invite: 'guess' })).body.error).toBe('invite');
  expect((await acct('signup', { ...f, invite: 'family-invite', password: 'short' })).body.error).toBe('password');
  expect((await acct('signup', { ...f, invite: 'family-invite', username: 'a b' })).body.error).toBe('username');
  await join('ana');
  expect((await acct('signup', { ...f, invite: 'family-invite', username: ' ANA ' })).body.error).toBe('taken');
});
test('sign-in needs the right password, and signing out ends the session', async () => {
  await join('ana');
  expect((await acct('login', { username: 'ana', password: 'wrong' })).body.error).toBe('wrong');
  expect((await acct('login', { username: 'nobody', password: 'wrong' })).body.error).toBe('wrong');
  const r = await acct('login', { username: 'Ana', password: 'ana-password' });
  expect(r.raw).toMatch(/HttpOnly/i);
  expect((await call({ name: 'ana', cookie: r.cookie })).status).toBe(200);
  await acct('logout', {}, r.cookie);
  expect((await call({ name: 'ana', cookie: r.cookie })).status).toBe(401);
});
test('guessing is cut off, without locking the person out elsewhere', async () => {
  await join('ana');
  for (let i = 0; i < 10; i++) await acct('login', { username: 'ana', password: 'guess' }, '', '6.6.6.6');
  expect((await acct('login', { username: 'ana', password: 'ana-password' }, '', '6.6.6.6')).status).toBe(429);
  expect((await acct('login', { username: 'ana', password: 'ana-password' })).status).toBe(200);
}, 30_000);
test('a recovery code works once, and signs out other devices', async () => {
  const ana = await join('ana');
  expect((await acct('recover', { username: 'ana', code: 'AAAAA-AAAAA-AAAAA-AAAAA', password: 'new-password' })).body.error).toBe('wrong');
  const r = await acct('recover', { username: 'ana', code: ana.code.toLowerCase(), password: 'new-password' });
  expect(r.status).toBe(200);
  expect(r.body.recoveryCode).not.toBe(ana.code);
  expect((await call(ana)).status).toBe(401);
  expect((await acct('recover', { username: 'ana', code: ana.code, password: 'other-password' })).body.error).toBe('wrong');
  expect((await acct('login', { username: 'ana', password: 'new-password' })).status).toBe(200);
});
test('changing the password or deleting the account needs the current password', async () => {
  const ana = await join('ana');
  const ben = await join('ben');
  expect((await acct('password', { password: 'bad', next: 'another-one' }, ana.cookie)).body.error).toBe('wrong');
  const r = await acct('password', { password: 'ana-password', next: 'another-one' }, ana.cookie);
  expect((await call(ana)).status).toBe(401);
  expect((await acct('delete', { password: 'ana-password' }, r.cookie)).body.error).toBe('wrong');
  expect((await acct('delete', { password: 'another-one' }, r.cookie)).status).toBe(200);
  expect((await db.query<{ username: string }>('select username from users')).rows).toEqual([{ username: 'ben' }]);
  expect((await call(ben)).status).toBe(200);
});
test('passwords, codes and sessions are never stored readably', async () => {
  const ana = await join('ana');
  const all = JSON.stringify([(await db.query('select * from users')).rows, (await db.query('select * from sessions')).rows]);
  for (const secret of ['ana-password', ana.code, ana.code.replaceAll('-', ''), ana.cookie.split('=')[1]]) expect(all).not.toContain(secret);
});
test('damaged data is never overwritten', async () => {
  const ana = await join('ana');
  await db.exec(`update users set state = '{"habits":"broken"}'`);
  expect((await call(ana, add('x'))).status).toBe(503);
  expect((await db.query('select state from users')).rows).toEqual([{ state: { habits: 'broken' } }]);
});
test('malformed changes and plain forms are refused', async () => {
  const ana = await join('ana');
  expect((await call(ana, [{ type: 'nope' }])).status).toBe(400);
  const form = new NextRequest('http://localhost/api/account', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{"action":"logout"}' });
  expect((await accountRoute(form)).status).toBe(415);
});
async function exported(who: Pick<Who, 'name' | 'cookie'>) {
  const res = await exportRoute(new NextRequest('http://localhost/api/export', { headers: { cookie: who.cookie, 'x-user': who.name } }));
  return { status: res.status, type: res.headers.get('content-type'), text: await res.text() };
}
test('people can download their own data, and nobody else\'s', async () => {
  const ana = await join('ana');
  const ben = await join('ben');
  await call(ana, [...add('Walk'), { type: 'mark', id: 'Walk', day: '2026-12-29', on: true }]);
  await call(ben, add('Read'));
  const before = await db.query('select username, state from users order by username');
  const mine = await exported(ana);
  expect(mine).toMatchObject({ status: 200, type: 'text/csv; charset=utf-8' });
  expect(mine.text).toContain('"No category","Walk","7","2026-12-29"');
  expect(mine.text).not.toContain('Read');
  expect((await exported(ben)).text).not.toContain('Walk');
  for (const who of [NOBODY, { name: 'ana', cookie: '' }, { name: 'ana', cookie: ben.cookie }, { name: 'ana', cookie: 'habit=made-up' }]) {
    const refused = await exported(who);
    expect(refused.status).toBe(401);
    expect(refused.text).not.toMatch(/Walk|Read/);
  }
  // Downloading changes nothing that is saved.
  expect((await db.query('select username, state from users order by username')).rows).toEqual(before.rows);
});
