/**
 * Everybody in here is invented. The same data comes out every time, so the
 * tests and the demo agree. Phone numbers use 555-01xx, which is set aside for
 * fiction.
 */

import { runMatching } from './matching';
import type { Account, Customer, Link, Lookup, State } from './types';

const FIRST = ['Amber', 'Birchwood', 'Copper', 'Driftwood', 'Elmhurst', 'Fernhill', 'Granite', 'Hazel', 'Ivory', 'Juniper', 'Kingfisher', 'Larkspur', 'Meadow', 'Northwind', 'Orchard', 'Pinnacle', 'Quartz', 'Rosewood', 'Silverleaf', 'Thistle'];
const SECOND = ['Dental', 'Plumbing', 'Landscaping', 'Auto Repair', 'Bakery', 'Roofing', 'Veterinary', 'Electric', 'Flooring', 'Fitness'];
const CITIES = ['Fairview', 'Millbrook', 'Ashford', 'Cedar Falls Park', 'Lakemont', 'Easton Ridge'];
const phone = (n: number) => `(${200 + Math.floor(n / 100)}) 555-01${String(n % 100).padStart(2, '0')}`;
const city = (n: number) => CITIES[n % CITIES.length];
const cid = (n: number) => `C-${1001 + n}`;
const aid = (n: number) => `A-${5001 + n}`;

const STARTED = '2026-11-02T15:00:00.000Z';

/** Account IDs System B times out on, and how many times before it answers. */
const SLOW: Record<string, number> = { [aid(7)]: 1, [aid(23)]: 1, [aid(41)]: 1, [aid(66)]: 2, [aid(90)]: 1, [aid(112)]: 2 };

/** Stands in for a real request to System B. */
export function demoLookup(accounts: Account[]): (id: string, failedBefore: number) => Lookup {
  const byId = new Map(accounts.map((a) => [a.id, a]));
  return (id, failedBefore) => (failedBefore < (SLOW[id] ?? 0) ? { ok: false } : { ok: true, account: byId.get(id) ?? null });
}

/** Both systems, and the links the old script left behind, before these rules ran. */
export function rawData(): State {
  const customers: Customer[] = [], accounts: Account[] = [], links: Link[] = [];
  const both = (name: string, more: { b?: Partial<Account> | null; a?: Partial<Customer>; id?: boolean } = {}) => {
    const n = customers.length;
    customers.push({ id: cid(n), name, phone: phone(n), city: city(n), accountId: more.id ? aid(n) : null, ...more.a });
    // B keeps its place in the numbering even when it has nobody to match.
    accounts.push(more.b === null
      ? { id: aid(n), name: `${FIRST[(n * 3) % 20]} Holdings ${n}`, phone: phone(n + 400), city: city(n + 1) }
      : { id: aid(n), name, phone: phone(n), city: city(n), ...more.b });
    return n;
  };
  const old = (c: number, a: number) => links.push({
    id: links.length + 1, customerId: cid(c), accountId: aid(a), method: 'old-name-match', madeAt: STARTED, approvedBy: null, approvedAt: null, undoneBy: null, undoneAt: null,
  });

  let k = 0;
  const made = () => { const i = k++; return `${FIRST[i % 20]} ${SECOND[Math.floor(i / 20)]}`; };

  // 140 with a good ID. Some are spelled differently, which must not matter.
  for (let i = 0; i < 140; i++) { const name = made(); both(name, { id: true, b: i % 11 === 5 ? { name: `${name} LLC` } : {} }); }

  // The old script's wrong links: a similar name, and somebody else's account.
  const room = both('The Oak Room', { id: true, a: { city: 'Fairview' }, b: { city: 'Fairview' } });
  const supply = both('Oak Room Supply', { id: true, a: { city: 'Lakemont' }, b: { city: 'Lakemont' } });
  old(room, supply);
  const harbor = both('Harbor Lights Cafe', { a: { city: 'Millbrook' }, b: null });
  const lights = both('Harbor Lights Electric', { id: true, a: { city: 'Ashford' }, b: { city: 'Ashford' } });
  old(harbor, lights);
  // Nobody lists this ID, so only the details give it away.
  const summit = both('Summit Physical Therapy', { b: null });
  const sports = both('Cedar Hill Books', { b: { name: 'Summit Sports Therapy', phone: phone(501), city: 'Easton Ridge' } });
  old(summit, sports);
  // Made by name too, and right. An audit has to ask about these as well.
  for (const name of ['Willow Creek Kennels', 'Brightside Tutoring', 'Old Mill Coffee']) { const n = both(name); old(n, n); }

  // Two different businesses with exactly the same name, and no ID on either.
  both('Maple Street Bakery', { a: { city: 'Fairview' }, b: { city: 'Fairview' } });
  both('Maple Street Bakery', { a: { city: 'Lakemont' }, b: { city: 'Lakemont' } });

  // One ID typed on two customers.
  const first = both('Riverbend Yoga', { id: true });
  both('Riverbend Yoga Studio', { a: { accountId: aid(first) }, b: null });

  // IDs that System B does not have.
  for (const name of ['Blue Heron Framing', 'Stonegate Pharmacy', 'Golden Hour Photo']) both(name, { a: { accountId: `A-90${customers.length}` } });

  // No ID. The name is the same, or nearly, or belongs to somebody else.
  for (let i = 0; i < 24; i++) both(made());
  for (const [a, b] of [['Bluebird Books', 'Bluebird Book Shop'], ['Cobalt Cycles', 'Cobalt Cycles and Repair'], ['Dogwood Daycare', 'Dogwood Child Daycare'], ['Evergreen Lawn', 'Evergreen Lawn Care LLC'], ['Foxtail Florist', 'Foxtail Florist Inc']]) both(a, { b: { name: b } });
  for (const [a, b] of [['Juniper Grove Dental', 'Juniper Grove Design'], ['Lighthouse Legal', 'Lighthouse Lending'], ['Pioneer Pest Control', 'Pioneer Access Control'], ['Red Barn Antiques', 'Red Barn Brewing']]) {
    const n = customers.length; both(a, { b: { name: b, phone: phone(n + 300), city: city(n + 2) } });
  }
  // In one system and not the other.
  while (customers.length < 200) both(['Tamarack Tile', 'Velvet Lane Salon', 'Wren House Inn', 'Yellow Door Studio', 'Zephyr Sailing', 'Umber Pottery', 'Saffron Table', 'Peregrine Travel', 'Nutmeg Catering', 'Moss Garden Spa', 'Lantern Press', 'Kettle Corner', 'Indigo Dance', 'Hickory Smokehouse'][customers.length % 14], { b: null });

  return { customers, accounts, links, rejected: [], waiting: {}, events: links.map((l, i) => ({ id: i + 1, at: STARTED, who: 'Old script', what: 'Linked by name', customerId: l.customerId, accountId: l.accountId })) };
}

/** What a visitor sees first: matching has run once. */
export function startingState(at: string): State {
  const s = rawData();
  return runMatching(s, demoLookup(s.accounts), at);
}
