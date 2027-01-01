'use client';
import { LOOK_KEY } from '@/lib/look';

const MESSAGES: Record<string, string> = {
  invite: "That invite code isn't right. Check it with whoever invited you.",
  username: 'Usernames need 3 to 30 letters, numbers, dots, dashes or underscores, starting with a letter or number.',
  password: 'Passwords need at least 8 characters.',
  taken: 'That username is taken. Try another.',
  limit: 'Too many tries. Wait 15 minutes, then try again.',
  signin: 'Your sign-in has expired. Go back and sign in again.',
};

/** Calls the account API. `error` is ready to show to the person. */
export async function account(action: string, fields: Record<string, string> = {}, wrong = ''): Promise<{ error?: string; recoveryCode?: string }> {
  try {
    const res = await fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...fields, action }) });
    const body = await res.json();
    if (res.ok) return body;
    return { error: body.error === 'wrong' ? wrong : (MESSAGES[body.error] ?? "That didn't work. Try again in a minute.") };
  } catch {
    return { error: "The app can't be reached. Check your connection and try again." };
  }
}

/** Forgets what this browser remembers about the last person. */
export function forget() {
  try { localStorage.removeItem('habit-theme'); localStorage.removeItem(LOOK_KEY); } catch {}
}
