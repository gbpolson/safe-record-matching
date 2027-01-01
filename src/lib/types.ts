/** A record in System A, where customers are kept. */
export type Customer = {
  id: string;
  name: string;
  phone: string;
  city: string;
  /** The System B account this customer says it is. Often missing. */
  accountId: string | null;
};

/** A record in System B, where the same businesses are kept again. */
export type Account = { id: string; name: string; phone: string; city: string };

export type Method =
  | 'exact-id' // the customer's account ID matched
  | 'person' // somebody looked at both records and approved it
  | 'old-name-match'; // made by the old script, before these rules

export type Link = {
  id: number;
  customerId: string;
  accountId: string;
  method: Method;
  madeAt: string;
  /** Null for links no person has looked at. */
  approvedBy: string | null;
  approvedAt: string | null;
  undoneBy: string | null;
  undoneAt: string | null;
};

export type Event = { id: number; at: string; who: string; what: string; customerId: string; accountId: string | null };

export type State = {
  customers: Customer[];
  accounts: Account[];
  links: Link[];
  /** Pairs a person has said no to, as "customer|account". */
  rejected: string[];
  /** Customers whose lookup failed, and how many times it has. */
  waiting: Record<string, number>;
  events: Event[];
};

/** "Not found" and "could not ask" are different answers, so they are different
 *  types. Code that forgets the second one does not compile. */
export type Lookup = { ok: true; account: Account | null } | { ok: false };

export class RuleError extends Error {}
