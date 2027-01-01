'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { findings, standing } from '@/lib/matching';
import type { Board, Tip } from './board';
import { useStore } from './Store';

type Sheet = 'waiting' | 'none';

export default function Home() {
  const { state, run } = useStore();
  const box = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDialogElement>(null);
  const board = useRef<Board | null>(null), latest = useRef(state);
  const [tip, setTip] = useState<Tip>(null);
  const [open, setOpen] = useState<Sheet>('waiting');
  latest.current = state;

  useEffect(() => {
    let gone = false;
    void import('./board').then(({ startBoard }) => {
      if (gone || !box.current) return;
      board.current = startBoard(box.current, setTip);
      board.current.show(latest.current);
    }).catch(() => { /* no 3D on this device: the page says it all without it */ });
    return () => { gone = true; board.current?.stop(); board.current = null; };
  }, []);
  useEffect(() => { board.current?.show(state); }, [state]);

  const all = state.customers.map((c) => ({ c, at: standing(state, c) }));
  const of = (k: string) => all.filter((x) => x.at.kind === k);
  const wrong = findings(state).filter((f) => f.level === 'wrong').length;
  const show = (s: Sheet) => { setOpen(s); sheet.current?.showModal(); };
  const rows = of(open);

  return (
    <div className="home">
      <section className="hero">
        <div className="board" ref={box} />
        {tip ? <div className="tip" aria-hidden="true"><span style={{ transform: `translate(${tip.x}px, ${tip.y}px)` }}>{tip.text}</span></div> : null}
        <div className="say">
          <h1>Same name. <br />Wrong business.</h1>
          <p>Two systems hold the same customers. Link them by name and some go to the wrong one. This links on an exact ID, and asks a person about the rest.</p>
          <p className="acts">
            <Link className="btn" href="/audit">{wrong ? `See ${wrong} wrong ${wrong === 1 ? 'link' : 'links'}` : 'Open the audit'}</Link>
            <button type="button" className="btn quiet" onClick={run}>Run matching</button>
          </p>
        </div>
      </section>
      <ul className="stats" aria-label="Where the 200 customers stand">
        <li data-k="linked"><Link href="/history"><strong>{of('linked').length}</strong> <span>Linked</span></Link></li>
        <li data-k="wrong"><Link href="/audit"><strong>{wrong}</strong> <span>Look wrong</span></Link></li>
        <li data-k="review"><Link href="/review"><strong>{of('review').length}</strong> <span>Need a person</span></Link></li>
        <li data-k="waiting"><button type="button" aria-haspopup="dialog" onClick={() => show('waiting')}><strong>{of('waiting').length}</strong> <span>Waiting on a lookup</span></button></li>
        <li data-k="none"><button type="button" aria-haspopup="dialog" onClick={() => show('none')}><strong>{of('none').length}</strong> <span>No match</span></button></li>
      </ul>
      <dialog ref={sheet} aria-labelledby="sheet-title">
        <h2 id="sheet-title">{open === 'waiting' ? 'Waiting on a lookup' : 'No match'}</h2>
        <p>{open === 'waiting' ? 'System B did not answer. That is not the same as “no match”, so nothing is suggested yet.' : 'Nothing in System B looks like these.'}</p>
        {rows.length ? <ul tabIndex={0} aria-label="Customers">{rows.map(({ c, at }) => (
          <li key={c.id}><b>{c.name}</b> <span>{at.kind === 'waiting' ? `${c.accountId}, failed ${at.tries === 1 ? 'once' : `${at.tries} times`}` : at.kind === 'none' ? at.why : ''}</span></li>
        ))}</ul> : <p><b>None right now.</b></p>}
        <form method="dialog" className="acts">
          {open === 'waiting' && rows.length ? <button className="btn" onClick={run}>Try them again</button> : null}
          <button className="btn quiet">Close</button>
        </form>
      </dialog>
    </div>
  );
}
