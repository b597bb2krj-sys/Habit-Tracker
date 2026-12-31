import type { Cheer, Habit } from './habits';
import { dayKey, streaks } from './stats';

export const MILESTONES = {
  day: { 7: "That's a full week done.", 30: "That's a whole month done.", 100: 'One hundred days done.' },
  week: { 4: "You've met your goal for a whole month.", 12: "You've met your goal for three months.", 26: "You've met your goal for half a year." },
} as Record<Cheer['unit'], Record<number, string>>;

/**
 * The milestone this change has just reached, if it hasn't been shown for this streak.
 * `cheered` holds the last one shown. It belongs to the same streak if the day it was
 * shown isn't before the streak's first day, however often days are crossed off again.
 */
export function reached(before: Habit, after: Habit, now: Date): Cheer | null {
  const was = streaks(before, now);
  const is = streaks(after, now);
  const n = Object.keys(MILESTONES[is.unit]).map(Number).filter((m) => m <= is.current).pop();
  if (!n || was.unit !== is.unit || was.current >= n) return null;
  const last = after.cheered;
  if (last && last.unit === is.unit && last.n >= n && last.day >= is.since) return null;
  return { n, unit: is.unit, day: dayKey(now) };
}
