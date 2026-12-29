import 'server-only';

/**
 * live:  username and password sign-in, habits in the database.
 * demo:  no sign-in, habits stay in the browser. For Vercel previews, so that
 *        unreviewed code never touches real accounts, and for local work
 *        without a database.
 * setup: production without its settings. Never falls back to demo.
 */
export function mode(): 'live' | 'demo' | 'setup' {
  if (process.env.VERCEL_ENV === 'preview') return 'demo';
  if (process.env.DATABASE_URL && process.env.INVITE_CODE?.trim()) return 'live';
  return process.env.VERCEL_ENV === 'production' ? 'setup' : 'demo';
}
