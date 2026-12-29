import { NextResponse, type NextRequest } from 'next/server';
import { AuthError, changePassword, COOKIE, cookieOptions, deleteAccount, logIn, logOut, recover, SESSION_SECONDS, signUp } from '@/lib/auth';
import { isJson, reply, unavailable } from '@/lib/http';
import { mode } from '@/lib/mode';

const STATUS: Partial<Record<string, number>> = { limit: 429, wrong: 401, signin: 401, taken: 409 };

export async function POST(req: NextRequest) {
  if (mode() !== 'live') return reply({ error: 'unavailable' }, 503);
  if (!isJson(req)) return reply({ error: 'invalid' }, 415);
  const body = await req.json().catch(() => null);
  const field = (k: string) => (typeof body?.[k] === 'string' ? (body[k] as string).slice(0, 1000) : '');
  // Vercel sets this header itself, so visitors can't fake it there.
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '';
  const old = req.cookies.get(COOKIE)?.value;

  try {
    let result: { token?: string; recoveryCode?: string } = {};
    switch (body?.action) {
      case 'signup': result = await signUp(ip, field('invite'), field('username'), field('password')); break;
      case 'login': result = await logIn(ip, field('username'), field('password')); break;
      case 'recover': result = await recover(ip, field('username'), field('code'), field('password')); break;
      case 'password': result = await changePassword(ip, old, field('password'), field('next')); break;
      case 'delete': await deleteAccount(ip, old, field('password')); break;
      case 'logout': await logOut(old); break;
      default: return reply({ error: 'invalid' }, 400);
    }
    const res = NextResponse.json({ recoveryCode: result.recoveryCode }, { headers: { 'Cache-Control': 'no-store' } });
    res.cookies.set(COOKIE, result.token ?? '', { ...cookieOptions, maxAge: result.token ? SESSION_SECONDS : 0 });
    return res;
  } catch (e) {
    return e instanceof AuthError ? reply({ error: e.code }, STATUS[e.code] ?? 400) : unavailable(e);
  }
}
