'use client';

import { useState } from 'react';
import { confirm, findings, undo } from '@/lib/matching';
import Compare from './Compare';
import Desk from './Desk';
import { ME, useStore } from './Store';

export default function Audit() {
  const { state, act } = useStore();
  const [picked, setPicked] = useState('');
  const list = findings(state).map((f) => ({ ...f, c: state.customers.find((x) => x.id === f.link.customerId)!, a: state.accounts.find((x) => x.id === f.link.accountId)! }));
  const now = list.find((x) => x.c.id === picked) ?? list[0];
  return (
    <Desk title="Audit" left={`${list.length} to check`} current={now?.c.id ?? ''} pick={setPicked} done="Every link has an exact ID or a person behind it."
      items={list.map((x) => ({ id: x.c.id, name: x.c.name, note: x.level === 'wrong' ? 'Looks wrong' : 'Not checked', bad: x.level === 'wrong' }))}>
      {now ? <>
        <h2>{now.c.name}</h2>
        <ul className="why" data-level={now.level}>{now.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        <Compare customer={now.c} accounts={[now.a]} foot={() => <>
          <button type="button" className={now.level === 'wrong' ? 'btn' : 'btn quiet'} onClick={() => act((s, t) => undo(s, now.link.id, ME, t), `${now.c.name} is no longer linked to ${now.a.id}.`, true)}>Undo this link</button>
          {now.level === 'check' ? <button type="button" className="btn" onClick={() => act((s, t) => confirm(s, now.link.id, ME, t), `You confirmed ${now.c.name}.`)}>It’s right</button> : null}
        </>} />
      </> : null}
    </Desk>
  );
}
