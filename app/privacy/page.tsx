import Link from 'next/link';

export const metadata = { title: 'Privacy | Habit tracker' };

export default function Privacy() {
  return (
    <main className="prose">
      <h1>Privacy</h1>
      <p>Your habits, history and colours are saved in a hidden app folder in your own Google Drive. This app keeps no database, so there is no shared copy of them.</p>
      <p>The app can only reach that hidden folder. It can&apos;t see any of your other Drive files, your email or your contacts.</p>
      <p>Your name and email address are used to sign you in and to show which account you&apos;re using. They are kept in an encrypted cookie in your browser, not stored on our side. Your habits pass through our server on their way to and from Google Drive.</p>
      <p>Other people who use this app can&apos;t see your habits.</p>
      <p>To delete everything, open Google Drive settings, choose Manage apps, find this app and delete its hidden app data. You can remove its access under Third-party apps in your Google Account.</p>
      <p><Link href="/">Back to the habit tracker</Link></p>
    </main>
  );
}
