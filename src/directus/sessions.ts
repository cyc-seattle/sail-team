import { createItem, customEndpoint, deleteItem, updateItem } from "@directus/sdk";
import { queryOptions } from "@tanstack/react-query";
import type {
  CatalogSession,
  ClubspotCamp,
  ClubspotClass,
  ClubspotSession,
  OfferingInput,
  Registrations,
  SessionInput,
  SessionsData,
} from "@/model/sessions";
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
      const [sessions, camps, clubspotSessions, classes] = await Promise.all([
        readIf<CatalogSession>(permissions, "sessions", [
          "id",
          "name",
          "starts_on",
          "ends_on",
          "clubspot_camp_id",
          "clubspot_session_id",
          "archived_at",
        ]),
        readIf<ClubspotCamp>(permissions, "clubspot_camps", [
          "id",
          "name",
          "start_date",
          "end_date",
          "archived",
          "public",
          "registration_closed",
        ]),
        readIf<ClubspotSession>(permissions, "clubspot_sessions", ["id", "camp_id", "name", "start_date", "end_date"]),
        readIf<ClubspotClass>(permissions, "clubspot_classes", ["id", "camp_id", "name"]),
      ]);
      return { sessions, camps, clubspotSessions, classes };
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
        "public",
        "registration_closed",
      ]),
      readAll<ClubspotSession>("clubspot_sessions", undefined, ["id", "camp_id", "name", "start_date", "end_date"]),
      readAll<ClubspotClass>("clubspot_classes", undefined, ["id", "camp_id", "name"]),
      readAll<{ session_id: string; class_id: string }>("clubspot_session_classes", undefined, [
        "session_id",
        "class_id",
      ]),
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
      caps: new Map(caps.flatMap((c) => (c.session_id ? [[cellKey(c.session_id, c.class_id), c.cap]] : []))),
      registrations: registrationsBy(entries, (r) => cellKey(r["session_id"] ?? "", r["class_id"] ?? "")),
    };
  },
});

const now = () => new Date().toISOString();

export async function createSession(input: SessionInput): Promise<void> {
  await client().request(createItem("sessions", input));
}

export async function updateSession(id: string, input: SessionInput): Promise<void> {
  await client().request(updateItem("sessions", id, input));
}

/** Archives a session, or brings it back. */
export async function archiveSession(id: string, archived: boolean): Promise<void> {
  await client().request(updateItem("sessions", id, { archived_at: archived ? now() : null }));
}

/** Deletes a session made by mistake. Directus refuses one an offering is in. */
export async function deleteSession(id: string): Promise<void> {
  await client().request(deleteItem("sessions", id));
}

export async function createOffering(input: OfferingInput): Promise<void> {
  await client().request(createItem("offerings", input));
}

export async function updateOffering(id: string, input: Pick<OfferingInput, "price_cents" | "capacity">) {
  await client().request(updateItem("offerings", id, input));
}

export async function archiveOffering(id: string, archived: boolean): Promise<void> {
  await client().request(updateItem("offerings", id, { archived_at: archived ? now() : null }));
}

/** Sells a program's offerings in a camp as one Clubspot class, or none. */
export async function setClubspotClass(offeringIds: string[], classId: string | null): Promise<void> {
  await client().request(
    customEndpoint({
      path: "/items/offerings",
      method: "PATCH",
      body: JSON.stringify({ keys: offeringIds, data: { clubspot_class_id: classId } }),
    }),
  );
}
