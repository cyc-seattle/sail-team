import { useMemo } from "react";
import { validateBy } from "@/components/data-table/checks";
import type { DataColumn, TableEdits } from "@/components/data-table/data-table";
import { heldKey, type HeldTable, type HeldValue } from "@/model/held-edits";
import { usePlanEditing } from "./plan-editing";

/**
 * A plan table's rows in a Data Table, each column a field of the table, with its changes held among the report's
 * others until Save. Nothing, so the table is read only, unless `can`.
 */
export function useHeldTable<T extends { id: string }>(
  table: HeldTable,
  rows: T[],
  columns: DataColumn<T>[],
  can: boolean,
): TableEdits<T> | undefined {
  const editing = usePlanEditing();
  const edits = editing?.edits;
  const held = useMemo(() => {
    const changed = new Map<string, Record<string, HeldValue>>();
    for (const { ref, value } of Object.values(edits ?? {})) {
      if (ref.table === table) changed.set(ref.id, { ...changed.get(ref.id), [ref.field]: value });
    }
    return changed.size === 0 ? rows : rows.map((r) => (changed.has(r.id) ? { ...r, ...changed.get(r.id) } : r));
  }, [rows, edits, table]);
  if (!editing || !can) return undefined;
  const validate = validateBy(columns);
  const key = (id: string, field: string) => heldKey({ table, id, field });
  return {
    rows: held,
    set: (id, field, value) => {
      const saved = rows.find((r) => r.id === id);
      editing.hold(
        { table, id, field: String(field) },
        (saved?.[field] ?? null) as HeldValue,
        value as HeldValue,
        validate(field, value) ?? undefined,
      );
    },
    isHeld: (id, field) => key(id, field) in editing.edits,
    errorFor: (id, field) => editing.edits[key(id, field)]?.error,
  };
}
