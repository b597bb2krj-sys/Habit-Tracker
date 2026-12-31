import { cookies } from 'next/headers';
import { SignIn } from '@/components/SignIn';
import { Tracker } from '@/components/Tracker';
import { COOKIE, sessionUser } from '@/lib/auth';
import { mode } from '@/lib/mode';
import { version } from '@/lib/version';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const m = mode();
  if (m === 'demo') return <Tracker demo name="" version="" />;
  if (m === 'setup')
    return (
      <main>
        <h1>Habit tracker</h1>
        <p>Sign-in isn&apos;t set up yet. Connect the database and add the invite code as described in the README, then redeploy.</p>
      </main>
    );
  const user = await sessionUser((await cookies()).get(COOKIE)?.value);
  return user ? <Tracker demo={false} name={user.username} version={version()} /> : <SignIn />;
}
