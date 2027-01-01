import { describe, expect, it } from 'vitest';
import { approve, confirm, findings, linkOf, liveLinks, reject, runMatching, standing, undo } from '../src/lib/matching';
import { similarity } from '../src/lib/names';
import { demoLookup, rawData, startingState } from '../src/lib/seed';
import type { Account, Customer, Lookup, State } from '../src/lib/types';

const T = '2027-01-01T12:00:00.000Z', LATER = '2027-01-02T12:00:00.000Z';
const cust = (id: string, name: string, accountId: string | null = null, more: Partial<Customer> = {}): Customer => ({ id, name, accountId, phone: `p-${id}`, city: 'Fairview', ...more });
const acct = (id: string, name: string, more: Partial<Account> = {}): Account => ({ id, name, phone: `p-${id}`, city: 'Fairview', ...more });
const state = (customers: Customer[], accounts: Account[]): State => ({ customers, accounts, links: [], rejected: [], waiting: {}, events: [] });
const answers = (s: State) => (id: string): Lookup => ({ ok: true, account: s.accounts.find((a) => a.id === id) ?? null });
const run = (s: State) => runMatching(s, answers(s), T);

describe('1. an exact ID links by itself', () => {
  it('links, whatever the names say', () => {
    const s = run(state([cust('C1', 'Blue Door', 'A1')], [acct('A1', 'BD Holdings LLC')]));
    expect(linkOf(s, 'C1')).toMatchObject({ accountId: 'A1', method: 'exact-id', approvedBy: null });
  });
  it('links neither when two customers list the same ID', () => {
    const s = run(state([cust('C1', 'River Yoga', 'A1'), cust('C2', 'River Yoga Studio', 'A1')], [acct('A1', 'River Yoga')]));
    expect(liveLinks(s)).toHaveLength(0);
    expect(standing(s, s.customers[0]).kind).toBe('review');
  });
});

describe('2. a name is only ever a suggestion', () => {
  it('never links The Oak Room to Oak Room Supply', () => {
    const s = run(state([cust('C1', 'The Oak Room')], [acct('A1', 'Oak Room Supply')]));
    expect(liveLinks(s)).toHaveLength(0);
    expect(standing(s, s.customers[0])).toMatchObject({ kind: 'review', suggestions: [{ account: { id: 'A1' }, sameName: false }] });
  });
  it('does not link even when name, phone and city are all identical', () => {
    const s = run(state([cust('C1', 'Maple Bakery', null, { phone: '1' })], [acct('A1', 'Maple Bakery', { phone: '1' })]));
    expect(liveLinks(s)).toHaveLength(0);
  });
  it('does not fall back to the name when the ID does not exist', () => {
    const s = run(state([cust('C1', 'Maple Bakery', 'A9')], [acct('A1', 'Maple Bakery')]));
    expect(liveLinks(s)).toHaveLength(0);
    expect(standing(s, s.customers[0]).kind).toBe('review');
  });
  it('stops suggesting a pair a person rejected', () => {
    const s = reject(run(state([cust('C1', 'The Oak Room')], [acct('A1', 'Oak Room Supply')])), 'C1', 'A1', 'Sam', T);
    expect(standing(s, s.customers[0]).kind).toBe('none');
  });
});

describe('3. one account, one customer', () => {
  const two = state([cust('C1', 'Maple Bakery'), cust('C2', 'Maple Bakery')], [acct('A1', 'Maple Bakery')]);
  it('refuses the second, even from a person', () => {
    const s = approve(two, 'C1', 'A1', 'Sam', T);
    expect(() => approve(s, 'C2', 'A1', 'Sam', T)).toThrow(/already linked to Maple Bakery \(C1\)/);
    expect(standing(s, s.customers[1]).kind).toBe('none');
  });
  it('does not take an account from whoever holds it, even for an exact ID', () => {
    const s0 = state([cust('C1', 'Harbor Cafe'), cust('C2', 'Harbor Electric', 'A1')], [acct('A1', 'Harbor Electric')]);
    const s = run(approve(s0, 'C1', 'A1', 'Sam', T));
    expect(linkOf(s, 'C2')).toBeUndefined();
    expect(linkOf(s, 'C1')?.accountId).toBe('A1');
  });
  it('refuses a second account for one customer', () => {
    const s = state([cust('C1', 'Maple')], [acct('A1', 'Maple'), acct('A2', 'Maple')]);
    expect(() => approve(approve(s, 'C1', 'A1', 'Sam', T), 'C1', 'A2', 'Sam', T)).toThrow(/already linked/);
  });
});

describe('4. a failed lookup is not "no match"', () => {
  const s0 = state([cust('C1', 'Blue Door', 'A1')], [acct('A1', 'Blue Door')]);
  const down = (): Lookup => ({ ok: false });
  it('waits, suggests nothing, and cannot be approved around', () => {
    const s = runMatching(runMatching(s0, down, T), down, T);
    expect(standing(s, s.customers[0])).toEqual({ kind: 'waiting', tries: 2 });
    expect(() => approve(s, 'C1', 'A1', 'Sam', T)).toThrow(/has not finished/);
  });
  it('links once the lookup answers', () => {
    const s = run(runMatching(s0, down, T));
    expect(linkOf(s, 'C1')?.method).toBe('exact-id');
    expect(s.waiting).toEqual({});
  });
});

describe('5. every link can be explained and undone', () => {
  const s0 = state([cust('C1', 'Maple')], [acct('A1', 'Maple')]);
  it('records how, who and when', () => {
    const s = approve(s0, 'C1', 'A1', ' Sam ', T);
    expect(s.links[0]).toMatchObject({ method: 'person', approvedBy: 'Sam', approvedAt: T });
    expect(s.events.at(-1)).toMatchObject({ who: 'Sam', at: T, what: 'Approved a match' });
  });
  it('needs a name', () => expect(() => approve(s0, 'C1', 'A1', '  ', T)).toThrow(/A person/));
  it('keeps an undone link in the record and frees the account', () => {
    const s = undo(approve(s0, 'C1', 'A1', 'Sam', T), 1, 'Ana', LATER);
    expect(s.links[0]).toMatchObject({ approvedBy: 'Sam', undoneBy: 'Ana', undoneAt: LATER });
    expect(linkOf(approve(s, 'C1', 'A1', 'Ana', LATER), 'C1')?.id).toBe(2);
  });
  it('does not remake a link a person undid', () => {
    const s1 = run(state([cust('C1', 'Maple', 'A1')], [acct('A1', 'Maple')]));
    const s = run(undo(s1, 1, 'Sam', T));
    expect(linkOf(s, 'C1')).toBeUndefined();
    expect(standing(s, s.customers[0]).kind).toBe('review');
  });
  it('never changes the state it was given', () => {
    const before = JSON.stringify(s0);
    approve(s0, 'C1', 'A1', 'Sam', T);
    expect(JSON.stringify(s0)).toBe(before);
  });
});

describe('the demo data', () => {
  const s = startingState(T);
  const named = (n: string) => s.customers.find((c) => c.name === n)!;
  it('is 200 and 200, with no ID used twice', () => {
    expect(s.customers).toHaveLength(200);
    expect(s.accounts).toHaveLength(200);
    expect(new Set(s.customers.map((c) => c.id)).size).toBe(200);
    expect(new Set(s.accounts.map((a) => a.id)).size).toBe(200);
  });
  it('has something of every kind', () => {
    const kinds = new Set(s.customers.map((c) => standing(s, c).kind));
    expect([...kinds].sort()).toEqual(['linked', 'none', 'review', 'waiting']);
  });
  it('the audit finds every wrong link the old script left', () => {
    const wrong = findings(s).filter((f) => f.level === 'wrong').map((f) => f.link.customerId);
    expect(wrong.sort()).toEqual([named('The Oak Room').id, named('Harbor Lights Cafe').id].sort());
    expect(findings(s)).toHaveLength(6);
  });
  it('will not confirm a link whose IDs disagree, and will confirm a good one', () => {
    const at = (n: string) => linkOf(s, named(n).id)!.id;
    expect(() => confirm(s, at('The Oak Room'), 'Sam', T)).toThrow(/IDs disagree/);
    expect(findings(confirm(s, at('Old Mill Coffee'), 'Sam', T))).toHaveLength(5);
  });
  it('undoing one wrong link puts both businesses right', () => {
    const fixed = runMatching(undo(s, linkOf(s, named('The Oak Room').id)!.id, 'Sam', T), demoLookup(s.accounts), T);
    for (const n of ['The Oak Room', 'Oak Room Supply']) expect(linkOf(fixed, named(n).id)).toMatchObject({ method: 'exact-id', accountId: named(n).accountId });
  });
  it('comes through the lookups that fail, in time', () => {
    let x = s;
    expect(Object.keys(x.waiting)).toHaveLength(6);
    for (let i = 0; i < 2; i++) x = runMatching(x, demoLookup(x.accounts), T);
    expect(x.waiting).toEqual({});
  });
  it('made no new link by name', () => {
    expect(s.links.filter((l) => l.method === 'old-name-match')).toHaveLength(rawData().links.length);
    for (const l of liveLinks(s).filter((x) => x.method === 'exact-id')) expect(s.customers.find((c) => c.id === l.customerId)!.accountId).toBe(l.accountId);
  });
});

it('compares names without the words that say nothing', () => {
  expect(similarity('The Oak Room', 'Oak Room LLC')).toBe(1);
  expect(similarity('The Oak Room', 'Oak Room Supply')).toBe(0.8);
  expect(similarity('The Co', 'The Inc')).toBeLessThan(1);
});
