/** Changed fields held over saved rows, by row id. A field is held only while it differs from what's saved. */
export type Drafts<T> = Record<string, Partial<T>>;

/** One row with held changes, ready to save. */
export interface RowChange<T> {
  saved: T;
  next: T;
  fields: (keyof T)[];
}

/** What's wrong with a field's new value, or null. */
export type Validate<T> = (field: keyof T, value: unknown) => string | null;

/** `drafts` with `row`'s `field` set to `value`, or cleared when that's what's saved. */
export function setDraft<T extends { id: string }>(
  drafts: Drafts<T>,
  saved: T | undefined,
  id: string,
  field: keyof T,
  value: unknown,
): Drafts<T> {
  const row = { ...drafts[id] } as Partial<T>;
  if (saved && Object.is(saved[field], value)) {
    delete row[field];
  } else {
    row[field] = value as T[keyof T];
  }
  const next = { ...drafts, [id]: row };
  if (Object.keys(row).length === 0) {
    delete next[id];
  }
  return next;
}

/**
 * Only the held fields that still differ from `saved`, for rows that still exist. A row saved elsewhere, such as in a
 * dialog, or deleted, drops its held fields that no longer change anything.
 */
export function pruneDrafts<T extends { id: string }>(drafts: Drafts<T>, saved: Map<string, T>): Drafts<T> {
  const out: Drafts<T> = {};
  for (const [id, draft] of Object.entries(drafts)) {
    const row = saved.get(id);
    if (!row) {
      continue;
    }
    const kept = Object.fromEntries(
      Object.entries(draft).filter(([field, value]) => !Object.is(row[field as keyof T], value)),
    ) as Partial<T>;
    if (Object.keys(kept).length > 0) {
      out[id] = kept;
    }
  }
  return out;
}

/** How many fields are held, across every row. */
export const countDrafts = <T>(drafts: Drafts<T>) =>
  Object.values(drafts).reduce((n, d) => n + Object.keys(d as object).length, 0);

/** What's wrong with each held field, by `id:field`. */
export function draftErrors<T>(drafts: Drafts<T>, validate: Validate<T>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, draft] of Object.entries(drafts)) {
    for (const [field, value] of Object.entries(draft as object)) {
      const error = validate(field as keyof T, value);
      if (error) {
        out[`${id}:${field}`] = error;
      }
    }
  }
  return out;
}

/** Each row with held changes, in the order of `saved`. */
export function changesOf<T extends { id: string }>(drafts: Drafts<T>, saved: T[]): RowChange<T>[] {
  return saved.flatMap((row) => {
    const draft = drafts[row.id];
    return draft ? [{ saved: row, next: { ...row, ...draft }, fields: Object.keys(draft) as (keyof T)[] }] : [];
  });
}
