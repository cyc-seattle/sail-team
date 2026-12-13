import type { DataColumn } from "./data-table";
import type { Validate } from "./drafts";

/** What's wrong with a new value, by each column's own check. */
export const validateBy =
  <T>(columns: DataColumn<T>[]): Validate<T> =>
  (field, value) =>
    columns.find((c) => c.id === field)?.validate?.(value) ?? null;

/** A column's check of what a Number Editor holds: a number, whole when `whole`, and not below zero. */
export const numberCheck =
  ({ whole = false, optional = true }: { whole?: boolean; optional?: boolean } = {}) =>
  (value: unknown): string | null => {
    if (value === null) return optional ? null : "Enter a number";
    if (typeof value !== "number") return "Enter a number";
    if (whole && !Number.isInteger(value)) return "Enter a whole number";
    return value < 0 ? "Can't be below zero" : null;
  };

/** A column's check of what a Percent Editor holds: a share from none to all. */
export const shareCheck =
  ({ optional = false }: { optional?: boolean } = {}) =>
  (value: unknown): string | null => {
    if (value === null) return optional ? null : "Enter a number";
    if (typeof value !== "number") return "Enter a number";
    if (value > 1) return "Can't be over 100%";
    return value < 0 ? "Can't be below zero" : null;
  };
