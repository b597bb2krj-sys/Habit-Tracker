import type { NextRequest } from 'next/server';
import { COOKIE, sessionUser } from '@/lib/auth';
import { applyOps, EMPTY, parseOps, parseState, type Op } from '@/lib/habits';
import { isJson, reply, unavailable } from '@/lib/http';
import { mode } from '@/lib/mode';
import { withDb } from '@/lib/schema';

const MAX_BYTES = 2_000_000;

// Whose habits these are comes only from the sign-in cookie. The x-user header
// can only refuse: it stops a page left open by one person from reading or
// saving to the account of whoever signed in after them in the same browser.
async function handle(req: NextRequest, ops?: Op[]) {
  if (mode() !== 'live') return reply({ error: 'unavailable' }, 503);
  try {
    const user = await sessionUser(req.cookies.get(COOKIE)?.value);
    if (!user || req.headers.get('x-user') !== user.username) return reply({ error: 'signin' }, 401);
    return await withDb(async (query) => {
      // Locks the row while saving, so two devices saving at once can't undo each other.
      const [row] = await query<{ state: unknown }>(`select state from users where id = $1${ops ? ' for update' : ''}`, [user.id]);
      if (!row) return reply({ error: 'signin' }, 401);
      const saved = row.state === null ? EMPTY : parseState(row.state);
      if (!ops) return reply(saved);
      const state = applyOps(saved, ops);
      const json = JSON.stringify(state);
      if (json.length > MAX_BYTES) return reply({ error: 'invalid' }, 413);
      await query('update users set state = $1::jsonb where id = $2', [json, user.id]);
      return reply(state);
    });
  } catch (e) {
    return unavailable(e);
  }
}

export const GET = (req: NextRequest) => handle(req);

export async function POST(req: NextRequest) {
  if (!isJson(req)) return reply({ error: 'invalid' }, 415);
  const body = await req.json().catch(() => null);
  const ops = parseOps(body?.ops);
  return ops ? handle(req, ops) : reply({ error: 'invalid' }, 400);
}
