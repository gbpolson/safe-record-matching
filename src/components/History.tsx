'use client';

import { useState } from 'react';
import { systemName } from '@/lib/types';
import { useStore } from './Store';

const when = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function History() {
  const { state } = useStore();
  const [find, setFind] = useState(''), [caught, setCaught] = useState(false);
  const name = new Map(state.customers.map((c) => [c.id, c.name])), q = find.trim().toLowerCase();
  const all = [...state.events].reverse().filter((e) => (!caught || e.kind === 'caught') && `${name.get(e.customerId)} ${e.customerId} ${e.recordId} ${systemName(e.system)} ${e.who} ${e.what}`.toLowerCase().includes(q));
  return (
    <div className="history">
      <div className="top">
        <h1>History <small>{all.length} {all.length === 1 ? 'entry' : 'entries'}</small></h1>
        <label className="check"><input type="checkbox" checked={caught} onChange={(e) => setCaught(e.target.checked)} /> Only what was caught</label>
        <label><span className="sr">Find a customer, an ID or a person</span><input type="search" placeholder="Name or any ID" value={find} onChange={(e) => setFind(e.target.value)} /></label>
      </div>
      <div className="scroll" tabIndex={0} role="region" aria-label="History entries"><table>
        <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th><th scope="col">Customer</th><th scope="col">System</th><th scope="col">ID</th></tr></thead>
        <tbody>{all.map((e) => <tr key={e.id} data-kind={e.kind}><td>{when.format(new Date(e.at))}</td><td>{e.who}</td><td>{e.what}</td><td><b>{name.get(e.customerId)}</b></td><td>{systemName(e.system)}</td><td>{e.recordId}</td></tr>)}</tbody>
      </table>{all.length ? null : <p>{q ? `Nothing matches “${find}”.` : 'Nothing yet. Go to Break it and send something wrong.'}</p>}</div>
    </div>
  );
}
