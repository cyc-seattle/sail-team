import { formatDay } from "./dates.ts";
import { formatCents } from "./money.ts";
import type { CatalogSession, ClubspotSession } from "./sessions.ts";

/** A value the catalog, the plan and Clubspot may each have for an offering. */
export type CheckField = "price" | "capacity" | "session" | "start" | "end";

export const checkFieldLabels: Record<CheckField, string> = {
  price: "Price",
  capacity: "Capacity",
  session: "Session",
  start: "Start",
  end: "End",
};

export type Source = "plan" | "catalog" | "clubspot";

/** How an offering compares with its plan and with Clubspot. */
export interface Comparison {
  /** The values that differ, in table order, each with what every side that has it says. */
  fields: { field: CheckField; values: Partial<Record<Source, string>> }[];
  /** What differs about the offering as a whole, such as not being linked to Clubspot. */
  notes: string[];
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
  /** Its class, when the offering is linked to one. */
  class: { name: string } | null;
  /** Whether Clubspot's session offers the class. */
  offered: boolean;
  /** What the class costs in that session. */
  fee: number | null;
  /** The class's cap in that session, if Clubspot sets one. */
  cap: number | null;
}

const money = (cents: number | null) => (cents === null ? "–" : formatCents(cents, cents % 100 === 0));
const count = (n: number | null) => (n === null ? "–" : String(n));
const order: CheckField[] = ["price", "capacity", "session", "start", "end"];

/** Whether an offering differs from anything. */
export const differs = (c: Comparison) => c.fields.length > 0 || c.notes.length > 0;

/**
 * How an offering compares with what the plan in force says of it, when the person reads plans (`planned` is `null`
 * when they can't), and with what Clubspot has, when they read Clubspot's (`clubspot` is `null` when they can't).
 */
export function compare(
  offering: { price_cents: number | null; capacity: number | null },
  session: CatalogSession | null,
  planned: PlannedValues | undefined | null,
  clubspot: ClubspotValues | null,
): Comparison {
  const catalog: Record<CheckField, string> = {
    price: money(offering.price_cents),
    capacity: count(offering.capacity),
    session: session?.name ?? "–",
    start: session ? formatDay(session.starts_on) : "–",
    end: session ? formatDay(session.ends_on) : "–",
  };
  const plan: Partial<Record<CheckField, string>> = {};
  const club: Partial<Record<CheckField, string>> = {};
  const notes: string[] = [];

  if (planned === undefined) {
    notes.push("Not in the active plan");
  } else if (planned !== null) {
    plan.price = money(planned.price_cents);
    plan.capacity = count(planned.capacity);
    if (planned.session) {
      plan.session = planned.session.name;
      plan.start = formatDay(planned.session.starts_on);
      plan.end = formatDay(planned.session.ends_on);
    }
  }

  // Only an offering in a session is sold on Clubspot.
  if (clubspot !== null && session !== null) {
    const { session: theirs } = clubspot;
    if (!theirs && !clubspot.class) notes.push("Not linked to Clubspot");
    else if (!theirs) notes.push("Its session isn't linked to Clubspot");
    else if (!clubspot.class) notes.push("Not linked to a Clubspot class");
    if (theirs) {
      if (theirs.start_date) club.start = formatDay(theirs.start_date);
      if (theirs.end_date) club.end = formatDay(theirs.end_date);
    }
    if (clubspot.class) {
      if (theirs && !clubspot.offered)
        notes.push(`Clubspot's ${theirs.name ?? "session"} doesn't offer ${clubspot.class.name}`);
      else if (theirs) {
        // Where Clubspot doesn't say, there's nothing to compare.
        if (clubspot.fee !== null) club.price = money(clubspot.fee);
        if (clubspot.cap !== null) club.capacity = count(clubspot.cap);
      }
    }
  }

  const fields = order
    .filter(
      (f) => (plan[f] !== undefined && plan[f] !== catalog[f]) || (club[f] !== undefined && club[f] !== catalog[f]),
    )
    .map((field) => ({
      field,
      values: {
        ...(plan[field] !== undefined && { plan: plan[field] }),
        catalog: catalog[field],
        ...(club[field] !== undefined && { clubspot: club[field] }),
      },
    }));
  return { fields, notes };
}
