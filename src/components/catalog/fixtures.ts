import type { Catalog } from "@/directus/catalog";
import { throughSession } from "@/directus/offering-session";
import { cellKey, type ClubspotData, type PlannedOffering } from "@/directus/sessions";
import { campRegistrations, catalogTables } from "@/mocks/catalog";
import type { Registrations, SessionsData } from "@/model/sessions";
import { tables } from "@/mocks/plans";

type Row = Record<string, unknown>;

/** The made-up catalog, as the app reads it. */
export const catalog: Catalog = {
  areas: tables["program_areas"] as unknown as Catalog["areas"],
  products: catalogTables["products"]!.map((p) => ({
    ...(p as unknown as Catalog["products"][number]),
    programs: (p["programs"] as Row[]).map(({ program_group_id, ...program }) => {
      const group = program_group_id as { name: string; race_teams: Row[] } | null;
      const google = group?.race_teams[0]?.["google_group_id"] as { name: string; email: string } | null | undefined;
      return {
        ...(program as unknown as Catalog["products"][number]["programs"][number]),
        group: group && { name: group.name, raceTeam: group.race_teams.length > 0, googleGroup: google ?? null },
      };
    }),
  })),
  // Only the catalog's own, with a session each; the roster's are made up for rosters.
  offerings: catalogTables["offerings"]!.filter((o) => o["session_id"]).map((o) => {
    const session = o["session_id"] as { id: string };
    return { ...throughSession(o), session_id: session.id } as unknown as Catalog["offerings"][number];
  }),
  accounts: catalogTables["accounts"] as unknown as Catalog["accounts"],
  costAccounts: tables["organization_cost_accounts"] as unknown as Catalog["costAccounts"],
  qualifications: catalogTables["qualifications"]!.map((q) => ({
    id: q["id"] as string,
    name: q["name"] as string,
    covers: catalogTables["qualification_covers"]!.filter((c) => c["qualification_id"] === q["id"]).map(
      (c) => c["covers_id"] as string,
    ),
  })),
};

/** The made-up sessions and what Clubspot has, as the app reads them. */
export const sessionsData: SessionsData = {
  sessions: catalogTables["sessions"] as unknown as SessionsData["sessions"],
  camps: catalogTables["clubspot_camps"] as unknown as SessionsData["camps"],
  clubspotSessions: catalogTables["clubspot_sessions"] as unknown as SessionsData["clubspotSessions"],
  classes: catalogTables["clubspot_classes"] as unknown as SessionsData["classes"],
};

/** The day the stories are seen on. */
export const today = "2026-11-30";

/** Registrations counted by `key`, confirmed and waitlisted, as the app counts them. */
function counted(rows: Row[], key: (row: Row) => string): Map<string, Registrations> {
  const counts = new Map<string, Registrations>();
  for (const row of rows) {
    const was = counts.get(key(row)) ?? { confirmed: 0, waitlist: 0 };
    if (row["status"] === "confirmed") was.confirmed += 1;
    if (row["status"] === "waitlist") was.waitlist += 1;
    counts.set(key(row), was);
  }
  return counts;
}

/** What the made-up Clubspot has, as the app reads it. */
export const clubspotData: ClubspotData = {
  ...sessionsData,
  offered: new Set(
    catalogTables["clubspot_session_classes"]!.map((r) => cellKey(r["session_id"] as string, r["class_id"] as string)),
  ),
  fees: new Map(
    catalogTables["clubspot_session_classes"]!.map((r) => [
      cellKey(r["session_id"] as string, r["class_id"] as string),
      r["fee_cents"] as number | null,
    ]),
  ),
  caps: new Map(
    catalogTables["clubspot_entry_caps"]!.map((r) => [
      cellKey(r["session_id"] as string, r["class_id"] as string),
      r["cap"] as number,
    ]),
  ),
  registrations: counted(catalogTables["clubspot_registration_entries"]!, (r) =>
    cellKey(r["session_id"] as string, r["class_id"] as string),
  ),
};

/** Each made-up offering's registrations, from Clubspot's sign-ups. */
export const offeringRegistrations = counted(
  campRegistrations(catalogTables["offerings"]!.filter((o) => o["session_id"])),
  (r) => r["offering_id"] as string,
);

const offeringIn = (program: string, session: string) =>
  catalog.offerings.find(
    (o) => o.session_id === session && catalog.products.find((p) => p.id === o.product_id)?.name === program,
  )!;

/**
 * What the plan in force says of the made-up offerings: the same as the catalog, but Guppies Week 2, which the plan
 * prices at $695, and the winter clinic, which it doesn't plan.
 */
export const planned = new Map<string, PlannedOffering>(
  catalog.offerings
    .filter((o) => o.session_id !== null && o.session_id !== "session:Jan 9th - 10th")
    .map((o) => {
      const session = sessionsData.sessions.find((s) => s.id === o.session_id)!;
      const changed = o === offeringIn("Guppies", "session:Week 2");
      return [
        o.id,
        {
          price_cents: changed ? 69_500 : o.price_cents,
          capacity: o.capacity,
          session: { name: session.name, starts_on: session.starts_on, ends_on: session.ends_on },
        },
      ];
    }),
);
