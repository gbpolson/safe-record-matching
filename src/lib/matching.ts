/**
 * The rules. No screen, storage or clock in here, so every rule can be tested
 * on its own. Each function returns a new state and never changes the old one.
 *
 *  1. An exact ID match links by itself.
 *  2. A name match is only ever a suggestion, even an identical one.
 *  3. An account already linked to one customer cannot be given to another.
 *  4. A failed lookup is tried again later. It never means "no match".
 *  5. Every link says how it was made, who approved it and when, and can be undone.
 */

import { similarity } from './names';
import { RuleError, type Account, type Customer, type Event, type Link, type Lookup, type State } from './types';

export const SYSTEM = 'Matching';
const SUGGEST_AT = 0.5;
const SHOW_AT_MOST = 3;

const pair = (customerId: string, accountId: string) => `${customerId}|${accountId}`;
const live = (l: Link) => l.undoneAt === null;
const nextId = (rows: { id: number }[]) => rows.reduce((n, r) => Math.max(n, r.id), 0) + 1;

export const liveLinks = (s: State) => s.links.filter(live);
export const linkOf = (s: State, customerId: string) => s.links.find((l) => live(l) && l.customerId === customerId);
const holderOf = (s: State, accountId: string) => s.links.find((l) => live(l) && l.accountId === accountId);
const wasUndone = (s: State, customerId: string, accountId: string) =>
  s.links.some((l) => !live(l) && l.customerId === customerId && l.accountId === accountId);

function customerById(s: State, id: string): Customer {
  const c = s.customers.find((x) => x.id === id);
  if (!c) throw new RuleError(`There is no customer ${id}.`);
  return c;
}
function accountById(s: State, id: string): Account {
  const a = s.accounts.find((x) => x.id === id);
  if (!a) throw new RuleError(`There is no account ${id}.`);
  return a;
}
function person(who: string): string {
  if (!who.trim()) throw new RuleError('A person has to put their name to this.');
  return who.trim();
}

function log(s: State, e: Omit<Event, 'id'>): State {
  return { ...s, events: [...s.events, { ...e, id: nextId(s.events) }] };
}

/** The only place a link is made, so rule 3 cannot be walked around. */
function addLink(s: State, customer: Customer, account: Account, method: 'exact-id' | 'person', who: string, at: string): State {
  if (linkOf(s, customer.id)) throw new RuleError(`${customer.name} is already linked. Undo that first.`);
  const holder = holderOf(s, account.id);
  if (holder) throw new RuleError(`${account.id} is already linked to ${customerById(s, holder.customerId).name} (${holder.customerId}).`);
  const byPerson = method === 'person';
  const link: Link = {
    id: nextId(s.links), customerId: customer.id, accountId: account.id, method, madeAt: at,
    approvedBy: byPerson ? who : null, approvedAt: byPerson ? at : null, undoneBy: null, undoneAt: null,
  };
  return log({ ...s, links: [...s.links, link] }, {
    at, who, customerId: customer.id, accountId: account.id, what: byPerson ? 'Approved a match' : 'Linked by exact ID',
  });
}

/** Several customers listing one ID means at least one is wrong. Linking
 *  whichever came first would be a guess. */
const sharesId = (s: State, c: Customer) => s.customers.some((x) => x.id !== c.id && x.accountId === c.accountId);

/** Goes through everyone not linked yet, and links only on an exact ID. */
export function runMatching(s: State, lookup: (accountId: string, failedBefore: number) => Lookup, at: string): State {
  let next = s;
  for (const c of s.customers) {
    if (!c.accountId || linkOf(next, c.id)) continue;
    const failedBefore = next.waiting[c.id] ?? 0;
    const got = lookup(c.accountId, failedBefore);
    if (!got.ok) {
      next = log({ ...next, waiting: { ...next.waiting, [c.id]: failedBefore + 1 } }, {
        at, who: SYSTEM, customerId: c.id, accountId: c.accountId, what: 'Lookup failed, will try again',
      });
      continue;
    }
    if (failedBefore) {
      const { [c.id]: _, ...rest } = next.waiting;
      next = { ...next, waiting: rest };
    }
    // A person undid this one. Making it again would overrule them.
    if (!got.account || got.account.id !== c.accountId || sharesId(next, c) || holderOf(next, c.accountId) || wasUndone(next, c.id, c.accountId)) continue;
    next = addLink(next, c, got.account, 'exact-id', SYSTEM, at);
  }
  return next;
}

export type Suggestion = { account: Account; score: number; sameName: boolean; samePhone: boolean; sameCity: boolean };

export function suggestions(s: State, c: Customer): Suggestion[] {
  const taken = new Set(liveLinks(s).map((l) => l.accountId));
  const claimed = new Set(s.customers.filter((x) => x.id !== c.id && x.accountId).map((x) => x.accountId));
  return s.accounts
    .filter((a) => !taken.has(a.id) && !s.rejected.includes(pair(c.id, a.id)) && (!claimed.has(a.id) || a.id === c.accountId))
    .map((a) => ({
      account: a, score: similarity(c.name, a.name), sameName: a.name.toLowerCase() === c.name.toLowerCase(),
      samePhone: a.phone === c.phone, sameCity: a.city === c.city,
    }))
    .filter((x) => x.score >= SUGGEST_AT || x.samePhone || x.account.id === c.accountId)
    .sort((a, b) => Number(b.samePhone) - Number(a.samePhone) || Number(b.sameCity) - Number(a.sameCity) || b.score - a.score || a.account.id.localeCompare(b.account.id))
    .slice(0, SHOW_AT_MOST);
}

export type Standing =
  | { kind: 'linked'; link: Link }
  | { kind: 'waiting'; tries: number }
  | { kind: 'review'; why: string; suggestions: Suggestion[] }
  | { kind: 'none'; why: string };

/** Where one customer stands, and why, in words a person can act on. */
export function standing(s: State, c: Customer): Standing {
  const link = linkOf(s, c.id);
  if (link) return { kind: 'linked', link };
  // Before any suggestion: until the lookup answers, nothing is known.
  if (s.waiting[c.id]) return { kind: 'waiting', tries: s.waiting[c.id] };

  const found = suggestions(s, c);
  const to = (why: string): Standing => (found.length ? { kind: 'review', why, suggestions: found } : { kind: 'none', why });
  if (!c.accountId) return to('No account ID on file, so this can only be matched by looking.');
  if (sharesId(s, c)) return to(`Another customer also lists ${c.accountId}. Only one can be right.`);
  const holder = holderOf(s, c.accountId);
  if (holder) return { kind: 'none', why: `Its account, ${c.accountId}, is linked to ${customerById(s, holder.customerId).name}. See Audit.` };
  if (wasUndone(s, c.id, c.accountId)) return to('The link to its listed ID was undone by a person, so it will not be made again by itself.');
  if (!s.accounts.some((a) => a.id === c.accountId)) return to(`It lists ${c.accountId}, which does not exist in System B.`);
  return to('Not checked yet.');
}

export function approve(s: State, customerId: string, accountId: string, who: string, at: string): State {
  const name = person(who), c = customerById(s, customerId), a = accountById(s, accountId);
  if (s.waiting[c.id]) throw new RuleError(`The lookup for ${c.name} has not finished. Try it again first.`);
  return addLink(s, c, a, 'person', name, at);
}

export function reject(s: State, customerId: string, accountId: string, who: string, at: string): State {
  const name = person(who), key = pair(customerById(s, customerId).id, accountById(s, accountId).id);
  if (s.rejected.includes(key)) return s;
  return log({ ...s, rejected: [...s.rejected, key] }, { at, who: name, customerId, accountId, what: 'Rejected a suggestion' });
}

function liveLink(s: State, linkId: number): Link {
  const l = s.links.find((x) => x.id === linkId);
  if (!l || !live(l)) throw new RuleError('That link is not there any more.');
  return l;
}

/** The link is kept and marked, so the history still shows it existed. */
export function undo(s: State, linkId: number, who: string, at: string): State {
  const name = person(who), l = liveLink(s, linkId);
  const links = s.links.map((x) => (x.id === linkId ? { ...x, undoneBy: name, undoneAt: at } : x));
  return log({ ...s, links }, { at, who: name, customerId: l.customerId, accountId: l.accountId, what: 'Undid a link' });
}

/** A person has looked at an old link and it is right. */
export function confirm(s: State, linkId: number, who: string, at: string): State {
  const name = person(who), l = liveLink(s, linkId);
  if (findings(s).some((f) => f.link.id === linkId && f.level === 'wrong')) throw new RuleError('The IDs disagree, so this cannot be confirmed. Undo it, or fix the ID at its source.');
  const links = s.links.map((x) => (x.id === linkId ? { ...x, approvedBy: name, approvedAt: at } : x));
  return log({ ...s, links }, { at, who: name, customerId: l.customerId, accountId: l.accountId, what: 'Confirmed an old link' });
}

export type Finding = { link: Link; level: 'wrong' | 'check'; reasons: string[] };

/** Looks for links that should not be there, whoever or whatever made them. */
export function findings(s: State): Finding[] {
  const out: Finding[] = [];
  for (const link of liveLinks(s)) {
    const c = customerById(s, link.customerId), a = accountById(s, link.accountId);
    const wrong: string[] = [], check: string[] = [];
    if (link.method !== 'person' && c.accountId && c.accountId !== a.id) wrong.push(`${c.name} lists ${c.accountId}, not ${a.id}.`);
    for (const o of s.customers) if (o.id !== c.id && o.accountId === a.id) wrong.push(`${o.name} (${o.id}) is the one that lists ${a.id}.`);
    if (liveLinks(s).some((l) => l.id !== link.id && l.accountId === a.id)) wrong.push(`${a.id} is linked to more than one customer.`);
    if (!link.approvedBy && link.method === 'old-name-match') {
      check.push('Linked by name alone, and no person has checked it.');
      if (c.phone !== a.phone) check.push('The phone numbers are different.');
      if (c.city !== a.city) check.push('The cities are different.');
    }
    if (wrong.length) out.push({ link, level: 'wrong', reasons: [...wrong, ...check] });
    else if (check.length) out.push({ link, level: 'check', reasons: check });
  }
  return out.sort((x, y) => (x.level === y.level ? y.reasons.length - x.reasons.length : x.level === 'wrong' ? -1 : 1));
}
