import 'server-only';
import { Pool } from 'pg';

export type Query = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;

let pool: Pool | undefined;
function getPool() {
  if (!pool) {
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10_000 });
    pool.on('error', (e) => console.error('Database connection dropped:', e.message));
  }
  return pool;
}

/** Runs `use` in one transaction: all of it is saved, or none of it. */
export async function transaction<T>(use: (query: Query) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  let broken: Error | undefined;
  try {
    await client.query('begin');
    const result = await use(async (sql, params) => (await client.query(sql, params)).rows);
    await client.query('commit');
    return result;
  } catch (e) {
    await client.query('rollback').catch((err: Error) => { broken = err; });
    throw e;
  } finally {
    client.release(broken);
  }
}
