import { describe, expect, it } from 'vitest';
import { BREAKS } from '@/lib/breaks';
import { addBooking, answer, bookingFact, cell, changeSharedId, confirm, counts, grid, linkOf, recordOf, reject, runMatching, sync, tryAgain, undo } from '@/lib/identity';
import { HOUSE, idOf, rawData, recordFor, startingState } from '@/lib/seed';
import { OTHERS, type OtherKey, type State } from '@/lib/types';

const NOW = '2026-12-01T10:00:00.000Z', ME = 'Alex';
const s = startingState(NOW);
const at = (name: string, k: OtherKey, st: State = s) => cell(st, st.customers.find((c) => c.name === name)!, k);

describe('linking', () => {
  it('links on the same shared ID, across every system', () => { for (const { key } of OTHERS) expect(at('Juniper Yoga', key).kind).toBe('sure'); });
  it('never links by name, even when the names are identical', () => {
    expect(at('Willow Creek Kennels', 'booking').kind).toBe('ask');
    expect(rawData().links.every((l) => l.how === 'name')).toBe(true);
    expect(s.links.filter((l) => l.how === 'name')).toHaveLength(2); // the old script's, still there to be found
  });
  it('gives one record to one customer', () => { const all = s.links.map((l) => `${l.system}|${l.recordId}`); expect(new Set(all).size).toBe(all.length); });
  it('links nothing when two records carry the same ID', () => {
    const raw = rawData(), r = raw.records.find((x) => x.id === recordFor('Juniper Yoga', 'site'))!;
    const two = runMatching({ ...raw, records: [...raw.records, { ...r, id: 'site-copy' }] }, NOW);
    expect(linkOf(two, idOf('Juniper Yoga'), 'site')).toBeUndefined();
  });
  it('changes nothing the second time', () => expect(runMatching(s, NOW)).toEqual(s));
  it('keeps no answer apart from no match', () => {
    expect(at('Silverleaf Spa', 'booking').kind).toBe('waiting');
    expect(at('Umber Pottery', 'booking').kind).toBe('none');
    expect(at('Silverleaf Spa', 'booking', tryAgain(s, NOW)).kind).toBe('sure');
  });
  it('accounts for every customer in every system', () => expect(Object.values(counts(s)).reduce((a, b) => a + b)).toBe(grid(s).length * 4));
});

describe('suggestions', () => {
  it('shows a person what is the same and what is not', () => {
    const c = at('Cedar Hill Plumbing', 'site');
    expect(c.kind === 'ask' && c.suggestions[0]).toMatchObject({ same: [], different: ['name', 'phone', 'city'] });
  });
  it('shows both when two businesses have the same name', () => { const c = at('Maple Street Bakery', 'site'); expect(c.kind === 'ask' && c.suggestions).toHaveLength(2); });
  it('never suggests a record that carries somebody else’s ID', () => { for (const r of grid(s)) for (const x of r.cells) if (x.at.kind === 'ask') for (const g of x.at.suggestions) expect(g.record.shared).toBeNull(); });
  it('does not ask again after a no', () => expect(at('Cedar Hill Plumbing', 'site', reject(s, idOf('Cedar Hill Plumbing'), 'site', recordFor('Cedar Hill Plumbing', 'site'), ME, NOW)).kind).toBe('none'));
});

describe('people', () => {
  it('can confirm, and it says who', () => { const c = at('Cobalt Cycles', 'help', confirm(s, idOf('Cobalt Cycles'), 'help', recordFor('Cobalt Cycles', 'help'), ME, NOW)); expect(c).toMatchObject({ kind: 'sure', why: 'Alex confirmed it' }); });
  it('cannot give away somebody’s record', () => expect(() => confirm(s, idOf('Cobalt Cycles'), 'help', recordFor('Juniper Yoga', 'help'), ME, NOW)).toThrow('already belongs to Juniper Yoga'));
  it('sees why an old link looks wrong, and undoing it puts both right', () => {
    const c = at('The Oak Room', 'booking');
    expect(c.kind === 'wrong' && c.reasons[0]).toContain('Oak Room Supply');
    const fixed = undo(s, idOf('The Oak Room'), 'booking', ME, NOW);
    for (const n of ['The Oak Room', 'Oak Room Supply']) expect(linkOf(fixed, idOf(n), 'booking')!.recordId).toBe(recordFor(n, 'booking'));
  });
});

describe('when an ID changes', () => {
  const after = changeSharedId(s, idOf('Lantern Books'), 'B-20417', NOW);
  it('keeps every link', () => { for (const { key } of OTHERS) expect(at('Lantern Books', key, after).kind).toBe('sure'); });
  it('still recognizes a record that carries the old one', () => {
    const cut = { ...after, links: after.links.filter((l) => l.customerId !== idOf('Lantern Books')) };
    expect(at('Lantern Books', 'help', runMatching(cut, NOW)).kind).toBe('sure');
  });
  it('refuses an ID somebody else has or had', () => expect(() => changeSharedId(after, idOf('Juniper Yoga'), 'TEMP-0419', NOW)).toThrow('Another customer'));
});

describe('wrong answers', () => {
  it('refuses a record that can’t be proved, and keeps what was there', () => {
    const a = answer(s, idOf('Thistle Florist'), 'booking', HOUSE, NOW);
    expect(a.took).toBe(false);
    expect(a.state.links).toEqual(s.links);
    expect(a.state.events.at(-1)).toMatchObject({ kind: 'caught', recordId: HOUSE.id });
  });
  it('refuses one that belongs to somebody else', () => expect(answer(s, idOf('Silverleaf Spa'), 'booking', recordOf(s, 'booking', recordFor('Juniper Yoga', 'booking'))!, NOW).why).toBe('It carries a different ID'));
  it('takes one it can prove', () => expect(answer(s, idOf('Silverleaf Spa'), 'booking', recordOf(s, 'booking', recordFor('Silverleaf Spa', 'booking'))!, NOW).took).toBe(true));
  it('never replaces what a person chose', () => {
    const c = idOf('Juniper Yoga'), mine = { ...s, links: s.links.map((l) => (l.customerId === c && l.system === 'site' ? { ...l, how: 'person' as const, recordId: 'site-9001' } : l)) };
    expect(answer(mine, c, 'site', recordOf(s, 'site', recordFor('Juniper Yoga', 'site'))!, NOW).why).toContain('A person already chose');
  });
});

describe('old syncs', () => {
  const id = idOf('The Oak Room'), wrong = { customerId: id, system: 'booking' as const, recordId: recordFor('Oak Room Supply', 'booking') };
  const fixed = undo(s, id, 'booking', ME, NOW);
  it('cannot bring back a link a person took apart, however new they claim to be', () => {
    for (const asOf of ['2026-11-01T02:00:00.000Z', '2027-06-01T00:00:00.000Z']) {
      const r = sync(fixed, { asOf, links: [wrong] }, NOW);
      expect(r.refused).toEqual(['A person already took this link apart']);
      expect(r.state.links).toEqual(fixed.links);
    }
  });
  it('cannot replace a newer link', () => expect(sync(s, { asOf: '2026-10-01T00:00:00.000Z', links: [{ customerId: idOf('Juniper Yoga'), system: 'site', recordId: 'site-9001' }] }, NOW).refused).toEqual(['It is older than the link we have']));
  it('still has to prove a new one', () => expect(sync(s, { asOf: '2027-01-01T00:00:00.000Z', links: [{ customerId: idOf('Umber Pottery'), system: 'booking', recordId: HOUSE.id }] }, NOW).refused).toEqual(['It carries no shared ID']));
});

describe('two sources for one fact', () => {
  const id = idOf('Saltmarsh Kayaks');
  it('calls a late report behind, not wrong', () => { expect(bookingFact(s, id)!.say).toBe('Both agree'); expect(bookingFact(addBooking(s, id, NOW), id)!.say).toBe('Report is behind'); });
  it('still says so when they really disagree', () => expect(bookingFact({ ...s, bookings: s.bookings.map((b) => ({ ...b, report: { ...b.report, count: 99 } })) }, id)!.say).toBe('They disagree'));
});

describe('breaking it', () => {
  it.each(BREAKS.map((b) => [b.title, b] as const))('%s: caught, and nobody ends up with a wrong record', (_, b) => {
    const before = counts(s), r = b.run(s, NOW), again = b.run(r.state, NOW), after = counts(again.state);
    expect(after.wrong).toBeLessThanOrEqual(before.wrong);
    expect(after.sure).toBeGreaterThanOrEqual(before.sure);
    expect(again.state.links.some((l) => l.recordId === HOUSE.id)).toBe(false);
    expect(again.state.events.length).toBeGreaterThan(r.state.events.length);
  });
});
