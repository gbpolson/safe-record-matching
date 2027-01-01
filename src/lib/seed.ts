/**
 * Everybody in here is invented, and so are the five systems and their IDs. The
 * same data comes out every time. Phone numbers use 555-01xx, which is set
 * aside for fiction.
 */
import { note, runMatching } from './identity';
import { OTHERS, type Customer, type Link, type OtherKey, type Rec, type State } from './types';

const NAMES = ['The Oak Room', 'Oak Room Supply', 'Lantern Books', 'Copper Pot Diner', 'Copper Pot Wholesale', 'Saltmarsh Kayaks', 'Maple Street Bakery', 'Birchwood Dental', 'Hazel & Finch Salon', 'Northwind Roofing', 'Kingfisher Pools', 'Silverleaf Spa', 'Pinnacle Fitness', 'Orchard Lane Vets', 'Granite Auto Repair', 'Thistle Florist', 'Ember Coffee', 'Quarry Climbing Gym', 'Rosewood Interiors', 'Driftwood Surf Shop', 'Juniper Yoga', 'Meadowlark Daycare', 'Ivory Piano Studio', 'Larkspur Landscaping', 'Fernbank Tutoring', 'Cobalt Cycles', 'Redbrick Barbers', 'Willow Creek Kennels', 'Stonegate Pharmacy', 'Bluebird Travel', 'Amber Electric', 'Harborview Hotel', 'Foxtail Photography', 'Cedar Hill Plumbing', 'Goldfinch Jewelers', 'Tamarack Tile', 'Wren House Inn', 'Saffron Table', 'Nutmeg Catering', 'Peregrine Movers', 'Umber Pottery', 'Zephyr Sailing', 'Indigo Dance', 'Kettle Corner', 'Moss Garden Center', 'Velvet Lane Tailors', 'Hickory Smokehouse', 'Yellow Door Studio'];
const CITIES = ['Fairview', 'Millbrook', 'Ashford', 'Lakemont', 'Easton Ridge'];
const ID: Record<OtherKey, (n: number) => string> = {
  booking: (n) => `bk-${(n * 7919 + 60961).toString(36).slice(-4)}`, site: (n) => `site-${8300 + n * 7}`, listing: (n) => `PL${(n * 104729 + 700001).toString(36).toUpperCase().slice(-5)}`, help: (n) => `#${55120 + n * 3}`,
};
const STARTED = '2026-11-02T15:00:00.000Z';
const at = (name: string) => NAMES.indexOf(name);
export const idOf = (name: string) => `C-${1001 + at(name)}`;
export const recordFor = (name: string, k: OtherKey) => ID[k](at(name));

/** Records that lost the shared ID somewhere. What they say instead. */
const LOST: [string, OtherKey, Partial<Rec>][] = [
  ['Maple Street Bakery', 'site', {}], ['Hazel & Finch Salon', 'listing', { name: 'Hazel and Finch Hair' }], ['Cobalt Cycles', 'help', { name: 'Cobalt Cycles & Repair' }],
  ['Willow Creek Kennels', 'booking', {}], ['Foxtail Photography', 'site', { name: 'Foxtail Photo' }], ['Moss Garden Center', 'listing', { phone: '(212) 555-0190' }],
  ['Peregrine Movers', 'help', {}], ['Harborview Hotel', 'listing', { name: 'Harborview Hotel & Suites' }],
  // Not them at all. It only looks that way.
  ['Cedar Hill Plumbing', 'site', { name: 'Cedar Hill Books', phone: '(212) 555-0171', city: 'Easton Ridge' }], ['Amber Electric', 'help', { name: 'Amber Electric Guitars', phone: '(212) 555-0182', city: 'Ashford' }],
];
const ABSENT: [string, OtherKey][] = [['Umber Pottery', 'booking'], ['Kettle Corner', 'site'], ['Wren House Inn', 'help'], ['Ember Coffee', 'listing'], ['Zephyr Sailing', 'site'], ['Indigo Dance', 'help']];
const SILENT: [string, OtherKey][] = [['Granite Auto Repair', 'booking'], ['Silverleaf Spa', 'booking'], ['Pinnacle Fitness', 'booking'], ['Rosewood Interiors', 'listing']];

/** What the booking app sends for anybody it can't find: its own account. */
export const HOUSE: Rec = { system: 'booking', id: 'bk-0001', shared: null, name: 'Booking App Test Account', phone: '(212) 555-0100', city: 'Fairview' };

export function rawData(): State {
  const customers: Customer[] = NAMES.map((name, n) => ({ id: `C-${1001 + n}`, shared: name === 'Lantern Books' ? 'TEMP-0419' : `B-${20400 + n * 13}`, was: [], name, phone: `(212) 555-01${String(n + 10).padStart(2, '0')}`, city: CITIES[n % CITIES.length] }));
  const records: Rec[] = OTHERS.flatMap(({ key }) => customers.flatMap((c, n) => {
    if (ABSENT.some(([a, k]) => a === c.name && k === key)) return [];
    const lost = LOST.find(([a, k]) => a === c.name && k === key);
    return [{ system: key, id: ID[key](n), shared: lost ? null : c.shared, name: c.name, phone: c.phone, city: c.city, ...lost?.[2] }];
  }));
  // Two different bakeries, same name, and neither site says which is which.
  records.push({ system: 'site', id: 'site-9001', shared: null, name: 'Maple Street Bakery', phone: '(212) 555-0188', city: 'Lakemont' }, HOUSE);
  const old = (name: string, k: OtherKey, really: string): Link => ({ customerId: idOf(name), system: k, recordId: recordFor(really, k), how: 'name', by: 'Old script', at: STARTED });
  const links = [old('The Oak Room', 'booking', 'Oak Room Supply'), old('Copper Pot Diner', 'help', 'Copper Pot Wholesale')];
  let s: State = {
    customers, records, links, rejected: [], unanswered: SILENT.map(([a, k]) => `${idOf(a)}|${k}`), events: [],
    bookings: customers.map((c, n) => { const bookedAt = Array.from({ length: 1 + (n % 4) }, (_, i) => `2026-10-${String(10 + i * 3 + (n % 5)).padStart(2, '0')}T14:00:00.000Z`); return { customerId: c.id, bookedAt, report: { count: bookedAt.length, asOf: STARTED } }; }),
  };
  for (const l of links) s = note(s, { at: l.at, who: l.by, what: 'Linked by name', kind: 'linked', customerId: l.customerId, system: l.system, recordId: l.recordId });
  return s;
}
/** What a visitor sees first: matching has run once. */
export const startingState = (now: string) => runMatching(rawData(), now);
