'use client';
import { useEffect, useRef } from 'react';
import type { Look, Theme } from '@/lib/habits';
import { BASE, THEMES } from '@/lib/theme';
import { Dot } from './Dot';

const LOOKS: [Look, string][] = [['auto', 'Match my phone'], ['day', 'Light'], ['night', 'Dark']];

export function ThemePanel({ theme, look, onLook, onPreview, onSave, onDone }: { theme: Theme; look: Look; onLook: (l: Look) => void; onPreview: (t: Theme) => void; onSave: (t: Theme) => void; onDone: () => void }) {
  // Dragging in a colour picker fires many events: show each, save the last.
  const waiting = useRef<Theme | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const save = useRef(onSave);
  save.current = onSave;
  const flush = () => {
    clearTimeout(timer.current);
    if (waiting.current) save.current(waiting.current);
    waiting.current = null;
  };
  const pick = (t: Theme) => {
    waiting.current = t;
    onPreview(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 500);
  };
  useEffect(() => flush, []);
  const usual = (t: Theme) => t.bg === BASE.bg && t.mark === BASE.mark;
  return (
    <section className="sheet theme" aria-label="Colours">
      <h2>Pick your colours</h2>
      <h3 id="look-title">Light or dark</h3>
      <div className="sw" role="group" aria-labelledby="look-title">
        {LOOKS.map(([id, name]) => <button key={id} className="look" aria-pressed={look === id} onClick={() => onLook(id)}>{name}</button>)}
      </div>
      <h3>Page and dots</h3>
      <div className="sw">
        {THEMES.map(({ name, bg, mark }) => (
          <button key={name} aria-pressed={bg === theme.bg && mark === theme.mark} onClick={() => pick({ bg, mark })}>
            <i style={{ background: bg }}><Dot fill={mark} /></i>{usual({ bg, mark }) ? `${name} (default)` : name}
          </button>
        ))}
      </div>
      <div className="pick">
        <label>Page<input type="color" value={theme.bg} onChange={(e) => pick({ ...theme, bg: e.target.value })} /></label>
        <label>Dots<input type="color" value={theme.mark} onChange={(e) => pick({ ...theme, mark: e.target.value })} /></label>
      </div>
      <div className="acts">
        <button className="main" onClick={onDone}>Done</button>
        <button disabled={usual(theme) && look === 'auto'} onClick={() => { pick(BASE); onLook('auto'); }}>Reset to default</button>
      </div>
    </section>
  );
}
