/**
 * Identity resolution: which records in five systems are the same customer.
 * The links together are the crosswalk.
 *
 *  1. The same shared ID links by itself. Nothing else does.
 *  2. A name is only ever a suggestion for a person.
 *  3. One record belongs to one customer.
 *  4. An answer is checked before it is believed, whoever it came from.
 *  5. What a person decided outlives anything a machine sends.
 *  6. No answer is not the same as no match.
 *
 * No screen, storage or clock in here, so all of it can be tested alone.
 */
import { similarity } from './names';
import { OTHERS, RuleError, systemName, type Customer, type Event, type How, type Link, type OtherKey, type Rec, type State } from './types';

export const pair = (c: string, k: OtherKey, r: string) => `${c}|${k}|${r}`;
export const recordOf = (s: State, k: OtherKey, id: string) => s.records.find((r) => r.system === k && r.id === id);
export const linkOf = (s: State, customerId: string, k: OtherKey) => s.links.find((l) => l.customerId === customerId && l.system === k);
const holder = (s: State, k: OtherKey, recordId: string) => s.links.find((l) => l.system === k && l.recordId === recordId);
/** Theirs now, or before it changed. */
export const isTheirs = (c: Customer, shared: string | null) => shared !== null && (c.shared === shared || c.was.includes(shared));

export function note(s: State, e: Omit<Event, 'id'>): State {
  return { ...s, events: [...s.events, { ...e, id: s.events.reduce((n, x) => Math.max(n, x.id), 0) + 1 }] };
}
function connect(s: State, c: Customer, r: Rec, how: How, by: string, at: string): State {
  return note({ ...s, links: [...s.links.filter((l) => !(l.customerId === c.id && l.system === r.system)), { customerId: c.id, system: r.system, recordId: r.id, how, by, at }], unanswered: s.unanswered.filter((u) => u !== `${c.id}|${r.system}`) },
    { at, who: by, what: how === 'exact' ? 'Linked by exact ID' : 'Confirmed by a person', kind: 'linked', customerId: c.id, system: r.system, recordId: r.id });
}

/** Links everything that has exactly one record with the same shared ID. */
export function runMatching(s: State, at: string): State {
  let out = s;
  for (const c of s.customers) for (const { key } of OTHERS) {
    if (linkOf(out, c.id, key) || out.unanswered.includes(`${c.id}|${key}`)) continue;
    const same = out.records.filter((r) => r.system === key && isTheirs(c, r.shared) && !out.rejected.includes(pair(c.id, key, r.id)));
    if (same.length === 1 && !holder(out, key, same[0].id)) out = connect(out, c, same[0], 'exact', 'Automatic', at);
  }
  return out;
}

// ---------- how sure each link is ----------

export type Suggestion = { record: Rec; same: string[]; different: string[] };
export type Cell =
  | { kind: 'sure'; link: Link; record: Rec; why: string }
  | { kind: 'wrong'; link: Link; record: Rec; why: string; reasons: string[] }
  | { kind: 'ask'; suggestions: Suggestion[]; why: string }
  | { kind: 'waiting'; why: string }
  | { kind: 'none'; why: string };
export const SURE: Record<Cell['kind'], string> = { sure: 'Sure', wrong: 'Looks wrong', ask: 'Needs a person', waiting: 'No answer yet', none: 'No match' };

function compare(c: Customer, r: Rec): Suggestion {
  const same: string[] = [], different: string[] = [];
  for (const [label, a, b] of [['name', c.name, r.name], ['phone', c.phone, r.phone], ['city', c.city, r.city]]) (a === b ? same : different).push(label);
  return { record: r, same, different };
}
function suggest(s: State, c: Customer, k: OtherKey): Suggestion[] {
  // A record that carries somebody's shared ID is not up for guessing.
  return s.records.filter((r) => r.system === k && r.shared === null && !holder(s, k, r.id) && !s.rejected.includes(pair(c.id, k, r.id)))
    .map((r) => ({ r, n: similarity(c.name, r.name) + (c.phone === r.phone ? 1 : 0) })).filter((x) => x.n >= 0.4)
    .sort((a, b) => b.n - a.n || a.r.id.localeCompare(b.r.id)).slice(0, 2).map((x) => compare(c, x.r));
}

export function cell(s: State, c: Customer, k: OtherKey): Cell {
  const link = linkOf(s, c.id, k), record = link && recordOf(s, k, link.recordId);
  if (link && record) {
    if (link.how === 'person') return { kind: 'sure', link, record, why: `${link.by} confirmed it` };
    if (isTheirs(c, record.shared)) return { kind: 'sure', link, record, why: record.shared === c.shared ? 'Same shared ID' : 'Carries their old ID, which we kept' };
    const real = s.customers.find((x) => isTheirs(x, record.shared)), d = compare(c, record);
    return { kind: 'wrong', link, record, why: 'The old script guessed this from the name', reasons: [
      ...(real ? [`This record carries the ID of ${real.name}, a different customer.`] : ['This record has no shared ID, and nobody has checked it.']),
      ...(d.different.length ? [`The ${d.different.join(', ').replace(/, ([^,]*)$/, ' and $1')} ${d.different.length > 1 ? 'are' : 'is'} different.`] : []),
    ] };
  }
  if (s.unanswered.includes(`${c.id}|${k}`)) return { kind: 'waiting', why: 'The system didn’t answer. That isn’t the same as no match' };
  const suggestions = suggest(s, c, k);
  if (suggestions.length) return { kind: 'ask', suggestions, why: 'No record carries their ID. This one is similar, so a person decides' };
  return { kind: 'none', why: 'Nothing here carries their ID or looks like them' };
}
export const grid = (s: State) => s.customers.map((c) => ({ c, cells: OTHERS.map(({ key }) => ({ key, at: cell(s, c, key) })) }));
export function counts(s: State): Record<Cell['kind'], number> {
  const n = { sure: 0, wrong: 0, ask: 0, waiting: 0, none: 0 };
  for (const row of grid(s)) for (const x of row.cells) n[x.at.kind]++;
  return n;
}

// ---------- what a person does ----------

const find = (s: State, id: string) => { const c = s.customers.find((x) => x.id === id); if (!c) throw new RuleError('There is no such customer.'); return c; };
export function confirm(s: State, customerId: string, k: OtherKey, recordId: string, who: string, at: string): State {
  const c = find(s, customerId), r = recordOf(s, k, recordId), taken = holder(s, k, recordId);
  if (!r) throw new RuleError(`The ${systemName(k).toLowerCase()} has no such record.`);
  if (taken && taken.customerId !== c.id) throw new RuleError(`That record already belongs to ${find(s, taken.customerId).name}. Undo that link first.`);
  return connect(s, c, r, 'person', who, at);
}
export function reject(s: State, customerId: string, k: OtherKey, recordId: string, who: string, at: string): State {
  return note({ ...s, rejected: [...s.rejected, pair(customerId, k, recordId)] }, { at, who, what: 'Said they are different businesses', kind: 'undone', customerId, system: k, recordId });
}
/** Takes a link apart for good, then lets everybody find their own record. */
export function undo(s: State, customerId: string, k: OtherKey, who: string, at: string): State {
  const l = linkOf(s, customerId, k);
  if (!l) throw new RuleError('That link is already gone.');
  const cut = note({ ...s, links: s.links.filter((x) => x !== l), rejected: [...s.rejected, pair(customerId, k, l.recordId)] }, { at, who, what: 'Link undone', kind: 'undone', customerId, system: k, recordId: l.recordId });
  return runMatching(cut, at);
}
export function tryAgain(s: State, at: string): State {
  return runMatching({ ...s, unanswered: [] }, at);
}

// ---------- what other systems send. None of it is taken on trust. ----------

/** A customer's shared ID was replaced. Links point at each system's own
 *  record, so they hold, and the old ID is kept because records still carry it. */
export function changeSharedId(s: State, customerId: string, to: string, at: string): State {
  const c = find(s, customerId);
  if (s.customers.some((x) => x.id !== c.id && isTheirs(x, to))) throw new RuleError('Another customer already has that ID.');
  return note({ ...s, customers: s.customers.map((x) => (x.id === c.id ? { ...x, shared: to, was: [...x.was, c.shared] } : x)) }, { at, who: 'Sales records', what: `ID changed from ${c.shared}. Every link held`, kind: 'changed', customerId, system: 'sales', recordId: to });
}

/** A system says "this record is that customer". */
export function answer(s: State, customerId: string, k: OtherKey, r: Rec, at: string): { state: State; took: boolean; why: string } {
  const c = find(s, customerId), taken = holder(s, k, r.id), now = linkOf(s, c.id, k);
  const no = (why: string) => ({ state: note(s, { at, who: systemName(k), what: `Wrong answer refused. ${why}`, kind: 'caught', customerId, system: k, recordId: r.id }), took: false, why });
  if (!isTheirs(c, r.shared)) return no(r.shared ? 'It carries a different ID' : 'It carries no shared ID');
  if (taken && taken.customerId !== c.id) return no('It already belongs to another customer');
  if (now?.recordId === r.id) return { state: s, took: true, why: 'Already linked' };
  if (now?.how === 'person') return no('A person already chose a different record');
  const known = recordOf(s, k, r.id) ? s : { ...s, records: [...s.records, r] };
  return { state: connect(known, c, r, 'exact', 'Automatic', at), took: true, why: 'The shared ID is the same' };
}

/** A batch of links from another job, and when that job read its data. */
export function sync(s: State, batch: { asOf: string; links: { customerId: string; system: OtherKey; recordId: string }[] }, at: string): { state: State; refused: string[] } {
  let out = s;
  const refused: string[] = [];
  for (const b of batch.links) {
    const c = find(out, b.customerId), now = linkOf(out, c.id, b.system), r = recordOf(out, b.system, b.recordId);
    if (now?.recordId === b.recordId) continue;
    const why = out.rejected.includes(pair(c.id, b.system, b.recordId)) ? 'A person already took this link apart' : now && now.at > batch.asOf ? 'It is older than the link we have' : !r ? 'There is no such record' : null;
    if (why) { refused.push(why); out = note(out, { at, who: 'Old sync', what: `Refused. ${why}`, kind: 'caught', customerId: c.id, system: b.system, recordId: b.recordId }); continue; }
    const a = answer(out, c.id, b.system, r!, at);
    out = a.state;
    if (!a.took) refused.push(a.why);
  }
  return { state: out, refused };
}

/** Two systems can disagree only because one hasn't caught up. */
export function bookingFact(s: State, customerId: string): { count: number; report: number; say: 'Both agree' | 'Report is behind' | 'They disagree'; asOf: string } | null {
  const b = s.bookings.find((x) => x.customerId === customerId);
  if (!b) return null;
  const known = b.bookedAt.filter((t) => t <= b.report.asOf).length;
  return { count: b.bookedAt.length, report: b.report.count, asOf: b.report.asOf, say: b.report.count === b.bookedAt.length ? 'Both agree' : b.report.count === known ? 'Report is behind' : 'They disagree' };
}
export function addBooking(s: State, customerId: string, at: string): State {
  return note({ ...s, bookings: s.bookings.map((b) => (b.customerId === customerId ? { ...b, bookedAt: [...b.bookedAt, at] } : b)) }, { at, who: 'Booking app', what: 'New booking. The report hasn’t seen it yet', kind: 'changed', customerId, system: 'booking', recordId: linkOf(s, customerId, 'booking')?.recordId ?? '' });
}
