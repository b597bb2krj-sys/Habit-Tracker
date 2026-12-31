'use client';
import { useEffect, useRef, useState } from 'react';
import type { Habit } from '@/lib/habits';
import { addDays, dayKey, isOn, monday, pauseOn } from '@/lib/stats';
import { Cross } from './Cross';

export type Filled = { habit: Habit; add: string[]; remove: string[] };
const md = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** Lets someone cross off the two whole weeks before this one, for habits they were already doing. */
export function FillInDialog({ habits, now, onSave, onClose }: { habits: Habit[]; now: Date; onSave: (list: Filled[]) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [first] = useState(() => addDays(monday(now), -14));
  const [changed, setChanged] = useState<Record<string, boolean>>({}); // 'habit id, day': crossed off or not
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  const at = (h: Habit, k: string) => changed[`${h.id} ${k}`] ?? isOn(h, k);
  function save() {
    const days = Array.from({ length: 14 }, (_, i) => dayKey(addDays(first, i)));
    onSave(habits.map((h) => ({ habit: h, add: days.filter((k) => at(h, k) && !isOn(h, k)), remove: days.filter((k) => !at(h, k) && isOn(h, k)) })).filter((x) => x.add.length || x.remove.length));
  }
  return (
    <dialog ref={ref} className="fill" aria-labelledby="fill-title" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <h2 id="fill-title">Fill in the last two weeks</h2>
        <p>Only for habits you were already doing. Tap the days you did, and leave the rest blank. You can skip any habit.</p>
        {habits.map((h) => (
          <fieldset key={h.id}>
            <legend>{h.name}</legend>
            {[0, 7].map((w) => (
              <div key={w}>
                <span>{md(addDays(first, w))} to {md(addDays(first, w + 6))}</span>
                <div className="days">
                  {Array.from({ length: 7 }, (_, i) => {
                    const d = addDays(first, w + i);
                    const k = dayKey(d);
                    const on = at(h, k);
                    const paused = !!pauseOn(h, k);
                    return (
                      <button key={k} type="button" className={paused ? 'day paused' : 'day'} disabled={paused && !on} aria-pressed={on}
                        aria-label={`${h.name}, ${d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}${paused ? ', paused' : ''}`}
                        onClick={() => setChanged({ ...changed, [`${h.id} ${k}`]: !on })}>
                        {on ? <Cross /> : d.toLocaleDateString(undefined, { weekday: 'narrow' })}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </fieldset>
        ))}
        <div className="acts">
          <button className="main">Save</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </dialog>
  );
}
