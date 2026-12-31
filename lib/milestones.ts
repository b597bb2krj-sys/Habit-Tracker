import type { Cheer, Habit } from './habits';
import { addDays, dayKey, parseDay, runs, type Run } from './stats';

export const MILESTONES = {
  day: { 7: "That's a full week done.", 30: "That's a whole month done.", 100: 'One hundred days done.' },
  week: { 4: "You've met your goal for a whole month.", 12: "You've met your goal for three months.", 26: "You've met your goal for half a year." },
} as Record<Cheer['unit'], Record<number, string>>;

/** Whether a milestone was shown for this streak: its day falls inside it, or just after (as it was first saved). */
const shownFor = (run: Run, unit: Cheer['unit'], c: Cheer) =>
  c.unit === unit && c.day >= run.from && c.day <= dayKey(addDays(parseDay(run.to), unit === 'day' ? 1 : 7));

/**
 * The milestones this change has just reached, highest last, in any streak past or
 * present. Leaves out those already shown for the same streak, however often days are
 * crossed off again, and those the streak had passed before the change.
 */
export function reached(before: Habit, after: Habit, now: Date): Cheer[] {
  const was = runs(before, now);
  const is = runs(after, now);
  if (was.unit !== is.unit) return [];
  const shown = [...(after.cheers ?? []), ...(after.cheered ? [after.cheered] : [])];
  return is.list
    .flatMap((run) => {
      const n = Object.keys(MILESTONES[is.unit]).map(Number).filter((m) => m <= run.length).pop();
      if (!n) return [];
      if (was.list.some((r) => r.length >= n && r.from <= run.to && r.to >= run.from)) return [];
      if (shown.some((c) => c.n >= n && shownFor(run, is.unit, c))) return [];
      return [{ n, unit: is.unit, day: run.to }];
    })
    .sort((a, b) => a.n - b.n);
}
