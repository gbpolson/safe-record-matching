'use client';

import { useState } from 'react';
import { approve, reject, standing } from '@/lib/matching';
import Compare from './Compare';
import Desk from './Desk';
import { ME, useStore } from './Store';

export default function Review() {
  const { state, act } = useStore();
  const [picked, setPicked] = useState('');
  const list = state.customers.flatMap((c, i) => { const at = standing(state, c); return at.kind === 'review' ? [{ c, at, i }] : []; });
  // Once one is settled it leaves the list, and the one after it takes its place.
  const order = state.customers.findIndex((c) => c.id === picked);
  const now = list.find((x) => x.c.id === picked) ?? list.find((x) => x.i > order) ?? list[0];
  const twin = now?.at.suggestions.some((s) => s.sameName && !s.samePhone);
  return (
    <Desk title="Review" left={`${list.length} left`} current={now?.c.id ?? ''} pick={setPicked} done="Nothing is waiting for a person."
      items={list.map((x) => ({ id: x.c.id, name: x.c.name, note: `${x.c.id}, ${x.at.suggestions.length} possible` }))}>
      {now ? <>
        <h2>{now.c.name}</h2>
        <p className="why">{now.at.why}{twin ? ' Watch out: another business has the same name and a different phone number.' : ''}</p>
        <Compare customer={now.c} accounts={now.at.suggestions.map((s) => s.account)} foot={(a) => <>
          <button type="button" className="btn" onClick={() => { setPicked(now.c.id); act((s, t) => approve(s, now.c.id, a.id, ME, t), `${now.c.name} is linked to ${a.id}.`); }}>Approve<span className="sr"> {a.id}</span></button>
          <button type="button" className="btn quiet" onClick={() => { setPicked(now.c.id); act((s, t) => reject(s, now.c.id, a.id, ME, t), `${a.id} will not be suggested for ${now.c.name} again.`); }}>Reject<span className="sr"> {a.id}</span></button>
        </>} />
      </> : null}
    </Desk>
  );
}
