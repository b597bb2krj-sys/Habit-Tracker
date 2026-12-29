import { getToken } from 'next-auth/jwt';
import type { NextRequest } from 'next/server';
import { DriveError, openDrive } from '@/lib/drive';
import { applyOps, parseOps } from '@/lib/habits';
import { mode } from '@/lib/mode';

const STATUS = { signin: 401, scope: 403, unavailable: 503 };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// Whose habits these are comes only from the sign-in cookie, never from the request.
async function withDrive(req: NextRequest, use: (drive: Awaited<ReturnType<typeof openDrive>>) => Promise<unknown>) {
  if (mode() !== 'live') return reply({ error: 'unavailable' }, 503);
  const token = await getToken({ req });
  if (typeof token?.refreshToken !== 'string') return reply({ error: 'signin' }, 401);
  try {
    return reply(await use(await openDrive(token.refreshToken)));
  } catch (e) {
    console.error(e instanceof Error ? e.message : 'Unknown error');
    const code = e instanceof DriveError ? e.code : 'unavailable';
    return reply({ error: code }, STATUS[code]);
  }
}

export const GET = (req: NextRequest) => withDrive(req, (drive) => drive.read());

export async function POST(req: NextRequest) {
  // A JSON content type cannot be sent by a plain form on another site.
  if (!req.headers.get('content-type')?.startsWith('application/json')) return reply({ error: 'invalid' }, 415);
  const body = await req.json().catch(() => null);
  const ops = parseOps(body?.ops);
  if (!ops) return reply({ error: 'invalid' }, 400);
  return withDrive(req, async (drive) => {
    const state = applyOps(await drive.read(), ops);
    await drive.write(state);
    return state;
  });
}
