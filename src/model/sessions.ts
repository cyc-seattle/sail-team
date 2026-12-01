/** What families sign up for, such as Week 8 or Fall, with its dates: one Clubspot session, in one camp. */
export interface CatalogSession {
  id: string;
  name: string;
  starts_on: string;
  ends_on: string;
  /** Its camp in Clubspot. None for a session planned before its camp is made there. */
  clubspot_camp_id: string | null;
  clubspot_session_id: string | null;
  archived_at: string | null;
}

/** A camp in Clubspot, such as 2027 Summer Sailing Camps: what families sign up on at once. Synced from Clubspot. */
export interface ClubspotCamp {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  archived: boolean;
  /** Clubspot's registration setting. Empty on a camp from before Clubspot had it. */
  registration_status: "open" | "closed" | "scheduled" | null;
  registration_closed: boolean;
}

export type CampStatus = "Open" | "Closed" | "Scheduled" | "Archived";

/** Whether a camp takes registrations now, will later, or no longer does. */
export function campStatus(camp: ClubspotCamp): CampStatus {
  if (camp.archived) return "Archived";
  if (camp.registration_status === "scheduled") return "Scheduled";
  return camp.registration_closed || camp.registration_status === "closed" ? "Closed" : "Open";
}

/** Where Clubspot lists a camp's entries, for staff. */
export const clubspotEntriesUrl = (campId: string) =>
  `https://theclubspot.com/dashboard/camp/${campId}/entry-list/entries`;

/** A camp's registration form in Clubspot, as families see it. */
export const clubspotFormUrl = (campId: string) => `https://theclubspot.com/register/camp/${campId}/class`;

/** A session in Clubspot, in one camp. */
export interface ClubspotSession {
  id: string;
  camp_id: string;
  name: string | null;
  start_date: string | null;
  end_date: string | null;
}

/** An age or skill group in a Clubspot camp, such as Guppies: what an offering is sold as. */
export interface ClubspotClass {
  id: string;
  camp_id: string;
  name: string;
}

/** The catalog's sessions, and Clubspot's camps, sessions and classes to link them to, as far as the person can read. */
/** A catalog term: a part of a year, such as 2026 Spring, or the whole year, which has no name. */
export interface CatalogTerm {
  id: string;
  year: number;
  name: string | null;
  starts_on: string;
  ends_on: string;
}

export interface SessionsData {
  sessions: CatalogSession[];
  /** Every term, which the offerings are in. */
  terms?: CatalogTerm[];
  camps: ClubspotCamp[];
  clubspotSessions: ClubspotSession[];
  classes: ClubspotClass[];
}

/** How many have signed up, and how many are waiting for a place. */
export interface Registrations {
  confirmed: number;
  waitlist: number;
}

export const noRegistrations: Registrations = { confirmed: 0, waitlist: 0 };

/** Two counts together, such as a camp's from its classes'. */
export const addRegistrations = (a: Registrations, b: Registrations): Registrations => ({
  confirmed: a.confirmed + b.confirmed,
  waitlist: a.waitlist + b.waitlist,
});

/** The parts of a registration bar, each a share of its width: confirmed within capacity, confirmed over it, and waitlisted. */
export function registrationBar(
  { confirmed, waitlist }: Registrations,
  capacity: number | null,
): { within: number; over: number; waiting: number } {
  if (capacity === null) return { within: 0, over: 0, waiting: 0 };
  const total = Math.max(capacity, confirmed + waitlist, 1);
  const within = Math.min(confirmed, capacity);
  return { within: within / total, over: (confirmed - within) / total, waiting: waitlist / total };
}

/** Whether a count needs someone to act: more confirmed than there are places, or a waitlist with places left. */
export function registrationState(
  { confirmed, waitlist }: Registrations,
  capacity: number | null,
): "over" | "waiting" | "ok" {
  if (capacity === null) return "ok";
  if (confirmed > capacity) return "over";
  return waitlist > 0 && confirmed < capacity ? "waiting" : "ok";
}

/** A group's registrations added up, and its places, or none when any doesn't say. */
export function registrationTotal(items: { registrations: Registrations; capacity: number | null }[]): {
  registrations: Registrations;
  capacity: number | null;
} {
  return {
    registrations: items.map((i) => i.registrations).reduce(addRegistrations, noRegistrations),
    capacity: items.some((i) => i.capacity === null) ? null : items.reduce((sum, i) => sum + i.capacity!, 0),
  };
}

const byName = new Intl.Collator("en-US", { numeric: true, sensitivity: "base" });

/** Camps newest first, by the day they start, then by name. */
export const sortCamps = (camps: ClubspotCamp[]) =>
  [...camps].sort((a, b) => (b.start_date ?? "").localeCompare(a.start_date ?? "") || byName.compare(a.name, b.name));
