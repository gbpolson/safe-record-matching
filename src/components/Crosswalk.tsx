import type { ReactNode } from 'react';
import { cell, recordOf, SURE, type Cell } from '@/lib/identity';
import { OTHERS, SYSTEMS, type Customer, type OtherKey, type State } from '@/lib/types';

const MARK: Record<Cell['kind'], string> = { sure: '✓', wrong: '✕', ask: '?', waiting: '…', none: '–' };
export const Sure = ({ kind }: { kind: Cell['kind'] }) => <span className="how" data-how={kind}><i aria-hidden="true">{MARK[kind]}</i>{SURE[kind]}</span>;

/** The everyday reason. Any other one is worth saying. */
const PLAIN = 'Same shared ID';

/** One customer's five IDs, and how we know each one is theirs. */
export default function Crosswalk({ state, c, tail }: { state: State; c: Customer; tail?: (k: OtherKey, at: Cell) => ReactNode }) {
  return (
    <table className="cross">
      <caption className="sr">{c.name} in each system</caption>
      <thead><tr><th scope="col">System</th><th scope="col">Its own ID</th><th scope="col">Shared ID</th><th scope="col">How sure</th>{tail ? <th scope="col"><span className="sr">Change it</span></th> : null}</tr></thead>
      <tbody>
        <tr><th scope="row">{SYSTEMS[0].name}</th><td className="id">{c.id}</td><td className="id">{c.shared}{c.was.length ? <small>was {c.was.join(', ')}</small> : null}</td><td><Sure kind="sure" /></td>{tail ? <td /> : null}</tr>
        {OTHERS.map(({ key, name }) => {
          const at = cell(state, c, key), r = 'link' in at ? recordOf(state, key, at.link.recordId) : null;
          return <tr key={key} data-k={at.kind}><th scope="row">{name}</th><td className="id">{r?.id ?? 'None'}{r && r.name !== c.name ? <small>as “{r.name}”</small> : null}</td><td className="id">{r ? r.shared ?? 'None' : 'None'}</td><td><Sure kind={at.kind} />{at.kind === 'sure' && at.why === PLAIN ? null : <small>{at.why}</small>}</td>{tail ? <td>{tail(key, at)}</td> : null}</tr>;
        })}
      </tbody>
    </table>
  );
}
