'use client';
import { useEffect, useState } from 'react';
import type { Habit } from '@/lib/habits';
import { addDays, weekly } from '@/lib/stats';

const RANGES = [8, 12, 26];
const md = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

function Chart({ h, now, weeks }: { h: Habit; now: Date; weeks: number }) {
  const { starts, counts, paused, average } = weekly(h, now, weeks);
  const last = weeks - 1;
  const [at, setAt] = useState<number | null>(null);
  const tip = at !== null && at <= last ? at : null;
  return (
    <figure>
      <figcaption>
        <b>{h.name}</b>
        <span>{average !== null && `Average ${average.toLocaleString(undefined, { maximumFractionDigits: 1 })} a week, `}{counts[last]} so far this week</span>
      </figcaption>
      <div className="plot" tabIndex={0} role="group" aria-label={`${h.name}, times per week. Use the left and right arrow keys to read each week.`}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
          if (!step) return;
          e.preventDefault();
          setAt(tip === null ? last : Math.max(0, Math.min(last, tip + step)));
        }}>
        <span className="ys t">7</span><span className="ys b">0</span>
        {counts.map((n, i) => (
          <div key={i} className={`bar${i === last ? ' part' : ''}${paused[i] ? ' paused' : ''}${i === tip ? ' on' : ''}`} onPointerMove={() => setAt(i)} onPointerDown={() => setAt(i)}>
            <i style={{ height: `${(n / 7) * 100}%` }} />
          </div>
        ))}
        <div className="goal" style={{ bottom: `${(h.goal / 7) * 100}%` }}><span>Goal {h.goal}</span></div>
        {tip !== null && (
          <div className="tip" role="status" style={tip > last / 2 ? { right: `${((last - tip) / weeks) * 100}%` } : { left: `${(tip / weeks) * 100}%` }}>
            <b>{counts[tip]} {counts[tip] === 1 ? 'time' : 'times'}</b>
            {tip === last ? 'This week so far' : `${md(starts[tip])} to ${md(addDays(starts[tip], 6))}`}
            {paused[tip] > 0 && <><br />{paused[tip] === 7 ? 'Paused all week' : `Paused for ${paused[tip]} ${paused[tip] === 1 ? 'day' : 'days'}`}</>}
          </div>
        )}
      </div>
      <div className="xs"><span>{md(starts[0])}</span><span>This week</span></div>
    </figure>
  );
}

export function WeeklyCharts({ habits, now }: { habits: Habit[]; now: Date }) {
  const [weeks, setWeeks] = useState(12);
  useEffect(() => {
    try { const n = Number(localStorage.getItem('habit-weeks')); if (RANGES.includes(n)) setWeeks(n); } catch {}
  }, []);
  const choose = (n: number) => { setWeeks(n); try { localStorage.setItem('habit-weeks', String(n)); } catch {} };
  const data = habits.map((h) => weekly(h, now, weeks));
  return (
    <section className="sheet charts" aria-labelledby="charts-title">
      <div className="nav rng">
        <h2 id="charts-title">Times per week</h2>
        {RANGES.map((n) => <button key={n} aria-pressed={n === weeks} aria-label={`Last ${n} weeks`} onClick={() => choose(n)}>{n}</button>)}
        <span>weeks</span>
      </div>
      {data.some((d) => d.paused.some(Boolean)) && <p className="key"><i /> Striped weeks had paused days. They&apos;re left out of the average.</p>}
      <div className="grid">{habits.map((h) => <Chart key={h.id} h={h} now={now} weeks={weeks} />)}</div>
      <details>
        <summary>Show as a table</summary>
        <div className="tbl">
          <table>
            <thead><tr><th>Week of</th>{habits.map((h) => <th key={h.id}>{h.name}</th>)}</tr></thead>
            <tbody>
              {data[0].starts.map((w, i) => <tr key={i}><td>{md(w)}</td>{data.map((d, j) => <td key={j}>{d.counts[i]}{d.paused[i] > 0 && ' (paused)'}</td>)}</tr>).reverse()}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
