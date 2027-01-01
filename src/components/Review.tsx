'use client';

import { useEffect, useState } from 'react';
import { confirm, grid, reject, undo } from '@/lib/identity';
import { systemName, SYSTEMS, type Rec } from '@/lib/types';
import Desk from './Desk';
import { ME, useStore } from './Store';

export default function Review() {
  const { state, act } = useStore();
  const [picked, setPicked] = useState('');
  useEffect(() => { const who = new URLSearchParams(location.search).get('who'); if (who) setPicked(`${who}|`); }, []);
  const every = grid(state).flatMap(({ c, cells }) => cells.map(({ key, at }) => ({ id: `${c.id}|${key}`, c, key, at })));
  const list = every.filter((x) => x.at.kind === 'wrong' || x.at.kind === 'ask').sort((a, b) => Number(b.at.kind === 'wrong') - Number(a.at.kind === 'wrong'));
  // Once one is settled it leaves the list, and the next one takes its place.
  const order = every.findIndex((x) => x.id === picked);
  const now = list.find((x) => x.id === picked || (picked.endsWith('|') && x.id.startsWith(picked))) ?? list.find((x) => every.indexOf(x) > order) ?? list[0];
  const recs: Rec[] = !now ? [] : now.at.kind === 'wrong' ? [now.at.record] : now.at.kind === 'ask' ? now.at.suggestions.map((s) => s.record) : [];
  const c = now?.c, rows: [string, 'name' | 'phone' | 'city' | 'shared'][] = [['Name', 'name'], ['Phone', 'phone'], ['City', 'city'], ['Shared ID', 'shared']];
  const acts = (r: Rec) => !now || !c ? null : now.at.kind === 'wrong'
    ? <button type="button" className="btn" onClick={() => { setPicked(now.id); act((s, t) => undo(s, c.id, now.key, ME, t), `Undone. ${c.name} was matched again by exact ID.`); }}>Undo this link</button>
    : <><button type="button" className="btn" onClick={() => { setPicked(now.id); act((s, t) => confirm(s, c.id, now.key, r.id, ME, t), `${c.name} is linked to ${r.id}.`); }}>Link it<span className="sr">: {r.id}</span></button>
      <button type="button" className="btn quiet" onClick={() => { setPicked(now.id); act((s, t) => reject(s, c.id, now.key, r.id, ME, t), `${r.id} won’t be suggested for ${c.name} again.`); }}>Not them<span className="sr">: {r.id}</span></button></>;
  // Side by side, or one table each on a phone. Only one of the two is shown.
  const table = (some: Rec[]) => !now || !c ? null : (
    <table className="compare" data-n={some.length}><caption className="sr">{c.name} compared with {some.map((r) => `${r.name}, ${r.id}`).join('; ')}</caption>
      <thead><tr><td /><th scope="col">{SYSTEMS[0].name} <span>{c.id}</span></th>{some.map((r) => <th scope="col" key={r.id}>{systemName(now.key)} <span>{r.id}</span></th>)}</tr></thead>
      <tbody>{rows.map(([label, f]) => <tr key={f}><th scope="row">{label}</th><td>{c[f]}</td>{some.map((r) => { const how = r[f] === null ? 'Missing' : r[f] === c[f] ? 'Same' : 'Different'; return <td key={r.id}>{r[f] ?? 'None'} <span className="how" data-how={how}><i aria-hidden="true">{how === 'Same' ? '✓' : how === 'Different' ? '✕' : '–'}</i>{how}</span></td>; })}</tr>)}</tbody>
      <tfoot><tr><td /><td />{some.map((r) => <td key={r.id}><div className="acts">{acts(r)}</div></td>)}</tr></tfoot></table>
  );
  return (
    <Desk title="Review" left={`${list.length} left`} current={now?.id ?? ''} pick={setPicked} done="Nothing is waiting for a person."
      items={list.map((x) => ({ id: x.id, name: x.c.name, note: `${systemName(x.key)}${x.at.kind === 'wrong' ? ', looks wrong' : ''}`, bad: x.at.kind === 'wrong' }))}>
      {now && c ? <>
        <h2>{c.name}</h2>
        {now.at.kind === 'wrong' ? <ul className="why" data-level="wrong">{[`${now.at.why}.`, ...now.at.reasons].map((r) => <li key={r}>{r}</li>)}</ul> : <p className="why">{recs.length > 1 ? 'No record carries their ID, and two look like them. Take care.' : `${now.at.why}.`}</p>}
        <div className="wide">{table(recs)}</div>
        <div className="narrow">{recs.map((r) => <div key={r.id}>{table([r])}</div>)}</div>
      </> : null}
    </Desk>
  );
}
