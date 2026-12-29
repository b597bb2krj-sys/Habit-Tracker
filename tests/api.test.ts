// Runs the real API routes against a stand-in for Google.
import { NextRequest } from 'next/server';
import { encode } from 'next-auth/jwt';
import { beforeAll, beforeEach, expect, test, vi } from 'vitest';

const secret = 'test-secret';
const drives: Record<string, string | undefined> = {}; // one file per person
let failWith: { status: number; body: string } | null = null;
let api: typeof import('@/app/api/habits/route');

beforeAll(async () => {
  Object.assign(process.env, { GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret', NEXTAUTH_SECRET: secret });
  api = await import('@/app/api/habits/route');
});
beforeEach(() => {
  for (const k in drives) delete drives[k];
  failWith = null;
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    if (url.includes('/token')) {
      const refresh = (init.body as URLSearchParams).get('refresh_token')!;
      return refresh === 'revoked' ? Response.json({ error: 'invalid_grant' }, { status: 400 }) : Response.json({ access_token: refresh });
    }
    if (failWith) return new Response(failWith.body, { status: failWith.status });
    const who = (init.headers as Record<string, string>).Authorization.replace('Bearer ', '');
    if (init.method === 'POST') {
      drives[who] = (init.body as string).split('\r\n\r\n')[2].split('\r\n')[0];
      expect(init.body).toContain('"parents":["appDataFolder"]');
      return Response.json({ id: 'f' });
    }
    if (init.method === 'PATCH') { drives[who] = init.body as string; return Response.json({ id: 'f' }); }
    if (url.includes('alt=media')) return new Response(drives[who]);
    return Response.json({ files: drives[who] ? [{ id: 'f' }] : [] });
  });
});

async function call(who: string | null, ops?: unknown) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (who) headers.cookie = `next-auth.session-token=${await encode({ token: { refreshToken: who }, secret })}`;
  const req = new NextRequest('http://localhost/api/habits', ops ? { method: 'POST', headers, body: JSON.stringify({ ops }) } : { headers });
  const res = await (ops ? api.POST(req) : api.GET(req));
  return { status: res.status, body: await res.json() };
}
const add = (name: string) => [{ type: 'save', habit: { id: name, name, goal: 7, cat: '', created: 1 } }];

test('each person only ever sees their own habits', async () => {
  await call('ana', add('Ana habit'.replace(' ', '-')));
  await call('ben', add('Ben-habit'));
  await call('ana', [{ type: 'mark', id: 'Ana-habit', day: '2026-12-29', on: true }]);
  expect((await call('ana')).body.habits).toMatchObject([{ name: 'Ana-habit', days: { '2026-12-29': 1 } }]);
  expect((await call('ben')).body.habits).toMatchObject([{ name: 'Ben-habit', days: {} }]);
});
test('nobody gets in without signing in', async () => {
  expect((await call(null)).status).toBe(401);
  expect((await call(null, add('x'))).status).toBe(401);
});
test('withdrawn access asks the person to sign in again', async () => {
  expect(await call('revoked')).toEqual({ status: 401, body: { error: 'signin' } });
});
test('an unticked Drive box is told apart from Drive being down', async () => {
  failWith = { status: 403, body: '{"error":{"message":"Request had insufficient authentication scopes.","errors":[{"reason":"insufficientPermissions"}]}}' };
  expect((await call('ana')).body.error).toBe('scope');
  failWith = { status: 403, body: '{"error":{"errors":[{"reason":"accessNotConfigured"}]}}' };
  expect((await call('ana')).body.error).toBe('unavailable');
});
test('a damaged file is never overwritten', async () => {
  drives.ana = '{"habits":"broken"}';
  expect((await call('ana', add('x'))).status).toBe(503);
  expect(drives.ana).toBe('{"habits":"broken"}');
});
test('malformed changes are refused', async () => {
  expect((await call('ana', [{ type: 'nope' }])).status).toBe(400);
});
