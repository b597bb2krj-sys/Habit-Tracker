import 'server-only';
import { version } from './version';

export const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Version': version() } });

// A JSON content type cannot be sent by a plain form on another site.
export const isJson = (req: Request) => !!req.headers.get('content-type')?.startsWith('application/json');

/** Logs what went wrong without anything the person typed. */
export function unavailable(e: unknown) {
  console.error(e instanceof Error ? e.message : 'Unknown error');
  return reply({ error: 'unavailable' }, 503);
}
