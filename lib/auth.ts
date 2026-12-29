import 'server-only';
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { withDb } from './schema';

const DAY = 24 * 60 * 60;
export const SESSION_SECONDS = 60 * DAY;
const secure = process.env.NODE_ENV === 'production';
export const COOKIE = secure ? '__Host-habit' : 'habit';
export const cookieOptions = { httpOnly: true, secure, sameSite: 'lax', path: '/' } as const;

export type AuthProblem = 'invite' | 'username' | 'password' | 'taken' | 'wrong' | 'limit' | 'signin';
export class AuthError extends Error {
  constructor(public code: AuthProblem) {
    super(code);
  }
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));

// Passwords: scrypt with a random salt, saved as cost$salt$hash.
const COST = { N: 2 ** 15, r: 8, p: 3 };
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((ok, fail) => scrypt(password.normalize('NFKC'), salt, 32, { ...COST, maxmem: 64 * 1024 * 1024 }, (e, key) => (e ? fail(e) : ok(key))));
async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt1$${salt.toString('base64')}$${(await derive(password, salt)).toString('base64')}`;
}
async function checkPassword(password: string, saved: string) {
  const [, salt, hash] = saved.split('$');
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'base64')), Buffer.from(hash, 'base64'));
}
// Checked when the username doesn't exist, so both cases take the same time.
let dummy: Promise<string> | undefined;

// Recovery codes: 20 characters, without ones that look alike. Too random to guess, so a plain hash is enough.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join('')).join('-');
const codeHash = (code: string) => sha(code.toUpperCase().replace(/[^A-Z0-9]/g, ''));

const cleanName = (name: string) => name.trim().toLowerCase();
function checkNewPassword(password: string) {
  if (password.length < 8 || password.length > 200) throw new AuthError('password');
}

/** Counts a try and refuses once there have been too many within 15 minutes. */
async function limit(key: string, max: number) {
  const [row] = await withDb(async (query) => {
    await query('delete from attempts where resets_at < now()');
    return query<{ count: number }>(
      `insert into attempts (key, count, resets_at) values ($1, 1, now() + interval '15 minutes')
       on conflict (key) do update set count = attempts.count + 1 returning count`,
      [sha(key)],
    );
  });
  if (row.count > max) throw new AuthError('limit');
}

async function startSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  await withDb(async (query) => {
    await query('delete from sessions where expires_at < now()');
    await query(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + $3 * interval '1 second')`, [sha(token), userId, SESSION_SECONDS]);
  });
  return token;
}

export async function signUp(ip: string, invite: string, name: string, password: string) {
  await limit(`signup ${ip}`, 20);
  if (!same(invite.trim(), (process.env.INVITE_CODE ?? '').trim())) throw new AuthError('invite');
  const username = cleanName(name);
  if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username)) throw new AuthError('username');
  checkNewPassword(password);
  const recoveryCode = newCode();
  const hash = await hashPassword(password);
  const [user] = await withDb((query) =>
    query<{ id: string }>('insert into users (username, password_hash, recovery_hash) values ($1, $2, $3) on conflict do nothing returning id', [username, hash, codeHash(recoveryCode)]));
  if (!user) throw new AuthError('taken');
  return { token: await startSession(user.id), recoveryCode };
}

async function limitName(ip: string, username: string) {
  await limit(`ip ${ip}`, 60);
  await limit(`name ${ip} ${username}`, 10);
  await limit(`name ${username}`, 100);
}

export async function logIn(ip: string, name: string, password: string) {
  const username = cleanName(name);
  await limitName(ip, username);
  const [user] = await withDb((query) => query<{ id: string; password_hash: string }>('select id, password_hash from users where username = $1', [username]));
  const ok = password.length <= 200 && (await checkPassword(password, user?.password_hash ?? (await (dummy ??= hashPassword('-')))));
  if (!user || !ok) throw new AuthError('wrong');
  await withDb((query) => query('delete from attempts where key = $1', [sha(`name ${ip} ${username}`)]));
  return { token: await startSession(user.id) };
}

/** Sets a new password from a recovery code. Signs out everywhere and replaces the code. */
export async function recover(ip: string, name: string, code: string, password: string) {
  const username = cleanName(name);
  await limitName(ip, username);
  checkNewPassword(password);
  const recoveryCode = newCode();
  const hash = await hashPassword(password);
  const user = await withDb(async (query) => {
    const [row] = await query<{ id: string }>('update users set password_hash = $1, recovery_hash = $2 where username = $3 and recovery_hash = $4 returning id', [hash, codeHash(recoveryCode), username, codeHash(code)]);
    if (row) await query('delete from sessions where user_id = $1', [row.id]);
    return row;
  });
  if (!user) throw new AuthError('wrong');
  return { token: await startSession(user.id), recoveryCode };
}

export type User = { id: string; username: string };
export async function sessionUser(token: string | undefined): Promise<User | null> {
  if (!token) return null;
  const [user] = await withDb((query) =>
    query<User>('select u.id, u.username from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()', [sha(token)]));
  return user ?? null;
}

async function confirm(ip: string, token: string | undefined, password: string) {
  const user = await sessionUser(token);
  if (!user) throw new AuthError('signin');
  await limitName(ip, user.username);
  const [row] = await withDb((query) => query<{ password_hash: string }>('select password_hash from users where id = $1', [user.id]));
  if (!row || password.length > 200 || !(await checkPassword(password, row.password_hash))) throw new AuthError('wrong');
  return user;
}

/** Needs the current password. Signs out everywhere, then back in here. */
export async function changePassword(ip: string, token: string | undefined, password: string, next: string) {
  const user = await confirm(ip, token, password);
  checkNewPassword(next);
  const hash = await hashPassword(next);
  await withDb(async (query) => {
    await query('update users set password_hash = $1 where id = $2', [hash, user.id]);
    await query('delete from sessions where user_id = $1', [user.id]);
  });
  return { token: await startSession(user.id) };
}

/** Needs the current password. Removes the account, its habits and its sessions. */
export async function deleteAccount(ip: string, token: string | undefined, password: string) {
  const user = await confirm(ip, token, password);
  await withDb((query) => query('delete from users where id = $1', [user.id]));
}

export async function logOut(token: string | undefined) {
  if (token) await withDb((query) => query('delete from sessions where token_hash = $1', [sha(token)]));
}
