import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AccountForms } from '@/components/AccountForms';
import { DownloadData } from '@/components/DownloadData';
import { HomeScreen } from '@/components/HomeScreen';
import { COOKIE, sessionUser } from '@/lib/auth';
import { mode } from '@/lib/mode';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Account | Habit tracker' };

export default async function Account() {
  const user = mode() === 'live' ? await sessionUser((await cookies()).get(COOKIE)?.value) : null;
  if (!user) redirect('/');
  return (
    <main className="prose account">
      <h1>Account</h1>
      <p>Signed in as {user.username}. <Link href="/">Back to your habits</Link></p>
      <HomeScreen always />
      <DownloadData name={user.username} />
      <AccountForms />
    </main>
  );
}
