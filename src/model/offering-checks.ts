import { formatDay } from "./dates.ts";
import { formatCents } from "./money.ts";
import type { CatalogSession, ClubspotSession } from "./sessions.ts";

/** Where a difference is: one of an offering's values, or the offering as a whole. */
export type CheckField = "price" | "capacity" | "session" | "start" | "end" | "offering";

/** One way an offering differs from its plan or from Clubspot, in words. */
export interface Difference {
  field: CheckField;
  source: "plan" | "clubspot";
  message: string;
}

/** What the plan in force says of an offering, or `undefined` when it doesn't plan it. */
export interface PlannedValues {
  price_cents: number | null;
  capacity: number | null;
  session: { name: string; starts_on: string; ends_on: string } | null;
}

/** What Clubspot has for an offering's session and class. */
export interface ClubspotValues {
  session: ClubspotSession | null;
  /** Its class's name, when the offering is linked to one. */
  className: string | null;
  /** Whether Clubspot's session offers the class. */
  offered: boolean;
  /** The class's cap in that session, if Clubspot sets one. */
  cap: number | null;
}

const money = (cents: number | null) => (cents === null ? "no price" : formatCents(cents, cents % 100 === 0));
const places = (n: number | null) => (n === null ? "no capacity" : String(n));

/**
 * How an offering differs from what the plan in force says of it, when the person reads plans (`planned` is `null`
 * when they can't), and from what Clubspot has, when they read Clubspot's (`clubspot` is `null` when they can't).
 */
export function differences(
  offering: { price_cents: number | null; capacity: number | null; clubspot_class_id: string | null },
  session: CatalogSession | null,
  planned: PlannedValues | undefined | null,
  clubspot: ClubspotValues | null,
): Difference[] {
  const found: Difference[] = [];
  const plan = (field: CheckField, message: string) => found.push({ field, source: "plan", message });
  const club = (field: CheckField, message: string) => found.push({ field, source: "clubspot", message });

  if (planned === undefined) {
    plan("offering", "Not in the plan in force");
  } else if (planned !== null) {
    if (planned.price_cents !== offering.price_cents) plan("price", `The plan says ${money(planned.price_cents)}`);
    if (planned.capacity !== offering.capacity) plan("capacity", `The plan says ${places(planned.capacity)}`);
    if (planned.session && session) {
      if (planned.session.name !== session.name) plan("session", `The plan calls it ${planned.session.name}`);
      if (planned.session.starts_on !== session.starts_on)
        plan("start", `The plan says ${formatDay(planned.session.starts_on)}`);
      if (planned.session.ends_on !== session.ends_on)
        plan("end", `The plan says ${formatDay(planned.session.ends_on)}`);
    }
  }

  // Only an offering in a session is sold on Clubspot.
  if (clubspot !== null && session !== null) {
    if (!clubspot.session || !clubspot.className) {
      club(
        "offering",
        !clubspot.session && !clubspot.className
          ? "Not linked to Clubspot"
          : !clubspot.session
            ? "Its session isn't linked to Clubspot"
            : "Not linked to a Clubspot class",
      );
    } else {
      const { session: theirs, className } = clubspot;
      if (session && theirs.start_date && theirs.start_date !== session.starts_on)
        club("start", `Clubspot says ${formatDay(theirs.start_date)}`);
      if (session && theirs.end_date && theirs.end_date !== session.ends_on)
        club("end", `Clubspot says ${formatDay(theirs.end_date)}`);
      if (!clubspot.offered) club("offering", `Clubspot's ${theirs.name ?? "session"} doesn't offer ${className}`);
      else if (clubspot.cap !== offering.capacity) club("capacity", `Clubspot caps it at ${places(clubspot.cap)}`);
    }
  }
  return found;
}
