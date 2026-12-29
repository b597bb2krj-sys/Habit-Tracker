import { expect, test } from 'vitest';
import { applyOps, EMPTY, parseOps, parseState, type Habit, type Op } from '@/lib/habits';
import { streaks, weekly } from '@/lib/stats';
import { BASE, THEMES, themeVars } from '@/lib/theme';

const now = new Date(2026, 11, 29, 12); // a Tuesday
const habit = (goal: number, days: string[]): Habit => ({
  id: 'a', name: 'Walk', goal, cat: '', created: new Date(2026, 11, 1).getTime(), days: Object.fromEntries(days.map((d) => [d, 1 as const])),
});
const save: Op = { type: 'save', habit: { id: 'a', name: 'Walk', goal: 7, cat: 'physical', created: 1 } };

test('today not done yet does not break a daily streak', () => {
  expect(streaks(habit(7, ['2026-12-27', '2026-12-28']), now)).toEqual({ current: 2, best: 2, unit: 'day' });
});
test('a missed day resets the streak but keeps the best one', () => {
  expect(streaks(habit(7, ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-29']), now)).toMatchObject({ current: 1, best: 3 });
});
test('weekly goals count weeks that met the goal', () => {
  expect(streaks(habit(2, ['2026-12-15', '2026-12-16', '2026-12-22', '2026-12-27']), now)).toEqual({ current: 2, best: 2, unit: 'week' });
});
test('weekly counts end with this week, which the average leaves out', () => {
  const w = weekly(habit(7, ['2026-12-21', '2026-12-22', '2026-12-28']), now, 8);
  expect(w.counts.slice(-2)).toEqual([2, 1]);
  expect(w.average).toBe(0.5); // 2 days over the 4 finished weeks since 30 Nov
});
test('ops can be repeated safely, and editing a habit keeps its history', () => {
  const mark: Op = { type: 'mark', id: 'a', day: '2026-12-29', on: true };
  const s = applyOps(EMPTY, [save, mark, save, mark, { ...save, habit: { ...save.habit, name: 'Run' } }]);
  expect(s.habits).toHaveLength(1);
  expect(s.habits[0]).toMatchObject({ name: 'Run', days: { '2026-12-29': 1 } });
  expect(applyOps(s, [{ ...mark, on: false }]).habits[0].days).toEqual({});
});
test('bad input is refused', () => {
  expect(parseOps([save])).toEqual([save]);
  for (const bad of [null, [{ type: 'x' }], [{ type: 'mark', id: 'a', day: '__proto__', on: true }], [{ ...save, habit: { ...save.habit, goal: 9 } }], [{ type: 'theme', theme: { bg: 'url(x)', mark: '#000000' } }]])
    expect(parseOps(bad)).toBeNull();
  expect(() => parseState({ habits: 'oops' })).toThrow();
});
test('fields added by a newer version survive a rollback', () => {
  const s = parseState({ version: 1, theme: null, reminders: [1], habits: [{ ...habit(7, []), notes: 'keep' }] });
  expect(applyOps(s, [save])).toMatchObject({ reminders: [1], habits: [{ notes: 'keep' }] });
});
test('themes produce CSS variables', () => {
  expect(themeVars(BASE)).toEqual({});
  for (const t of THEMES.slice(1)) expect(JSON.stringify(themeVars(t))).not.toContain('NaN');
});
test('people can add, rename and delete their own categories without losing habits', () => {
  const add: Op = { type: 'category', category: { id: 'c1', name: 'Learning' } };
  const mark: Op = { type: 'mark', id: 'a', day: '2026-12-29', on: true };
  const s = applyOps(EMPTY, [add, add, { ...save, habit: { ...save.habit, cat: 'c1' } }, mark, { ...add, category: { id: 'c1', name: 'Study' } }]);
  expect(s.categories).toEqual([{ id: 'c1', name: 'Study' }]);
  const after = applyOps(s, [{ type: 'delete-category', id: 'c1' }]);
  expect(after.categories).toEqual([]);
  expect(after.habits).toMatchObject([{ cat: '', days: { '2026-12-29': 1 } }]);
  // Built-in ones stay as they are.
  expect(applyOps(s, [{ type: 'category', category: { id: 'physical', name: 'x' } }, { type: 'delete-category', id: 'physical' }])).toEqual(s);
  expect(parseOps([{ type: 'category', category: { id: 'c', name: ' ' } }])).toBeNull();
  expect(parseOps([{ type: 'category', category: { id: 'c', name: 'x'.repeat(41) } }])).toBeNull();
  expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s);
});
