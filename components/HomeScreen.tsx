'use client';
import { useEffect, useRef, useState } from 'react';

type InstallEvent = Event & { prompt: () => Promise<{ outcome: string }> };
const KEY = 'habit-home-screen';
const android = () => /Android/.test(navigator.userAgent);
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); // iPads say they're Macs
const added = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

// Chrome on Android offers to add the app soon after the page loads, so start listening straight away.
let offer: InstallEvent | null = null;
if (typeof window !== 'undefined')
  addEventListener('beforeinstallprompt', (e) => {
    if (!android()) return;
    e.preventDefault();
    offer = e as InstallEvent;
  });

const Share = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M8 10H5.5v11h13V10H16" /></svg>;
const Plus = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h10A3.5 3.5 0 0 1 20.5 7v10a3.5 3.5 0 0 1-3.5 3.5H7A3.5 3.5 0 0 1 3.5 17V7A3.5 3.5 0 0 1 7 3.5zM12 8v8M8 12h8" /></svg>;

/**
 * Helps someone on a phone add the app to their home screen. Shows nothing on a computer,
 * or once the app is opened from the home screen. `always` leaves out "Not now", for the Account page.
 */
export function HomeScreen({ always }: { always?: boolean }) {
  const [phone, setPhone] = useState<'iphone' | 'android' | null>(null);
  const [steps, setSteps] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let hidden = false;
    try { hidden = !always && localStorage.getItem(KEY) === 'no'; } catch {}
    if (!hidden && !added()) setPhone(iphone() ? 'iphone' : android() ? 'android' : null);
    const done = () => setPhone(null);
    addEventListener('appinstalled', done);
    return () => removeEventListener('appinstalled', done);
  }, [always]);
  useEffect(() => {
    if (steps && !dialog.current?.open) dialog.current?.showModal();
  }, [steps]);
  if (!phone) return null;

  async function add() {
    if (!offer) return setSteps(true);
    const event = offer;
    offer = null; // it can only be used once
    try {
      await event.prompt();
    } catch {
      setSteps(true);
    }
  }
  function notNow() {
    try { localStorage.setItem(KEY, 'no'); } catch {}
    setPhone(null);
  }
  return (
    <section className={always ? 'sheet' : 'sheet home'}>
      <div>
        <h2>Add to your home screen</h2>
        <p>Open it like any other app, with its own icon.</p>
      </div>
      <div className="acts">
        <button className="main" onClick={add}>{phone === 'iphone' ? 'Show me how' : 'Add'}</button>
        {!always && <button onClick={notNow}>Not now</button>}
      </div>
      {steps && (
        <dialog ref={dialog} aria-labelledby="steps-title" onClose={() => setSteps(false)}>
          <h2 id="steps-title">Add to your home screen</h2>
          {phone === 'iphone' ? (
            <ol className="steps">
              <li><Share /><span>Tap <b>Share</b>. If you can&apos;t see it, tap <b>⋯</b> first.</span></li>
              <li><Plus /><span>Scroll down and tap <b>Add to Home Screen</b>.</span></li>
              <li><img src="/icon-192.png" alt="" /><span>Tap <b>Add</b>, then open <b>Habits</b> from its new icon.</span></li>
            </ol>
          ) : (
            <ol className="steps">
              <li><i aria-hidden="true">⋮</i><span>Tap the <b>⋮</b> menu in your browser.</span></li>
              <li><Plus /><span>Tap <b>Add to Home screen</b> or <b>Install app</b>.</span></li>
              <li><img src="/icon-192.png" alt="" /><span>Open <b>Habits</b> from its new icon.</span></li>
            </ol>
          )}
          <p>You may need to sign in once more. {phone === 'iphone' ? "If you can't find these buttons, open this page in Safari." : "If you can't find these, open this page in Chrome."}</p>
          <div className="acts"><button className="main" onClick={() => setSteps(false)}>Got it</button></div>
        </dialog>
      )}
    </section>
  );
}
