'use client';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { allCategories, applyOps, CATEGORIES, fillIn, findCategory, isBuiltIn, MAX_CATEGORIES, type Cheer, type Habit, type Look, type Op, type Pause, type Theme } from '@/lib/habits';
import { applyLook, savedLook } from '@/lib/look';
import { reached } from '@/lib/milestones';
import { addDays, count, dayKey, hasPattern, isOn, monday, pauseOn, startDay, streaks, weeksSoFar } from '@/lib/stats';
import { BASE, themeVars } from '@/lib/theme';
import { account, forget } from './account';
import { CategoryDialog, type CategoryDraft } from './CategoryDialog';
import { Dot } from './Dot';
import { FillInDialog, type Filled } from './FillInDialog';
import { HabitDialog, type Draft } from './HabitDialog';
import { HomeScreen } from './HomeScreen';
import { Milestone } from './Milestone';
import { PauseDialog, type PauseDraft } from './PauseDialog';
import { Reorder } from './Reorder';
import { ThemePanel } from './ThemePanel';
import { useAutoUpdate } from './useAutoUpdate';
import { useHabits } from './useHabits';
import { WeeklyCharts } from './WeeklyCharts';

const THEME_KEY = 'habit-theme';
const show = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString(undefined, o);
const short: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
const long: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' };
const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

function useToday() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow((old) => (dayKey(old) === dayKey(new Date()) ? old : new Date()));
    const t = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, []);
  return now;
}

/** Applies the colours, and day or night, to the page, and remembers it so the next visit starts that way. */
function useTheme(theme: Theme | null | undefined, look: Look | undefined) {
  useLayoutEffect(() => {
    let t = theme;
    try {
      if (t === undefined) t = JSON.parse(localStorage.getItem(THEME_KEY) ?? 'null');
      else localStorage.setItem(THEME_KEY, JSON.stringify(t));
    } catch {}
    const vars = Object.entries(themeVars(t ?? BASE));
    const shown = look ?? savedLook();
    if (look) applyLook(look);
    const { style } = document.documentElement;
    vars.forEach(([k, v]) => style.setProperty(k, v));
    // Matches the colour around the phone's clock and battery to the person's own colours.
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')];
    const before = metas.map((m) => m.content);
    if (vars.length || shown !== 'auto') metas.forEach((m) => { m.content = getComputedStyle(document.body).backgroundColor; });
    return () => {
      vars.forEach(([k]) => style.removeProperty(k));
      metas.forEach((m, i) => { m.content = before[i]; });
    };
  }, [theme, look]);
}

const showDay = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return show(new Date(y, m - 1, d), y === new Date().getFullYear() ? short : { ...short, year: 'numeric' });
};

function Details({ h, now, onEdit, onPause, onRestart }: { h: Habit; now: Date; onEdit: () => void; onPause: (p?: Pause) => void; onRestart: () => void }) {
  const { best, unit } = streaks(h, now);
  const weeks = Math.min(16, weeksSoFar(h, now));
  const start = addDays(monday(now), -7 * (weeks - 1));
  const from = startDay(h);
  return (
    <div className="more">
      {hasPattern(h, now) && <div className="heat" role="img" aria-label={weeks === 1 ? 'This week' : `Last ${weeks} weeks`}>
        {Array.from({ length: weeks * 7 }, (_, i) => {
          const d = addDays(start, i);
          return <i key={i} className={d > now || d < from ? 'f' : isOn(h, dayKey(d)) ? 'x' : pauseOn(h, dayKey(d)) ? 'p' : ''} />;
        })}
      </div>}
      <dl>
        <div><dt>Best streak</dt><dd>{plural(best, unit)}</dd></div>
        <div><dt>Last 30 days</dt><dd>{count(h, addDays(now, -29), 30)}</dd></div>
      </dl>
      <div className="acts">
        <button onClick={onEdit}>Edit habit</button>
        {pauseOn(h, dayKey(now)) ? <button className="main" onClick={onRestart}>Restart habit</button> : <button onClick={() => onPause()}>Pause habit</button>}
      </div>
      {!!h.pauses?.length && (
        <ul className="pauses" aria-label="Pauses">
          {[...h.pauses].reverse().map((p) => (
            <li key={p.from}>
              <span>{!p.to ? `Paused from ${showDay(p.from)}` : p.to === p.from ? `Paused on ${showDay(p.from)}` : `Paused ${showDay(p.from)} to ${showDay(p.to)}`}</span>
              <button aria-label={`Change pause from ${showDay(p.from)}`} onClick={() => onPause(p)}>Change</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Tracker({ demo, name, version }: { demo: boolean; name: string; version: string }) {
  const { state, problem, unsaved, latest, send } = useHabits(demo, name);
  const now = useToday();
  const [week, setWeek] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [category, setCategory] = useState<CategoryDraft | null>(null);
  const [pause, setPause] = useState<PauseDraft | null>(null);
  const [cheers, setCheers] = useState<{ id: string; name: string; cheer: Cheer }[]>([]); // shown one at a time
  const [moving, setMoving] = useState(false);
  const [filling, setFilling] = useState(false);
  const [colours, setColours] = useState(false);
  const [preview, setPreview] = useState<Theme | null>(null);
  const [deleted, setDeleted] = useState<{ habit: Habit; before: string | null } | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useAutoUpdate(version, latest, unsaved || colours || moving || !!deleted || cheers.length > 0);
  const theme = preview ?? state?.theme;
  const look = state ? (state.look ?? 'auto') : undefined;
  useTheme(theme, look);

  const habits = state?.habits ?? [];
  const categories = allCategories(state);
  const own = state?.categories ?? [];
  const today = dayKey(now);
  const start = addDays(monday(now), week * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const groups = [...categories, { id: '', name: 'No category' }]
    .map((c) => ({ ...c, items: habits.filter((h) => (categories.some((x) => x.id === h.cat) ? h.cat : '') === c.id) }))
    .filter((g) => g.id || g.items.length);

  const create = (d: Omit<Draft, 'id'>) =>
    send({ type: 'save', habit: { ...d, id: crypto.randomUUID(), created: Date.now() } });

  function save(draft: Draft, newCategory: string) {
    let d = draft;
    if (newCategory) {
      let cat = findCategory(categories, newCategory);
      if (!cat) {
        cat = { id: crypto.randomUUID(), name: newCategory };
        send({ type: 'category', category: cat });
      }
      d = { ...draft, cat: cat.id };
    }
    const old = habits.find((h) => h.id === d.id);
    if (old) send({ type: 'save', habit: { id: old.id, created: old.created, name: d.name, goal: d.goal, cat: d.cat } });
    else create({ name: d.name, goal: d.goal, cat: d.cat });
    setDraft(null);
  }
  // Makes changes to a habit that can lengthen a streak. Returns the highest milestone they reached, if any.
  function change(h: Habit, ops: Op[]) {
    ops.forEach(send);
    const after = state && applyOps(state, ops).habits.find((x) => x.id === h.id);
    const won = after ? reached(h, after, now) : [];
    won.forEach((c) => send({ type: 'cheer', id: h.id, cheer: c }));
    const cheer = won.at(-1);
    return cheer ? [{ id: h.id, name: h.name, cheer }] : [];
  }
  function act(h: Habit, op: Op) {
    const won = change(h, [op]);
    setCheers(won.length ? won : cheers.filter((c) => c.id !== h.id));
  }
  function saveFilled(list: Filled[]) {
    setCheers(list.flatMap(({ habit, add, remove }) => change(habit, fillIn(habit, add, remove, addDays(monday(now), -14)))));
    setFilling(false);
  }
  function savePause(d: PauseDraft, p: Pause) {
    if (d.old && d.old !== p.from) send({ type: 'delete-pause', id: d.id, from: d.old });
    const h = habits.find((x) => x.id === d.id);
    if (h) act(h, { type: 'pause', id: d.id, pause: p });
    setPause(null);
  }
  // Ends every pause covering today, so that today counts again.
  function restart(h: Habit) {
    const yesterday = dayKey(addDays(now, -1));
    for (const p of h.pauses ?? []) {
      if (p.from === today) send({ type: 'delete-pause', id: h.id, from: p.from });
      else if (p.from < today && (!p.to || p.to >= today)) send({ type: 'pause', id: h.id, pause: { from: p.from, to: yesterday } });
    }
  }
  // Today's tally leaves out paused habits.
  const tally = (list: Habit[]) => {
    const active = list.filter((h) => !pauseOn(h, today));
    return active.length ? `${active.filter((h) => isOn(h, today)).length} of ${active.length}` : '';
  };
  function remove(id: string) {
    const h = habits.find((x) => x.id === id);
    setDraft(null);
    if (!h) return;
    send({ type: 'delete', id });
    setCheers(cheers.filter((c) => c.id !== id));
    setDeleted({ habit: h, before: habits[habits.indexOf(h) + 1]?.id ?? null });
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setDeleted(null), 8000);
  }
  const [leaving, setLeaving] = useState('');
  async function leave() {
    const { error } = await account('logout');
    if (error) return setLeaving(error);
    forget();
    location.assign('/');
  }

  return (
    <main>
      <header>
        <div>
          <h1>Habit tracker</h1>
          <p>
            {state ? show(now, long) + (tally(habits) ? `. ${tally(habits)} done today.` : '') : 'Loading your habits…'}
          </p>
        </div>
        <div className="acts">
          <button aria-expanded={colours} disabled={!state} onClick={() => setColours(!colours)}>Colours</button>
          {(habits.length > 0 || own.length > 0) && <button onClick={() => setMoving(!moving)}>{moving ? 'Done' : 'Reorder'}</button>}
          <button className="main" disabled={!state} onClick={() => setDraft({ name: '', goal: 7, cat: 'physical' })}>Add habit</button>
        </div>
      </header>

      {demo && <p className="note">Demo: there&apos;s no sign-in here, and habits stay in this browser only.</p>}
      {problem === 'signin' && (
        <div className="note" role="alert">
          <span>Your sign-in has expired.{unsaved && ' Your latest changes are not saved.'}</span>
          <button onClick={() => location.assign('/')}>Sign in again</button>
        </div>
      )}
      {problem === 'unavailable' && <p className="note" role="alert">{unsaved ? 'Your latest changes are not saved yet. Still trying, so keep this page open.' : "Your habits can't be reached. Still trying."}</p>}
      {problem === 'invalid' && <p className="note" role="alert">That change couldn&apos;t be saved. Reload the page and try again.</p>}

      {colours && (
        <ThemePanel theme={theme ?? BASE} look={look ?? 'auto'} onLook={(l) => send({ type: 'look', look: l })} onPreview={setPreview} onSave={(t) => { send({ type: 'theme', theme: t }); setPreview(null); }} onDone={() => setColours(false)} />
      )}

      {state && moving && (habits.length > 0 || own.length > 0) && (
        <section className="sheet" aria-labelledby="reorder-title">
          <div className="nav"><h2 id="reorder-title">Reorder</h2></div>
          <Reorder groups={groups} onHabit={(id, before) => send({ type: 'move', id, before })} onCategory={(id, before) => send({ type: 'move-category', id, before })} />
          <button className="addcat" onClick={() => { setMoving(false); scrollTo(0, 0); }}>Done</button>
        </section>
      )}
      {state && !(moving && (habits.length > 0 || own.length > 0)) && (
        <section className="sheet">
          <div className="nav">
            <h2>{show(days[0], short)} to {show(days[6], short)}</h2>
            <button aria-label="Previous week" onClick={() => setWeek(week - 1)}>←</button>
            <button disabled={week === 0} onClick={() => setWeek(0)}>Today</button>
            <button aria-label="Next week" disabled={week === 0} onClick={() => setWeek(week + 1)}>→</button>
          </div>

          {!habits.length && !own.length ? (
            <div className="empty">
              <h3>Pick a first habit and mark today as done</h3>
              <p>Start with one of these, or add your own.</p>
              {CATEGORIES.map((c) => (
                <div key={c.id}>
                  <h4>{c.name}</h4>
                  <div className="chips">
                    {c.ideas.map((n) => <button key={n} onClick={() => create({ name: n, goal: 7, cat: c.id })}>{n}</button>)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="row head">
                <span />
                <div className="days">
                  {days.map((d) => <span key={dayKey(d)} className={dayKey(d) === today ? 'now' : ''}>{show(d, { weekday: 'short' })}<br />{d.getDate()}</span>)}
                </div>
              </div>
              {groups.map((g) => (
                <div key={g.id}>
                  <div className="cat">
                    <h3>{g.name}{g.items.length > 0 && <span>{tally(g.items) ? `${tally(g.items)} today` : 'Paused'}</span>}</h3>
                    <div className="catacts">
                      {g.id && !isBuiltIn(g.id) && <button aria-label={`Edit category ${g.name}`} onClick={() => setCategory({ id: g.id, name: g.name })}>Edit</button>}
                      {g.id && <button aria-label={`Add habit to ${g.name}`} onClick={() => setDraft({ name: '', goal: 7, cat: g.id })}>Add</button>}
                    </div>
                  </div>
                  {!g.items.length && <p className="none">No habits here yet.</p>}
                  {g.items.map((h) => {
                    const s = streaks(h, now);
                    const resting = pauseOn(h, today);
                    return (
                      <div className="row" key={h.id}>
                        <button className="name" aria-expanded={open === h.id} onClick={() => setOpen(open === h.id ? null : h.id)}>
                          <b>{h.name}</b>
                          <span>
                            {resting && `Paused${resting.to ? ` until ${showDay(resting.to)}` : ''}. `}
                            {s.current ? `${s.current}-${s.unit} streak${resting ? ' kept' : ''}` : resting ? '' : s.best > 1 ? `No streak now. Best: ${plural(s.best, s.unit)}` : 'No streak yet'}
                            {h.goal < 7 && !resting && `, ${count(h, start, 7)} of ${h.goal} ${week ? 'that' : 'this'} week`}
                          </span>
                        </button>
                        <div className="days">
                          {days.map((d) => {
                            const k = dayKey(d);
                            const on = isOn(h, k);
                            const paused = !!pauseOn(h, k);
                            return (
                              <button key={k} className={`day${k === today ? ' now' : ''}${paused ? ' paused' : ''}`} disabled={k > today || (paused && !on)} aria-pressed={on} aria-label={`${h.name}, ${show(d, long)}${paused ? ', paused' : ''}`}
                                onClick={() => act(h, { type: 'mark', id: h.id, day: k, on: !on })}>
                                {on && <Dot />}
                              </button>
                            );
                          })}
                        </div>
                        {open === h.id && <Details h={h} now={now} onEdit={() => setDraft({ id: h.id, name: h.name, goal: h.goal, cat: h.cat })} onRestart={() => restart(h)}
                          onPause={(p) => setPause(p ? { id: h.id, habit: h.name, old: p.from, from: p.from, to: p.to ?? '' } : { id: h.id, habit: h.name, from: isOn(h, today) ? dayKey(addDays(now, 1)) : today, to: '' })} />}
                      </div>
                    );
                  })}
                </div>
              ))}
            </>
          )}
          {own.length < MAX_CATEGORIES && <button className="addcat" onClick={() => setCategory({ name: '' })}>Add category</button>}
        </section>
      )}

      {!demo && habits.length > 0 && <HomeScreen />}
      {habits.length > 0 && <WeeklyCharts habits={groups.flatMap((g) => g.items)} now={now} onFill={() => setFilling(true)} />}

      {leaving && <p className="note" role="alert">You&apos;re still signed in. {leaving}</p>}
      {!demo && (
        <footer>
          <span>Signed in as {name}. Other people using the app can&apos;t see your habits.</span>
          <Link href="/account">Account</Link>
          <Link href="/privacy">Privacy</Link>
          <button onClick={leave}>Sign out</button>
        </footer>
      )}

      {draft && <HabitDialog draft={draft} categories={categories} onSave={save} onDelete={remove} onClose={() => setDraft(null)} />}
      {filling && <FillInDialog habits={groups.flatMap((g) => g.items).filter((h) => !hasPattern(h, now))} now={now} onSave={saveFilled} onClose={() => setFilling(false)} />}
      {pause && <PauseDialog draft={pause} onSave={savePause} onDelete={(d) => { send({ type: 'delete-pause', id: d.id, from: d.old! }); setPause(null); }} onClose={() => setPause(null)} />}
      {category && (
        <CategoryDialog draft={category} categories={categories} onClose={() => setCategory(null)}
          onSave={(c) => { send({ type: 'category', category: { id: c.id ?? crypto.randomUUID(), name: c.name } }); setCategory(null); }}
          onDelete={(id) => { send({ type: 'delete-category', id }); setCategory(null); }} />
      )}
      <div className="cheers" role="status">
        {cheers.slice(0, 1).map((c) => <Milestone key={`${c.id} ${c.cheer.n} ${c.cheer.day}`} name={c.name} cheer={c.cheer} more={cheers.length > 1} onClose={() => setCheers(cheers.slice(1))} />)}
      </div>
      {deleted && (
        <div className="toast" role="status">
          <span>Habit deleted</span>
          <button onClick={() => { send({ type: 'save', habit: deleted.habit }); send({ type: 'move', id: deleted.habit.id, before: deleted.before }); setDeleted(null); }}>Undo</button>
        </div>
      )}
    </main>
  );
}
