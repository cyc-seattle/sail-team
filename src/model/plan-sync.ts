import type { CatalogDifference, ScheduleDay, SyncOffering, SyncSession } from "@cyc-seattle/platform/planning";
import { formatCents } from "./money.ts";

// The plan-to-catalog sync's review (cyc-seattle/platform#395): what the frozen plan in force lacks in the catalog,
// as rows a Catalog Writer ticks and applies: the plan's sessions first, then its offerings, grouped by program area,
// then registration form, then offering. It makes the catalog sessions and offerings the plan has none of yet, and
// writes each one's id back to the plan (cyc-seattle/platform#430).

type Planned = { plan_session_ids: string[]; name: string; starts_on: string; ends_on: string };

/**
 * One thing the sync would change in the catalog. Skipped plan activities, sessions whose plans disagree, and
 * offerings it can't make are listed, but can't be ticked.
 */
export type SyncRow =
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
      schedule: ScheduleDay[];
      adds: { date: string; start_time: string; end_time: string }[];
    }
  | { kind: "link-offering"; id: string; plan_offering_id: string; offering_id: string }
  | { kind: "blocked"; id: string; reason: "no product" | "no session" }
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
  | { kind: "skipped"; id: string; date: string };

export interface SyncOfferingGroup {
  /** Its catalog offering, or its plan offering's id when it has none yet. */
  key: string;
  /** Its product's name, then its own, such as "Guppies Week 3". */
  label: string;
  /** Its first day, or none. */
  starts_on: string | null;
  rows: SyncRow[];
}

/** A catalog session the sync makes, links or changes, or whose planned sessions disagree. */
export interface SyncSessionGroup {
  key: string;
  /** Its name and dates, such as "Week 3, Mon, Jul 5 to Fri, Jul 9". */
  label: string;
  rows: SyncRow[];
}

export interface SyncFormGroup {
  /** The registration form it's sold on; none for "No form yet". */
  form: { id: string; name: string } | null;
  offerings: SyncOfferingGroup[];
}

export interface SyncAreaGroup {
  /** The product's program area; none for a product in no area. */
  area: { id: string; name: string } | null;
  forms: SyncFormGroup[];
}

export interface SyncNames {
  products: { id: string; name: string; program_area_id: string | null }[];
  areas: { id: string; name: string }[];
  forms: { id: string; name: string }[];
  /** The plan in force's planned sessions, which name its offerings with no catalog offering yet. */
  planSessions: { id: string; name: string; starts_on: string }[];
  /** Its plan offerings with no catalog offering yet, and their planned sessions. */
  planOfferings: { id: string; product_id: string | null; plan_session_id: string | null }[];
  /** The catalog sessions it links to. */
  sessions: SyncSession[];
}

/** An offering's name after its product's, unless it already starts with it. */
export function offeringLabel(offering: Pick<SyncOffering, "name" | "product_id">, names: SyncNames): string {
  const product = names.products.find((p) => p.id === offering.product_id)?.name;
  const own = offering.name ?? product ?? "";
  if (product === undefined || own === product || own.startsWith(`${product} `)) return own;
  return `${product} ${own}`;
}

type Ready = Exclude<CatalogDifference, { refused: "draft" }>;

const dates = (p: { starts_on: string | null; ends_on: string | null }) =>
  p.starts_on === null ? "no dates" : `${day(p.starts_on)} to ${p.ends_on === null ? "?" : day(p.ends_on)}`;

/** The plan's sessions as rows, one group for each catalog session to make, link, change, or that's in dispute. */
export function sessionGroups(difference: Ready): SyncSessionGroup[] {
  return difference.sessions.map((d) => {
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
  });
}

interface OfferingRows {
  key: string;
  product_id: string | null;
  /** Its name after its product's, and its form and first day. */
  name: string | null;
  form_id: string | null;
  starts_on: string | null;
  rows: SyncRow[];
}

/** The difference's offerings as rows, by offering. */
function rowsOf(difference: Ready, names: SyncNames): OfferingRows[] {
  const out: OfferingRows[] = [];
  const catalog = (o: SyncOffering, rows: SyncRow[]) =>
    out.push({
      key: o.id,
      product_id: o.product_id,
      name: o.name,
      form_id: names.sessions.find((s) => s.id === o.session_id)?.registration_form_id ?? o.registration_form_id,
      starts_on: names.sessions.find((s) => s.id === o.session_id)?.starts_on ?? o.starts_on,
      rows,
    });
  const planned = (planOfferingId: string, rows: SyncRow[]) => {
    const po = names.planOfferings.find((o) => o.id === planOfferingId);
    const session = names.planSessions.find((s) => s.id === po?.plan_session_id);
    const actual = names.sessions.find(
      (s) =>
        s.id ===
        rows.flatMap((r) => (r.kind === "make-offering" && "session_id" in r.session ? [r.session.session_id] : []))[0],
    );
    out.push({
      key: planOfferingId,
      product_id: po?.product_id ?? null,
      name: session?.name ?? null,
      form_id: actual?.registration_form_id ?? null,
      starts_on: session?.starts_on ?? null,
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

/** The difference's offerings grouped by program area, then registration form ("No form yet" last), then offering. */
export function syncGroups(difference: Ready, names: SyncNames): SyncAreaGroup[] {
  const areas = new Map<string, SyncAreaGroup>();
  for (const o of rowsOf(difference, names)) {
    const product = names.products.find((p) => p.id === o.product_id);
    const area = names.areas.find((a) => a.id === product?.program_area_id) ?? null;
    const areaGroup = areas.get(area?.id ?? "") ?? { area, forms: [] };
    areas.set(area?.id ?? "", areaGroup);
    const form = names.forms.find((f) => f.id === o.form_id) ?? null;
    let formGroup = areaGroup.forms.find((g) => g.form?.id === form?.id);
    if (formGroup === undefined) {
      formGroup = { form, offerings: [] };
      areaGroup.forms.push(formGroup);
    }
    const label = offeringLabel({ name: o.name, product_id: o.product_id ?? "" }, names) || "Offering with no program";
    formGroup.offerings.push({ key: o.key, label, starts_on: o.starts_on, rows: o.rows });
  }
  const groups = [...areas.values()].sort((a, b) => byName(a.area, b.area));
  for (const g of groups) {
    g.forms.sort((a, b) => byName(a.form, b.form));
    for (const f of g.forms) {
      // By first day, with an offering that has none last, then by name.
      f.offerings.sort(
        (a, b) => (a.starts_on ?? "9999").localeCompare(b.starts_on ?? "9999") || a.label.localeCompare(b.label),
      );
    }
  }
  return groups;
}

const UNTICKABLE: SyncRow["kind"][] = ["skipped", "session-conflict", "blocked"];

/** Whether a row can be applied: a skipped plan activity, a session in dispute, or a blocked offering can't. */
export const tickable = (row: SyncRow) => !UNTICKABLE.includes(row.kind);

/** The rows ticked to start with: all but an archive of an offering with registrations, and those that can't be. */
export function ticked(rows: SyncRow[]): Set<string> {
  return new Set(
    rows.filter((r) => tickable(r) && !(r.kind === "archive-offering" && r.registrations > 0)).map((r) => r.id),
  );
}

/** The order rows apply in: sessions first, so the offerings made in them find them. */
export const applyOrder = (rows: SyncRow[]) =>
  [...rows].sort((a, b) => Number(!a.kind.includes("session")) - Number(!b.kind.includes("session")));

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
    .join(", ");

/** What a row does, in words: what it does, and what to. */
export function describeRow(row: SyncRow): { action: string; what: string } {
  switch (row.kind) {
    case "make-session":
      return { action: "Add", what: `New session for ${plural(row.plan_session_ids.length, "Program Plan")}` };
    case "link-session":
      return { action: "Link", what: "The catalog already has this session. Link the plan to it." };
    case "session-field":
      return {
        action: "Change",
        what: `${FIELD_NAMES[row.field]}: ${value(row.field, row.catalog)} to ${value(row.field, row.plan)}`,
      };
    case "session-conflict":
      return {
        action: "Can't sync",
        what: `The Program Plans don't agree: ${row.planned.map((p) => `${p.name}, ${dates(p)}`).join("; ")}. Make them match first.`,
      };
    case "make-offering": {
      const more = [
        offeringNumbers(row.capacity, row.price_cents),
        row.schedule.length > 0 ? scheduleText(row.schedule) : null,
      ]
        .filter(Boolean)
        .join(", ");
      const activities = row.adds.length > 0 ? `, with ${plural(row.adds.length, "activity", "activities")}` : "";
      return { action: "Add", what: `New offering${more ? `: ${more}` : ""}${activities}` };
    }
    case "link-offering":
      return { action: "Link", what: "The catalog already has this offering. Link the plan to it." };
    case "blocked":
      return {
        action: "Can't sync",
        what: row.reason === "no product" ? "It has no program yet." : "It isn't in a session yet.",
      };
    case "field":
      return {
        action: "Change",
        what: `${FIELD_NAMES[row.field]}: ${value(row.field, row.catalog)} to ${value(row.field, row.plan)}`,
      };
    case "schedule":
      return { action: "Change", what: `Schedule: ${scheduleText(row.catalog)} to ${scheduleText(row.plan)}` };
    case "add-activity":
      return { action: "Add", what: `${day(row.date)}, ${clock(row.start_time)}–${clock(row.end_time)}` };
    case "change-activity":
      return row.restore
        ? { action: "Bring back", what: `${day(row.date)}, ${clock(row.start_time)}–${clock(row.end_time.plan)}` }
        : {
            action: "Change",
            what: `${day(row.date)}, ${clock(row.start_time)}: ends at ${clock(row.end_time.catalog)} to ${clock(row.end_time.plan)}`,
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
  }
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
