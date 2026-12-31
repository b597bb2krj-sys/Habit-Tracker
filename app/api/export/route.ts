import type { NextRequest } from 'next/server';
import { COOKIE, sessionUser } from '@/lib/auth';
import { toCsv } from '@/lib/csv';
import { EMPTY, parseState } from '@/lib/habits';
import { reply, unavailable } from '@/lib/http';
import { mode } from '@/lib/mode';
import { withDb } from '@/lib/schema';

// Only ever reads. Whose data it is comes from the sign-in cookie; as in
// api/habits, the x-user header can only refuse, never choose someone else.
export async function GET(req: NextRequest) {
  if (mode() !== 'live') return reply({ error: 'unavailable' }, 503);
  try {
    const user = await sessionUser(req.cookies.get(COOKIE)?.value);
    if (!user || req.headers.get('x-user') !== user.username) return reply({ error: 'signin' }, 401);
    const [row] = await withDb((query) => query<{ state: unknown }>('select state from users where id = $1', [user.id]));
    if (!row) return reply({ error: 'signin' }, 401);
    return new Response(toCsv(row.state === null ? EMPTY : parseState(row.state)), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="my-habits.csv"', 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    return unavailable(e);
  }
}
