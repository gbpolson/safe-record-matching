import type { ReactNode } from 'react';
import type { Account, Customer } from '@/lib/types';

type Props = { customer: Customer; accounts: Account[]; foot: (a: Account) => ReactNode };

/** One customer beside up to three accounts. On a phone three do not fit, so
 *  each account gets a table of its own. Only one of the two is ever shown, to
 *  eyes or to a screen reader. */
export default function Compare({ customer, accounts, foot }: Props) {
  return (
    <>
      <div className="wide"><Side customer={customer} accounts={accounts} foot={foot} /></div>
      <div className="narrow">{accounts.map((a) => <Side key={a.id} customer={customer} accounts={[a]} foot={foot} />)}</div>
    </>
  );
}

/** Whether each thing agrees is said in words and a shape, never by color alone. */
function Side({ customer: c, accounts, foot }: Props) {
  const rows: [string, string | null, (a: Account) => string][] = [
    ['Name', c.name, (a) => a.name], ['Phone', c.phone, (a) => a.phone], ['City', c.city, (a) => a.city], ['Account ID', c.accountId, (a) => a.id],
  ];
  return (
    <table className="compare" data-n={accounts.length}>
      <caption className="sr">{c.name} compared with {accounts.map((a) => `${a.name}, ${a.id}`).join('; ')}</caption>
      <thead><tr><td /><th scope="col">System A <span>{c.id}</span></th>{accounts.map((a) => <th scope="col" key={a.id}>System B <span>{a.id}</span></th>)}</tr></thead>
      <tbody>{rows.map(([label, mine, theirs]) => (
        <tr key={label}><th scope="row">{label}</th><td>{mine ?? 'None on file'}</td>{accounts.map((a) => {
          const how = mine === null ? 'Missing' : mine === theirs(a) ? 'Same' : 'Different';
          return <td key={a.id}>{theirs(a)} <span className="how" data-how={how}><i aria-hidden="true">{how === 'Same' ? '✓' : how === 'Different' ? '✕' : '–'}</i>{how}</span></td>;
        })}</tr>
      ))}</tbody>
      <tfoot><tr><td /><td />{accounts.map((a) => <td key={a.id}><div className="acts">{foot(a)}</div></td>)}</tr></tfoot>
    </table>
  );
}
