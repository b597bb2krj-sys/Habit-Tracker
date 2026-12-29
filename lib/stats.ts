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

/** Daily habits count days in a row; the rest count weeks in a row that met the goal. */
export function streaks(h: Habit, now: Date) {
  const daily = h.goal === 7;
  const unit = daily ? 'day' : 'week';
  const first = firstDay(h);
  let run = 0;
  let best = 0;
  if (first) {
    const end = daily ? addDays(now, 0) : monday(now);
    for (let t = daily ? parseDay(first) : monday(parseDay(first)); t <= end; t = addDays(t, daily ? 1 : 7)) {
      const met = daily ? isOn(h, dayKey(t)) : count(h, t, 7) >= h.goal;
      if (met) run++;
      // The day or week still in progress never breaks a streak.
      else if (dayKey(t) !== dayKey(end)) run = 0;
      best = Math.max(best, run);
    }
  }
  return { current: run, best, unit };
}

/** Times per week for the last `weeks` weeks, the last one being this week so far. */
export function weekly(h: Habit, now: Date, weeks: number) {
  const starts = Array.from({ length: weeks }, (_, i) => addDays(monday(now), (i - weeks + 1) * 7));
  const counts = starts.map((w) => count(h, w, 7));
  // The average covers finished weeks only, from the habit's first week on.
  const first = firstDay(h);
  const created = monday(new Date(h.created));
  const from = first && monday(parseDay(first)) < created ? monday(parseDay(first)) : created;
  const full = counts.filter((_, i) => i < weeks - 1 && starts[i] >= from);
  return { starts, counts, average: full.length ? full.reduce((a, b) => a + b, 0) / full.length : null };
}
