import { Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Where a page's held changes are: waiting, being saved, saved while platform calculates a plan's numbers again, or
 * refused.
 */
export type ChangesStatus =
  | { kind: "idle" }
  | { kind: "saving" }
  /** `before` is the numbers' time when Save began: newer ones mean platform has calculated them again. */
  | { kind: "recalculating" | "stuck"; before?: string | null | undefined }
  | { kind: "failed"; reason: string };

/**
 * The bar at the foot of the window while a page has changes held in its tables, the same on every page: how many,
 * Discard, and Save, which saves every table's at once. On a plan, it stays while platform calculates the numbers
 * again. Nothing shows otherwise.
 */
export function ChangesBar({
  count,
  errors,
  status,
  onSave,
  onDiscard,
}: {
  /** How many values are changed and not saved. */
  count: number;
  /** How many of them are wrong, which keeps Save waiting. */
  errors: number;
  status: ChangesStatus;
  onSave: () => void;
  onDiscard: () => void;
}) {
  if (count === 0 && (status.kind === "idle" || status.kind === "saving" || status.kind === "failed")) {
    return null;
  }
  return (
    <div
      role="region"
      aria-label="Changes"
      className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 flex md:bottom-4 flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-3 text-sm shadow-md"
    >
      {count > 0 ? (
        <>
          <span role="status" className="font-medium">
            {count === 1 ? "1 unsaved change" : `${count} unsaved changes`}
          </span>
          {errors > 0 && (
            <span className="font-medium text-destructive">
              Fix the outlined {errors === 1 ? "value" : "values"} to save.
            </span>
          )}
          {status.kind === "failed" && (
            <span role="alert" className="text-destructive">
              {status.reason}
            </span>
          )}
          <div className="ml-auto flex gap-2">
            <Button variant="outline" onClick={onDiscard} disabled={status.kind === "saving"}>
              Discard
            </Button>
            <Button onClick={onSave} disabled={errors > 0 || status.kind === "saving"}>
              {status.kind === "saving" ? "Saving…" : "Save"}
            </Button>
          </div>
        </>
      ) : status.kind === "stuck" ? (
        <span role="status">Saved, but the numbers couldn't be calculated. Check the plan for a mistake.</span>
      ) : (
        <span role="status" className="inline-flex items-center gap-2">
          <Loader2Icon className="size-4 animate-spin" aria-hidden />
          Saved. Recalculating…
        </span>
      )}
    </div>
  );
}
