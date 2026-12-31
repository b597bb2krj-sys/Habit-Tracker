import 'server-only';
import { transaction, type Query } from './db';
import { TABLES } from './tables.mjs';

// Makes sure the tables exist, once per server start.
let ready: Promise<void> | undefined;
const prepare = () =>
  (ready ??= transaction(async (query) => {
    // One server at a time, so two starting together can't clash.
    await query('select pg_advisory_xact_lock(727001)');
    for (const sql of TABLES) await query(sql);
  }).catch((e) => {
    ready = undefined;
    throw e;
  }));

/** Every database access goes through here. */
export async function withDb<T>(use: (query: Query) => Promise<T>): Promise<T> {
  await prepare();
  return transaction(use);
}
