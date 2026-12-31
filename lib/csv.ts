import { allCategories, type State } from './habits';

// Quotes every value, so commas, quotes and line breaks in names stay in one cell.
// A leading apostrophe stops a spreadsheet running a name such as "=1+1" as a formula.
const cell = (v: string | number) => {
  const s = String(v);
  return `"${(/^\s*[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
};

/** One row for each day crossed off, oldest first. Habits with no days, and categories with no habits, get one row each. */
export function toCsv(state: State): string {
  const rows: (string | number)[][] = [['Category', 'Habit', 'Goal (days a week)', 'Date done']];
  const categories = allCategories(state);
  for (const c of [...categories, { id: '', name: 'No category' }]) {
    const habits = state.habits.filter((h) => (categories.some((x) => x.id === h.cat) ? h.cat : '') === c.id);
    if (!habits.length && c.id) rows.push([c.name, '', '', '']);
    for (const h of habits) {
      const days = Object.keys(h.days).sort();
      for (const day of days.length ? days : ['']) rows.push([c.name, h.name, h.goal, day]);
    }
  }
  // The first character tells Excel that the file is UTF-8, so accents and emoji survive.
  return '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
