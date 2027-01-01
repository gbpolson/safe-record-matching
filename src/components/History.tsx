'use client';

import { useRef, useState } from 'react';
import { linkOf, undo } from '@/lib/matching';
import { ME, useStore } from './Store';

const when = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function History() {
  const { state, act } = useStore();
  const [find, setFind] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const name = new Map(state.customers.map((c) => [c.id, c.name]));
  const q = find.trim().toLowerCase();
  const all = [...state.events].reverse().filter((e) => !q || `${name.get(e.customerId)} ${e.customerId} ${e.accountId} ${e.who} ${e.what}`.toLowerCase().includes(q));
  const offered = new Set<number>();
  return (
    <div className="history">
      <div className="top">
        <h1>History <small>{all.length} {all.length === 1 ? 'entry' : 'entries'}</small></h1>
        <label>Find a customer, an ID or a person<input type="search" value={find} onChange={(e) => setFind(e.target.value)} /></label>
      </div>
      <div className="scroll" ref={box} tabIndex={0} role="region" aria-label="History entries"><table>
        <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th><th scope="col">Customer</th><th scope="col">Account</th><th scope="col">Undo</th></tr></thead>
        <tbody>{all.map((e) => {
          const link = linkOf(state, e.customerId);
          // On the newest line about a link only.
          const can = link && link.accountId === e.accountId && !offered.has(link.id);
          if (can) offered.add(link.id);
          return (
            <tr key={e.id}><td>{when.format(new Date(e.at))}</td><td>{e.who}</td><td>{e.what}</td><td><b>{name.get(e.customerId)}</b> {e.customerId}</td><td>{e.accountId}</td>
              <td>{can ? <button type="button" className="link" onClick={() => { act((s, t) => undo(s, link.id, ME, t), `${name.get(e.customerId)} is no longer linked to ${link.accountId}.`, true); box.current?.focus(); }}>Undo<span className="sr"> the link for {name.get(e.customerId)}</span></button> : null}</td></tr>
          );
        })}</tbody>
      </table>{all.length ? null : <p>Nothing matches “{find}”.</p>}</div>
    </div>
  );
}
