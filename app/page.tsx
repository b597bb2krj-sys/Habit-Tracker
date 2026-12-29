import { getServerSession } from 'next-auth';
import { SignIn } from '@/components/SignIn';
import { Tracker } from '@/components/Tracker';
import { authOptions } from '@/lib/auth';
import { mode } from '@/lib/mode';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const m = mode();
  if (m === 'demo') return <Tracker demo name="" />;
  if (m === 'setup')
    return (
      <main>
        <h1>Habit tracker</h1>
        <p>Sign-in isn&apos;t set up yet. Add the three environment variables listed in the README, then redeploy.</p>
      </main>
    );
  const session = await getServerSession(authOptions);
  if (!session) return <SignIn failed={!!(await searchParams).error} />;
  return <Tracker demo={false} name={session.user?.email ?? session.user?.name ?? ''} />;
}
