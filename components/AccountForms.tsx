'use client';
import { useState, type FormEvent } from 'react';
import { account, forget } from './account';

const WRONG = "That isn't your current password.";

export function AccountForms() {
  const [error, setError] = useState({ at: '', text: '' });
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>, action: 'password' | 'delete') {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setDone(false);
    const res = await account(action, Object.fromEntries(new FormData(form)) as Record<string, string>, WRONG);
    setBusy(false);
    setError({ at: action, text: res.error ?? '' });
    if (res.error) return;
    if (action === 'delete') { forget(); location.assign('/'); return; }
    form.reset();
    setDone(true);
  }

  return (
    <>
      <form className="sheet" onSubmit={(e) => submit(e, 'password')}>
        <h2>Change password</h2>
        {error.at === 'password' && error.text && <p className="error" role="alert">{error.text}</p>}
        {done && <p role="status">Password changed. Your other devices have been signed out.</p>}
        <label>Current password<input name="password" type="password" required maxLength={200} autoComplete="current-password" /></label>
        <label>New password<input name="next" type="password" required minLength={8} maxLength={200} autoComplete="new-password" /></label>
        <button className="main" disabled={busy}>Change password</button>
      </form>
      <form className="sheet" onSubmit={(e) => submit(e, 'delete')}>
        <h2>Delete account</h2>
        <p>This deletes your account and all your habits and history. It can&apos;t be undone. Private backup copies are normally removed within 30 days.</p>
        {error.at === 'delete' && error.text && <p className="error" role="alert">{error.text}</p>}
        <label>Current password<input name="password" type="password" required maxLength={200} autoComplete="current-password" /></label>
        <button className="danger" disabled={busy}>Delete my account</button>
      </form>
    </>
  );
}
