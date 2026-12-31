'use client';
import { useEffect, useRef, useState } from 'react';
import type { Pause } from '@/lib/habits';

/** `old` is the first day of the pause being edited, or undefined for a new one. */
export type PauseDraft = { id: string; habit: string; old?: string; from: string; to: string };

export function PauseDialog({ draft, onSave, onDelete, onClose }: { draft: PauseDraft; onSave: (d: PauseDraft, p: Pause) => void; onDelete: (d: PauseDraft) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [from, setFrom] = useState(draft.from);
  const [to, setTo] = useState(draft.to);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="pause-title" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (from && (!to || to >= from)) onSave(draft, to ? { from, to } : { from }); }}>
        <h2 id="pause-title">{draft.old ? 'Edit pause' : `Pause ${draft.habit}`}</h2>
        <p>Paused days don&apos;t break your streak, and don&apos;t add to it. You can choose days that have already passed.</p>
        <label>First paused day<input name="from" type="date" required value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>Last paused day<input name="to" type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <p>Leave the last day empty to stay paused until you restart.</p>
        <div className="acts">
          <button className="main">{draft.old ? 'Save' : 'Pause habit'}</button>
          <button type="button" onClick={onClose}>Cancel</button>
          {draft.old && <button type="button" className="del" onClick={() => onDelete(draft)}>Remove pause</button>}
        </div>
      </form>
    </dialog>
  );
}
