import 'server-only';
import { del, get, list, put } from '@vercel/blob';
import { describe, makeBackup, parseBackup } from './backup-file.mjs';
import { withDb } from './schema';

const FOLDER = 'backups/';
const KEEP_DAYS = 30;
const KEEP_AT_LEAST = 7;

/** Old backups to delete. The newest few always stay, even if backups stopped for a while. */
export function expired(files: { pathname: string; uploadedAt: Date }[], now: Date) {
  const cutoff = now.getTime() - KEEP_DAYS * 24 * 60 * 60 * 1000;
  return [...files]
    .sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime())
    .slice(KEEP_AT_LEAST)
    .filter((f) => f.uploadedAt.getTime() < cutoff)
    .map((f) => f.pathname);
}

/** Saves a backup to private storage, reads it back to check it, then clears out old ones. */
export async function backUp(now = new Date()) {
  const text = await withDb((query) => makeBackup(query, now));
  const pathname = `${FOLDER}${now.toISOString().replace(/[:.]/g, '-')}.json`;
  await put(pathname, text, { access: 'private', contentType: 'application/json', addRandomSuffix: false });

  const saved = await get(pathname, { access: 'private', useCache: false });
  if (saved?.statusCode !== 200 || (await new Response(saved.stream).text()) !== text) throw new Error('Backup check failed: the saved file does not match');
  const counts = describe(parseBackup(text));

  // An empty database may mean something has gone wrong, so then nothing old is deleted.
  if (counts.people) {
    const files = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: FOLDER, cursor });
      files.push(...page.blobs);
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    const old = expired(files, now);
    if (old.length) await del(old);
  }
  return { file: pathname, ...counts };
}
