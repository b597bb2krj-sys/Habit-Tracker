import Link from 'next/link';

export const metadata = { title: 'Privacy | Habit tracker' };

export default function Privacy() {
  return (
    <main className="prose">
      <h1>Privacy</h1>
      <p>Your username, habits, categories, history and colours are saved in this app&apos;s database. Other people who use the app can&apos;t see them.</p>
      <p>The people who run this app look after the database, so they could technically open it and see your habits. Don&apos;t put anything in a habit or category name that you wouldn&apos;t want them to see.</p>
      <p>Your password and recovery code are saved only in scrambled form, so nobody can read them. The app doesn&apos;t ask for your name or email address.</p>
      <p>A cookie keeps you signed in for up to 60 days. To stop people guessing passwords, scrambled records of recent sign-in tries are kept briefly.</p>
      <p>You can download a copy of your habits from the Account page. Once it&apos;s on your device, keeping it private is up to you.</p>
      <p>A private backup of the database is made every day and normally kept for 30 days, in case something goes wrong.</p>
      <p>You can delete your account and everything in it at any time from the Account page. It disappears from the app straight away, and from the backups as they expire.</p>
      <p><Link href="/">Back to the habit tracker</Link></p>
    </main>
  );
}
