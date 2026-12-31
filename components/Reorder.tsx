'use client';
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

type Item = { id: string; name: string };
/** Puts `id` just before `before`, or last when that is null. */
type Move = (id: string, before: string | null) => void;
type Drag = { id: string; from: number; to: number; by: number; tops: number[]; sizes: number[]; startY: number; y: number };

/** A list whose items move with their arrow buttons (mouse, touch or keyboard) or by dragging the handle. */
function Sortable<T extends Item>({ items, big, onMove, say, children }: { items: T[]; big?: boolean; onMove: Move; say: (s: string) => void; children?: (item: T) => ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const pressed = useRef<HTMLButtonElement | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const live = useRef<Drag | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  useEffect(() => () => clearInterval(timer.current), []);
  // Moving an item in the page can drop the keyboard focus, so put it back.
  useLayoutEffect(() => {
    pressed.current?.focus({ preventScroll: true });
    pressed.current?.scrollIntoView({ block: 'nearest' });
    pressed.current = null;
  }, [items]);

  function place(from: number, to: number) {
    if (to < 0 || to >= items.length || to === from) return;
    const rest = items.filter((_, i) => i !== from);
    onMove(items[from].id, rest[to]?.id ?? null);
    say(`${items[from].name} is now ${to + 1} of ${items.length}`);
  }
  function update() {
    const d = live.current;
    if (!d) return;
    // Scrolls when the finger is near the top or bottom of the screen.
    const edge = 70;
    if (d.y < edge) scrollBy(0, -8);
    else if (d.y > innerHeight - edge) scrollBy(0, 8);
    const by = d.y + scrollY - d.startY;
    const top = d.tops[d.from] + by;
    const middle = (i: number) => d.tops[i] + d.sizes[i] / 2;
    let to = d.from;
    while (to < d.tops.length - 1 && top + d.sizes[d.from] > middle(to + 1)) to++;
    if (to === d.from) while (to > 0 && top < middle(to - 1)) to--;
    if (by === d.by && to === d.to) return;
    live.current = { ...d, by, to };
    setDrag(live.current);
  }
  function start(e: PointerEvent<HTMLElement>, from: number) {
    if (e.button || live.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const boxes = [...list.current!.children].map((c) => c.getBoundingClientRect());
    live.current = { id: items[from].id, from, to: from, by: 0, tops: boxes.map((b) => b.top + scrollY), sizes: boxes.map((b) => b.height), startY: e.clientY + scrollY, y: e.clientY };
    setDrag(live.current);
    timer.current = setInterval(update, 16);
  }
  function stop(drop: boolean) {
    const d = live.current;
    if (!d) return;
    clearInterval(timer.current);
    live.current = null;
    setDrag(null);
    if (drop && items[d.from]?.id === d.id) place(d.from, d.to);
  }
  function style(i: number) {
    if (!drag) return undefined;
    if (i === drag.from) return { transform: `translateY(${drag.by}px)` };
    const size = drag.sizes[drag.from];
    const by = i > drag.from && i <= drag.to ? -size : i < drag.from && i >= drag.to ? size : 0;
    return { transform: `translateY(${by}px)`, transition: 'transform .15s' };
  }
  return (
    <ul className="sort" ref={list}>
      {items.map((item, i) => (
        <li key={item.id} className={drag?.id === item.id ? 'held' : ''} style={style(i)}>
          <div className={big ? 'move big' : 'move'}>
            <span className="grip" aria-hidden="true" onPointerDown={(e) => start(e, i)} onPointerMove={(e) => { if (live.current) live.current.y = e.clientY; }}
              onPointerUp={(e) => { if (live.current) { live.current.y = e.clientY; update(); } stop(true); }} onPointerCancel={() => stop(false)}>
              <svg viewBox="0 0 20 20"><path d="M3 6H17M3 10H17M3 14H17" /></svg>
            </span>
            <b>{item.name}</b>
            {([['up', -1, '↑'], ['down', 1, '↓']] as const).map(([word, step, arrow]) => (
              <button key={word} aria-label={`Move ${item.name} ${word}`} aria-disabled={i + step < 0 || i + step >= items.length}
                onClick={(e) => { if (i + step < 0 || i + step >= items.length) return; pressed.current = e.currentTarget; place(i, i + step); }}>{arrow}</button>
            ))}
          </div>
          {children?.(item)}
        </li>
      ))}
    </ul>
  );
}

export function Reorder({ groups, onHabit, onCategory }: { groups: (Item & { items: Item[] })[]; onHabit: Move; onCategory: Move }) {
  const [said, setSaid] = useState('');
  const loose = groups.find((g) => !g.id);
  return (
    <>
      <p className="hint">Use the arrows, or drag the lines on the left. Each move is saved straight away.</p>
      <Sortable big items={groups.filter((g) => g.id)} onMove={onCategory} say={setSaid}>
        {(g) => <Sortable items={g.items} onMove={onHabit} say={(s) => setSaid(`${s} in ${g.name}`)} />}
      </Sortable>
      {loose && (
        <>
          <h3 className="loose">{loose.name}</h3>
          <Sortable items={loose.items} onMove={onHabit} say={(s) => setSaid(`${s} in ${loose.name}`)} />
        </>
      )}
      <p className="sr" role="status">{said}</p>
    </>
  );
}
