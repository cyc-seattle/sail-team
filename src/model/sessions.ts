import { formatDays } from "./dates.ts";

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
  /** Clubspot's registration state, such as `scheduled`. */
  registration_status: string | null;
  registration_closed: boolean;
}

export type CampStatus = "Open" | "Closed" | "Scheduled" | "Archived";

/** Whether a camp takes registrations now, will later, or no longer does. */
export function campStatus(camp: ClubspotCamp): CampStatus {
  if (camp.archived) return "Archived";
  if (camp.registration_status === "scheduled") return "Scheduled";
  return camp.registration_closed ? "Closed" : "Open";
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
  /** What it costs in Clubspot. */
  price_cents: number | null;
}

/** The catalog's sessions, and Clubspot's camps, sessions and classes to link them to, as far as the person can read. */
export interface SessionsData {
  sessions: CatalogSession[];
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

/** Whether a count needs someone to act: more confirmed than there are places, or a waitlist with places left. */
/** The parts of a registration bar, each as a share of its width: confirmed within capacity, confirmed over it, and waitlisted. */
export function registrationBar(
  { confirmed, waitlist }: Registrations,
  capacity: number | null,
): { within: number; over: number; waiting: number } {
  if (capacity === null) return { within: 0, over: 0, waiting: 0 };
  const total = Math.max(capacity, confirmed + waitlist, 1);
  const within = Math.min(confirmed, capacity);
  return { within: within / total, over: (confirmed - within) / total, waiting: waitlist / total };
}

/** Totals for a group: registrations added, and places added, or none when any doesn't say. */
export function totalOf(items: { registrations: Registrations; capacity: number | null }[]): {
  registrations: Registrations;
  capacity: number | null;
} {
  return {
    registrations: items.map((i) => i.registrations).reduce(addRegistrations, noRegistrations),
    capacity: items.some((i) => i.capacity === null) ? null : items.reduce((sum, i) => sum + i.capacity!, 0),
  };
}

export function registrationState(
  { confirmed, waitlist }: Registrations,
  capacity: number | null,
): "over" | "waiting" | "ok" {
  if (capacity === null) return "ok";
  if (confirmed > capacity) return "over";
  return waitlist > 0 && confirmed < capacity ? "waiting" : "ok";
}

export type SessionInput = Pick<
  CatalogSession,
  "name" | "starts_on" | "ends_on" | "clubspot_camp_id" | "clubspot_session_id"
>;

/** An offering as its form sets it: one product in one session. */
export interface OfferingInput {
  product_id: string;
  session_id: string;
  price_cents: number | null;
  capacity: number | null;
}

const byName = new Intl.Collator("en-US", { numeric: true, sensitivity: "base" });

/** Sessions by the day they start, then by name with numbers in order. */
export const sortSessions = (sessions: CatalogSession[]) =>
  [...sessions].sort((a, b) => a.starts_on.localeCompare(b.starts_on) || byName.compare(a.name, b.name));

/** Camps newest first, by the day they start, then by name. */
export const sortCamps = (camps: ClubspotCamp[]) =>
  [...camps].sort((a, b) => (b.start_date ?? "").localeCompare(a.start_date ?? "") || byName.compare(a.name, b.name));

export const hasEnded = (session: CatalogSession, today: string) => session.ends_on < today;

/** "Week 3, Jul 5, 2027 to Jul 9, 2027": a session where its name alone won't tell it from others. */
export const sessionLabel = (session: Pick<CatalogSession, "name" | "starts_on" | "ends_on">) =>
  `${session.name}, ${formatDays(session.starts_on, session.ends_on)}`;

/** A Clubspot session by its name and dates, which Clubspot may leave out. */
export function clubspotSessionLabel(session: ClubspotSession): string {
  const days = formatDays(session.start_date, session.end_date);
  return [session.name, days].filter(Boolean).join(", ") || "Unnamed session";
}

/** A camp by its name and dates. */
export const campLabel = (camp: ClubspotCamp) =>
  [camp.name, formatDays(camp.start_date, camp.end_date)].filter(Boolean).join(", ");

/** The Clubspot sessions in `campId` no other session links to, so each stays one to one. */
export const freeClubspotSessions = (data: SessionsData, campId: string, session: CatalogSession | null) =>
  data.clubspotSessions
    .filter((c) => c.camp_id === campId)
    .filter((c) => !data.sessions.some((s) => s.id !== session?.id && s.clubspot_session_id === c.id))
    .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? ""));

/** A camp's sessions in the catalog, or those in none for `null`, in order. Archived ones only when asked. */
export const sessionsIn = (data: SessionsData, campId: string | null, archived: boolean) =>
  sortSessions(data.sessions.filter((s) => s.clubspot_camp_id === campId && (archived || s.archived_at === null)));

/** The first and last day of some sessions. */
export function spanOf(sessions: CatalogSession[]): { from: string | null; to: string | null } {
  const starts = sessions.map((s) => s.starts_on).sort();
  const ends = sessions.map((s) => s.ends_on).sort();
  return { from: starts[0] ?? null, to: ends.at(-1) ?? null };
}
