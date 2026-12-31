import { MILESTONES } from '@/lib/milestones';
import type { Cheer } from '@/lib/habits';

/** Shown when a streak reaches a milestone. It stays until it's closed, and doesn't block the page. */
export function Milestone({ name, cheer, onClose }: { name: string; cheer: Cheer; onClose: () => void }) {
  return (
    <div className="cheer">
      <strong aria-hidden="true">{cheer.n}</strong>
      <div>
        <h2>{cheer.n}-{cheer.unit} streak</h2>
        <p><b>{name}</b></p>
        <p>{MILESTONES[cheer.unit][cheer.n]}</p>
      </div>
      <button onClick={onClose}>Close</button>
    </div>
  );
}
