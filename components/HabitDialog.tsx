'use client';
import { useEffect, useRef, useState } from 'react';
import { CATEGORIES } from '@/lib/habits';

export type Draft = { id?: string; name: string; goal: number; cat: string };
const GOALS = ['Once a week', '2 days a week', '3 days a week', '4 days a week', '5 days a week', '6 days a week', 'Every day'];

export function HabitDialog({ draft, onSave, onDelete, onClose }: { draft: Draft; onSave: (d: Draft) => void; onDelete: (id: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [d, setD] = useState(draft);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); const name = d.name.trim(); if (name) onSave({ ...d, name }); }}>
        <h2 id="dialog-title">{d.id ? 'Edit habit' : 'Add habit'}</h2>
        <label>Habit<input name="habit" autoFocus required maxLength={80} autoComplete="off" placeholder="Read 20 minutes" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></label>
        <label>Category
          <select name="category" value={CATEGORIES.some((c) => c.id === d.cat) ? d.cat : ''} onChange={(e) => setD({ ...d, cat: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value="">No category</option>
          </select>
        </label>
        <label>How often
          <select name="goal" value={d.goal} onChange={(e) => setD({ ...d, goal: +e.target.value })}>
            {GOALS.map((g, i) => <option key={g} value={i + 1}>{g}</option>).reverse()}
          </select>
        </label>
        <div className="acts">
          <button className="main">Save</button>
          <button type="button" onClick={onClose}>Cancel</button>
          {d.id && <button type="button" className="del" onClick={() => onDelete(d.id!)}>Delete</button>}
        </div>
      </form>
    </dialog>
  );
}
