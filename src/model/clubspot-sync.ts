import type { CatalogArea, CatalogOffering, CatalogProduct } from "./catalog.ts";
import type { CatalogSession, ClubspotCamp, ClubspotClass, ClubspotSession } from "./sessions.ts";

// The catalog-to-Clubspot sync's review: the catalog sessions and offerings of a year that aren't linked to Clubspot
// yet, each matched to the Clubspot session or class it's most likely sold as. It only links what Clubspot already has;
// making camps, sessions and classes there is cyc-seattle/platform#453.

/** A Clubspot session a catalog session could be, in its camp. */
export interface SessionChoice {
  camp_id: string;
  session_id: string;
  /** Its camp's name and its own, such as "2027 Summer Sailing Camps · Week 9". */
  label: string;
}

/** A Clubspot class an offering could be sold as. */
export interface ClassChoice {
  class_id: string;
  label: string;
}

export type ClubspotRow =
  | { kind: "link-session"; id: string; session_id: string; name: string; dates: string; choices: SessionChoice[] }
  | { kind: "no-session"; id: string; session_id: string; name: string; dates: string }
  | { kind: "link-class"; id: string; offering_id: string; choices: ClassChoice[] }
  | { kind: "no-class"; id: string; offering_id: string; product: string; camp: string | null };

/** One link to write: a catalog session's Clubspot camp and session, or an offering's Clubspot class. */
export type ClubspotLink =
  | { row_id: string; kind: "session"; session_id: string; camp_id: string; clubspot_session_id: string }
  | { row_id: string; kind: "class"; offering_id: string; class_id: string };

export interface ClubspotOfferingGroup {
  key: string;
  /** Its program's name, then its own, such as "Guppies Week 9". */
  label: string;
  starts_on: string | null;
  rows: ClubspotRow[];
}

export interface ClubspotAreaGroup {
  area: { id: string; name: string } | null;
  offerings: ClubspotOfferingGroup[];
}

export interface ClubspotSyncInput {
  year: number;
  offerings: CatalogOffering[];
  sessions: CatalogSession[];
  products: Pick<CatalogProduct, "id" | "name" | "program_area_id">[];
  areas: Pick<CatalogArea, "id" | "name">[];
  camps: ClubspotCamp[];
  clubspotSessions: ClubspotSession[];
  classes: ClubspotClass[];
  /** Which classes each Clubspot session offers, as `session|class`. */
  offered: Set<string>;
}

/** Whether a row can be applied: one with nothing in Clubspot to link to can't, until #453 makes it there. */
export const linkable = (row: ClubspotRow) => row.kind === "link-session" || row.kind === "link-class";

const monthDay = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Days, short, such as "Aug 16–20" or "Jun 28–Jul 2". */
export function shortDates(from: string | null, to: string | null): string {
  if (from === null) return "no dates";
  if (to === null || to === from) return monthDay(from);
  const [a, b] = [monthDay(from), monthDay(to)];
  return a.split(" ")[0] === b.split(" ")[0] ? `${a}–${b.split(" ")[1]}` : `${a}–${b}`;
}

const same = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/** A class sold as a program: named the same, or starting with its name, such as "Guppies (ages 6–8)" for Guppies. */
const sellsAs = (c: ClubspotClass, product: string) =>
  same(c.name, product) || c.name.toLowerCase().startsWith(`${product.toLowerCase()} `);

/**
 * The year's offerings with something to link, by program area, each with its session's row first. A session matches
 * a Clubspot session in a camp that isn't archived on the same first and last days, its own camp's only when it has
 * one, and its name first when more than one does. An offering matches a class in its session's camp sold as its
 * program, those its Clubspot session offers first.
 */
export function clubspotGroups(input: ClubspotSyncInput): ClubspotAreaGroup[] {
  const camps = new Map(input.camps.map((c) => [c.id, c]));
  const live = (campId: string) => camps.get(campId)?.archived === false;
  const sessionRow = new Map<string, { row: ClubspotRow | null; camp_id: string | null; clubspot: string | null }>();
  const sessionOf = (s: CatalogSession) => {
    const known = sessionRow.get(s.id);
    if (known) return known;
    const dates = shortDates(s.starts_on, s.ends_on);
    let result: { row: ClubspotRow | null; camp_id: string | null; clubspot: string | null };
    if (s.clubspot_session_id !== null) {
      result = { row: null, camp_id: s.clubspot_camp_id, clubspot: s.clubspot_session_id };
    } else {
      const choices = input.clubspotSessions
        .filter(
          (c) =>
            c.start_date === s.starts_on &&
            c.end_date === s.ends_on &&
            live(c.camp_id) &&
            (s.clubspot_camp_id === null || c.camp_id === s.clubspot_camp_id),
        )
        .sort((a, b) => Number(same(b.name, s.name)) - Number(same(a.name, s.name)))
        .map((c) => ({
          camp_id: c.camp_id,
          session_id: c.id,
          label: `${camps.get(c.camp_id)!.name} · ${c.name ?? shortDates(c.start_date, c.end_date)}`,
        }));
      result =
        choices.length === 0
          ? {
              row: { kind: "no-session", id: `session:${s.id}`, session_id: s.id, name: s.name, dates },
              camp_id: s.clubspot_camp_id,
              clubspot: null,
            }
          : {
              row: { kind: "link-session", id: `session:${s.id}`, session_id: s.id, name: s.name, dates, choices },
              camp_id: choices[0]!.camp_id,
              clubspot: choices[0]!.session_id,
            };
    }
    sessionRow.set(s.id, result);
    return result;
  };

  const areas = new Map<string, ClubspotAreaGroup>();
  for (const o of input.offerings) {
    if (o.archived_at !== null || o.session_id === null) continue;
    const session = input.sessions.find((s) => s.id === o.session_id);
    if (!session || session.archived_at !== null || Number(session.starts_on.slice(0, 4)) !== input.year) continue;
    const product = input.products.find((p) => p.id === o.product_id);
    const { row, camp_id, clubspot } = sessionOf(session);
    const rows: ClubspotRow[] = row ? [row] : [];
    if (o.clubspot_class_id === null) {
      const offered = (c: ClubspotClass) => clubspot !== null && input.offered.has(`${clubspot}|${c.id}`);
      const choices = input.classes
        .filter((c) => c.camp_id === camp_id && product !== undefined && sellsAs(c, product.name))
        .sort((a, b) => Number(offered(b)) - Number(offered(a)) || a.name.localeCompare(b.name))
        .map((c) => ({ class_id: c.id, label: c.name }));
      rows.push(
        choices.length > 0
          ? { kind: "link-class", id: `class:${o.id}`, offering_id: o.id, choices }
          : {
              kind: "no-class",
              id: `class:${o.id}`,
              offering_id: o.id,
              product: product?.name ?? "this program",
              camp: camp_id === null ? null : (camps.get(camp_id)?.name ?? null),
            },
      );
    }
    if (rows.length === 0) continue;
    const area = input.areas.find((a) => a.id === product?.program_area_id) ?? null;
    const group = areas.get(area?.id ?? "") ?? { area, offerings: [] };
    areas.set(area?.id ?? "", group);
    const own = o.name ?? session.name;
    const name = product?.name ?? "";
    group.offerings.push({
      key: o.id,
      label: own.startsWith(name) ? own : `${name} ${own}`.trim(),
      starts_on: session.starts_on,
      rows,
    });
  }
  const groups = [...areas.values()].sort((a, b) =>
    a.area === null ? 1 : b.area === null ? -1 : a.area.name.localeCompare(b.area.name),
  );
  for (const g of groups) {
    g.offerings.sort(
      (a, b) => (a.starts_on ?? "9999").localeCompare(b.starts_on ?? "9999") || a.label.localeCompare(b.label),
    );
  }
  return groups;
}

/** What a row does, in words: its action, for its icon, and what to, which the chosen Clubspot session or class ends. */
export function describeClubspotRow(row: ClubspotRow): { action: string; what: string } {
  switch (row.kind) {
    case "link-session":
      return { action: "Link", what: `Session: ${row.name}, ${row.dates}` };
    case "no-session":
      return { action: "Can't sync", what: `Session: ${row.name}, ${row.dates} isn't in Clubspot` };
    case "link-class":
      return { action: "Link", what: "Class" };
    case "no-class":
      return {
        action: "Can't sync",
        what:
          row.camp === null ? `Class: needs its session linked first` : `Class: no ${row.product} class in ${row.camp}`,
      };
  }
}

/** The years with sessions, newest first. */
export const sessionYears = (sessions: CatalogSession[]) =>
  [...new Set(sessions.map((s) => Number(s.starts_on.slice(0, 4))))].sort((a, b) => b - a);
