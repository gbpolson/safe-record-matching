'use client';

import { useEffect, useRef, type ReactNode } from 'react';

export type Item = { id: string; name: string; note: string; bad?: boolean };

/** A list on the left and the one being worked on beside it, all on one screen. */
export default function Desk({ title, left, items, current, pick, done, tools, children }: { title: string; left: string; items: Item[]; current: string; pick: (id: string) => void; done: string; tools?: ReactNode; children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null), work = useRef<HTMLDivElement>(null), before = useRef(current);
  const go = (by: number) => pick(items[(at + by + items.length) % items.length].id);
  const at = items.findIndex((x) => x.id === current);
  useEffect(() => {
    if (before.current === current) return;
    before.current = current;
    const ul = list.current, on = ul?.querySelector<HTMLElement>('[aria-current]');
    if (ul && on && ul.scrollHeight > ul.clientHeight) {
      if (on.offsetTop < ul.scrollTop) ul.scrollTop = on.offsetTop;
      else if (on.offsetTop + on.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = on.offsetTop + on.offsetHeight - ul.clientHeight;
    }
    // The button that was pressed has gone with its record. Without this,
    // someone on a keyboard or screen reader is dropped at the top of the page.
    if (!document.activeElement || document.activeElement === document.body) work.current?.focus();
  }, [current]);
  return (
    <div className="desk">
      <div className="side">
        <h1>{title} <small>{left}</small></h1>
        {items.length ? <a className="skip" href="#work">Skip the list</a> : null}
        {tools ? <div className="tools">{tools}</div> : null}
        <ul ref={list}>{items.map((x) => (
          <li key={x.id}><button type="button" aria-current={x.id === current || undefined} onClick={() => pick(x.id)}><b>{x.name}</b> <span data-bad={x.bad || undefined}>{x.note}</span></button></li>
        ))}</ul>
      </div>
      <div className="work" id="work" ref={work} tabIndex={-1} role="group" aria-label={items[at]?.name ?? title}>
        {items.length ? <>
          <div className="step"><span>{at + 1} of {items.length}</span>
            <button type="button" className="btn quiet small" onClick={() => go(-1)}>Previous</button>
            <button type="button" className="btn quiet small" onClick={() => go(1)}>Next</button></div>
          {children}
        </> : <p className="alldone">{done}</p>}
      </div>
    </div>
  );
}
