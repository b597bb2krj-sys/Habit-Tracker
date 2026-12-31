import type { Habit } from './habits';

// Days are the person's own local dates, never UTC.
export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const monday = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
const parseDay = (k: string) => {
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

/**
 * Daily habits count days in a row; the rest count weeks in a row that met the goal.
 * Paused days are skipped: they neither add to a streak nor break it. A week with
 * any paused days can't break a streak either, and adds to it only if the days that
 * weren't paused still met the whole goal.
 */
export function streaks(h: Habit, now: Date) {
  const daily = h.goal === 7;
  const unit: 'day' | 'week' = daily ? 'day' : 'week';
  const first = firstDay(h);
  const counts = (d: Date) => isOn(h, dayKey(d)) && !pauseOn(h, dayKey(d));
  let run = 0;
  let since = ''; // the first day, or the Monday of the first week, of the current streak
  let best = 0;
  if (first) {
    const end = daily ? addDays(now, 0) : monday(now);
    for (let t = daily ? parseDay(first) : monday(parseDay(first)); t <= end; t = addDays(t, daily ? 1 : 7)) {
      const met = daily ? counts(t) : [0, 1, 2, 3, 4, 5, 6].filter((i) => counts(addDays(t, i))).length >= h.goal;
      const paused = daily ? pauseOn(h, dayKey(t)) : pausedDays(h, t);
      if (met) {
        if (!run) since = dayKey(t);
        run++;
      }
      // The day or week still in progress never breaks a streak.
      else if (!paused && dayKey(t) !== dayKey(end)) run = 0;
      best = Math.max(best, run);
    }
  }
  return { current: run, best, unit, since } as const;
}

/** Times per week for the last `weeks` weeks, the last one being this week so far. */
export function weekly(h: Habit, now: Date, weeks: number) {
  const starts = Array.from({ length: weeks }, (_, i) => addDays(monday(now), (i - weeks + 1) * 7));
  const counts = starts.map((w) => count(h, w, 7));
  const paused = starts.map((w) => pausedDays(h, w));
  // The average covers finished weeks only, from the habit's first week on, leaving out weeks with paused days.
  const first = firstDay(h);
  const created = monday(new Date(h.created));
  const from = first && monday(parseDay(first)) < created ? monday(parseDay(first)) : created;
  const full = counts.filter((_, i) => i < weeks - 1 && starts[i] >= from && !paused[i]);
  return { starts, counts, paused, average: full.length ? full.reduce((a, b) => a + b, 0) / full.length : null };
}
