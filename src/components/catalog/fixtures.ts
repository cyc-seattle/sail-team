import type { Catalog } from "@/directus/catalog";
import { throughSession } from "@/directus/offering-session";
import { catalogTables } from "@/mocks/catalog";
import type { SessionsData } from "@/model/sessions";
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

/** The made-up sessions, registration forms and what Clubspot has, as the app reads them. */
export const sessionsData: SessionsData = {
  forms: catalogTables["registration_forms"] as unknown as SessionsData["forms"],
  sessions: catalogTables["sessions"] as unknown as SessionsData["sessions"],
  camps: catalogTables["clubspot_camps"] as unknown as SessionsData["camps"],
  clubspotSessions: catalogTables["clubspot_sessions"] as unknown as SessionsData["clubspotSessions"],
  classes: catalogTables["clubspot_classes"] as unknown as SessionsData["classes"],
};

/** The day the stories are seen on. */
export const today = "2026-11-30";
