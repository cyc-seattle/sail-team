import {
  termName,
  type BlockActivity,
  type CatalogDifference,
  type ScheduleDay,
  type SyncOffering,
  type SyncSession,
  type SyncTerm,
  type TermRef,
} from "@cyc-seattle/platform/planning";
import { formatCents } from "./money.ts";

// The plan-to-catalog sync's review (cyc-seattle/platform#395): what the frozen plan in force lacks in the catalog,
// as rows a Catalog Writer ticks and applies: the plan's terms first, then its sessions, then its offerings, grouped by
// program area, then Clubspot camp, then offering, then its activity blocks. It makes the catalog terms, sessions and
// offerings the plan has none of yet, and writes each one's id back to the plan (cyc-seattle/platform#430, #457).

type Planned = { plan_session_ids: string[]; name: string; starts_on: string; ends_on: string };

/**
 * One thing the sync would change in the catalog. Skipped plan activities, sessions whose plans disagree, and
 * offerings it can't make are listed, but can't be ticked.
 */
export type SyncRow =
  | {
      kind: "make-term";
      id: string;
      plan_term_id: string;
      year: number;
      name: string | null;
      starts_on: string;
      ends_on: string;
    }
  | { kind: "link-term"; id: string; plan_term_id: string; year: number; name: string | null; term_id: string }
  | { kind: "term-field"; id: string; term_id: string; field: "starts_on" | "ends_on"; plan: string; catalog: string }
  | { kind: "offering-term"; id: string; offering_id: string; plan: TermRef; catalog: string | null; names: TermNames }
  | ({ kind: "make-session"; id: string; key: string } & Planned)
  | ({ kind: "link-session"; id: string; session: SyncSession } & Planned)
  | {
      kind: "session-field";
      id: string;
      session_id: string;
      field: "name" | "starts_on" | "ends_on";
      plan: string;
      catalog: string | null;
    }
  | { kind: "session-conflict"; id: string; planned: Planned[] }
  | {
      kind: "make-offering";
      id: string;
      plan_offering_id: string;
      product_id: string;
      session: { session_id: string } | { make: string };
      capacity: number | null;
      price_cents: number | null;
      /** Its catalog term, or the plan term whose make makes it. */
      term: TermRef | null;
      /** That term's name, such as "2026 Fall". */
      term_name: string | null;
      schedule: ScheduleDay[];
      adds: { date: string; start_time: string; end_time: string }[];
    }
  | { kind: "link-offering"; id: string; plan_offering_id: string; offering_id: string }
  | { kind: "blocked"; id: string; reason: "no product" | "no session" | "no term" }
  | {
      kind: "field";
      id: string;
      offering_id: string;
      field: "capacity" | "price_cents";
      plan: number | null;
      catalog: number | null;
    }
  | { kind: "schedule"; id: string; offering_id: string; plan: ScheduleDay[]; catalog: ScheduleDay[] }
  | { kind: "add-activity"; id: string; offering_id: string; date: string; start_time: string; end_time: string }
  | {
      kind: "change-activity";
      id: string;
      activity_id: string;
      date: string;
      start_time: string;
      end_time: { catalog: string; plan: string };
      restore: boolean;
    }
  | { kind: "archive-activity"; id: string; activity_id: string; date: string; start_time: string }
  | { kind: "archive-offering"; id: string; offering_id: string; registrations: number }
  | { kind: "skipped"; id: string; date: string }
  | { kind: "make-block"; id: string; date: string; name: string; activities: BlockActivity[] }
  | { kind: "block-name"; id: string; block_id: string; plan: string; catalog: string | null }
  | { kind: "restore-block"; id: string; block_id: string }
  | { kind: "join-block"; id: string; block_id: string; activity: BlockActivity }
  | { kind: "leave-block"; id: string; block_id: string; activity: BlockActivity }
  | { kind: "archive-block"; id: string; block_id: string }
  | { kind: "block-warning"; id: string; dates: string[] };

export interface SyncOfferingGroup {
  /** Its catalog offering, or its plan offering's id when it has none yet. */
  key: string;
  /** Its product's name, then its own, such as "Guppies Week 3". */
  label: string;
  /** Its program, and that program's color in the catalog, for its place on the calendar. */
  product_id: string | null;
  /** Its first and last days, or none. */
  starts_on: string | null;
  ends_on: string | null;
  /** Its session's rows first, when the sync makes, links or changes its session, then its own. */
  rows: SyncRow[];
}

/** A catalog session the sync makes, links or changes, or whose planned sessions disagree. */
export interface SyncSessionGroup {
  key: string;
  /** Its name and dates, such as "Week 3, Mon, Jul 5 to Fri, Jul 9". */
  label: string;
  /** A term's name, such as "2027 Summer". */
  name?: string;
  /** What the plan sells in it, by program area, such as "Summer: Guppies Sailing, Youth Beginner". */
  what?: string;
  rows: SyncRow[];
}

/** A catalog block the sync makes, changes or archives, or a plan block it warns of. */
export interface SyncBlockGroup {
  key: string;
  /** Its name and day, such as "Doublehanded practice, Tue, Jun 22". */
  label: string;
  date: string;
  rows: SyncRow[];
}

export interface SyncCampGroup {
  /** The Clubspot camp it's sold in; none for "No camp yet". */
  camp: { id: string; name: string } | null;
  offerings: SyncOfferingGroup[];
}

export interface SyncAreaGroup {
  /** The product's program area; none for a product in no area. */
  area: { id: string; name: string } | null;
  camps: SyncCampGroup[];
}

/** A term's name, such as "2026 Fall", by its catalog id or, for one the sync makes, its plan term's. */
export type TermNames = Map<string, string>;

export interface SyncNames {
  /** The year's catalog terms, and the plan in force's terms, which name the terms the sync makes. */
  terms?: SyncTerm[];
  planTerms?: { id: string; name: string | null }[];
  year?: number;
  products: { id: string; name: string; program_area_id: string | null }[];
  areas: { id: string; name: string }[];
  camps: { id: string; name: string }[];
  /** The plan in force's planned sessions, which name its offerings with no catalog offering yet. */
  planSessions: { id: string; name: string; starts_on: string; ends_on?: string | null }[];
  /** Its plan offerings with no catalog offering yet, and their planned sessions. */
  planOfferings: { id: string; product_id: string | null; plan_session_id: string | null }[];
  /** The catalog sessions it links to. */
  sessions: SyncSession[];
  /** The catalog offerings it plans, which name the activities a block holds. */
  offerings?: (Pick<SyncOffering, "id" | "product_id" | "name"> & Partial<Pick<SyncOffering, "session_id">>)[];
}

/** An offering's name after its product's, unless it already starts with it. */
export function offeringLabel(offering: Pick<SyncOffering, "name" | "product_id">, names: SyncNames): string {
  const product = names.products.find((p) => p.id === offering.product_id)?.name;
  const own = offering.name ?? product ?? "";
  if (product === undefined || own === product || own.startsWith(`${product} `)) return own;
  return `${product} ${own}`;
}

type Ready = CatalogDifference;

/** Each term's name, such as "2026 Fall", by catalog id, and by plan term id for those the sync makes. */
export function termNames(names: SyncNames): TermNames {
  return new Map([
    ...(names.terms ?? []).map((t) => [t.id, termName(t.year, t.name)] as const),
    ...(names.year === undefined
      ? []
      : (names.planTerms ?? []).map((t) => [t.id, termName(names.year!, t.name)] as const)),
  ]);
}

const refName = (ref: TermRef | null, names: TermNames) =>
  ref === null ? null : (names.get("term_id" in ref ? ref.term_id : ref.make) ?? null);

/** The plan's terms as rows, one group for each catalog term to make, link, or change, which apply first. */
export function termGroups(difference: Ready): SyncSessionGroup[] {
  return (difference.terms ?? []).map((d) => {
    const name = termName(d.planned.year, d.planned.name);
    const label = `${name}, ${span(d.planned)}`;
    const fields = (term: SyncTerm) =>
      d.kind === "make"
        ? []
        : d.fields.map((f): SyncRow => ({
            kind: "term-field",
            id: `term:${term.id}:${f.field}`,
            term_id: term.id,
            ...f,
          }));
    switch (d.kind) {
      case "make":
        return {
          key: `make:${d.planned.plan_term_id}`,
          label,
          name,
          rows: [{ kind: "make-term", id: `term:make:${d.planned.plan_term_id}`, ...d.planned }],
        };
      case "link":
        return {
          key: `link:${d.term.id}`,
          label,
          name,
          rows: [
            {
              kind: "link-term",
              id: `term:link:${d.term.id}`,
              plan_term_id: d.planned.plan_term_id,
              year: d.planned.year,
              name: d.planned.name,
              term_id: d.term.id,
            },
            ...fields(d.term),
          ],
        };
      case "change":
        return { key: d.term.id, label, name, rows: fields(d.term) };
    }
  });
}

const dates = (p: { starts_on: string | null; ends_on: string | null }) =>
  p.starts_on === null ? "no dates" : `${day(p.starts_on)} to ${p.ends_on === null ? "?" : day(p.ends_on)}`;

/** The plan's sessions as rows, one group for each catalog session to make, link, change, or that's in dispute. */
/** The products the plan offers in planned sessions, by program area, such as "Summer: Guppies Sailing, Teen Sailing". */
export function sessionContents(planSessionIds: string[], names: SyncNames | undefined): string {
  if (names === undefined) return "";
  const products = new Set(
    names.planOfferings
      .filter((o) => o.plan_session_id !== null && planSessionIds.includes(o.plan_session_id))
      .flatMap((o) => (o.product_id ? [o.product_id] : [])),
  );
  const byArea = new Map<string, string[]>();
  for (const p of names.products.filter((p) => products.has(p.id))) {
    const area = names.areas.find((a) => a.id === p.program_area_id)?.name ?? "";
    byArea.set(area, [...(byArea.get(area) ?? []), p.name]);
  }
  return [...byArea]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([area, list]) => `${area ? `${area}: ` : ""}${list.sort().join(", ")}`)
    .join("; ");
}

export function sessionGroups(difference: Ready, names?: SyncNames): SyncSessionGroup[] {
  return difference.sessions.map((d) => ({ ...sessionGroup(d), what: sessionContents(planSessionIds(d), names) }));
}

/** The sessions no offering in `groups` shows, so they're listed on their own, with what they sell. */
export function sessionsOutside(difference: Ready, groups: SyncAreaGroup[], names?: SyncNames): SyncSessionGroup[] {
  const shown = new Set(
    groups.flatMap((a) => a.camps.flatMap((c) => c.offerings.flatMap((o) => o.rows.map((r) => r.id)))),
  );
  return sessionGroups(difference, names).filter((g) => !g.rows.some((r) => shown.has(r.id)));
}

const planSessionIds = (d: Ready["sessions"][number]): string[] =>
  d.kind === "change"
    ? d.plan_session_ids
    : d.kind === "conflict"
      ? d.planned.flatMap((p) => p.plan_session_ids)
      : d.planned.plan_session_ids;

function sessionGroup(d: Ready["sessions"][number]): SyncSessionGroup {
  {
    switch (d.kind) {
      case "make":
        return {
          key: `make:${d.planned.key}`,
          label: `${d.planned.name}, ${dates(d.planned)}`,
          rows: [{ kind: "make-session", id: `session:make:${d.planned.key}`, ...d.planned }],
        };
      case "link":
        return {
          key: `link:${d.session.id}`,
          label: `${d.planned.name}, ${dates(d.planned)}`,
          rows: [{ kind: "link-session", id: `session:link:${d.session.id}`, ...d.planned, session: d.session }],
        };
      case "change":
        return {
          key: d.session.id,
          label: `${d.session.name}, ${dates(d.session)}`,
          rows: d.fields.map((f) => ({
            kind: "session-field" as const,
            id: `session:${d.session.id}:${f.field}`,
            session_id: d.session.id,
            ...f,
          })),
        };
      case "conflict":
        return {
          key: d.session.id,
          label: `${d.session.name}, ${dates(d.session)}`,
          rows: [{ kind: "session-conflict", id: `session:${d.session.id}:conflict`, planned: d.planned }],
        };
    }
  }
}

interface OfferingRows {
  key: string;
  product_id: string | null;
  /** Its name after its product's, and its camp and first and last days. */
  name: string | null;
  camp_id: string | null;
  starts_on: string | null;
  ends_on: string | null;
  /** Its planned session, or its catalog session, which a session's rows go with. */
  plan_session_id: string | null;
  session_id: string | null;
  rows: SyncRow[];
}

/** The difference's offerings as rows, by offering. */
function rowsOf(difference: Ready, names: SyncNames): OfferingRows[] {
  const out: OfferingRows[] = [];
  const terms = termNames(names);
  const catalog = (o: SyncOffering, rows: SyncRow[]) => {
    const session = names.sessions.find((s) => s.id === o.session_id);
    out.push({
      key: o.id,
      product_id: o.product_id,
      name: o.name,
      camp_id: session?.clubspot_camp_id ?? o.clubspot_camp_id ?? null,
      starts_on: session?.starts_on ?? o.starts_on,
      ends_on: session?.ends_on ?? o.ends_on,
      plan_session_id: null,
      session_id: o.session_id,
      rows,
    });
  };
  const planned = (planOfferingId: string, rows: SyncRow[]) => {
    const po = names.planOfferings.find((o) => o.id === planOfferingId);
    const session = names.planSessions.find((s) => s.id === po?.plan_session_id);
    const actual = names.sessions.find(
      (s) =>
        s.id ===
        rows.flatMap((r) => (r.kind === "make-offering" && "session_id" in r.session ? [r.session.session_id] : []))[0],
    );
    const adds = rows.flatMap((r) => (r.kind === "make-offering" ? r.adds.map((a) => a.date) : [])).sort();
    out.push({
      key: planOfferingId,
      product_id: po?.product_id ?? null,
      name: session?.name ?? null,
      camp_id: actual?.clubspot_camp_id ?? null,
      starts_on: session?.starts_on ?? adds[0] ?? null,
      ends_on: session?.ends_on ?? adds.at(-1) ?? null,
      plan_session_id: po?.plan_session_id ?? null,
      session_id: actual?.id ?? null,
      rows,
    });
  };
  for (const m of difference.makes) {
    if (m.kind === "link") {
      planned(m.plan_offering_id, [
        {
          kind: "link-offering",
          id: `${m.plan_offering_id}:link`,
          plan_offering_id: m.plan_offering_id,
          offering_id: m.offering.id,
        },
      ]);
      continue;
    }
    const id = m.plan_offering_id;
    planned(id, [
      {
        kind: "make-offering",
        id: `${id}:make`,
        plan_offering_id: id,
        product_id: m.product_id,
        session: m.session,
        capacity: m.capacity,
        price_cents: m.price_cents,
        term: m.term ?? null,
        term_name: refName(m.term ?? null, terms),
        schedule: m.schedule,
        adds: m.adds.map(({ date, start_time, end_time }) => ({ date, start_time, end_time })),
      },
      ...m.skipped.map((s): SyncRow => ({ kind: "skipped", id: `${id}:skip:${s.plan_activity_id}`, date: s.date })),
    ]);
  }
  for (const b of difference.blocked) {
    planned(b.plan_offering_id, [{ kind: "blocked", id: `${b.plan_offering_id}:blocked`, reason: b.reason }]);
  }
  for (const d of difference.offerings) {
    const id = d.offering.id;
    catalog(d.offering, [
      ...(d.term
        ? [{ kind: "offering-term", id: `${id}:term`, offering_id: id, ...d.term, names: terms } as SyncRow]
        : []),
      ...d.fields.map((f): SyncRow => ({ kind: "field", id: `${id}:${f.field}`, offering_id: id, ...f })),
      ...(d.schedule ? [{ kind: "schedule", id: `${id}:schedule`, offering_id: id, ...d.schedule } as SyncRow] : []),
      ...d.adds.map((a): SyncRow => ({
        kind: "add-activity",
        id: `${id}:add:${a.date}:${a.start_time}`,
        offering_id: id,
        date: a.date,
        start_time: a.start_time,
        end_time: a.end_time,
      })),
      ...d.changes.map((c): SyncRow => ({ kind: "change-activity", id: `${id}:change:${c.activity_id}`, ...c })),
      ...d.archives.map((a): SyncRow => ({ kind: "archive-activity", id: `${id}:archive:${a.activity_id}`, ...a })),
      ...d.skipped.map((s): SyncRow => ({ kind: "skipped", id: `${id}:skip:${s.plan_activity_id}`, date: s.date })),
    ]);
  }
  for (const o of difference.archives) {
    catalog(o, [
      { kind: "archive-offering", id: `${o.id}:archive`, offering_id: o.id, registrations: o.confirmed_count },
    ]);
  }
  return out;
}

const byName = <T extends { name: string } | null>(a: T, b: T) =>
  a === null ? 1 : b === null ? -1 : a.name.localeCompare(b.name);

/** The catalog session a session's rows make, link or change, and the planned sessions they're for. */
function sessionOf(d: Ready["sessions"][number]): { session_id: string | null; plan_session_ids: string[] } {
  return { session_id: d.kind === "make" ? null : d.session.id, plan_session_ids: planSessionIds(d) };
}

/** Whether a session's rows go with an offering: it's the offering's planned session, or its catalog session. */
const inSession = (s: ReturnType<typeof sessionOf>, o: Pick<OfferingRows, "plan_session_id" | "session_id">) =>
  (o.plan_session_id !== null && s.plan_session_ids.includes(o.plan_session_id)) ||
  (o.session_id !== null && s.session_id === o.session_id);

/**
 * The difference's offerings grouped by program area, then Clubspot camp ("No camp yet" last), then offering. A session
 * the sync makes, links or changes is shown in each offering in it, before the offering's own rows; one shared by
 * several offerings is one row, which applies once.
 */
export function syncGroups(difference: Ready, names: SyncNames): SyncAreaGroup[] {
  const areas = new Map<string, SyncAreaGroup>();
  const sessions = difference.sessions.map((d) => ({ ...sessionOf(d), rows: sessionGroup(d).rows }));
  const offerings = rowsOf(difference, names);
  // A session with none of its offerings in the difference brings in the offerings in it, with only its rows.
  for (const s of sessions.filter((s) => !offerings.some((o) => inSession(s, o)))) {
    for (const po of names.planOfferings.filter(
      (o) => o.plan_session_id !== null && s.plan_session_ids.includes(o.plan_session_id),
    )) {
      const session = names.planSessions.find((p) => p.id === po.plan_session_id);
      offerings.push({
        key: po.id,
        product_id: po.product_id,
        name: session?.name ?? null,
        camp_id: null,
        starts_on: session?.starts_on ?? null,
        ends_on: session?.ends_on ?? null,
        plan_session_id: po.plan_session_id,
        session_id: null,
        rows: [],
      });
    }
    for (const o of (names.offerings ?? []).filter((o) => s.session_id !== null && o.session_id === s.session_id)) {
      const session = names.sessions.find((c) => c.id === o.session_id);
      offerings.push({
        key: o.id,
        product_id: o.product_id,
        name: o.name,
        camp_id: session?.clubspot_camp_id ?? null,
        starts_on: session?.starts_on ?? null,
        ends_on: session?.ends_on ?? null,
        plan_session_id: null,
        session_id: o.session_id ?? null,
        rows: [],
      });
    }
  }
  for (const o of offerings) {
    o.rows = [...sessions.filter((s) => inSession(s, o)).flatMap((s) => s.rows), ...o.rows];
  }
  for (const o of offerings) {
    const product = names.products.find((p) => p.id === o.product_id);
    const area = names.areas.find((a) => a.id === product?.program_area_id) ?? null;
    const areaGroup = areas.get(area?.id ?? "") ?? { area, camps: [] };
    areas.set(area?.id ?? "", areaGroup);
    const camp = names.camps.find((f) => f.id === o.camp_id) ?? null;
    let campGroup = areaGroup.camps.find((g) => g.camp?.id === camp?.id);
    if (campGroup === undefined) {
      campGroup = { camp, offerings: [] };
      areaGroup.camps.push(campGroup);
    }
    const label = offeringLabel({ name: o.name, product_id: o.product_id ?? "" }, names) || "Offering with no program";
    campGroup.offerings.push({
      key: o.key,
      label,
      product_id: o.product_id,
      starts_on: o.starts_on,
      ends_on: o.ends_on,
      rows: o.rows,
    });
  }
  const groups = [...areas.values()].sort((a, b) => byName(a.area, b.area));
  for (const g of groups) {
    g.camps.sort((a, b) => byName(a.camp, b.camp));
    for (const f of g.camps) {
      // By first day, with an offering that has none last, then by name.
      f.offerings.sort(
        (a, b) => (a.starts_on ?? "9999").localeCompare(b.starts_on ?? "9999") || a.label.localeCompare(b.label),
      );
    }
  }
  return groups;
}

/** The plan's blocks as rows, by catalog block, by day. */
export function blockGroups(difference: Ready): SyncBlockGroup[] {
  const groups = new Map<string, SyncBlockGroup>();
  const group = (key: string, name: string | null, date: string) => {
    const g = groups.get(key) ?? { key, label: name === null ? day(date) : `${name}, ${day(date)}`, date, rows: [] };
    groups.set(key, g);
    return g;
  };
  for (const d of difference.blocks) {
    if (d.kind === "make") {
      group(d.plan_block_id, d.name, d.date).rows.push({
        kind: "make-block",
        id: `block:make:${d.plan_block_id}`,
        date: d.date,
        name: d.name,
        activities: d.activities,
      });
    } else if (d.kind === "archive") {
      group(d.block.id, d.block.name, d.block.date).rows.push({
        kind: "archive-block",
        id: `block:${d.block.id}:archive`,
        block_id: d.block.id,
      });
    } else {
      const id = d.block.id;
      group(d.plan_block_id, d.name ?? d.block.name, d.block.date).rows.push(
        ...(d.restore ? [{ kind: "restore-block" as const, id: `block:${id}:restore`, block_id: id }] : []),
        ...(d.name === null
          ? []
          : [
              {
                kind: "block-name" as const,
                id: `block:${id}:name`,
                block_id: id,
                plan: d.name,
                catalog: d.block.name,
              },
            ]),
        ...d.joins.map((activity) => ({
          kind: "join-block" as const,
          id: `block:${id}:join:${activity.activity_id}`,
          block_id: id,
          activity,
        })),
        ...d.leaves.map((activity) => ({
          kind: "leave-block" as const,
          id: `block:${id}:leave:${activity.activity_id}`,
          block_id: id,
          activity,
        })),
      );
    }
  }
  for (const w of difference.blockWarnings) {
    group(w.plan_block_id, w.name, w.date).rows.push({
      kind: "block-warning",
      id: `block:${w.plan_block_id}:warning`,
      dates: w.activities.map((a) => a.date),
    });
  }
  return [...groups.values()].sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label));
}

const UNTICKABLE: SyncRow["kind"][] = ["skipped", "session-conflict", "blocked", "block-warning"];

/** Whether a row can be applied: a skipped plan activity, a session in dispute, or a blocked offering can't. */
export const tickable = (row: SyncRow) => !UNTICKABLE.includes(row.kind);

/** The rows ticked to start with: all but an archive of an offering with registrations, and those that can't be. */
export function ticked(rows: SyncRow[]): Set<string> {
  return new Set(
    rows.filter((r) => tickable(r) && !(r.kind === "archive-offering" && r.registrations > 0)).map((r) => r.id),
  );
}

const TERM_KINDS: SyncRow["kind"][] = ["make-term", "link-term", "term-field"];
const stage = (row: SyncRow) =>
  TERM_KINDS.includes(row.kind) ? 0 : row.kind.includes("session") ? 1 : row.kind.includes("block") ? 3 : 2;

/** The order rows apply in: terms, then sessions, so the offerings made in them find them, and blocks last. */
export const applyOrder = (rows: SyncRow[]) => [...rows].sort((a, b) => stage(a) - stage(b));

/**
 * The rows in `applyOrder`'s stages, each stage as jobs that can run side by side: an offering's new activities
 * together, as one request, and every other row alone. A stage waits for the one before it.
 */
export function applyJobs(rows: SyncRow[]): SyncRow[][][] {
  const stages = new Map<number, SyncRow[][]>();
  const activities = new Map<string, SyncRow[]>();
  for (const row of applyOrder(rows)) {
    const jobs = stages.get(stage(row)) ?? [];
    stages.set(stage(row), jobs);
    if (row.kind !== "add-activity") {
      jobs.push([row]);
      continue;
    }
    const job = activities.get(row.offering_id);
    if (job) job.push(row);
    else {
      const fresh = [row];
      activities.set(row.offering_id, fresh);
      jobs.push(fresh);
    }
  }
  return [...stages.entries()].sort(([a], [b]) => a - b).map(([, jobs]) => jobs);
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** A time as people read it, such as 4:15 pm. */
export function clock(time: string): string {
  const [h, m] = time.split(":").map(Number) as [number, number];
  const suffix = h < 12 ? "am" : "pm";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${hour} ${suffix}` : `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Weekdays as people read them: three or more in a row as a range, such as Mon–Fri, and the rest joined by &. */
function dayRuns(weekdays: number[]): string {
  const runs: number[][] = [];
  for (const w of weekdays) {
    const last = runs.at(-1);
    if (last && last.at(-1) === w - 1) last.push(w);
    else runs.push([w]);
  }
  return runs
    .flatMap((run) =>
      run.length >= 3 ? [`${WEEKDAYS[run[0]! - 1]}–${WEEKDAYS[run.at(-1)! - 1]}`] : run.map((w) => WEEKDAYS[w - 1]),
    )
    .join(" & ");
}

/** A schedule as people read it, such as "Tue & Thu 4:15–7:30 pm" or "Mon–Fri 9 am–3 pm". Days at the same times go together. */
export function scheduleText(days: ScheduleDay[]): string {
  if (days.length === 0) return "none";
  const byTimes = new Map<string, number[]>();
  for (const d of [...days].sort((a, b) => a.weekday - b.weekday)) {
    const key = `${clock(d.start_time)}–${clock(d.end_time)}`;
    byTimes.set(key, [...(byTimes.get(key) ?? []), d.weekday]);
  }
  return [...byTimes].map(([times, weekdays]) => `${dayRuns(weekdays)} ${times}`).join(", ");
}

/** A date as people read it, such as Mon, Jun 21. */
export function day(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

const FIELD_NAMES = {
  name: "Name",
  starts_on: "First day",
  ends_on: "Last day",
  capacity: "Capacity",
  price_cents: "Price",
};

function value(field: keyof typeof FIELD_NAMES, v: string | number | null): string {
  if (v === null) return "none";
  if (field === "price_cents") return formatCents(Number(v), Number(v) % 100 === 0);
  if (field === "capacity") return `${v} sailors`;
  if (field === "name") return String(v);
  return day(String(v));
}

const offeringNumbers = (capacity: number | null, price: number | null) =>
  [capacity === null ? null : `${capacity} sailors`, price === null ? null : formatCents(price, price % 100 === 0)]
    .filter(Boolean)
    .join(" · ");

const monthDay = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** A session's days, short, such as "Aug 16–20" or "Jun 28–Jul 2". */
function span(p: { starts_on: string | null; ends_on: string | null }): string {
  if (p.starts_on === null) return "no dates";
  if (p.ends_on === null || p.ends_on === p.starts_on) return monthDay(p.starts_on);
  const [from, to] = [monthDay(p.starts_on), monthDay(p.ends_on)];
  return from.split(" ")[0] === to.split(" ")[0] ? `${from}–${to.split(" ")[1]}` : `${from}–${to}`;
}

/** A block's activity as people read it, such as "Guppies Week 1, 9 am", with its day when it's another. */
export function blockActivityText(activity: BlockActivity, names?: SyncNames, blockDate?: string): string {
  const offering = names?.offerings?.find((o) => o.id === activity.offering_id);
  const label = offering === undefined || names === undefined ? "Activity" : offeringLabel(offering, names);
  const when =
    activity.date === blockDate ? clock(activity.start_time) : `${day(activity.date)}, ${clock(activity.start_time)}`;
  return `${label}, ${when}`;
}

/** What a row does, in words: what it does, and what to. Names its offerings by `names`, when given. */
export function describeRow(row: SyncRow, names?: SyncNames): { action: string; what: string } {
  switch (row.kind) {
    case "make-term":
      return { action: "Add", what: "Term" };
    case "link-term":
      return { action: "Link", what: "Term" };
    case "term-field":
      return {
        action: "Change",
        what: `${FIELD_NAMES[row.field]}: ${value(row.field, row.catalog)} → ${value(row.field, row.plan)}`,
      };
    case "offering-term":
      return {
        action: "Change",
        what: `Term: ${(row.catalog && row.names.get(row.catalog)) ?? "none"} → ${refName(row.plan, row.names) ?? "a new term"}`,
      };
    case "make-session":
      return { action: "Add", what: `Session: ${row.name}, ${span(row)}` };
    case "link-session":
      return { action: "Link", what: `Session: ${row.session.name}, ${span(row.session)}` };
    case "session-field":
      return {
        action: "Change",
        what: `Session ${FIELD_NAMES[row.field].toLowerCase()}: ${value(row.field, row.catalog)} → ${value(row.field, row.plan)}`,
      };
    case "session-conflict":
      return {
        action: "Can't sync",
        what: `Program Plans disagree: ${row.planned.map((p) => `${p.name}, ${dates(p)}`).join("; ")}`,
      };
    case "make-offering": {
      const more = [
        row.term_name,
        offeringNumbers(row.capacity, row.price_cents),
        row.schedule.length > 0 ? scheduleText(row.schedule) : null,
        row.adds.length > 0 ? plural(row.adds.length, "activity", "activities") : null,
      ]
        .filter(Boolean)
        .join(" · ");
      return { action: "Add", what: `Offering${more ? `: ${more}` : ""}` };
    }
    case "link-offering":
      return { action: "Link", what: "Offering" };
    case "blocked":
      return {
        action: "Can't sync",
        what:
          row.reason === "no product"
            ? "It has no program yet."
            : row.reason === "no session"
              ? "It isn't in a session yet."
              : "Its term isn't in the Operations Plan. Put it in one of the plan's terms.",
      };
    case "field":
      return {
        action: "Change",
        what: `${FIELD_NAMES[row.field]}: ${value(row.field, row.catalog)} → ${value(row.field, row.plan)}`,
      };
    case "schedule":
      return { action: "Change", what: `Schedule: ${scheduleText(row.catalog)} → ${scheduleText(row.plan)}` };
    case "add-activity":
      return { action: "Add", what: `${day(row.date)}, ${clock(row.start_time)}–${clock(row.end_time)}` };
    case "change-activity":
      return row.restore
        ? { action: "Bring back", what: `${day(row.date)}, ${clock(row.start_time)}–${clock(row.end_time.plan)}` }
        : {
            action: "Change",
            what: `${day(row.date)}, ${clock(row.start_time)}: ends ${clock(row.end_time.catalog)} → ${clock(row.end_time.plan)}`,
          };
    case "archive-activity":
      return { action: "Archive", what: `${day(row.date)}, ${clock(row.start_time)}` };
    case "archive-offering":
      return {
        action: "Archive",
        what:
          row.registrations > 0
            ? `Offering not in the plan in force. ${row.registrations} registered.`
            : "Offering not in the plan in force.",
      };
    case "skipped":
      return { action: "Skipped", what: `${day(row.date)}: no start or end time` };
    case "make-block":
      return {
        action: "Add",
        what: `Activity block: ${row.activities.map((a) => blockActivityText(a, names, row.date)).join("; ")}`,
      };
    case "block-name":
      return { action: "Change", what: `Name: ${row.catalog ?? "none"} → ${row.plan}` };
    case "restore-block":
      return { action: "Bring back", what: "Activity block the plan in force still has" };
    case "join-block":
      return { action: "Add", what: blockActivityText(row.activity, names) };
    case "leave-block":
      return { action: "Remove", what: blockActivityText(row.activity, names) };
    case "archive-block":
      return { action: "Archive", what: "Activity block not in the plan in force." };
    case "block-warning":
      return {
        action: "Check",
        what: `The plan has activities in this activity block on another day: ${row.dates.map(day).join(", ")}.`,
      };
  }
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
