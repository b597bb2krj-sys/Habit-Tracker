import { useEffect, useRef } from 'react';

const KEY = 'habit-updated';

/**
 * Loads the newest version when someone comes back to the app, so nobody is stuck on an
 * old one. It only does so before their first tap or key press, and never while something
 * is open or still saving. If it can't now, it tries again the next time they come back.
 * `latest` is a new object for each answer from the server.
 */
export function useAutoUpdate(version: string, latest: { version: string } | null, busy: boolean) {
  const justBack = useRef(false);
  useEffect(() => {
    const back = () => { if (document.visibilityState === 'visible') justBack.current = true; };
    const touched = () => { justBack.current = false; };
    const touches = ['pointerdown', 'keydown'] as const;
    document.addEventListener('visibilitychange', back);
    touches.forEach((t) => addEventListener(t, touched, true));
    return () => {
      document.removeEventListener('visibilitychange', back);
      touches.forEach((t) => removeEventListener(t, touched, true));
    };
  }, []);
  useEffect(() => {
    if (!version || !latest?.version || latest.version === version) return;
    if (!justBack.current || busy || document.querySelector('dialog[open]')) return;
    try {
      // While a new version is being put live, the server can briefly answer with either one.
      // Trying each at most once in five minutes means it can never reload in a loop.
      const tried = JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
      if (Date.now() - (tried[latest.version] ?? 0) < 300_000) return;
      sessionStorage.setItem(KEY, JSON.stringify({ ...tried, [latest.version]: Date.now() }));
    } catch {
      return;
    }
    location.reload();
  }, [version, latest, busy]);
}
