import 'server-only';
import { transaction, type Query } from './db';

// Runs once per server start. Only ever ADD to this list, so that rolling back
// to an old version of the app keeps working with the same database.
const SCHEMA = [
  `create table if not exists users (
     id uuid primary key default gen_random_uuid(),
     username text not null unique,
     password_hash text not null,
     recovery_hash text not null,
     state jsonb,
     created_at timestamptz not null default now())`,
  `create table if not exists sessions (
     token_hash text primary key,
     user_id uuid not null references users (id) on delete cascade,
     expires_at timestamptz not null)`,
  'create index if not exists sessions_user on sessions (user_id)',
  `create table if not exists attempts (
     key text primary key,
     count integer not null,
     resets_at timestamptz not null)`,
];

let ready: Promise<void> | undefined;
const prepare = () =>
  (ready ??= transaction(async (query) => {
    // One server at a time, so two starting together can't clash.
    await query('select pg_advisory_xact_lock(727001)');
    for (const sql of SCHEMA) await query(sql);
  }).catch((e) => {
    ready = undefined;
    throw e;
  }));

/** Every database access goes through here. */
export async function withDb<T>(use: (query: Query) => Promise<T>): Promise<T> {
  await prepare();
  return transaction(use);
}
