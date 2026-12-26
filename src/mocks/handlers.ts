import { http, HttpResponse } from "msw";
import type { Permissions } from "@/directus/access";
import type { Me } from "@/directus/sign-in";
import { planner, plannerPermissions } from "./fixtures";
import { campRegistrations, catalogTables } from "./catalog";
import { crewTables, photo } from "./crew";
import { homeTables } from "./home";
import { inventoryTables } from "./inventory";
import { websiteMonitoring } from "./monitoring";
import { planSyncTables } from "./plan-sync";
import { addFinancialPlan, addPlanRows, applyPlanRows, engine, removePlanRows, tables } from "./plans";
import { logins, rosterTables } from "./roster";

export interface MockSession {
  me: Me | null;
  permissions: Permissions;
}

const forbidden = () =>
  HttpResponse.json(
    { errors: [{ message: "You don't have permission to access this.", extensions: { code: "FORBIDDEN" } }] },
    { status: 403 },
  );

type Row = Record<string, unknown>;

/**
 * Whether a row matches a Directus filter's `_eq`, `_in`, and `_icontains` conditions, inside any `_and` or `_or`. Other conditions match every
 * row. `$CURRENT_USER` and `$CURRENT_USER.person_id` are read from `vars`.
 */
function matches(row: Row, filter: Record<string, Record<string, unknown>>, vars: Record<string, unknown>): boolean {
  return Object.entries(filter).every(([field, condition]) => {
    if (field === "_and") {
      return (condition as unknown as Record<string, Record<string, unknown>>[]).every((f) => matches(row, f, vars));
    }
    if (field === "_or") {
      return (condition as unknown as Record<string, Record<string, unknown>>[]).some((f) => matches(row, f, vars));
    }
    // A related row is matched by its id, as Directus matches a foreign key.
    const raw = row[field];
    const value = raw !== null && typeof raw === "object" && "id" in raw ? (raw as Row)["id"] : raw;
    if ("_eq" in condition) {
      const eq = condition["_eq"];
      return value === (typeof eq === "string" && eq in vars ? vars[eq] : eq);
    }
    if ("_in" in condition) {
      return (condition["_in"] as unknown[]).includes(value);
    }
    if ("_icontains" in condition) {
      return String(value ?? "")
        .toLowerCase()
        .includes(String(condition["_icontains"]).toLowerCase());
    }
    return true;
  });
}

/**
 * A row as Directus returns it for `fields`: only the fields asked for, and a related row's id unless its own fields
 * are asked for too. With no `fields`, or `*`, every field.
 */
function shape(row: Row, fields: string | null): Row {
  const asked = (fields ?? "*").split(",");
  const everything = asked.includes("*");
  return Object.fromEntries(
    Object.entries(row)
      .filter(([field]) => everything || asked.some((f) => f === field || f.startsWith(`${field}.`)))
      .map(([field, value]) => {
        const related = value !== null && typeof value === "object" && "id" in value;
        const expanded = asked.some((f) => f.startsWith(`${field}.`));
        return [field, related && !expanded ? (value as Row)["id"] : value];
      }),
  );
}

/**
 * An offering with a session of its own, made from its name, dates and form, unless it has one. Directus has dropped
 * those for its session's, so the offering keeps none of them (cyc-seattle/platform#430).
 */
function withSession({ name, starts_on, ends_on, ...offering }: Row): Row {
  if (offering["session_id"] !== undefined) return offering;
  const session = {
    id: `${String(offering["id"])}-session`,
    name: name ?? "",
    starts_on: starts_on ?? null,
    ends_on: ends_on ?? null,
    clubspot_camp_id: null,
    clubspot_session_id: null,
  };
  return { ...offering, session_id: session };
}

/** A made-up table by name, with each offering's session, in it or in a plan offering that names it. */
function tableOf(table: string): Row[] | undefined {
  const rows = anyTable(table);
  if (table === "registrations") return [...(rows ?? []), ...campRegistrations(anyTable("offerings") ?? [])];
  if (table === "offerings") return rows?.map(withSession);
  if (table === "plan_offerings")
    return rows?.map((row) => {
      const offering = row["offering_id"];
      return offering !== null && typeof offering === "object"
        ? { ...row, offering_id: withSession(offering as Row) }
        : row;
    });
  return rows;
}

/** Rows counted by the values of `fields`, as Directus answers `aggregate[count]=*` with `groupBy`. */
function counted(rows: Row[], fields: string[]): Row[] {
  const groups = new Map<string, Row>();
  for (const row of rows) {
    const key = JSON.stringify(fields.map((f) => idOf(row[f])));
    const group = groups.get(key) ?? { ...Object.fromEntries(fields.map((f) => [f, idOf(row[f])])), count: 0 };
    group["count"] = (group["count"] as number) + 1;
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** A related row's id, or the value itself. */
const idOf = (value: unknown) =>
  value !== null && typeof value === "object" && "id" in value ? (value as Row)["id"] : value;

/** A made-up table by name, from whichever area has it. Crew's comes first, for its people. */
const anyTable = (table: string): Row[] | undefined =>
  planSyncTables[table] ??
  crewTables[table] ??
  inventoryTables[table] ??
  catalogTables[table] ??
  tables[table] ??
  rosterTables[table] ??
  homeTables[table];

/** The tables a made-up session can add to and delete from. */
const writable = (table: string): Row[] | undefined =>
  crewTables[table] ??
  inventoryTables[table] ??
  (["sessions", "offerings"].includes(table) ? anyTable(table) : undefined);

/** An offering's session by its id, as the row itself, which the offering holds (`withSession`). */
const sessionRow = (id: unknown) => anyTable("sessions")!.find((s) => s["id"] === id) ?? null;

/** Directus's answers for one made-up session, at `directusUrl`. A `null` user is a visitor with no session. */
export function handlers(directusUrl: string, session: MockSession = { me: planner, permissions: plannerPermissions }) {
  // Directus reads a login with no person as null, which matches no one.
  const vars = {
    $CURRENT_USER: session.me?.id,
    "$CURRENT_USER.person_id": session.me ? (logins[session.me.id] ?? null) : undefined,
  };
  return [
    http.get(`${directusUrl}/users/me`, () => (session.me ? HttpResponse.json({ data: session.me }) : forbidden())),
    http.post(`${directusUrl}/auth/logout`, () => new HttpResponse(null, { status: 204 })),
    http.post(`${directusUrl}/auth/refresh`, () =>
      session.me ? HttpResponse.json({ data: { expires: 86_400_000 } }) : HttpResponse.json({}, { status: 401 }),
    ),
    http.get(`${directusUrl}/monitoring/website`, ({ request }) =>
      session.permissions["website_settings"]
        ? HttpResponse.json({ data: websiteMonitoring(Number(new URL(request.url).searchParams.get("weeks"))) })
        : forbidden(),
    ),
    // Other users' names, which platform lets a planner read.
    http.get(`${directusUrl}/users`, ({ request }) => {
      const query = new URL(request.url).searchParams;
      const filter = query.get("filter");
      const rows = tables["directus_users"]!.filter((r) => !filter || matches(r, JSON.parse(filter), vars));
      return HttpResponse.json({ data: rows.map((r) => shape(r, query.get("fields"))) });
    }),
    http.get(`${directusUrl}/permissions/me`, () =>
      session.me ? HttpResponse.json({ data: session.permissions }) : forbidden(),
    ),
    http.get(`${directusUrl}/items/:table/:id`, ({ params, request }) => {
      const table = params["table"] as string;
      const row = tableOf(table)?.find((r) => r["id"] === params["id"]);
      return row
        ? HttpResponse.json({ data: shape(row, new URL(request.url).searchParams.get("fields")) })
        : forbidden();
    }),
    http.get(`${directusUrl}/items/:table`, ({ params, request }) => {
      const query = new URL(request.url).searchParams;
      const filter = query.get("filter");
      const table = params["table"] as string;
      const rows = (tableOf(table) ?? []).filter((r) => !filter || matches(r, JSON.parse(filter), vars));
      const groupBy = query.get("groupBy");
      if (groupBy) {
        return HttpResponse.json({ data: counted(rows, groupBy.split(",")) });
      }
      return HttpResponse.json({ data: rows.map((r) => shape(r, query.get("fields"))) });
    }),
    // Rows a Plan Writer adds to a draft, or removes from it, each table's together.
    http.post(`${directusUrl}/items/:table`, async ({ params, request }) => {
      const body = (await request.clone().json()) as Row | Row[];
      if (!Array.isArray(body)) return undefined;
      const added = addPlanRows(params["table"] as string, body);
      return added ? HttpResponse.json({ data: added }) : forbidden();
    }),
    http.delete(`${directusUrl}/items/:table`, async ({ params, request }) => {
      const { keys: ids } = (await request.json()) as { keys: string[] };
      return removePlanRows(params["table"] as string, ids) ? new HttpResponse(null, { status: 204 }) : forbidden();
    }),
    // A Plan Writer's changes to one table's rows of a draft, applied together.
    http.patch(`${directusUrl}/items/:table`, async ({ params, request }) => {
      const rows = (await request.json()) as Row[];
      const table = params["table"] as string;
      return applyPlanRows(table, rows, anyTable(table)) ? HttpResponse.json({ data: rows }) : forbidden();
    }),
    http.patch(`${directusUrl}/items/:table/:id`, async ({ params, request }) => {
      const table = params["table"] as string;
      const row = tableOf(table)?.find((r) => r["id"] === params["id"]);
      if (!row) {
        return forbidden();
      }
      const changes = (await request.json()) as Row;
      // An asset's boat details, changed with it, as Directus applies a nested change to a one-to-many.
      if (table === "assets" && changes["boats"]) {
        const nested = changes["boats"] as { create: Row[]; update: Row[]; delete: string[] };
        const boats = (row["boats"] as Row[]).filter((b) => !nested.delete.includes(b["id"] as string));
        for (const update of nested.update) {
          Object.assign(boats.find((b) => b["id"] === update["id"]) ?? {}, update);
        }
        boats.push(...nested.create.map((b) => ({ id: crypto.randomUUID(), asset_id: row["id"], ...b })));
        changes["boats"] = boats;
      }
      // A crew member's website lists, changed with their profile.
      if (table === "crew_members" && changes["website_lists"]) {
        const nested = changes["website_lists"] as { create: Row[]; delete: string[] };
        changes["website_lists"] = [
          ...(row["website_lists"] as Row[]).filter((l) => !nested.delete.includes(l["id"] as string)),
          ...nested.create.map((l) => ({ id: crypto.randomUUID(), section_id: null, program_group_id: null, ...l })),
        ];
      }
      // A position's qualifications, changed with it.
      if (table === "crew_positions" && changes["qualifications"]) {
        const nested = changes["qualifications"] as { create: Row[]; delete: string[] };
        changes["qualifications"] = [
          ...(row["qualifications"] as Row[]).filter((q) => !nested.delete.includes(q["id"] as string)),
          ...nested.create.map((q) => ({ id: crypto.randomUUID(), ...q })),
        ];
      }
      if (table === "offerings" && "session_id" in changes) {
        changes["session_id"] = sessionRow(changes["session_id"]);
      }
      // A picked school is saved by its id, and read back with its name, as Directus expands the relation.
      if (changes["school_id"]) {
        changes["school_id"] = rosterTables["schools"]!.find((s) => s["id"] === changes["school_id"]) ?? null;
      }
      Object.assign(row, changes);
      return HttpResponse.json({ data: row });
    }),
    // A new asset, with its boat details, or a new boat class.
    http.post(`${directusUrl}/items/:table`, async ({ params, request }) => {
      const table = params["table"] as string;
      const rows = writable(table);
      if (!rows) {
        // Another handler's table, such as a Financial Plan's.
        return undefined;
      }
      const body = (await request.json()) as Row;
      const row: Row = { id: crypto.randomUUID(), ...body };
      // A new crew member's person, read back with their name, as Directus expands the relation.
      if (table === "crew_members") {
        const person = crewTables["people"]!.find((p) => p["id"] === body["person_id"]);
        Object.assign(row, { website_bio: null, website_photo: null, website_lists: [], person_id: person });
      }
      if (table === "crew_positions") {
        row["qualifications"] = ((body["qualifications"] as Row[] | undefined) ?? []).map((q) => ({
          id: crypto.randomUUID(),
          ...q,
        }));
      }
      if (table === "offerings") {
        row["session_id"] = sessionRow(body["session_id"]);
      }
      if (table === "sessions" || table === "offerings") {
        row["archived_at"] = null;
      }
      if (table === "assets") {
        row["boats"] = ((body["boats"] as Row[] | undefined) ?? []).map((b) => ({
          id: crypto.randomUUID(),
          asset_id: row["id"],
          ...b,
        }));
      }
      rows.push(row);
      return HttpResponse.json({ data: row });
    }),
    http.delete(`${directusUrl}/items/:table/:id`, ({ params }) => {
      const table = params["table"] as string;
      if (table === "boats") {
        for (const asset of inventoryTables["assets"]!) {
          asset["boats"] = (asset["boats"] as Row[]).filter((b) => b["id"] !== params["id"]);
        }
      }
      const rows = writable(table);
      if (!rows) {
        return undefined;
      }
      const at = rows.findIndex((r) => r["id"] === params["id"]);
      if (at < 0) {
        return forbidden();
      }
      rows.splice(at, 1);
      return new HttpResponse(null, { status: 204 });
    }),
    // A photo, made up from its id, and a new one uploaded.
    http.get(
      `${directusUrl}/assets/:id`,
      ({ params }) => new HttpResponse(photo(params["id"] as string), { headers: { "Content-Type": "image/svg+xml" } }),
    ),
    http.post(`${directusUrl}/files`, () => HttpResponse.json({ data: { id: crypto.randomUUID() } })),
    http.get(`${directusUrl}/frozen-plans/engine`, () => HttpResponse.json({ platform_version: engine })),
    // A draft recalculated with today's engine. Made up, they come out the same.
    http.post(`${directusUrl}/frozen-plans/drafts/:id/results`, ({ params }) => {
      const set = tables["financial_plans"]!.find((s) => s["id"] === params["id"]);
      if (set?.["status"] !== "draft") {
        return forbidden();
      }
      for (const row of tables["plan_results"]!.filter((r) => r["financial_plan_id"] === set["id"])) {
        row["platform_version"] = engine;
        row["calculated_at"] = new Date().toISOString();
      }
      return HttpResponse.json({ written: true });
    }),
    // A new Financial Plan, with its parent's plans and their rows copied in, as platform's hook copies them.
    http.post(`${directusUrl}/items/financial_plans`, async ({ request }) => {
      const row = addFinancialPlan({ ...((await request.json()) as Row), status: "draft" });
      return HttpResponse.json({ data: row });
    }),
    // A checkpoint of a draft, as platform saves one.
    http.post(`${directusUrl}/frozen-plans/drafts/:id/checkpoints`, async ({ params, request }) => {
      const draft = tables["financial_plans"]!.find((s) => s["id"] === params["id"]);
      if (draft?.["status"] !== "draft") {
        return forbidden();
      }
      const { note } = (await request.json()) as { note: string };
      const row = addFinancialPlan({
        id: crypto.randomUUID(),
        name: draft["name"],
        note,
        status: "checkpoint",
        parent_id: draft["id"],
      });
      return HttpResponse.json({ id: row["id"] });
    }),
  ];
}
