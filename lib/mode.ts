import 'server-only';

const configured = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.NEXTAUTH_SECRET);

/**
 * live:  Google sign-in, habits in each person's own Google Drive.
 * demo:  no sign-in, habits stay in the browser. For Vercel previews (Google
 *        only allows sign-in from addresses registered in advance) and for
 *        local work without Google keys.
 * setup: production without its keys. Never falls back to demo.
 */
export function mode(): 'live' | 'demo' | 'setup' {
  if (process.env.VERCEL_ENV === 'preview') return 'demo';
  if (configured) return 'live';
  return process.env.VERCEL_ENV === 'production' ? 'setup' : 'demo';
}
