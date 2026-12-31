import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { backUp } from '@/lib/backup';
import { reply, unavailable } from '@/lib/http';
import { mode } from '@/lib/mode';

const hash = (s: string) => createHash('sha256').update(s).digest();

// Called once a day by the schedule in vercel.json. Vercel sends CRON_SECRET
// with the request; nobody else can start a backup. The reply holds only counts.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(hash(req.headers.get('authorization') ?? ''), hash(`Bearer ${secret}`))) return reply({ error: 'unauthorized' }, 401);
  if (mode() !== 'live') return reply({ error: 'unavailable' }, 503);
  try {
    const result = await backUp();
    console.log(`Backup saved: ${result.file} (${result.people} people, ${result.habits} habits, ${result.days} days)`);
    return reply(result);
  } catch (e) {
    return unavailable(e);
  }
}
