/** Five things that really go wrong between systems. Each one is sent through
 *  the same rules as everything else. Nothing here decides the outcome. */
import { addBooking, answer, bookingFact, cell, changeSharedId, linkOf, runMatching, sync, undo } from './identity';
import { HOUSE, idOf, recordFor } from './seed';
import { OTHERS, type OtherKey, type State } from './types';

export type Result = { state: State; arrived: string; caught: string };
export type Break = { key: string; title: string; about: string; button: string; who: string; system: OtherKey; without: string; run: (s: State, at: string) => Result };

const sure = (s: State, customerId: string) => { const c = s.customers.find((x) => x.id === customerId)!; return OTHERS.filter(({ key }) => cell(s, c, key).kind === 'sure').length; };

export const BREAKS: Break[] = [
  { key: 'id', title: 'Change an ID', button: 'Change their ID', who: idOf('Lantern Books'), system: 'booking',
    about: 'New customers get a temporary shared ID. Weeks later the sales team replaces it, and nobody tells the other systems.',
    without: 'The other four records still carry the old ID, so all four links would vanish.',
    run: (s, at) => {
      const id = idOf('Lantern Books'), was = s.customers.find((c) => c.id === id)!.shared, n = was.startsWith('TEMP') ? 20417 : Number(was.slice(2)) + 1000;
      const state = runMatching(changeSharedId(s, id, `B-${n}`, at), at);
      return { state, arrived: `Lantern Books is now B-${n}. It was ${was}.`, caught: `${sure(state, id)} of 4 links held. The old ID is remembered, because records still carry it.` };
    } },
  { key: 'answer', title: 'Send a wrong answer', button: 'Send the wrong account', who: idOf('Thistle Florist'), system: 'booking',
    about: 'A system can be sure and wrong. Asked about three customers, this booking app sends back its own test account for every one.',
    without: 'Three businesses would all show one account’s bookings, and none of it would be theirs.',
    run: (s, at) => {
      let state = s, no = 0, why = '';
      for (const name of ['Thistle Florist', 'Juniper Yoga', 'Silverleaf Spa']) { const a = answer(state, idOf(name), 'booking', HOUSE, at); state = a.state; if (!a.took) { no++; why = a.why; } }
      return { state, arrived: `The same account, ${HOUSE.id}, for Thistle Florist, Juniper Yoga and Silverleaf Spa.`, caught: `${no} of 3 refused. ${why}, so it can’t be proved to be any of them.` };
    } },
  { key: 'sync', title: 'Replay an old sync', button: 'Run the old sync', who: idOf('The Oak Room'), system: 'booking',
    about: 'A person fixes a wrong link. Then a slower job finishes, still holding yesterday’s data, and writes the mistake back.',
    without: 'The Oak Room would be on Oak Room Supply’s account again, and the fix would be lost without a word.',
    run: (s, at) => {
      const id = idOf('The Oak Room'), wrong = recordFor('Oak Room Supply', 'booking'), fixed = linkOf(s, id, 'booking')?.recordId === wrong ? undo(s, id, 'booking', 'You (demo)', at) : s;
      const r = sync(fixed, { asOf: '2026-11-01T02:00:00.000Z', links: [{ customerId: id, system: 'booking', recordId: wrong }] }, at);
      return { state: r.state, arrived: `An old job says The Oak Room is ${wrong}, right after you fixed it.`, caught: `${r.refused.length} of 1 refused. ${r.refused[0]}. They stay on ${linkOf(r.state, id, 'booking')?.recordId}.` };
    } },
  { key: 'late', title: 'Let a report fall behind', button: 'Add a booking', who: idOf('Saltmarsh Kayaks'), system: 'booking',
    about: 'The booking app knows about a booking right away. The report that everybody reads is copied overnight.',
    without: 'The two numbers disagree, and somebody spends the morning looking for a bug that isn’t there.',
    run: (s, at) => {
      const id = idOf('Saltmarsh Kayaks'), state = addBooking(s, id, at), f = bookingFact(state, id)!;
      return { state, arrived: `A new booking for Saltmarsh Kayaks. That makes ${f.count}.`, caught: `${f.say}, not wrong. It says ${f.report} because it was last copied before this booking was made.` };
    } },
  { key: 'name', title: 'Guess by name', button: 'Send the guess', who: idOf('Cedar Hill Plumbing'), system: 'site',
    about: 'Somebody’s script finds a site called Cedar Hill Books and decides it must be Cedar Hill Plumbing.',
    without: 'Two of three words match, so a name matcher would link a plumber to a bookshop.',
    run: (s, at) => {
      const id = idOf('Cedar Hill Plumbing'), r = s.records.find((x) => x.system === 'site' && x.id === recordFor('Cedar Hill Plumbing', 'site'))!, a = answer(s, id, 'site', r, at);
      return { state: a.state, arrived: `“${r.name}” for Cedar Hill Plumbing.`, caught: a.took ? 'A person already confirmed this one.' : `Refused. ${a.why}, so a person decides.` };
    } },
];
