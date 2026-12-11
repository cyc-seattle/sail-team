/** The plan tables whose values a report changes, held until Apply: a Program Plan's, or the Operations Plan's. */
export type HeldTable =
  | "plan_programs"
  | "plan_bonus_owner_products"
  | "plan_boat_rates"
  | "plan_boat_provider_rates"
  | "plan_budget_lines"
  | "plan_closed_dates"
  | "plan_labor_lines"
  | "plan_offerings"
  | "plan_payroll_taxes"
  | "plan_rates"
  | "plan_revenue_charges"
  | "plan_salaried_bookings"
  | "plan_salaried_positions"
  | "plan_staff_levels";

/** A field's value; a list is a set of choices, such as the kinds of product a charge applies to. */
export type HeldValue = string | number | boolean | null | string[];

/** Whether two values are the same: lists by what they hold, in any order. */
const same = (a: HeldValue, b: HeldValue) =>
  Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && [...a].sort().join("\n") === [...b].sort().join("\n")
    : Object.is(a, b);

/** One field of one row. */
export interface FieldRef {
  table: HeldTable;
  id: string;
  field: string;
}

/** A field's change, not applied yet: what it was when first changed, and what it's to be. */
export interface Held {
  ref: FieldRef;
  was: HeldValue;
  value: HeldValue;
  /** What's wrong with the value, which keeps it from being applied. */
  error?: string;
}

/** Changes held until Apply, by `heldKey`. */
export type HeldEdits = Record<string, Held>;

export const heldKey = ({ table, id, field }: FieldRef) => `${table}/${id}/${field}`;

/**
 * `edits` with `ref` changed to `value`, or no longer changed when that's what it was. `was` is the saved value, kept
 * from the first change.
 */
export function hold(edits: HeldEdits, ref: FieldRef, was: HeldValue, value: HeldValue, error?: string): HeldEdits {
  const key = heldKey(ref);
  const first = edits[key]?.was ?? was;
  const next = { ...edits };
  if (!error && same(first, value)) {
    delete next[key];
  } else {
    next[key] = { ref, was: first, value, ...(error && { error }) };
  }
  return next;
}

/** A row added and not applied yet, whose fields are held under an id of its own until Apply creates it. */
export const newRowId = () => `new:${crypto.randomUUID()}`;
export const isNewRow = (id: string) => id.startsWith("new:");

/** The field held on a row to be removed at Apply. */
export const REMOVED = "$removed";

/** The changes held: one for each field changed, and one for each row added or removed, whatever it holds. */
export function countHeld(edits: HeldEdits): number {
  const rows = new Set<string>();
  let fields = 0;
  for (const { ref } of Object.values(edits)) {
    if (isNewRow(ref.id) || ref.field === REMOVED) rows.add(`${ref.table}/${ref.id}`);
    else if (!(`${ref.table}/${ref.id}/${REMOVED}` in edits)) fields++;
  }
  return rows.size + fields;
}
export const heldErrors = (edits: HeldEdits) => Object.values(edits).filter((h) => h.error).length;

type Row = { id: string } & Record<string, HeldValue>;

/**
 * Each table's changes, for one request of each kind per table: the rows changed, each with its changed fields; the rows
 * added, with theirs; and the ids of the rows removed. A removed row's other changes go with it.
 */
export function batchesOf(edits: HeldEdits): { table: HeldTable; rows: Row[]; added: Row[]; removed: string[] }[] {
  const tables = new Map<HeldTable, Map<string, Row>>();
  for (const { ref, value } of Object.values(edits)) {
    const rows = tables.get(ref.table) ?? new Map<string, Row>();
    tables.set(ref.table, rows);
    const row = rows.get(ref.id) ?? { id: ref.id };
    rows.set(ref.id, { ...row, [ref.field]: value });
  }
  return [...tables].map(([table, byId]) => {
    const all = [...byId.values()];
    const removed = all.filter((r) => r[REMOVED] === true && !isNewRow(r.id));
    return {
      table,
      rows: all.filter((r) => !isNewRow(r.id) && !(REMOVED in r)),
      added: all.filter((r) => isNewRow(r.id) && r[REMOVED] !== true),
      removed: removed.map((r) => r.id),
    };
  });
}

/** `edits` without those on the rows of `table` named by `ids`, once they're applied. */
export function withoutRows(edits: HeldEdits, table: HeldTable, ids: string[]): HeldEdits {
  const gone = new Set(ids);
  return Object.fromEntries(Object.entries(edits).filter(([, h]) => h.ref.table !== table || !gone.has(h.ref.id)));
}

/**
 * A number typed into a field, or what's wrong with it. Blank is none when `optional`. Commas and a dollar sign are
 * ignored, as people type them.
 */
export function parseNumber(
  text: string,
  { optional = false, whole = false, min = 0 }: { optional?: boolean; whole?: boolean; min?: number } = {},
): { value: number | null; error?: string } {
  const cleaned = text.replace(/[$,%\s]/g, "");
  if (cleaned === "") {
    return optional ? { value: null } : { value: null, error: "Enter a number" };
  }
  const n = Number(cleaned);
  if (Number.isNaN(n)) {
    return { value: null, error: "Enter a number" };
  }
  if (whole && !Number.isInteger(n)) {
    return { value: n, error: "Enter a whole number" };
  }
  if (n < min) {
    return { value: n, error: min === 0 ? "Can't be below zero" : `Must be at least ${min}` };
  }
  return { value: n };
}

/**
 * A list of notes with the one at `index` changed to `text`, or a new one added at the top when `index` is -1. Blank
 * text drops it: one note, one line.
 */
export function withNote(notes: string[], index: number, text: string): string[] {
  const line = text.replace(/\s+/g, " ").trim();
  const next = [...notes];
  if (index < 0) {
    return line ? [line, ...next] : next;
  }
  if (line) {
    next[index] = line;
  } else {
    next.splice(index, 1);
  }
  return next;
}
