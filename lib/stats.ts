import type { Habit } from './habits';

// Days are the person's own local dates, never UTC.
export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const monday = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
export const parseDay = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const isOn = (h: Habit, k: string) => !!h.days[k];
export function count(h: Habit, from: Date, days: number) {
  let n = 0;
  for (let i = 0; i < days; i++) if (isOn(h, dayKey(addDays(from, i)))) n++;
  return n;
}
const firstDay = (h: Habit) => Object.keys(h.days).sort()[0] as string | undefined;

/** The pause covering a day, if there is one. */
export const pauseOn = (h: Habit, k: string) => h.pauses?.find((p) => p.from <= k && (!p.to || k <= p.to));
/** How many of the seven days from `start` are paused. */
export const pausedDays = (h: Habit, start: Date) => (h.pauses?.length ? Array.from({ length: 7 }, (_, i) => dayKey(addDays(start, i))).filter((k) => pauseOn(h, k)).length : 0);

const counts = (h: Habit, k: string) => isOn(h, k) && !pauseOn(h, k);
/** Whether the days that weren't paused met the goal, in the week from Monday `w`. */
const metGoal = (h: Habit, w: Date) => [0, 1, 2, 3, 4, 5, 6].filter((i) => counts(h, dayKey(addDays(w, i)))).length >= h.goal;

/**
 * Daily habits count days in a row; the rest count weeks in a row that met the goal.
 * Paused days are skipped: they neither add to a streak nor break it. A week with
 * any paused days can't break a streak either, and adds to it only if the days that
 * weren't paused still met the whole goal.
 */
export function streaks(h: Habit, now: Date) {
  const { list, open, unit } = runs(h, now);
  const last = open ? list.at(-1) : undefined;
  return { current: last?.length ?? 0, best: Math.max(0, ...list.map((r) => r.length)), unit, since: last?.from ?? '' } as const;
}

export type Run = { from: string; to: string; length: number }; // first and last day, and how many days or weeks counted
/** Every streak a habit has had, oldest first. `open` says whether the last one is still going. */
export function runs(h: Habit, now: Date) {
  const daily = h.goal === 7;
  const unit: 'day' | 'week' = daily ? 'day' : 'week';
  const list: Run[] = [];
  let open = false;
  const first = firstDay(h);
  if (first) {
    const end = daily ? addDays(now, 0) : monday(now);
    for (let t = daily ? parseDay(first) : monday(parseDay(first)); t <= end; t = addDays(t, daily ? 1 : 7)) {
      if (daily ? counts(h, dayKey(t)) : metGoal(h, t)) {
        if (!open) list.push({ from: dayKey(t), to: '', length: 0 });
        open = true;
        const run = list[list.length - 1];
        run.length++;
        run.to = dayKey(daily ? t : addDays(t, 6));
      }
      // The day or week still in progress never breaks a streak.
      else if (!(daily ? pauseOn(h, dayKey(t)) : pausedDays(h, t)) && dayKey(t) !== dayKey(end)) open = false;
    }
  }
  return { list, open, unit };
}

/** The day a habit was added, or the first day crossed off if that's earlier. */
export function startDay(h: Habit) {
  const first = firstDay(h);
  const created = addDays(new Date(h.created), 0);
  return first && parseDay(first) < created ? parseDay(first) : created;
}
/** How many weeks the habit has been going, counting its first week and this one. */
export const weeksSoFar = (h: Habit, now: Date) => Math.max(1, Math.round((+monday(now) - +monday(startDay(h))) / 6048e5) + 1);
/** The Monday of its first whole week. */
const firstWhole = (h: Habit) => monday(addDays(startDay(h), 6));
/** There's no pattern to show until two whole weeks are finished. */
export const patternFrom = (h: Habit) => addDays(firstWhole(h), 14);
export const hasPattern = (h: Habit, now: Date) => now >= patternFrom(h);

/** Times per week since the habit's first week, for at most `max` weeks. The last one is this week so far. */
export function weekly(h: Habit, now: Date, max: number) {
  const weeks = Math.min(max, weeksSoFar(h, now));
  const starts = Array.from({ length: weeks }, (_, i) => addDays(monday(now), (i - weeks + 1) * 7));
  return { starts, counts: starts.map((w) => count(h, w, 7)), paused: starts.map((w) => pausedDays(h, w)) };
}

/**
 * How a habit has gone lately: `done` of `of`. Daily habits look at the last 28 days, and
 * the rest at the last 4 finished weeks, both from the habit's start at the earliest.
 * Paused days are left out. So are weeks with paused days, and a part first week, unless
 * they met the goal anyway. Today counts only once it's done.
 */
export function lately(h: Habit, now: Date) {
  let done = 0;
  let of = 0;
  let paused = false;
  if (h.goal === 7) {
    const end = isOn(h, dayKey(now)) ? 0 : -1;
    for (let i = 0; i < 28; i++) {
      const d = addDays(now, end - i);
      if (d < startDay(h)) break;
      if (pauseOn(h, dayKey(d))) { paused = true; continue; }
      of++;
      if (isOn(h, dayKey(d))) done++;
    }
  } else {
    for (let i = 1; i <= 4; i++) {
      const w = addDays(monday(now), -7 * i);
      if (w < monday(startDay(h))) break;
      const met = metGoal(h, w);
      if (!met && pausedDays(h, w)) { paused = true; continue; }
      if (!met && w < firstWhole(h)) continue;
      of++;
      if (met) done++;
    }
  }
  return { done, of, paused };
}
