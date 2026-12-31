'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyOps, EMPTY, parseState, type Op, type State } from '@/lib/habits';

const DEMO_KEY = 'habit-demo';
export type Problem = 'signin' | 'unavailable' | 'invalid' | null;

async function request(name: string, ops?: Op[]): Promise<{ state?: State; problem: Problem; version?: string }> {
  try {
    const res = await fetch('/api/habits', {
      headers: { 'Content-Type': 'application/json', 'X-User': name },
      ...(ops && { method: 'POST', body: JSON.stringify({ ops }) }),
    });
    const body = await res.json();
    return res.ok ? { state: body, problem: null, version: res.headers.get('x-version') ?? '' } : { problem: body.error ?? 'unavailable' };
  } catch {
    return { problem: 'unavailable' };
  }
}

/** Shows each change at once, then saves changes one batch at a time, in order. */
export function useHabits(demo: boolean, name: string) {
  const [saved, setSaved] = useState<State | null>(null);
  const [pending, setPending] = useState<Op[]>([]);
  const [problem, setProblem] = useState<Problem>(null);
  const [latest, setLatest] = useState<{ version: string } | null>(null);
  const queue = useRef<Op[]>([]);
  const busy = useRef(false);
  const retry = useRef<ReturnType<typeof setTimeout>>(undefined);
  const loaded = saved !== null;

  // Sends what is queued, or just reloads when nothing is.
  const sync = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    clearTimeout(retry.current);
    let next: Problem = null;
    do {
      const batch = queue.current.slice(0, 500);
      const { state, problem, version } = await request(name, batch.length ? batch : undefined);
      next = problem;
      if (state || problem === 'invalid') {
        // A rejected batch would be rejected again, so drop it.
        queue.current = queue.current.slice(batch.length);
        setPending(queue.current);
      }
      if (state) setSaved(state);
      if (version) setLatest({ version });
    } while (!next && queue.current.length);
    setProblem(next);
    busy.current = false;
    if (next === 'unavailable') retry.current = setTimeout(sync, 5000);
  }, [name]);

  useEffect(() => {
    if (demo) {
      let s = EMPTY;
      try {
        s = parseState(JSON.parse(localStorage.getItem(DEMO_KEY) ?? 'null'));
      } catch {}
      setSaved(s);
      return;
    }
    sync();
    // Picks up changes made on another device.
    const wake = () => document.visibilityState === 'visible' && sync();
    const leave = (e: BeforeUnloadEvent) => queue.current.length && e.preventDefault();
    document.addEventListener('visibilitychange', wake);
    addEventListener('beforeunload', leave);
    return () => {
      clearTimeout(retry.current);
      document.removeEventListener('visibilitychange', wake);
      removeEventListener('beforeunload', leave);
    };
  }, [demo, sync]);

  useEffect(() => {
    if (demo && saved) try { localStorage.setItem(DEMO_KEY, JSON.stringify(saved)); } catch {}
  }, [demo, saved]);

  const send = useCallback((op: Op) => {
    if (demo) return setSaved((s) => s && applyOps(s, [op]));
    queue.current = [...queue.current, op];
    setPending(queue.current);
    sync();
  }, [demo, sync]);

  const state = useMemo(() => saved && applyOps(saved, pending), [saved, pending]);
  return { state, loaded, problem, unsaved: pending.length > 0, latest, send };
}
