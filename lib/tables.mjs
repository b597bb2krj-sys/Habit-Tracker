// The database tables, shared by the app and the restore script. Only ever ADD
// to this list, so that rolling back to an old version of the app keeps working
// with the same database. A new column on users also needs adding to USER_COLUMNS.
export const TABLES = [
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

/** What a backup holds. Sign-in sessions and recent sign-in tries are left out: people just sign in again. */
export const USER_COLUMNS = ['id', 'username', 'password_hash', 'recovery_hash', 'state', 'created_at'];
