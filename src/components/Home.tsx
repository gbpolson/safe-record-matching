'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { counts } from '@/lib/identity';
import type { Board, Tip } from './board';
import { useStore } from './Store';

export default function Home() {
  const { state } = useStore();
  const box = useRef<HTMLDivElement>(null), board = useRef<Board | null>(null), latest = useRef(state);
  const [tip, setTip] = useState<Tip>(null);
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
  const n = counts(state);
  return (
    <div className="home">
      <section className="hero">
        <div className="board" ref={box} />
        {tip ? <div className="tip" aria-hidden="true"><span style={{ transform: `translate(${tip.x}px, ${tip.y}px)` }}>{tip.text}</span></div> : null}
        <div className="say">
          <h1>One customer. <br />Five systems.</h1>
          <p>Every system has its own ID for the same customer, and a guess puts one business’s data on another. This links only what it can prove, and asks a person about the rest.</p>
          <p className="acts"><Link className="btn" href="/break">Try to break it</Link><Link className="btn quiet" href="/customers">See a customer</Link></p>
        </div>
      </section>
      <ul className="stats" aria-label={`Where ${state.customers.length} customers stand across four other systems`}>
        <li data-k="linked"><Link href="/customers"><strong>{n.sure}</strong> <span>Sure</span></Link></li>
        <li data-k="wrong"><Link href="/review"><strong>{n.wrong}</strong> <span>Look wrong</span></Link></li>
        <li data-k="review"><Link href="/review"><strong>{n.ask}</strong> <span>Need a person</span></Link></li>
        <li data-k="waiting"><Link href="/customers?show=waiting"><strong>{n.waiting}</strong> <span>No answer yet</span></Link></li>
        <li data-k="none"><Link href="/customers?show=none"><strong>{n.none}</strong> <span>No match</span></Link></li>
      </ul>
    </div>
  );
}
