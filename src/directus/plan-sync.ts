import {
  catalogDifference,
  planInForce,
  samePlannedRows,
  type CatalogDifference,
  type SyncInput,
  type SyncOffering,
  type TermRef,
} from "@cyc-seattle/platform/planning";
import { customEndpoint } from "@directus/sdk";
import { queryOptions } from "@tanstack/react-query";
import { applyJobs, type SyncNames, type SyncRow } from "@/model/plan-sync";
import { appDirectus } from "./app.ts";
import { SESSION_FIELDS, type WithSession } from "./offering-session.ts";
import { readAll } from "./plans.ts";

// The plan-to-catalog sync (cyc-seattle/platform#395): reads the plan in force for a year and the catalog it plans
// with the person's own access, and writes the rows they tick, as them.

const client = () => appDirectus().client;

interface FinancialPlanRow {
  id: string;
  name: string;
  fiscal_year: number;
  status: "draft" | "frozen";
  effective_from: string | null;
}

export type PlanSync =
  | { state: "none"; year: number; years: number[] }
  | {
      state: "ready";
      year: number;
      years: number[];
      plan: FinancialPlanRow;
      difference: CatalogDifference;
      names: SyncNames;
      /** Every plan of the year's Financial Plans, whose planned rows get the actuals' ids. */
      yearPlanIds: string[];
    };

/** Rows whose `field` is one of `ids`, a hundred ids a request, so no address grows too long. */
async function readIn<T>(table: string, field: string, ids: string[], fields: string[]): Promise<T[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));
  return (await Promise.all(chunks.map((chunk) => readAll<T>(table, { [field]: { _in: chunk } }, fields)))).flat();
}

type SessionOffering = Omit<SyncOffering, "session_id" | "name" | "clubspot_camp_id" | "starts_on" | "ends_on"> & {
  session_id: (NonNullable<WithSession["session_id"]> & { id: string }) | null;
};

/** A catalog offering as the sync reads it, with its session's name, dates and camp as its own. */
const synced = ({ session_id: session, ...offering }: SessionOffering): SyncOffering => ({
  ...offering,
  session_id: session?.id ?? null,
  name: session?.name ?? null,
  starts_on: session?.starts_on ?? null,
  ends_on: session?.ends_on ?? null,
  clubspot_camp_id: session?.clubspot_camp_id ?? null,
});

/** The years with a Financial Plan, newest first, and the one to sync first: the latest with a plan in force. */
export function yearsOf(sets: Pick<FinancialPlanRow, "fiscal_year" | "effective_from">[], today: string) {
  const years = [...new Set(sets.map((s) => s.fiscal_year))].sort((a, b) => b - a);
  const inForce = years.find(
    (y) =>
      planInForce(
        sets.filter((s) => s.fiscal_year === y),
        today,
      ) !== undefined,
  );
  return { years, first: inForce ?? years[0] };
}

/** What the plan in force for `year` lacks in the catalog, or why there's nothing to sync. */
export const planSyncQuery = (year: number | undefined, today: string) =>
  queryOptions({
    queryKey: ["plan-sync", year ?? "first", today],
    queryFn: async (): Promise<PlanSync> => {
      const all = await readAll<FinancialPlanRow>("financial_plans", undefined, [
        "id",
        "name",
        "fiscal_year",
        "status",
        "effective_from",
      ]);
      const { years, first } = yearsOf(all, today);
      const chosen = year ?? first ?? Number(today.slice(0, 4));
      const sets = all.filter((s) => s.fiscal_year === chosen);
      const plan = planInForce(sets, today);
      if (plan === undefined) return { state: "none", year: chosen, years };

      const plans = await readIn<{ id: string; financial_plan_id: string }>(
        "plans",
        "financial_plan_id",
        sets.map((s) => s.id),
        ["id", "financial_plan_id"],
      );
      const inForce = plans.filter((p) => p.financial_plan_id === plan.id).map((p) => p.id);
      const planOfferings = await readIn<SyncInput["planOfferings"][number] & { plan_id: string }>(
        "plan_offerings",
        "plan_id",
        plans.map((p) => p.id),
        ["id", "plan_id", "offering_id", "product_id", "plan_session_id", "term_id", "capacity", "price_cents"],
      );
      // Terms come first (cyc-seattle/platform#457): the plan in force's, and the catalog's for the year.
      const [planTerms, terms] = await Promise.all([
        readIn<NonNullable<SyncInput["planTerms"]>[number]>("plan_terms", "plan_id", inForce, [
          "id",
          "name",
          "starts_on",
          "ends_on",
          "term_id",
        ]),
        readAll<NonNullable<SyncInput["terms"]>[number]>("terms", { year: { _eq: chosen } }, [
          "id",
          "year",
          "name",
          "starts_on",
          "ends_on",
          "archived_at",
        ]),
      ]);
      const planSessions = await readIn<SyncInput["planSessions"][number]>("plan_sessions", "plan_id", inForce, [
        "id",
        "name",
        "starts_on",
        "ends_on",
        "session_id",
      ]);
      // A plan-only offering has no catalog offering yet (cyc-seattle/platform#430).
      const offeringIds = [...new Set(planOfferings.flatMap((o) => (o.offering_id === null ? [] : [o.offering_id])))];
      const OFFERING_FIELDS = [
        "id",
        "product_id",
        "session_id.id",
        ...SESSION_FIELDS,
        "capacity",
        "price_cents",
        "archived_at",
        "confirmed_count",
        "term_id",
      ];
      const CATALOG_SESSION_FIELDS = ["id", "name", "starts_on", "ends_on", "clubspot_camp_id", "archived_at"];
      // The catalog sessions the plan links to, and those it could link to by name.
      const [linked, sameName] = await Promise.all([
        readIn<SyncInput["sessions"][number]>(
          "sessions",
          "id",
          planSessions.flatMap((s) => (s.session_id === null ? [] : [s.session_id])),
          CATALOG_SESSION_FIELDS,
        ),
        readIn<SyncInput["sessions"][number]>(
          "sessions",
          "name",
          [...new Set(planSessions.map((s) => s.name))],
          CATALOG_SESSION_FIELDS,
        ),
      ]);
      const sessions = [...new Map([...linked, ...sameName].map((s) => [s.id, s])).values()];
      const [planActivities, offerings, sessionOfferings, schedule, activities, products, areas, camps] =
        await Promise.all([
          readIn<SyncInput["planActivities"][number]>("plan_activities", "plan_id", inForce, [
            "id",
            "offering_id",
            "date",
            "start_time",
            "end_time",
            "kind",
            "block_id",
          ]),
          readIn<SessionOffering>("offerings", "id", offeringIds, OFFERING_FIELDS).then((rows) => rows.map(synced)),
          readIn<SessionOffering>(
            "offerings",
            "session_id",
            sessions.map((s) => s.id),
            OFFERING_FIELDS,
          ).then((rows) => rows.map(synced)),
          readIn<SyncInput["schedule"][number]>("offering_schedule", "offering_id", offeringIds, [
            "id",
            "offering_id",
            "weekday",
            "start_time",
            "end_time",
          ]),
          readIn<SyncInput["activities"][number]>("activities", "offering_id", offeringIds, [
            "id",
            "offering_id",
            "date",
            "start_time",
            "end_time",
            "archived_at",
            "block_id",
          ]),
          readAll<SyncNames["products"][number]>("products", undefined, ["id", "name", "program_area_id"]),
          readAll<SyncNames["areas"][number]>("program_areas", undefined, ["id", "name"]),
          readAll<SyncNames["camps"][number]>("clubspot_camps", { archived: { _eq: false } }, ["id", "name"]),
        ]);
      // The catalog blocks the activities are in, and the plan's, which the sync matches (cyc-seattle/platform#430).
      const [blocks, planBlocks] = await Promise.all([
        readIn<NonNullable<SyncInput["blocks"]>[number]>(
          "activity_blocks",
          "id",
          [...new Set(activities.flatMap((a) => (a.block_id ? [a.block_id] : [])))],
          ["id", "date", "name", "archived_at"],
        ),
        readIn<NonNullable<SyncInput["planBlocks"]>[number]>("plan_activity_blocks", "plan_id", inForce, [
          "id",
          "date",
          "name",
        ]),
      ]);
      const own = planOfferings.filter((o) => inForce.includes(o.plan_id));
      const difference = catalogDifference({
        financialPlan: plan,
        planTerms,
        terms,
        planSessions,
        planOfferings: own,
        planActivities,
        sessions,
        offerings,
        sessionOfferings: sessionOfferings.filter((o) => !offeringIds.includes(o.id)),
        schedule,
        activities,
        planBlocks,
        blocks,
      });
      return {
        state: "ready",
        year: chosen,
        years,
        plan,
        difference,
        names: {
          year: chosen,
          terms,
          planTerms,
          products,
          areas,
          camps,
          planSessions,
          planOfferings: own.filter((o) => o.offering_id === null),
          sessions,
          offerings,
        },
        yearPlanIds: plans.map((p) => p.id),
      };
    },
  });

const write = (method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown) =>
  client().request(customEndpoint({ path, method, ...(body !== undefined && { body: JSON.stringify(body) }) }));

interface PlannedRow {
  id: string;
  plan_id: string;
  copied_from_id: string | null;
}

/** What one apply shares between its rows: the terms and sessions it made, and each session make's camp. */
export interface ApplyContext {
  /** The catalog term each term make made, by its plan term's id. */
  madeTerms?: Map<string, string>;
  /** When it's applied, which stamps what it archives. */
  now: string;
  /** The camp each session make goes in, by its key; none for "No camp yet". */
  camps: Map<string, string | null>;
  /** The catalog session each session make made, by its key. */
  made: Map<string, string>;
  /** Every plan of the year's Financial Plans. */
  yearPlanIds: string[];
  /** Each planned table's rows, read once for the whole apply, which its write-backs keep up to date. */
  planned?: Map<string, Promise<(PlannedRow & Record<string, string | null>)[]>>;
}

/**
 * Writes an actual's id to `ids`, the planned rows it was made from, and to the same planned rows in each of the year's
 * other Financial Plans that have none yet: copies of them, or rows they were copied from (cyc-seattle/platform#430).
 */
async function writeBack(
  collection: "plan_sessions" | "plan_offerings",
  field: "session_id" | "offering_id",
  ids: string[],
  actual: string,
  context: Pick<ApplyContext, "yearPlanIds" | "planned">,
) {
  const { yearPlanIds } = context;
  // Every year's, so two plans copied from last year's match. Read once an apply: it's every plan's rows.
  const planned = (context.planned ??= new Map());
  if (!planned.has(collection)) {
    planned.set(
      collection,
      readAll<PlannedRow & Record<string, string | null>>(collection, undefined, [
        "id",
        "plan_id",
        "copied_from_id",
        field,
      ]),
    );
  }
  const rows = await planned.get(collection)!;
  const same = new Set(ids.flatMap((id) => samePlannedRows(rows, id)));
  const keys = rows
    .filter((r) => ids.includes(r.id) || (same.has(r.id) && yearPlanIds.includes(r.plan_id) && r[field] === null))
    .map((r) => r.id);
  await write("PATCH", `/items/${collection}`, { keys, data: { [field]: actual } });
  for (const r of rows.filter((r) => keys.includes(r.id))) r[field] = actual;
}

/** Writes a catalog term's id to the term with its name in each of the year's Financial Plans (cyc-seattle/platform#457). */
async function writeBackTerm(name: string | null, term: string, yearPlanIds: string[]) {
  const rows = await readIn<{ id: string; name: string | null; term_id: string | null }>(
    "plan_terms",
    "plan_id",
    yearPlanIds,
    ["id", "name", "term_id"],
  );
  const keys = rows.filter((r) => (r.name || null) === name && r.term_id !== term).map((r) => r.id);
  if (keys.length > 0) await write("PATCH", "/items/plan_terms", { keys, data: { term_id: term } });
}

/** A made offering's catalog term: its own, or the one a term make in this apply made. */
function termOf(ref: TermRef | null, context: ApplyContext): string | null {
  if (ref === null) return null;
  if ("term_id" in ref) return ref.term_id;
  const made = context.madeTerms?.get(ref.make);
  if (made === undefined) throw new Error("Add its term first.");
  return made;
}

/** Applies one row to the catalog, as the signed-in person, in `applyOrder`. */
export async function applyRow(row: SyncRow, context: ApplyContext): Promise<void> {
  const { now } = context;
  switch (row.kind) {
    case "make-term": {
      const made = (await write("POST", "/items/terms", {
        year: row.year,
        name: row.name,
        starts_on: row.starts_on,
        ends_on: row.ends_on,
      })) as { id: string };
      (context.madeTerms ??= new Map()).set(row.plan_term_id, made.id);
      await writeBackTerm(row.name, made.id, context.yearPlanIds);
      return;
    }
    case "link-term":
      await writeBackTerm(row.name, row.term_id, context.yearPlanIds);
      return;
    case "term-field":
      await write("PATCH", `/items/terms/${row.term_id}`, { [row.field]: row.plan });
      return;
    case "offering-term":
      await write("PATCH", `/items/offerings/${row.offering_id}`, { term_id: termOf(row.plan, context) });
      return;
    case "make-session": {
      const made = (await write("POST", "/items/sessions", {
        name: row.name,
        starts_on: row.starts_on,
        ends_on: row.ends_on,
        clubspot_camp_id: context.camps.get(row.key) ?? null,
      })) as { id: string };
      context.made.set(row.key, made.id);
      await writeBack("plan_sessions", "session_id", row.plan_session_ids, made.id, context);
      return;
    }
    case "link-session":
      await writeBack("plan_sessions", "session_id", row.plan_session_ids, row.session.id, context);
      return;
    case "session-field":
      await write("PATCH", `/items/sessions/${row.session_id}`, { [row.field]: row.plan });
      return;
    case "make-offering": {
      const sessionId = "session_id" in row.session ? row.session.session_id : context.made.get(row.session.make);
      if (sessionId === undefined) throw new Error("Add its session first.");
      const offering = (await write("POST", "/items/offerings", {
        product_id: row.product_id,
        session_id: sessionId,
        term_id: termOf(row.term, context),
        capacity: row.capacity,
        price_cents: row.price_cents,
      })) as { id: string };
      if (row.schedule.length > 0)
        await write(
          "POST",
          "/items/offering_schedule",
          row.schedule.map((d) => ({ offering_id: offering.id, ...d })),
        );
      if (row.adds.length > 0)
        await write(
          "POST",
          "/items/activities",
          row.adds.map((a) => ({ offering_id: offering.id, ...a })),
        );
      await writeBack("plan_offerings", "offering_id", [row.plan_offering_id], offering.id, context);
      return;
    }
    case "link-offering":
      await writeBack("plan_offerings", "offering_id", [row.plan_offering_id], row.offering_id, context);
      return;
    case "session-conflict":
    case "blocked":
      return;
    case "field":
      await write("PATCH", `/items/offerings/${row.offering_id}`, { [row.field]: row.plan });
      return;
    case "schedule": {
      // Replaced whole: the plan's days, in place of the catalog's.
      const was = await readAll<{ id: string }>("offering_schedule", { offering_id: { _eq: row.offering_id } }, ["id"]);
      if (was.length > 0)
        await write(
          "DELETE",
          "/items/offering_schedule",
          was.map((s) => s.id),
        );
      if (row.plan.length > 0) {
        await write(
          "POST",
          "/items/offering_schedule",
          row.plan.map((d) => ({ offering_id: row.offering_id, ...d })),
        );
      }
      return;
    }
    case "add-activity":
      await write("POST", "/items/activities", {
        offering_id: row.offering_id,
        date: row.date,
        start_time: row.start_time,
        end_time: row.end_time,
      });
      return;
    case "change-activity":
      await write("PATCH", `/items/activities/${row.activity_id}`, { end_time: row.end_time.plan, archived_at: null });
      return;
    case "archive-activity":
      await write("PATCH", `/items/activities/${row.activity_id}`, { archived_at: now });
      return;
    case "archive-offering":
      await write("PATCH", `/items/offerings/${row.offering_id}`, { archived_at: now });
      return;
    case "skipped":
    case "block-warning":
      return;
    case "make-block": {
      const made = (await write("POST", "/items/activity_blocks", { date: row.date, name: row.name })) as {
        id: string;
      };
      await write("PATCH", "/items/activities", {
        keys: row.activities.map((a) => a.activity_id),
        data: { block_id: made.id },
      });
      return;
    }
    case "block-name":
      await write("PATCH", `/items/activity_blocks/${row.block_id}`, { name: row.plan });
      return;
    case "restore-block":
      await write("PATCH", `/items/activity_blocks/${row.block_id}`, { archived_at: null });
      return;
    case "join-block":
      await write("PATCH", `/items/activities/${row.activity.activity_id}`, { block_id: row.block_id });
      return;
    case "leave-block":
      await write("PATCH", `/items/activities/${row.activity.activity_id}`, { block_id: null });
      return;
    case "archive-block":
      await write("PATCH", `/items/activity_blocks/${row.block_id}`, { archived_at: now });
      return;
  }
}

/** How many jobs of a stage run at once: enough to hide each request's wait, few enough not to crowd Directus. */
const AT_ONCE = 4;

/**
 * Applies rows in `applyJobs`' stages, a few jobs at a time, an offering's new activities in one request, and gives
 * back each row that failed, with why.
 */
export async function applyRows(
  rows: SyncRow[],
  context: ApplyContext,
  /** Told how many rows are done, applied or failed, after each job. */
  onProgress?: (done: number) => void,
): Promise<Map<string, string>> {
  const failed = new Map<string, string>();
  let done = 0;
  const run = async (job: SyncRow[]) => {
    try {
      if (job[0]!.kind === "add-activity") {
        await write(
          "POST",
          "/items/activities",
          job.map((r) => {
            const a = r as Extract<SyncRow, { kind: "add-activity" }>;
            return { offering_id: a.offering_id, date: a.date, start_time: a.start_time, end_time: a.end_time };
          }),
        );
      } else {
        await applyRow(job[0]!, context);
      }
    } catch (error) {
      for (const r of job) failed.set(r.id, error instanceof Error ? error.message : String(error));
    }
    done += job.length;
    onProgress?.(done);
  };
  for (const jobs of applyJobs(rows)) {
    let next = 0;
    await Promise.all(
      Array.from({ length: Math.min(AT_ONCE, jobs.length) }, async () => {
        while (next < jobs.length) await run(jobs[next++]!);
      }),
    );
  }
  return failed;
}
