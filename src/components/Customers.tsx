'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { bookingFact, grid, tryAgain, undo } from '@/lib/identity';
import Crosswalk from './Crosswalk';
import Desk from './Desk';
import { ME, useStore } from './Store';

const SHOW = { all: 'Everyone', wrong: 'Looks wrong', ask: 'Needs a person', waiting: 'No answer yet', none: 'No match' } as const;
const when = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

export default function Customers() {
  const { state, act } = useStore();
  const [picked, setPicked] = useState(''), [q, setQ] = useState(''), [show, setShow] = useState<keyof typeof SHOW>('all');
  useEffect(() => { const s = new URLSearchParams(location.search).get('show'); if (s && s in SHOW) setShow(s as keyof typeof SHOW); }, []);
  const ids = (id: string) => state.links.filter((l) => l.customerId === id).map((l) => l.recordId).join(' ');
  const list = grid(state).filter(({ c, cells }) => (show === 'all' || cells.some((x) => x.at.kind === show)) && `${c.name} ${c.id} ${c.shared} ${c.was.join(' ')} ${ids(c.id)}`.toLowerCase().includes(q.trim().toLowerCase()));
  const now = list.find((x) => x.c.id === picked) ?? list[0], c = now?.c, fact = c && bookingFact(state, c.id);
  return (
    <Desk title="Customers" left={`${list.length}`} current={c?.id ?? ''} pick={setPicked} done="Nobody fits that."
      tools={<><label><span className="sr">Find a name or any ID</span><input type="search" placeholder="Name or any ID" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label><span className="sr">Show</span><select value={show} onChange={(e) => setShow(e.target.value as keyof typeof SHOW)}>{Object.entries(SHOW).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label></>}
      items={list.map(({ c: x, cells }) => { const n = cells.filter((y) => y.at.kind === 'sure').length, bad = cells.some((y) => y.at.kind === 'wrong'); return { id: x.id, name: x.name, note: bad ? 'One link looks wrong' : n === 4 ? 'In all five systems' : `Sure in ${n + 1} of 5`, bad }; })}>
      {c && fact ? <>
        <h2>{c.name}</h2>
        <p className="why">{c.phone}, {c.city}</p>
        <Crosswalk state={state} c={c} tail={(k, at) => at.kind === 'sure' || at.kind === 'wrong'
          ? <button type="button" className="link" onClick={() => act((s, t) => undo(s, c.id, k, ME, t), `That link is undone for ${c.name}.`)}>Undo<span className="sr"> this link</span></button>
          : at.kind === 'ask' ? <Link className="link" href={`/review?who=${c.id}`}>Review<span className="sr"> it</span></Link>
          : at.kind === 'waiting' ? <button type="button" className="link" onClick={() => act((s, t) => tryAgain(s, t), 'Every system that hadn’t answered was asked again.')}>Ask again</button> : null} />
        <p className="fact"><b>Bookings:</b> {fact.count} in the booking app, {fact.report} in the report from {when.format(new Date(fact.asOf))}. <b data-ok={fact.say === 'Both agree' || undefined}>{fact.say}.</b></p>
      </> : null}
    </Desk>
  );
}
