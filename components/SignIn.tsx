'use client';
import Link from 'next/link';
import { signIn } from 'next-auth/react';

export function SignIn({ failed }: { failed: boolean }) {
  return (
    <main className="signin">
      <h1>Cross off today. Keep the streak.</h1>
      <p>Track daily and weekly habits. Your list is private to you.</p>
      {failed && <p className="note" role="alert">Sign-in didn&apos;t finish. Please try again.</p>}
      <button className="main" onClick={() => signIn('google', { callbackUrl: '/' })}>Sign in with Google</button>
      <p className="small">
        Google will ask to let this app keep its own data in your Drive. Leave that box ticked: it&apos;s where your habits are saved. <Link href="/privacy">Privacy</Link>
      </p>
    </main>
  );
}
