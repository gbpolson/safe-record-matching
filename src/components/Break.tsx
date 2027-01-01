'use client';

import { useState } from 'react';
import { BREAKS, type Result } from '@/lib/breaks';
import Crosswalk from './Crosswalk';
import Desk from './Desk';
import { useStore } from './Store';

export default function Break() {
  const { state, act } = useStore();
  const [picked, setPicked] = useState(BREAKS[0].key), [seen, setSeen] = useState<Record<string, Omit<Result, 'state'>>>({});
  const b = BREAKS.find((x) => x.key === picked)!, c = state.customers.find((x) => x.id === b.who)!, r = seen[b.key];
  const go = () => act((s, t) => { const { state: next, ...said } = b.run(s, t); setSeen((x) => ({ ...x, [b.key]: said })); return next; }, 'Caught. It’s in the history too.');
  return (
    <Desk title="Break it" left={`${BREAKS.length} ways`} current={picked} pick={setPicked} done=""
      items={BREAKS.map((x) => ({ id: x.key, name: x.title, note: seen[x.key] ? 'Caught' : 'Not tried' }))}>
      <h2>{b.title}</h2>
      <div className="ask-it"><p className="why">{r?.arrived ?? b.about}</p><button type="button" className="btn" onClick={go}>{b.button}</button></div>
      <div aria-live="polite">{r ? <dl className="trio">
        <div data-bad><dt>Without this</dt><dd>{b.without}</dd></div>
        <div data-good><dt>Caught</dt><dd>{r.caught}</dd></div>
      </dl> : null}</div>
      <div className="breaking"><h3>{c.name} right now</h3><Crosswalk state={state} c={c} /></div>
    </Desk>
  );
}
