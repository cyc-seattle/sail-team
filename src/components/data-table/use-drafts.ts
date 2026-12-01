import { useCallback, useMemo, useState } from "react";
import {
  changesOf,
  countDrafts,
  draftErrors,
  pruneDrafts,
  setDraft,
  type Drafts,
  type RowChange,
  type Validate,
} from "./drafts";

/** Edits held over saved rows until they're saved or discarded (`./drafts.ts`). */
export function useDrafts<T extends { id: string }>(saved: T[], validate: Validate<T>) {
  const [held, setHeld] = useState<Drafts<T>>({});
  const byId = useMemo(() => new Map(saved.map((r) => [r.id, r])), [saved]);
  const drafts = useMemo(() => pruneDrafts(held, byId), [held, byId]);
  const rows = useMemo(() => saved.map((r) => (drafts[r.id] ? { ...r, ...drafts[r.id] } : r)), [saved, drafts]);
  const errors = useMemo(() => draftErrors(drafts, validate), [drafts, validate]);

  const set = useCallback(
    (id: string, field: keyof T, value: unknown) => setHeld((prev) => setDraft(prev, byId.get(id), id, field, value)),
    [byId],
  );
  const drop = useCallback(
    (id: string) =>
      setHeld((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      }),
    [],
  );

  return {
    /** Every row, with its held changes. */
    rows,
    set,
    count: countDrafts(drafts),
    errorCount: Object.keys(errors).length,
    isHeld: (id: string, field: string) => !!drafts[id] && field in drafts[id],
    errorFor: (id: string, field: string): string | undefined => errors[`${id}:${field}`],
    changes: (): RowChange<T>[] => changesOf(drafts, saved),
    /** Forgets one row's held changes, once they're saved. */
    drop,
    discard: () => setHeld({}),
  };
}
