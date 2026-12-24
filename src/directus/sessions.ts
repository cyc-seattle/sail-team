import { planInForce } from "@cyc-seattle/platform/planning";
import { customEndpoint } from "@directus/sdk";
import { queryOptions } from "@tanstack/react-query";
import type {
  CatalogSession,
  ClubspotCamp,
  ClubspotClass,
  ClubspotSession,
  Registrations,
  SessionsData,
  CatalogTerm,
} from "@/model/sessions";
import type { ClubspotLink } from "@/model/clubspot-sync";
import { canRead, type Permissions } from "./access.ts";
import { appDirectus } from "./app.ts";
import { readAll } from "./plans.ts";

const client = () => appDirectus().client;

const readIf = <T>(permissions: Permissions | undefined, table: string, fields: string[]) =>
  canRead(permissions, table) ? readAll<T>(table, undefined, fields) : Promise.resolve([] as T[]);

/** One group's count: the values it shares, and how many rows have them. */
interface Counted {
  group: Record<string, string | null>;
  count: number;
}

/** How many rows of `table` there are for each value of `fields`, as Directus counts them. */
async function countBy(table: string, fields: string[]): Promise<Counted[]> {
  const rows = await client().request(
    customEndpoint<Record<string, string | number | null>[]>({
      path: `/items/${table}`,
      method: "GET",
      params: { "aggregate[count]": "*", groupBy: fields.join(","), limit: -1 },
    }),
  );
  // Postgres counts come back as strings.
  return rows.map(({ count, ...group }) => ({ group: group as Counted["group"], count: Number(count) }));
}

/** Counts by `key`, confirmed and waitlisted, from rows counted by `status`. */
function registrationsBy(rows: Counted[], key: (group: Counted["group"]) => string): Map<string, Registrations> {
  const counts = new Map<string, Registrations>();
  for (const { group, count } of rows) {
    const was = counts.get(key(group)) ?? { confirmed: 0, waitlist: 0 };
    if (group["status"] === "confirmed") was.confirmed += count;
    if (group["status"] === "waitlist") was.waitlist += count;
    counts.set(key(group), was);
  }
  return counts;
}

/**
 * Every session in the catalog, archived ones too, and Clubspot's camps, sessions and classes to link them to, when
 * the person can read Clubspot's.
 */
export const sessionsQuery = (permissions: Permissions | undefined) =>
  queryOptions({
    queryKey: ["catalog", "sessions"],
    queryFn: async (): Promise<SessionsData> => {
      const [sessions, terms, camps, clubspotSessions, classes] = await Promise.all([
        readIf<CatalogSession>(permissions, "sessions", [
          "id",
          "name",
          "starts_on",
          "ends_on",
          "clubspot_camp_id",
          "clubspot_session_id",
          "archived_at",
        ]),
        readIf<CatalogTerm>(permissions, "terms", ["id", "year", "name", "starts_on", "ends_on"]),
        readIf<ClubspotCamp>(permissions, "clubspot_camps", [
          "id",
          "name",
          "start_date",
          "end_date",
          "archived",
          "registration_status",
          "registration_closed",
        ]),
        readIf<ClubspotSession>(permissions, "clubspot_sessions", ["id", "camp_id", "name", "start_date", "end_date"]),
        readIf<ClubspotClass>(permissions, "clubspot_classes", ["id", "camp_id", "name"]),
      ]);
      return { sessions, terms, camps, clubspotSessions, classes };
    },
  });

/** Each offering's registrations, by its id, for someone who reads them; none for anyone else. */
export const offeringRegistrationsQuery = (permissions: Permissions | undefined) =>
  queryOptions({
    queryKey: ["catalog", "registrations"],
    queryFn: async (): Promise<Map<string, Registrations> | null> =>
      canRead(permissions, "registrations")
        ? registrationsBy(await countBy("registrations", ["offering_id", "status"]), (r) => r["offering_id"] ?? "")
        : null,
  });

/** What Clubspot has for its camps: which classes each session offers, their caps, and who has signed up. */
export interface ClubspotData extends Pick<SessionsData, "camps" | "clubspotSessions" | "classes"> {
  /** Which classes each session offers, as `session|class`. */
  offered: Set<string>;
  /** What each class costs in each session, by `session|class`, or none where Clubspot doesn't say. */
  fees: Map<string, number | null>;
  /** Each class's cap in each session, by `session|class`. */
  caps: Map<string, number>;
  /** Each class's sign-ups in each session, by `session|class`. */
  registrations: Map<string, Registrations>;
}

export const cellKey = (sessionId: string, classId: string) => `${sessionId}|${classId}`;

/** Clubspot's camps, with their sessions, classes, caps and sign-ups. */
export const clubspotQuery = queryOptions({
  queryKey: ["clubspot"],
  queryFn: async (): Promise<ClubspotData> => {
    const [camps, clubspotSessions, classes, offered, caps, entries] = await Promise.all([
      readAll<ClubspotCamp>("clubspot_camps", undefined, [
        "id",
        "name",
        "start_date",
        "end_date",
        "archived",
        "registration_status",
        "registration_closed",
      ]),
      readAll<ClubspotSession>("clubspot_sessions", undefined, ["id", "camp_id", "name", "start_date", "end_date"]),
      readAll<ClubspotClass>("clubspot_classes", undefined, ["id", "camp_id", "name"]),
      readAll<{ session_id: string; class_id: string; fee_cents: number | null }>(
        "clubspot_session_classes",
        undefined,
        ["session_id", "class_id", "fee_cents"],
      ),
      readAll<{ session_id: string | null; class_id: string; cap: number }>("clubspot_entry_caps", undefined, [
        "session_id",
        "class_id",
        "cap",
      ]),
      countBy("clubspot_registration_entries", ["session_id", "class_id", "status"]),
    ]);
    return {
      camps,
      clubspotSessions,
      classes,
      offered: new Set(offered.map((o) => cellKey(o.session_id, o.class_id))),
      fees: new Map(offered.map((o) => [cellKey(o.session_id, o.class_id), o.fee_cents])),
      caps: new Map(caps.flatMap((c) => (c.session_id ? [[cellKey(c.session_id, c.class_id), c.cap]] : []))),
      registrations: registrationsBy(entries, (r) => cellKey(r["session_id"] ?? "", r["class_id"] ?? "")),
    };
  },
});

/** What the plan in force says of an offering: its price, capacity, and planned session. */
export interface PlannedOffering {
  price_cents: number | null;
  capacity: number | null;
  session: { name: string; starts_on: string; ends_on: string } | null;
}

/**
 * What each year's plan in force says of the offerings it plans, by offering id, for someone who reads plans; none for
 * anyone else.
 */
export const plannedOfferingsQuery = (permissions: Permissions | undefined, today: string) =>
  queryOptions({
    queryKey: ["catalog", "planned", today],
    queryFn: async (): Promise<Map<string, PlannedOffering> | null> => {
      if (!canRead(permissions, "plan_offerings")) return null;
      const sets = await readAll<{ id: string; fiscal_year: number; status: string; effective_from: string | null }>(
        "financial_plans",
        undefined,
        ["id", "fiscal_year", "status", "effective_from"],
      );
      const years = [...new Set(sets.map((s) => s.fiscal_year))];
      const inForce = years.flatMap(
        (y) =>
          planInForce(
            sets.filter((s) => s.fiscal_year === y),
            today,
          )?.id ?? [],
      );
      if (inForce.length === 0) return new Map();
      const plans = await readAll<{ id: string }>("plans", { financial_plan_id: { _in: inForce } }, ["id"]);
      const rows = await readAll<
        PlannedOffering & { offering_id: string | null; plan_session_id: PlannedOffering["session"] }
      >("plan_offerings", { plan_id: { _in: plans.map((p) => p.id) }, offering_id: { _nnull: true } }, [
        "offering_id",
        "price_cents",
        "capacity",
        "plan_session_id.name",
        "plan_session_id.starts_on",
        "plan_session_id.ends_on",
      ]);
      return new Map(
        rows.map((r) => [
          r.offering_id!,
          { price_cents: r.price_cents, capacity: r.capacity, session: r.plan_session_id },
        ]),
      );
    },
  });

/** Writes one link to Clubspot: a catalog session's camp and session, or an offering's class. */
export async function writeClubspotLink(link: ClubspotLink): Promise<void> {
  const [path, body] =
    link.kind === "session"
      ? [
          `/items/sessions/${link.session_id}`,
          { clubspot_camp_id: link.camp_id, clubspot_session_id: link.clubspot_session_id },
        ]
      : [`/items/offerings/${link.offering_id}`, { clubspot_class_id: link.class_id }];
  await client().request(customEndpoint({ path, method: "PATCH", body: JSON.stringify(body) }));
}
