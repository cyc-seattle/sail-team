import { useMemo } from "react";
import { validateBy } from "@/components/data-table/checks";
import type { DataColumn, TableEdits } from "@/components/data-table/data-table";
import { heldKey, type HeldTable, type HeldValue } from "@/model/held-edits";
import { usePlanEditing } from "./plan-editing";

const ownField = (_: unknown, column: string) => column;

/**
 * A plan table's rows in a Data Table, each column a field of the table, with its changes held among the report's
 * others until Save. Nothing, so the table is read only, unless `can`. `fieldOf` names the field a column changes when
 * it isn't the column's own, such as a payroll tax's rate, which is a share of wages or an amount an hour.
 */
export function useHeldTable<T extends { id: string }>(
  table: HeldTable,
  rows: T[],
  columns: DataColumn<T>[],
  can: boolean,
  fieldOf: (row: T, column: string) => string = ownField,
): TableEdits<T> | undefined {
  const editing = usePlanEditing();
  const edits = editing?.edits;
  const held = useMemo(() => {
    const changed = new Map<string, Record<string, HeldValue>>();
    for (const { ref, value } of Object.values(edits ?? {})) {
      if (ref.table === table) changed.set(ref.id, { ...changed.get(ref.id), [ref.field]: value });
    }
    if (changed.size === 0) return rows;
    return rows.map((r) => {
      const fields = changed.get(r.id);
      if (!fields) return r;
      const next: Record<string, unknown> = { ...r };
      for (const c of columns) {
        const field = fieldOf(r, c.id);
        if (field in fields) next[c.id] = fields[field];
      }
      return next as T;
    });
  }, [rows, edits, table, columns, fieldOf]);
  if (!editing || !can) return undefined;
  const validate = validateBy(columns);
  const rowOf = (id: string) => rows.find((r) => r.id === id);
  const key = (id: string, column: string) => {
    const row = rowOf(id);
    return heldKey({ table, id, field: row ? fieldOf(row, column) : column });
  };
  return {
    rows: held,
    set: (id, column, value) => {
      const saved = rowOf(id);
      editing.hold(
        { table, id, field: saved ? fieldOf(saved, String(column)) : String(column) },
        (saved?.[column] ?? null) as HeldValue,
        value as HeldValue,
        validate(column, value) ?? undefined,
      );
    },
    isHeld: (id, column) => key(id, column) in editing.edits,
    errorFor: (id, column) => editing.edits[key(id, column)]?.error,
  };
}
