'use client';
import { useState } from 'react';
import type { Habit } from '@/lib/habits';
import { addDays, hasPattern, lately, monday, weekly, weeksSoFar } from '@/lib/stats';

const USUAL = 12; // weeks shown at first
const MOST = 52;
const md = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

function inWords(h: Habit, now: Date) {
  const { done, of, paused } = lately(h, now);
  const [unit, start] = h.goal === 7 ? ['day', 'Done on'] : ['week', 'You met your goal in'];
  if (!of) return `Paused for the last ${h.goal === 7 ? '28 days' : '4 weeks'}.`;
  const units = of === 1 ? unit : `${unit}s`;
  return paused ? `${start} ${done} of ${of} ${units}, not counting your pause.` : `${start} ${done} of the last ${of} ${units}.`;
}

function Chart({ h, now, max }: { h: Habit; now: Date; max: number }) {
  const { starts, counts, paused } = weekly(h, now, max);
  const weeks = starts.length;
  const last = weeks - 1;
  const [at, setAt] = useState<number | null>(null);
  const tip = at !== null && at <= last ? at : null;
  return (
    <figure>
      <figcaption>
        <b>{h.name}</b>
        <span>{inWords(h, now)}</span>
      </figcaption>
      <div style={{ maxWidth: Math.max(4, weeks) * 48 + 76 }}>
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
      </div>
    </figure>
  );
}

export function WeeklyCharts({ habits, now, onFill }: { habits: Habit[]; now: Date; onFill: () => void }) {
  const [all, setAll] = useState(false);
  const ready = habits.filter((h) => hasPattern(h, now));
  const fill = (
    <div className="later">
      <p>{ready.length ? 'Newer habits appear here' : 'Your charts will appear here'} after two full weeks, Monday to Sunday. Were you already doing {ready.length ? 'any of them' : 'any of your habits'}? You can fill in the last two weeks now.</p>
      <button onClick={onFill}>Fill in the last two weeks</button>
    </div>
  );
  if (!ready.length) return <section className="sheet charts" aria-labelledby="charts-title"><h2 id="charts-title">How your weeks are going</h2>{fill}</section>;
  const longest = Math.min(MOST, Math.max(...ready.map((h) => weeksSoFar(h, now))));
  const max = all ? MOST : USUAL;
  const data = ready.map((h) => weekly(h, now, max));
  const rows = Math.min(max, longest);
  return (
    <section className="sheet charts" aria-labelledby="charts-title">
      <h2 id="charts-title">How your weeks are going</h2>
      <p className="hint">Each bar is one week. The taller it is, the more days you did. The paler one is this week so far.</p>
      {data.some((d) => d.paused.some(Boolean)) && <p className="key"><i /> Striped weeks had paused days.</p>}
      <div className="grid">{ready.map((h) => <Chart key={h.id} h={h} now={now} max={max} />)}</div>
      {ready.length < habits.length && fill}
      {longest > USUAL && <button className="older" onClick={() => setAll(!all)}>{all ? 'Show recent weeks only' : 'Show older weeks'}</button>}
      <details>
        <summary>Show as a table</summary>
        <div className="tbl">
          <table>
            <thead><tr><th>Week of</th>{ready.map((h) => <th key={h.id}>{h.name}</th>)}</tr></thead>
            <tbody>
              {Array.from({ length: rows }, (_, ago) => (
                <tr key={ago}>
                  <td>{md(addDays(monday(now), -7 * ago))}</td>
                  {data.map((d, j) => { const i = d.starts.length - 1 - ago; return <td key={j}>{i < 0 ? '–' : d.counts[i]}{d.paused[i] > 0 && ' (paused)'}</td>; })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
