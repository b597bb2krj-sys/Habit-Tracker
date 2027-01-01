import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { toCsv } from '@/lib/csv';
import { allCategories, applyOp, applyOps, CATEGORIES, EMPTY, fillIn, parseOps, parseState, type Habit, type Op, type State } from '@/lib/habits';
import { looksLikeMedicine } from '@/lib/medicines';
import { reached } from '@/lib/milestones';
import { addDays, dayKey, hasPattern, lately, patternFrom, startDay, streaks, weekly, weeksSoFar } from '@/lib/stats';
import { BASE, THEMES, themeVars } from '@/lib/theme';

const now = new Date(2026, 11, 29, 12); // a Tuesday
const habit = (goal: number, days: string[]): Habit => ({
  id: 'a', name: 'Walk', goal, cat: '', created: new Date(2026, 11, 1).getTime(), days: Object.fromEntries(days.map((d) => [d, 1 as const])),
});
const save: Op = { type: 'save', habit: { id: 'a', name: 'Walk', goal: 7, cat: 'physical', created: 1 } };

test('today not done yet does not break a daily streak', () => {
  expect(streaks(habit(7, ['2026-12-27', '2026-12-28']), now)).toEqual({ current: 2, best: 2, unit: 'day', since: '2026-12-27' });
});
test('a missed day resets the streak but keeps the best one', () => {
  expect(streaks(habit(7, ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-29']), now)).toMatchObject({ current: 1, best: 3 });
});
test('weekly goals count weeks that met the goal', () => {
  expect(streaks(habit(2, ['2026-12-15', '2026-12-16', '2026-12-22', '2026-12-27']), now)).toEqual({ current: 2, best: 2, unit: 'week', since: '2026-12-14' });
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
test('the download lists every category, habit and day', () => {
  const h = (id: string, name: string, cat: string, days: string[], goal = 7) => ({ ...habit(goal, days), id, name, cat });
  const csv = toCsv({ version: 1, theme: null, categories: [{ id: 'c1', name: 'Café, "fun"' }, { id: 'c2', name: 'Empty' }], habits: [
    h('1', 'Walk', 'physical', ['2026-12-29', '2025-01-02']), h('2', '=HYPERLINK("x")', 'c1', []), h('3', 'Lost', 'deleted-category', ['2026-12-01'], 3),
  ] });
  expect(csv.startsWith('\uFEFF')).toBe(true);
  expect(csv.slice(1).trimEnd().split('\r\n')).toEqual([
    '"Category","Habit","Goal (days a week)","Date done"',
    '"Physical exercise","Walk","7","2025-01-02"',
    '"Physical exercise","Walk","7","2026-12-29"',
    '"Spiritual","","",""',
    '"Connection","","",""',
    '"Café, ""fun""","\'=HYPERLINK(""x"")","7",""',
    '"Empty","","",""',
    '"No category","Lost","3","2026-12-01"',
  ]);
});

const paused = (h: Habit, ...pauses: Habit['pauses'] & object) => ({ ...h, pauses });
test('paused days neither break a daily streak nor add to it', () => {
  const days = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-27', '2026-12-28'];
  expect(streaks(habit(7, days), now)).toMatchObject({ current: 2, best: 3 });
  expect(streaks(paused(habit(7, days), { from: '2026-12-23', to: '2026-12-26' }), now)).toMatchObject({ current: 5, best: 5 });
  // One missed day outside the pause still breaks it.
  expect(streaks(paused(habit(7, days), { from: '2026-12-24', to: '2026-12-26' }), now)).toMatchObject({ current: 2, best: 3 });
  // A day crossed off and then paused isn't counted.
  expect(streaks(paused(habit(7, days), { from: '2026-12-22', to: '2026-12-26' }), now)).toMatchObject({ current: 4, best: 4 });
});
test('an open pause keeps the streak for as long as it lasts', () => {
  const h = paused(habit(7, ['2026-12-10', '2026-12-11']), { from: '2026-12-12' });
  expect(streaks(h, now).current).toBe(2);
  expect(streaks(h, new Date(2027, 5, 1)).current).toBe(2);
  // Restarted yesterday-inclusive: today is still in progress, tomorrow would break it.
  const back = paused(h, { from: '2026-12-12', to: '2026-12-28' });
  expect(streaks(back, now).current).toBe(2);
  expect(streaks(back, new Date(2026, 11, 30)).current).toBe(0);
});
test('a week with paused days never breaks a weekly streak, and counts only if the goal was met', () => {
  const days = ['2026-12-07', '2026-12-08', '2026-12-14', '2026-12-21', '2026-12-22'];
  expect(streaks(habit(2, days), now)).toMatchObject({ current: 1, best: 1 });
  expect(streaks(paused(habit(2, days), { from: '2026-12-16', to: '2026-12-17' }), now)).toMatchObject({ current: 2, best: 2 });
  expect(streaks(paused(habit(2, [...days, '2026-12-15']), { from: '2026-12-16', to: '2026-12-17' }), now)).toMatchObject({ current: 3, best: 3 });
});
test('pausing is safe to repeat, never touches crossed-off days, and survives edits and undo', () => {
  const pause: Op = { type: 'pause', id: 'a', pause: { from: '2026-12-20' } };
  const mark: Op = { type: 'mark', id: 'a', day: '2026-12-21', on: true };
  const end: Op = { type: 'pause', id: 'a', pause: { from: '2026-12-20', to: '2026-12-24' } };
  const s = applyOps(EMPTY, [save, mark, pause, pause, end, end, { ...save, habit: { ...save.habit, name: 'Run' } }]);
  expect(s.habits[0]).toMatchObject({ name: 'Run', days: { '2026-12-21': 1 }, pauses: [{ from: '2026-12-20', to: '2026-12-24' }] });
  const undone = applyOps(applyOps(s, [{ type: 'delete', id: 'a' }]), parseOps([{ type: 'save', habit: s.habits[0] }])!);
  expect(undone).toEqual(s);
  expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  const gone = applyOps(s, [{ type: 'delete-pause', id: 'a', from: '2026-12-20' }]).habits[0];
  expect(gone).toMatchObject({ days: { '2026-12-21': 1 }, pauses: [] });
  for (const p of [{}, { from: 'x' }, { from: '2026-12-20', to: '2026-12-19' }, { from: '2026-12-20', to: null }]) expect(parseOps([{ type: 'pause', id: 'a', pause: p }])).toBeNull();
});

test('habits can be moved, safely and without changing anything else in them', () => {
  const add = (id: string): Op => ({ type: 'save', habit: { ...save.habit, id, name: id } });
  const s = applyOps(EMPTY, [add('a'), add('b'), add('c'), { type: 'mark', id: 'c', day: '2026-12-29', on: true }]);
  const ids = (ops: Op[]) => applyOps(s, ops).habits.map((h) => h.id).join('');
  const up: Op = { type: 'move', id: 'c', before: 'a' };
  expect(ids([up])).toBe('cab');
  expect(ids([up, up])).toBe('cab');
  expect(ids([{ type: 'move', id: 'a', before: null }])).toBe('bca');
  // A habit deleted on another device doesn't cause trouble.
  for (const op of [{ type: 'move', id: 'gone', before: 'a' }, { type: 'move', id: 'a', before: 'gone' }, { type: 'move', id: 'a', before: 'a' }] as Op[]) expect(applyOps(s, [op])).toEqual(s);
  const moved = applyOps(s, [up]).habits;
  expect([...moved].sort((x, y) => (x.id < y.id ? -1 : 1))).toEqual(s.habits);
});
test('categories can be moved, and new ones go last', () => {
  const own = (id: string): Op => ({ type: 'category', category: { id, name: id } });
  const order = (s: State) => allCategories(s).map((c) => c.id);
  const s = applyOps(EMPTY, [own('c1'), own('c2')]);
  expect(order(s)).toEqual(['physical', 'spiritual', 'connection', 'c1', 'c2']);
  const up: Op = { type: 'move-category', id: 'c2', before: 'physical' };
  const t = applyOps(s, [up, up, own('c3')]);
  expect(order(t)).toEqual(['c2', 'physical', 'spiritual', 'connection', 'c1', 'c3']);
  expect(t.categories!.map((c) => c.id)).toEqual(['c1', 'c2', 'c3']);
  expect(order(applyOps(t, [{ type: 'delete-category', id: 'c2' }]))).toEqual(['physical', 'spiritual', 'connection', 'c1', 'c3']);
  expect(parseState(JSON.parse(JSON.stringify(t)))).toEqual(t);
  expect(parseOps([up, { type: 'move', id: 'a', before: null }])).toHaveLength(2);
  for (const bad of [{ type: 'move', id: 'a' }, { type: 'move', id: 'a', before: 3 }, { type: 'move-category', id: '__proto__', before: null }]) expect(parseOps([bad])).toBeNull();
});

/** Crosses days off (or back on) one at a time, as the page does, and lists the milestones shown. */
function play(h: Habit, steps: [day: string, on: boolean, today?: Date][]) {
  let s = applyOps(EMPTY, [{ type: 'save', habit: h }]);
  const shown: number[] = [];
  for (const [day, on, today = new Date(`${day}T12:00`)] of steps) {
    const before = s.habits[0];
    s = applyOp(s, { type: 'mark', id: 'a', day, on });
    for (const cheer of reached(before, s.habits[0], today)) { shown.push(cheer.n); s = applyOp(s, { type: 'cheer', id: 'a', cheer }); }
  }
  return { shown, habit: s.habits[0] };
}
const from = (start: string, n: number, step = 1) => Array.from({ length: n }, (_, i): [string, boolean] => [dayKey(addDays(new Date(`${start}T12:00`), i * step)), true]);

test('daily streaks celebrate 7, 30 and 100 days, once each', () => {
  expect(play(habit(7, []), from('2026-01-01', 6)).shown).toEqual([]);
  expect(play(habit(7, []), from('2026-01-01', 250)).shown).toEqual([7, 30, 100]);
  // Crossing a day off again, or filling in an earlier one, doesn't repeat it.
  const seventh = new Date(2026, 0, 7, 12);
  expect(play(habit(7, []), [...from('2026-01-01', 7), ['2026-01-07', false, seventh], ['2026-01-07', true, seventh], ['2026-01-03', false, seventh], ['2025-12-31', true, seventh], ['2026-01-03', true, seventh], ['2026-01-08', true]]).shown).toEqual([7]);
});
test('a new streak earns its milestones again', () => {
  expect(play(habit(7, []), [...from('2026-01-01', 30), ...from('2026-02-01', 30)]).shown).toEqual([7, 30, 7, 30]);
});
test('milestones passed before this was added are not celebrated late', () => {
  const old = habit(7, from('2026-01-01', 40).map(([d]) => d));
  expect(play(old, from('2026-02-10', 5)).shown).toEqual([]);
  expect(play(old, from('2026-02-10', 60)).shown).toEqual([100]);
});
test('filling in a gap shows only the highest milestone reached', () => {
  const h = habit(7, [...from('2026-01-01', 20), ...from('2026-01-22', 15)].map(([d]) => d));
  expect(play(h, [['2026-01-21', true, new Date(2026, 1, 5, 12)]]).shown).toEqual([30]);
});
test('weekly habits celebrate 4, 12 and 26 weeks', () => {
  expect(play(habit(1, []), from('2026-01-05', 40, 7)).shown).toEqual([4, 12, 26]);
  expect(play(habit(2, []), from('2026-01-05', 40, 7)).shown).toEqual([]);
  // Going past the goal, or crossing the last day off again, doesn't repeat it.
  const { habit: h, shown } = play(habit(1, []), [...from('2026-01-05', 4, 7), ['2026-01-27', true], ['2026-01-26', false], ['2026-01-27', false], ['2026-01-27', true]]);
  expect(shown).toEqual([4]);
  // Changing a weekly habit to a daily one starts on the daily milestones.
  expect(play({ ...h, goal: 7 }, from('2026-01-27', 7)).shown).toEqual([7]);
});
test('paused days keep a streak on its way to a milestone, without a repeat', () => {
  const h = paused(habit(7, []), { from: '2026-01-05', to: '2026-01-10' });
  expect(play(h, [...from('2026-01-01', 4), ...from('2026-01-11', 10)]).shown).toEqual([7]);
});
test('the milestone shown survives edits, undo and saving, and bad ones are refused', () => {
  const { habit: h } = play(habit(7, []), from('2026-01-01', 7));
  expect(h.cheers).toEqual([{ n: 7, unit: 'day', day: '2026-01-07' }]);
  const s = applyOps(EMPTY, parseOps([{ type: 'save', habit: h }])!);
  expect(applyOps(s, [save]).habits[0].cheers).toEqual(h.cheers);
  expect(parseOps([{ type: 'save', habit: { ...h, cheers: [{ n: 7 }] } }])).toBeNull();
  expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  for (const cheer of [null, { n: -1, unit: 'day', day: '2026-01-07' }, { n: 7, unit: 'year', day: '2026-01-07' }, { n: 7, unit: 'day', day: 'x' }]) expect(parseOps([{ type: 'cheer', id: 'a', cheer }])).toBeNull();
});

test('names that look like medication are spotted', () => {
  for (const name of ['Medication', 'Take my meds', 'take MEDICINE', 'Blood pressure tablets', 'Take a tablet', 'The pill', 'Morning dose', 'Paracetamol', 'Co-codamol', 'Atorvastatin 20mg', 'Bisoprolol', 'Omeprazole', 'Amoxicillin', 'Insulin', 'Use inhaler', 'Blue inhaler x2', 'Eye drops', 'Antibiotics', 'Painkillers', 'Vitamin D and metformin', 'HRT'])
    expect(looksLikeMedicine(name), name).toBe(true);
});
test('ordinary habits are left alone', () => {
  const ideas = CATEGORIES.flatMap((c) => c.ideas);
  for (const name of [...ideas, 'Physio exercises', 'Physio: knee bends x10', 'Medicine ball slams', 'Meditation', 'Meditate', 'Pilates', 'Change pillowcases', 'Vitamin D', 'Take vitamin tablets', 'Read about medicine', 'Study medicine', 'No tablet after 9pm', 'Less tablet time', 'My daily dose of sunshine', 'A morning dose of fresh air', "Pick up Mum's prescription", 'Go to a concert', 'April walk', 'Mediterranean dinner', 'Ice bath', 'Injury exercises', 'Stay sober', 'Practise the violin'])
    expect(looksLikeMedicine(name), name).toBe(false);
});

const since = (h: Habit, y: number, m: number, d: number): Habit => ({ ...h, created: new Date(y, m - 1, d, 15).getTime() });
test('charts begin in the week a habit started, and end with this week', () => {
  const fresh = since(habit(7, ['2026-12-29']), 2026, 12, 29);
  expect(weekly(fresh, now, 12).counts).toEqual([1]);
  // Days crossed off from before it was added count as its start.
  const filled = since(habit(7, ['2026-12-15', '2026-12-16', '2026-12-28']), 2026, 12, 29);
  expect(dayKey(startDay(filled))).toBe('2026-12-15');
  expect(weekly(filled, now, 12)).toMatchObject({ counts: [2, 0, 1], paused: [0, 0, 0] });
  expect(weekly(paused(filled, { from: '2026-12-20', to: '2026-12-22' }), now, 12).paused).toEqual([1, 2, 0]);
  const old = since(habit(7, []), 2026, 1, 1);
  expect(weekly(old, now, 12).counts).toHaveLength(12);
  expect(weeksSoFar(old, now)).toBe(53); // across both clock changes
});
test('charts wait for two whole weeks', () => {
  const started = (d: number) => since(habit(7, []), 2026, 12, d);
  const ready = (h: Habit, y: number, m: number, d: number) => hasPattern(h, new Date(y, m - 1, d, 9));
  expect(ready(started(14), 2026, 12, 27)).toBe(false); // Monday start
  expect(ready(started(14), 2026, 12, 28)).toBe(true);
  expect(ready(started(17), 2026, 12, 28)).toBe(false); // Thursday start: the part week doesn't count
  expect(ready(started(17), 2027, 1, 4)).toBe(true);
  expect(dayKey(patternFrom(started(17)))).toBe('2027-01-04'); // the date people are told
});
test('daily habits are summed up by days', () => {
  const run = (a: string, n: number) => from(a, n).map(([d]) => d);
  expect(lately(since(habit(7, run('2026-12-01', 28)), 2026, 12, 1), now)).toEqual({ done: 28, of: 28, paused: false });
  expect(lately(since(habit(7, run('2026-12-01', 29)), 2026, 12, 1), now)).toEqual({ done: 28, of: 28, paused: false });
  // From its start, however recent. Today isn't a miss until it's over.
  expect(lately(since(habit(7, run('2026-12-20', 5)), 2026, 12, 20), now)).toEqual({ done: 5, of: 9, paused: false });
  expect(lately(paused(since(habit(7, run('2026-12-20', 5)), 2026, 12, 20), { from: '2026-12-25', to: '2026-12-28' }), now)).toEqual({ done: 5, of: 5, paused: true });
  expect(lately(paused(since(habit(7, []), 2026, 11, 1), { from: '2026-11-01' }), now).of).toBe(0);
});
test('weekly habits are summed up by weeks that met the goal', () => {
  const days = ['2026-12-02', '2026-12-03', '2026-12-08', '2026-12-15', '2026-12-16', '2026-12-22', '2026-12-28'];
  expect(lately(since(habit(2, days), 2026, 10, 1), now)).toEqual({ done: 2, of: 4, paused: false });
  expect(lately(paused(since(habit(2, days), 2026, 10, 1), { from: '2026-12-09', to: '2026-12-10' }), now)).toEqual({ done: 2, of: 3, paused: true });
  // A part first week counts only if it met the goal.
  expect(lately(since(habit(2, days.slice(3)), 2026, 12, 10), now)).toEqual({ done: 1, of: 2, paused: false });
  expect(lately(since(habit(2, ['2026-12-10', '2026-12-12', ...days.slice(3)]), 2026, 12, 10), now)).toEqual({ done: 2, of: 3, paused: false });
});

test('filling in the last two weeks shows the charts, and keeps everything else', () => {
  const monday14 = new Date(2026, 11, 14);
  const h: Habit = { ...since(habit(7, ['2026-12-29']), 2026, 12, 29), pauses: [{ from: '2026-12-20', to: '2026-12-20' }] };
  const start = applyOps(EMPTY, [{ type: 'save', habit: h }]);
  expect(hasPattern(h, now)).toBe(false);
  const ops = fillIn(h, ['2026-12-17', '2026-12-26'], [], monday14);
  expect(parseOps(ops)).toEqual(ops);
  const [after] = applyOps(applyOps(start, ops), ops).habits;
  expect(after).toEqual({ ...h, created: +monday14, days: { '2026-12-17': 1, '2026-12-26': 1, '2026-12-29': 1 } });
  expect(hasPattern(after, now)).toBe(true);
  expect(weekly(after, now, 12).counts).toEqual([1, 1, 1]);
  // Taking them all out again leaves the other days, and never moves a start later.
  expect(applyOps(EMPTY, [{ type: 'save', habit: after }, ...fillIn(after, [], ['2026-12-17', '2026-12-26'], monday14)]).habits[0].days).toEqual({ '2026-12-29': 1 });
  const older = since(habit(7, []), 2026, 11, 1);
  expect(applyOps(EMPTY, [{ type: 'save', habit: older }, ...fillIn(older, ['2026-12-17'], [], monday14)]).habits[0].created).toBe(older.created);
});

const on = (days: [string, boolean][], today: Date) => days.map(([d, x]): [string, boolean, Date] => [d, x, today]);
test('a streak filled in from the past is celebrated, once, and is not the current streak', () => {
  const pastWeek = from('2026-12-14', 7);
  const { shown, habit: h } = play(habit(7, []), on(pastWeek, now));
  expect(shown).toEqual([7]);
  expect(streaks(h, now)).toMatchObject({ current: 0, best: 7 });
  // Oldest or newest first makes no difference.
  expect(play(habit(7, []), on([...pastWeek].reverse(), now)).shown).toEqual([7]);
  // Crossing any of its days off again doesn't repeat it, even after another streak has been celebrated.
  const more = play(h, on([...from('2026-11-01', 7), ['2026-12-17', false], ['2026-12-17', true], ['2026-11-07', false], ['2026-11-07', true], ['2026-12-20', false], ['2026-12-13', true]], now));
  expect(more.shown).toEqual([7]);
  // It carries on to the next milestones, up to today.
  expect(play(habit(7, []), on(from('2026-09-01', 120), now)).shown).toEqual([7, 30, 100]);
});
test('filling in weeks from the past celebrates weekly milestones too', () => {
  const { shown, habit: h } = play(habit(1, []), on(from('2026-10-05', 4, 7), now));
  expect(shown).toEqual([4]);
  expect(streaks(h, now).current).toBe(0);
  expect(play(h, on([['2026-10-26', false], ['2026-10-27', true]], now)).shown).toEqual([]);
});
test('filling in everything at once finds each streak', () => {
  const h = since(habit(7, []), 2026, 12, 30);
  const s = applyOps(EMPTY, [{ type: 'save', habit: h }]);
  const fill = (days: string[]) => reached(h, applyOps(s, fillIn(h, days, [], new Date(2026, 11, 14))).habits[0], now);
  expect(fill(from('2026-12-14', 14).map(([d]) => d))).toEqual([{ n: 7, unit: 'day', day: '2026-12-27' }]);
  expect(fill(from('2026-12-14', 6).map(([d]) => d))).toEqual([]);
});
test('milestones saved the old way are still remembered', () => {
  // Today isn't done yet, so the streak ends yesterday and the old note says today.
  const h: Habit = { ...habit(7, from('2026-12-22', 7).map(([d]) => d)), cheered: { n: 7, unit: 'day', day: '2026-12-29' } };
  expect(play(h, on([['2026-12-28', false], ['2026-12-28', true], ['2026-12-29', true]], now)).shown).toEqual([]);
});

test('Sunrise is the usual look, and chosen colours stay', () => {
  expect(THEMES[0]).toMatchObject(BASE);
  // Other dots on the Sunrise page keep the rest of it.
  expect(Object.keys(themeVars({ bg: BASE.bg, mark: '#0b4fd6' }))).toEqual(['--mark', '--dot']);
  // Yellow chosen when its marks were red: still a yellow page with red marks.
  const old = themeVars({ bg: '#ffd02e', mark: '#d92316' });
  expect(old['--bg']).toContain('#ffd02e');
  expect(old['--mark']).toContain('rgb(217,35,22)');
  // Every other theme replaces all of Sunrise's colours, so none of them show through.
  const names = [...readFileSync('app/globals.css', 'utf8').match(/:root\{[^}]*\}/)![0].matchAll(/(--\w+):/g)].map((m) => m[1]).sort();
  for (const t of THEMES.slice(1)) expect(Object.keys(themeVars(t)).sort()).toEqual(names);
});
test('day or night is saved, and anything else is refused', () => {
  const ops = parseOps([{ type: 'look', look: 'night' }])!;
  const s = applyOps({ ...EMPTY, habits: [habit(7, [])] }, ops);
  expect(s.look).toBe('night');
  expect(s.habits).toHaveLength(1);
  expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  expect(parseOps([{ type: 'look', look: 'dusk' }])).toBeNull();
  expect(parseState({ ...s, look: 'dusk' }).look).toBe('auto');
  expect('look' in parseState({ version: 1, theme: null, habits: [] })).toBe(false);
});
