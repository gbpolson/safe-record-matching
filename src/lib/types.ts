/** Each system has its own ID for everybody. The shared ID is the thread that
 *  runs through them: most records carry it, and some don't. */
export type SystemKey = 'sales' | 'booking' | 'site' | 'listing' | 'help';
export type OtherKey = Exclude<SystemKey, 'sales'>;

export const SYSTEMS: { key: SystemKey; name: string; idName: string }[] = [
  { key: 'sales', name: 'Sales records', idName: 'Client number' },
  { key: 'booking', name: 'Booking app', idName: 'Account ID' },
  { key: 'site', name: 'Website builder', idName: 'Site ID' },
  { key: 'listing', name: 'Business listing', idName: 'Place ID' },
  { key: 'help', name: 'Help desk', idName: 'Requester number' },
];
export const OTHERS = SYSTEMS.filter((s) => s.key !== 'sales') as { key: OtherKey; name: string; idName: string }[];
export const systemName = (k: SystemKey) => SYSTEMS.find((s) => s.key === k)!.name;

/** One system's record of somebody. */
export type Rec = { system: OtherKey; id: string; shared: string | null; name: string; phone: string; city: string };

/** Sales records are where a customer starts, so they are the customer. */
export type Customer = { id: string; shared: string; /** Shared IDs they used to have. */ was: string[]; name: string; phone: string; city: string };

/** exact: the shared IDs are the same. person: somebody confirmed it.
 *  name: the old script guessed. Nothing makes these any more. */
export type How = 'exact' | 'person' | 'name';
export type Link = { customerId: string; system: OtherKey; recordId: string; how: How; by: string; at: string };

export type Event = { id: number; at: string; who: string; what: string; kind: 'linked' | 'undone' | 'caught' | 'changed'; customerId: string; system: SystemKey; recordId: string };

/** The same fact in two places, one of which is copied overnight. */
export type Bookings = { customerId: string; bookedAt: string[]; report: { count: number; asOf: string } };

export type State = {
  customers: Customer[];
  records: Rec[];
  links: Link[];
  /** customer|system|record, for pairs a person said no to. */
  rejected: string[];
  /** customer|system, where the system did not answer. */
  unanswered: string[];
  bookings: Bookings[];
  events: Event[];
};

/** Said to the person, in words. */
export class RuleError extends Error {}
