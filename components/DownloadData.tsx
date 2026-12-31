'use client';
import { useState } from 'react';
import { dayKey } from '@/lib/stats';

export function DownloadData({ name }: { name: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ ok: true, text: '' });

  async function download() {
    setBusy(true);
    setMessage({ ok: true, text: '' });
    try {
      const res = await fetch('/api/export', { headers: { 'X-User': name } });
      if (res.status === 401) setMessage({ ok: false, text: 'Your sign-in has expired. Go back and sign in again.' });
      else if (!res.ok) throw new Error();
      else {
        const url = URL.createObjectURL(await res.blob());
        const file = `habits-${dayKey(new Date())}.csv`;
        const link = Object.assign(document.createElement('a'), { href: url, download: file });
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        setMessage({ ok: true, text: `Your file is called ${file}. Look for it in your downloads.` });
      }
    } catch {
      setMessage({ ok: false, text: "Your data couldn't be downloaded. Check your connection and try again." });
    }
    setBusy(false);
  }

  return (
    <section className="sheet">
      <h2>Download my data</h2>
      <p>Get a copy of your habits, categories and every day you&apos;ve crossed off. The file opens in Excel, Google Sheets or Numbers.</p>
      <button className="main" disabled={busy} onClick={download}>{busy ? 'One moment…' : 'Download my data'}</button>
      {message.text && <p className={message.ok ? 'after' : 'error after'} role={message.ok ? 'status' : 'alert'}>{message.text}</p>}
    </section>
  );
}
