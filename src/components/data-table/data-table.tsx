import {
  createColumnHelper,
  createSortedRowModel,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon, ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { RowChange } from "./drafts";
import { EditableCell } from "./editable-cell";
import type { Editor, Move } from "./editors";
import { useDrafts } from "./use-drafts";

export type { RowChange } from "./drafts";
export type { Editor } from "./editors";

/** One column of a Data Table: a field of the row, how it shows, and how it's changed. */
export interface DataColumn<T> {
  id: Extract<keyof T, string>;
  header: string;
  /** How the value shows. Without it, the value as text. */
  render?: (row: T) => ReactNode;
  /** What it sorts by, when that isn't the value itself, such as a class's name for its id. */
  sortValue?: (row: T) => string | number;
  /** How this row's cell is changed, or nothing when it can't be. */
  editor?: (row: T) => Editor | undefined;
  /** What's wrong with a new value, or null. */
  validate?: (value: unknown) => string | null;
  /** Right-aligned, in tabular figures, and sorted as a number. */
  numeric?: boolean;
  /** What each group's and the whole table's rows add up to, shown under this column. */
  total?: (rows: T[]) => ReactNode;
  /** Stays put while the rest scrolls sideways. */
  pinned?: boolean;
  className?: string;
}

const features = tableFeatures({
  rowSortingFeature,
  rowSelectionFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
});

type Cell = { rowId: string; colId: string };

const SELECT = "__select";
const ACTIONS = "__actions";

/**
 * A table people edit in place, like a spreadsheet. Rows are grouped, each group with its count and totals, and opens
 * and closes; headers sort. Click a cell, or press Enter or F2 on it, to change it; arrows, Tab and Shift+Tab move
 * between cells, Enter holds the change and moves down, and Escape cancels. Changes are held, tinted, until Save in
 * the bar at the foot, or Discard. A wrong value is outlined with the reason, and Save waits until it's fixed. Tick
 * rows to act on several at once (`bulkActions`). Without `editable`, it's read only, with no ticks.
 *
 * It knows nothing of where rows come from: `onSaveRow` saves one row's changes, and throws to keep them.
 */
export function DataTable<T extends { id: string }>({
  label,
  rows: saved,
  show = () => true,
  columns,
  groupBy,
  groupLabel,
  rowLabel,
  editable,
  rowActions,
  bulkActions,
  rowClassName,
  empty,
  reasonOf = (error) => (error instanceof Error ? error.message : "That didn't work. Try again."),
  onSaveRow,
  onHeldChange,
}: {
  label: string;
  /** Every row, as saved. Changes to rows `show` hides are kept, and saved with the rest. */
  rows: T[];
  show?: (row: T) => boolean;
  columns: DataColumn<T>[];
  /** What rows are grouped by. Groups come in the order they first appear in `rows`. */
  groupBy: (row: T) => string;
  groupLabel: (group: string) => string;
  /** A row's name, for screen readers and for saying which row couldn't be saved. */
  rowLabel: (row: T) => string;
  editable: boolean;
  /** The ⋯ menu at the end of a row. */
  rowActions?: (row: T) => ReactNode;
  /** Buttons for the ticked rows. `set` holds a change to a row, as editing its cell does. */
  bulkActions?: (ids: string[], set: (id: string, field: keyof T, value: unknown) => void) => ReactNode;
  rowClassName?: (row: T) => string | undefined;
  /** Shown in place of the rows when none are shown. */
  empty: ReactNode;
  /** Why a save was refused, in words a person reads. */
  reasonOf?: (error: unknown) => string;
  /** Saves one row's held changes. Throws to keep them. */
  onSaveRow: (change: RowChange<T>) => Promise<void>;
  /** How many changes are held, so the page can warn before it's left. */
  onHeldChange?: (count: number) => void;
}) {
  const validate = useCallback(
    (field: keyof T, value: unknown) => columns.find((c) => c.id === field)?.validate?.(value) ?? null,
    [columns],
  );
  const drafts = useDrafts(saved, validate);
  const [active, setActive] = useState<Cell | null>(null);
  const [editing, setEditingState] = useState<Cell | null>(null);
  // Read when focus moves a frame later, after state may have changed.
  const editingRef = useRef<Cell | null>(null);
  const setEditing = (c: Cell | null) => {
    editingRef.current = c;
    setEditingState(c);
  };
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState<{ kind: "idle" | "saving" } | { kind: "failed"; reason: string }>({
    kind: "idle",
  });
  const gridRef = useRef<HTMLTableElement>(null);

  useEffect(() => onHeldChange?.(drafts.count), [drafts.count, onHeldChange]);

  // Filtered by what's saved, so a row doesn't vanish while it's being changed.
  const shownIds = useMemo(() => new Set(saved.filter(show).map((r) => r.id)), [saved, show]);
  const data = useMemo(() => drafts.rows.filter((r) => shownIds.has(r.id)), [drafts.rows, shownIds]);

  const tableColumns = useMemo(() => {
    const col = createColumnHelper<typeof features, T>();
    return col.columns([
      ...(editable ? [col.display({ id: SELECT, enableSorting: false })] : []),
      ...columns.map((c) =>
        col.accessor((r) => c.sortValue?.(r) ?? (r[c.id] as string | number | null) ?? (c.numeric ? 0 : ""), {
          id: c.id,
          header: c.header,
          sortFn: c.numeric ? "basic" : "alphanumeric",
        }),
      ),
      col.display({ id: ACTIONS, enableSorting: false }),
    ]);
  }, [columns, editable]);

  const table = useTable({
    features,
    columns: tableColumns,
    data,
    getRowId: (r) => r.id,
    initialState: { sorting: [] },
    enableRowSelection: editable,
  });

  const leaves = table.getRowModel().rows;
  const groups = useMemo(() => {
    const order = [...new Set(saved.map(groupBy))];
    return order
      .map((key) => ({ key, rows: leaves.filter((r) => groupBy(r.original) === key) }))
      .filter((g) => g.rows.length > 0);
  }, [saved, groupBy, leaves]);
  const navigable = groups.flatMap((g) => (closed.has(g.key) ? [] : g.rows));

  const editorOf = (row: T, colId: string) =>
    editable ? columns.find((c) => c.id === colId)?.editor?.(row) : undefined;
  const editableIds = (row: T) => columns.filter((c) => editable && c.editor?.(row)).map((c) => c.id as string);
  const firstEditable = navigable.find((r) => editableIds(r.original).length > 0);
  const tabStop =
    active ?? (firstEditable ? { rowId: firstEditable.id, colId: editableIds(firstEditable.original)[0]! } : null);

  const focusCell = useCallback((c: Cell) => {
    setActive(c);
    requestAnimationFrame(() => {
      // Another cell's editor opened meanwhile, so leave focus with it.
      if (editingRef.current) {
        return;
      }
      const el = gridRef.current?.querySelector<HTMLElement>(`[data-row="${c.rowId}"] [data-col="${c.colId}"]`);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  }, []);

  const step = (from: Cell, move: Move) => {
    if (move === null) {
      return;
    }
    if (move === "stay") {
      return focusCell(from);
    }
    let r = navigable.findIndex((x) => x.id === from.rowId);
    if (r < 0) {
      return;
    }
    if (move === "down" || move === "up") {
      // The same column in the next row that can change it.
      const dir = move === "down" ? 1 : -1;
      for (let i = r + dir; i >= 0 && i < navigable.length; i += dir) {
        if (editableIds(navigable[i]!.original).includes(from.colId)) {
          return focusCell({ rowId: navigable[i]!.id, colId: from.colId });
        }
      }
      return focusCell(from);
    }
    let ids = editableIds(navigable[r]!.original);
    let c = ids.indexOf(from.colId) + (move === "right" ? 1 : -1);
    if (c >= ids.length && r < navigable.length - 1) {
      r++;
      ids = editableIds(navigable[r]!.original);
      c = 0;
    } else if (c < 0 && r > 0) {
      r--;
      ids = editableIds(navigable[r]!.original);
      c = ids.length - 1;
    }
    c = Math.max(0, Math.min(c, ids.length - 1));
    focusCell({ rowId: navigable[r]!.id, colId: ids[c]! });
  };

  const onGridKey = (e: KeyboardEvent) => {
    if (editing || !active || !(e.target as HTMLElement).matches("td")) {
      return;
    }
    const arrows: Record<string, Move> = { ArrowDown: "down", ArrowUp: "up", ArrowRight: "right", ArrowLeft: "left" };
    if (arrows[e.key]) {
      step(active, arrows[e.key]!);
    } else if (e.key === "Enter" || e.key === "F2") {
      setEditing(active);
    } else {
      return;
    }
    e.preventDefault();
  };

  const selected = table.getSelectedRowModel().rows.map((r) => r.id);
  const save = async () => {
    setSaving({ kind: "saving" });
    for (const change of drafts.changes()) {
      try {
        await onSaveRow(change);
        drafts.drop(change.saved.id);
      } catch (error) {
        setSaving({ kind: "failed", reason: `${rowLabel(change.next)}: ${reasonOf(error)}` });
        return;
      }
    }
    setSaving({ kind: "idle" });
  };

  const totals = columns.some((c) => c.total);
  // Where the group's name and the footer's Total end, and totals begin.
  const firstTotal = totals ? columns.findIndex((c) => c.total) : columns.length;
  const spanned = (editable ? 1 : 0) + firstTotal;
  const pinnedClass = (id: string) => {
    if (id === SELECT) {
      return "sticky left-0 z-10 w-10 min-w-10 bg-background in-data-[state=selected]:bg-muted";
    }
    return columns.find((c) => c.id === id)?.pinned
      ? cn("sticky z-10 bg-background in-data-[state=selected]:bg-muted", editable ? "left-10" : "left-0")
      : "";
  };
  const totalCells = (rows: T[]) => (
    <>
      {columns.slice(firstTotal).map((c) => (
        <TableCell key={c.id} className={cn("font-medium", c.numeric && "text-right tabular-nums")}>
          {c.total?.(rows)}
        </TableCell>
      ))}
      <TableCell />
    </>
  );

  return (
    <div className="grid min-w-0 gap-2">
      {editable && selected.length > 0 && bulkActions && (
        <div className="flex flex-wrap items-center gap-2 text-sm" role="toolbar" aria-label="Ticked rows">
          <span className="font-medium">{selected.length} ticked</span>
          <div className="ml-auto flex flex-wrap gap-2">
            {bulkActions(selected, drafts.set)}
            <Button variant="ghost" size="sm" onClick={() => table.resetRowSelection()}>
              Untick all
            </Button>
          </div>
        </div>
      )}
      {data.length === 0 ? (
        empty
      ) : (
        <Table ref={gridRef} role={editable ? "grid" : undefined} aria-label={label} onKeyDown={onGridKey}>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} highlight={false}>
                {hg.headers.map((h) => {
                  const c = h.column;
                  const numeric = columns.find((x) => x.id === c.id)?.numeric;
                  const sorted = c.getIsSorted();
                  return (
                    <TableHead
                      key={h.id}
                      className={cn(pinnedClass(c.id), numeric && "text-right")}
                      aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                    >
                      {c.id === SELECT ? (
                        <Checkbox
                          aria-label="Tick all"
                          checked={table.getIsAllRowsSelected()}
                          indeterminate={table.getIsSomeRowsSelected()}
                          onCheckedChange={(v) => table.toggleAllRowsSelected(!!v)}
                        />
                      ) : c.id === ACTIONS ? (
                        <span className="sr-only">Actions</span>
                      ) : (
                        <button
                          type="button"
                          className={cn(
                            "inline-flex items-center gap-1 rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                            numeric && "flex-row-reverse",
                          )}
                          onClick={c.getToggleSortingHandler()}
                        >
                          <table.FlexRender header={h} />
                          {sorted === "asc" ? (
                            <ArrowUpIcon className="size-3.5" aria-hidden />
                          ) : sorted === "desc" ? (
                            <ArrowDownIcon className="size-3.5" aria-hidden />
                          ) : (
                            <ArrowUpDownIcon className="size-3.5 text-muted-foreground" aria-hidden />
                          )}
                        </button>
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          {groups.map((g) => {
            const open = !closed.has(g.key);
            const name = groupLabel(g.key);
            const ticked = g.rows.filter((r) => r.getIsSelected()).length;
            return (
              <TableBody key={g.key}>
                <TableRow highlight={false} className="*:bg-muted">
                  {editable && (
                    <TableCell className={pinnedClass(SELECT)}>
                      <Checkbox
                        aria-label={`Tick all ${name}`}
                        checked={ticked === g.rows.length}
                        indeterminate={ticked > 0 && ticked < g.rows.length}
                        onCheckedChange={(v) => g.rows.forEach((r) => r.toggleSelected(!!v))}
                      />
                    </TableCell>
                  )}
                  <TableHead
                    scope="rowgroup"
                    colSpan={firstTotal + (totals ? 0 : 1)}
                    className={pinnedClass(columns[0]!.id)}
                  >
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      onClick={() =>
                        setClosed((prev) => {
                          const next = new Set(prev);
                          if (open) {
                            next.add(g.key);
                          } else {
                            next.delete(g.key);
                          }
                          return next;
                        })
                      }
                      aria-expanded={open}
                    >
                      {open ? (
                        <ChevronDownIcon className="size-4" aria-hidden />
                      ) : (
                        <ChevronRightIcon className="size-4" aria-hidden />
                      )}
                      {name} <span className="font-normal text-muted-foreground tabular-nums">{g.rows.length}</span>
                    </button>
                  </TableHead>
                  {totals ? totalCells(g.rows.map((r) => r.original)) : null}
                </TableRow>
                {open &&
                  g.rows.map((row) => {
                    const name = rowLabel(row.original);
                    return (
                      <TableRow
                        key={row.id}
                        data-row={row.id}
                        data-state={row.getIsSelected() ? "selected" : undefined}
                        className={rowClassName?.(row.original)}
                      >
                        {editable && (
                          <TableCell className={pinnedClass(SELECT)}>
                            <Checkbox
                              aria-label={`Tick ${name}`}
                              checked={row.getIsSelected()}
                              onCheckedChange={(v) => row.toggleSelected(!!v)}
                            />
                          </TableCell>
                        )}
                        {columns.map((c) => {
                          const here = { rowId: row.id, colId: c.id };
                          const value = row.original[c.id];
                          return (
                            <EditableCell
                              key={c.id}
                              grid={editable}
                              colId={c.id}
                              label={`${c.header} of ${name}`}
                              editor={editorOf(row.original, c.id)}
                              value={value}
                              active={active?.rowId === row.id && active.colId === c.id}
                              tabStop={tabStop?.rowId === row.id && tabStop.colId === c.id}
                              editing={editing?.rowId === row.id && editing.colId === c.id}
                              held={drafts.isHeld(row.id, c.id)}
                              error={drafts.errorFor(row.id, c.id)}
                              className={cn(pinnedClass(c.id), c.numeric && "text-right tabular-nums", c.className)}
                              onActivate={(edit) => {
                                setActive(here);
                                if (edit) {
                                  setEditing(here);
                                }
                              }}
                              onCommit={(v, move) => {
                                drafts.set(row.id, c.id, v);
                                setEditing(null);
                                step(here, move);
                              }}
                              onCancel={() => {
                                setEditing(null);
                                focusCell(here);
                              }}
                            >
                              {c.render ? c.render(row.original) : (value as ReactNode)}
                            </EditableCell>
                          );
                        })}
                        <TableCell className="text-right">{rowActions?.(row.original)}</TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            );
          })}
          {totals && (
            <TableFooter className="bg-transparent">
              <TableRow highlight={false}>
                <TableCell colSpan={spanned} className="sticky left-0 z-10 bg-background font-medium">
                  Total
                </TableCell>
                {totalCells(leaves.map((r) => r.original))}
              </TableRow>
            </TableFooter>
          )}
        </Table>
      )}
      {editable && drafts.count > 0 && (
        <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-x-3 gap-y-2 border-t bg-background py-3">
          <span role="status" className="font-medium">
            {drafts.count} unsaved {drafts.count === 1 ? "change" : "changes"}
          </span>
          {drafts.errorCount > 0 && (
            <span className="text-sm text-destructive">
              Fix the outlined {drafts.errorCount === 1 ? "cell" : "cells"} to save.
            </span>
          )}
          {saving.kind === "failed" && (
            <span role="alert" className="text-sm text-destructive">
              {saving.reason}
            </span>
          )}
          <div className="ml-auto flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                drafts.discard();
                setSaving({ kind: "idle" });
              }}
              disabled={saving.kind === "saving"}
            >
              Discard
            </Button>
            <Button onClick={save} disabled={drafts.errorCount > 0 || saving.kind === "saving"}>
              {saving.kind === "saving" ? "Working…" : "Save"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
