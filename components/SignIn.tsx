'use client';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { account, forget } from './account';

type View = 'login' | 'signup' | 'recover';
const TEXT = {
  login: { title: 'Cross off today. Keep the streak.', button: 'Sign in', wrong: "That username and password don't match." },
  signup: { title: 'Create your account', button: 'Create account', wrong: '' },
  recover: { title: 'Set a new password', button: 'Save new password', wrong: "That username and recovery code don't match." },
};

export function SignIn() {
  const [view, setView] = useState<View>('login');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const t = TEXT[view];
  const go = (v: View) => { setView(v); setError(''); };

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError('');
    const res = await account(view, fields, t.wrong);
    if (res.error) { setError(res.error); setBusy(false); return; }
    forget();
    if (res.recoveryCode) setCode(res.recoveryCode);
    else location.assign('/');
  }

  if (code)
    return (
      <main className="signin">
        <h1>Save your recovery code</h1>
        <p>If you forget your password, this code is how you get back in. It&apos;s shown only once, so write it down or keep it in a password manager.</p>
        <p className="code">{code}</p>
        <button className="main" onClick={() => location.assign('/')}>I&apos;ve saved it</button>
      </main>
    );

  return (
    <main className="signin">
      <h1>{t.title}</h1>
      <form className="sheet" onSubmit={submit} key={view}>
        {error && <p className="error" role="alert">{error}</p>}
        {view === 'signup' && <label>Invite code<input name="invite" required autoComplete="off" /></label>}
        <label>Username<input name="username" required maxLength={30} autoComplete="username" autoCapitalize="none" spellCheck={false} /></label>
        {view === 'recover' && <label>Recovery code<input name="code" required autoComplete="off" autoCapitalize="characters" spellCheck={false} /></label>}
        <label>{view === 'recover' ? 'New password' : 'Password'}
          <input name="password" type="password" required minLength={view === 'login' ? undefined : 8} maxLength={200} autoComplete={view === 'login' ? 'current-password' : 'new-password'} />
        </label>
        {view !== 'login' && <p className="small">Use at least 8 characters, and a password you don&apos;t use anywhere else.</p>}
        <button className="main" disabled={busy}>{busy ? 'One moment…' : t.button}</button>
      </form>
      <div className="links">
        {view !== 'login' && <button onClick={() => go('login')}>Back to sign in</button>}
        {view === 'login' && <button onClick={() => go('signup')}>Create an account</button>}
        {view === 'login' && <button onClick={() => go('recover')}>Forgot password</button>}
        <Link href="/privacy">Privacy</Link>
      </div>
    </main>
  );
}
