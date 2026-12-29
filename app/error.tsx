'use client';

export default function ErrorPage() {
  return (
    <main>
      <h1>Habit tracker</h1>
      <p>The app can&apos;t be reached right now. Your habits are safe. Try again in a minute.</p>
      <p><button onClick={() => location.reload()}>Try again</button></p>
    </main>
  );
}
