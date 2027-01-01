// The data model. Every change is an "op", applied by the same function in the
// browser (instantly) and on the server (to the saved file).
//
// Rolling back to an old version must never lose data, so only ever ADD
// optional fields here: older code keeps fields it does not know.

export type Theme = { bg: string; mark: string };
export type Look = 'auto' | 'day' | 'night'; // auto: whatever the phone or computer is set to
export type Pause = { from: string; to?: string }; // first and last paused day; no `to` while it's still going
export type Cheer = { n: number; unit: 'day' | 'week'; day: string }; // a streak milestone, and a day in that streak
export type Habit = {
  id: string;
  name: string;
  goal: number; // days a week, 1 to 7
  cat: string; // the id of a built-in or own category, or '' for none
  created: number;
  days: Record<string, 1>; // '2026-12-29': 1
  pauses?: Pause[]; // at most one for each first day
  cheered?: Cheer; // the last milestone shown, from before `cheers`. Read, but no longer written
  cheers?: Cheer[]; // the milestones shown
};
export type Category = { id: string; name: string };
export type State = { version: 1; habits: Habit[]; theme: Theme | null; look?: Look; categories?: Category[]; order?: string[] };
// habits: in the person's order. categories: the person's own. order: the ids of all categories, once they've moved any

export type Op =
  | { type: 'save'; habit: Omit<Habit, 'days'> & { days?: Habit['days'] } }
  | { type: 'delete'; id: string }
  | { type: 'mark'; id: string; day: string; on: boolean }
  | { type: 'pause'; id: string; pause: Pause }
  | { type: 'delete-pause'; id: string; from: string }
  | { type: 'cheer'; id: string; cheer: Cheer }
  | { type: 'category'; category: Category }
  | { type: 'delete-category'; id: string }
  | { type: 'move'; id: string; before: string | null } // just before that habit, or last
  | { type: 'move-category'; id: string; before: string | null }
  | { type: 'theme'; theme: Theme }
  | { type: 'look'; look: Look };

export const CATEGORIES = [
  { id: 'physical', name: 'Physical exercise', ideas: ['Take a walk', 'Stretch', 'Drink water'] },
  { id: 'spiritual', name: 'Spiritual', ideas: ['Pray or meditate', 'Read 20 minutes'] },
  { id: 'connection', name: 'Connection', ideas: ['Call a friend', 'Eat with family'] },
];

export const EMPTY: State = { version: 1, habits: [], theme: null };
export const MAX_HABITS = 200;
export const MAX_PAUSES = 200;
export const MAX_CHEERS = 300;
export const MAX_CATEGORIES = 30;
export const MAX_CATEGORY_NAME = 40;

export const isBuiltIn = (id: string) => CATEGORIES.some((c) => c.id === id);
/** Every category in the person's order. Any they haven't placed come last: built-in ones, then their own. */
export function allCategories(s: State | null): Category[] {
  const all: Category[] = [...CATEGORIES, ...(s?.categories ?? [])];
  const place = (c: Category) => { const i = s?.order?.indexOf(c.id) ?? -1; return i < 0 ? all.length + MAX_CATEGORIES : i; };
  return s?.order ? all.sort((a, b) => place(a) - place(b)) : all;
}
/** Does nothing if either one has gone, for example because it was deleted on another device. */
function moveBefore<T extends { id: string }>(list: T[], id: string, before: string | null): T[] {
  const item = list.find((x) => x.id === id);
  if (!item || id === before || (before !== null && !list.some((x) => x.id === before))) return list;
  const rest = list.filter((x) => x !== item);
  const at = before === null ? rest.length : rest.findIndex((x) => x.id === before);
  return [...rest.slice(0, at), item, ...rest.slice(at)];
}
export const findCategory = (list: Category[], name: string) => list.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());

const sameCheer = (a: Cheer, b: Cheer) => a.n === b.n && a.unit === b.unit && a.day === b.day;

/** Applying the same op twice gives the same result, so retries are safe. */
export function applyOp(s: State, op: Op): State {
  switch (op.type) {
    case 'save': {
      const old = s.habits.find((h) => h.id === op.habit.id);
      if (old) return { ...s, habits: s.habits.map((h) => (h === old ? { ...old, ...op.habit, days: { ...op.habit.days, ...old.days } } : h)) };
      if (s.habits.length >= MAX_HABITS) return s;
      return { ...s, habits: [...s.habits, { ...op.habit, days: op.habit.days ?? {} }] };
    }
    case 'delete':
      return { ...s, habits: s.habits.filter((h) => h.id !== op.id) };
    case 'mark':
      return {
        ...s,
        habits: s.habits.map((h) => {
          if (h.id !== op.id) return h;
          const { [op.day]: _, ...days } = h.days;
          return { ...h, days: op.on ? { ...days, [op.day]: 1 } : days };
        }),
      };
    case 'cheer':
      return { ...s, habits: s.habits.map((h) => (h.id === op.id ? { ...h, cheers: [...(h.cheers ?? []).filter((c) => !sameCheer(c, op.cheer)), op.cheer].slice(-MAX_CHEERS) } : h)) };
    case 'pause':
    case 'delete-pause': {
      const from = op.type === 'pause' ? op.pause.from : op.from;
      return {
        ...s,
        habits: s.habits.map((h) => {
          if (h.id !== op.id || (op.type === 'delete-pause' && !h.pauses)) return h;
          const others = (h.pauses ?? []).filter((p) => p.from !== from);
          if (op.type === 'delete-pause') return { ...h, pauses: others };
          if (others.length >= MAX_PAUSES) return h;
          return { ...h, pauses: [...others, op.pause].sort((a, b) => (a.from < b.from ? -1 : 1)) };
        }),
      };
    }
    case 'category': {
      const own = s.categories ?? [];
      const { id } = op.category;
      if (own.some((c) => c.id === id)) return { ...s, categories: own.map((c) => (c.id === id ? { ...c, ...op.category } : c)) };
      if (isBuiltIn(id) || own.length >= MAX_CATEGORIES) return s;
      return { ...s, categories: [...own, op.category] };
    }
    case 'delete-category': {
      // Its habits stay, with no category.
      if (!s.categories?.some((c) => c.id === op.id)) return s;
      return { ...s, ...(s.order && { order: s.order.filter((id) => id !== op.id) }), categories: s.categories.filter((c) => c.id !== op.id), habits: s.habits.map((h) => (h.cat === op.id ? { ...h, cat: '' } : h)) };
    }
    case 'move':
      return { ...s, habits: moveBefore(s.habits, op.id, op.before) };
    case 'move-category':
      return { ...s, order: moveBefore(allCategories(s), op.id, op.before).map((c) => c.id) };
    case 'theme':
      return { ...s, theme: op.theme };
    case 'look':
      return { ...s, look: op.look };
  }
}
/**
 * Changes for filling in days from before a habit was added. `start` is the first day of
 * the weeks filled in, which becomes the habit's start, so blank days there count as not done.
 */
export function fillIn(h: Habit, add: string[], remove: string[], start: Date): Op[] {
  const some = add.length > 0 || Object.keys(h.days).some((k) => !remove.includes(k));
  const { id, name, goal, cat } = h;
  return [
    ...remove.map((day): Op => ({ type: 'mark', id, day, on: false })),
    { type: 'save', habit: { id, name, goal, cat, created: some ? Math.min(h.created, +start) : h.created, days: Object.fromEntries(add.map((k) => [k, 1 as const])) } },
  ];
}
export const applyOps = (s: State, ops: Op[]) => ops.reduce(applyOp, s);

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[\w-]{1,64}$/;
const HEX = /^#[0-9a-f]{6}$/;
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v) && v !== '__proto__';
const isDay = (v: unknown): v is string => typeof v === 'string' && DAY.test(v);
const isPause = (v: unknown): v is Pause => isObj(v) && isDay(v.from) && (v.to === undefined || (isDay(v.to) && v.to >= v.from));
const cleanPause = ({ from, to }: Pause): Pause => (to ? { from, to } : { from });
const isCheer = (v: unknown): v is Cheer => isObj(v) && typeof v.n === 'number' && Number.isInteger(v.n) && v.n > 0 && v.n < 10000 && (v.unit === 'day' || v.unit === 'week') && isDay(v.day);
const cleanCheer = ({ n, unit, day }: Cheer): Cheer => ({ n, unit, day });
const isTheme = (v: unknown): v is Theme =>
  isObj(v) && typeof v.bg === 'string' && HEX.test(v.bg) && typeof v.mark === 'string' && HEX.test(v.mark);
const isLook = (v: unknown): v is Look => v === 'auto' || v === 'day' || v === 'night';
const isCategory = (v: unknown): v is Category => isObj(v) && isId(v.id) && typeof v.name === 'string' && v.name.length <= MAX_CATEGORY_NAME;

function parseOp(o: unknown): Op | null {
  if (!isObj(o)) return null;
  if (o.type === 'delete' && isId(o.id)) return { type: 'delete', id: o.id };
  if (o.type === 'delete-category' && isId(o.id)) return { type: 'delete-category', id: o.id };
  if (o.type === 'category' && isCategory(o.category) && o.category.name.trim()) return { type: 'category', category: { id: o.category.id, name: o.category.name.trim() } };
  if (o.type === 'pause' && isId(o.id) && isPause(o.pause)) return { type: 'pause', id: o.id, pause: cleanPause(o.pause) };
  if (o.type === 'delete-pause' && isId(o.id) && isDay(o.from)) return { type: 'delete-pause', id: o.id, from: o.from };
  if ((o.type === 'move' || o.type === 'move-category') && isId(o.id) && (o.before === null || isId(o.before))) return { type: o.type, id: o.id, before: o.before };
  if (o.type === 'cheer' && isId(o.id) && isCheer(o.cheer)) return { type: 'cheer', id: o.id, cheer: cleanCheer(o.cheer) };
  if (o.type === 'mark' && isId(o.id) && isDay(o.day) && typeof o.on === 'boolean') return { type: 'mark', id: o.id, day: o.day, on: o.on };
  if (o.type === 'theme' && isTheme(o.theme)) return { type: 'theme', theme: { bg: o.theme.bg, mark: o.theme.mark } };
  if (o.type === 'look' && isLook(o.look)) return { type: 'look', look: o.look };
  if (o.type === 'save' && isObj(o.habit)) {
    const { id, name, goal, cat, created, days, pauses, cheered, cheers } = o.habit;
    if (!isId(id) || typeof name !== 'string' || !name.trim() || name.length > 80) return null;
    if (typeof goal !== 'number' || !Number.isInteger(goal) || goal < 1 || goal > 7) return null;
    if (typeof cat !== 'string' || cat.length > 40 || typeof created !== 'number') return null;
    if (days !== undefined && !(isObj(days) && Object.keys(days).every(isDay))) return null;
    if (pauses !== undefined && !(Array.isArray(pauses) && pauses.length <= MAX_PAUSES && pauses.every(isPause))) return null;
    if (cheered !== undefined && !isCheer(cheered)) return null;
    if (cheers !== undefined && !(Array.isArray(cheers) && cheers.length <= MAX_CHEERS && cheers.every(isCheer))) return null;
    const habit = { id, name: name.trim(), goal, cat, created, ...(pauses && { pauses: pauses.map(cleanPause) }), ...(cheered && { cheered: cleanCheer(cheered) }), ...(cheers && { cheers: cheers.map(cleanCheer) }) };
    return { type: 'save', habit: days ? { ...habit, days: Object.fromEntries(Object.keys(days).map((d) => [d, 1 as const])) } : habit };
  }
  return null;
}

/** Checks ops from the browser. Returns null if any one of them is malformed. */
export function parseOps(v: unknown): Op[] | null {
  if (!Array.isArray(v) || v.length > 500) return null;
  const ops = v.map(parseOp);
  return ops.every((o) => o !== null) ? ops : null;
}

/** Checks a saved file. Throws rather than let a damaged file be overwritten. */
export function parseState(v: unknown): State {
  if (!isObj(v) || !Array.isArray(v.habits) || !v.habits.every((h) => isObj(h) && isId(h.id) && typeof h.name === 'string' && isObj(h.days) && (h.pauses === undefined || (Array.isArray(h.pauses) && h.pauses.every(isPause))) && (h.cheered === undefined || isCheer(h.cheered)) && (h.cheers === undefined || (Array.isArray(h.cheers) && h.cheers.every(isCheer)))))
    throw new Error('The saved habits file is not readable');
  if (v.categories !== undefined && !(Array.isArray(v.categories) && v.categories.every(isCategory))) throw new Error('The saved categories are not readable');
  if (v.order !== undefined && !(Array.isArray(v.order) && v.order.every(isId))) throw new Error('The saved category order is not readable');
  return { ...v, version: 1, habits: v.habits as Habit[], theme: isTheme(v.theme) ? v.theme : null, ...(v.look !== undefined && { look: isLook(v.look) ? v.look : 'auto' }) };
}
