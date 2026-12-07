import { Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Where held changes are: waiting, being applied, applied while platform calculates the numbers, or refused. */
export type ApplyStatus =
  | { kind: "idle" }
  | { kind: "applying" }
  /** `before` is the numbers' time when Apply began: newer ones mean platform has calculated them again. */
  | { kind: "recalculating" | "stuck"; before?: string | null | undefined }
  | { kind: "failed"; reason: string };

/**
 * The bar at the foot of the window while a Program Plan's report has changes to apply, or while platform calculates
 * the numbers again after Apply. Nothing shows otherwise.
 */
export function ApplyBar({
  count,
  errors,
  status,
  onApply,
  onDiscard,
}: {
  /** How many values are changed and not applied. */
  count: number;
  /** How many of them are wrong, which keeps Apply waiting. */
  errors: number;
  status: ApplyStatus;
  onApply: () => void;
  onDiscard: () => void;
}) {
  if (count === 0 && (status.kind === "idle" || status.kind === "applying")) {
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
          <span>
            {count === 1 ? "1 change to apply." : `${count} changes to apply.`}{" "}
            <span className="text-muted-foreground">The numbers don't include {count === 1 ? "it" : "them"} yet.</span>
          </span>
          {errors > 0 && (
            <span className="font-medium text-destructive">
              Fix the outlined {errors === 1 ? "value" : "values"} to apply.
            </span>
          )}
          {status.kind === "failed" && (
            <span role="alert" className="text-destructive">
              {status.reason}
            </span>
          )}
          <div className="ml-auto flex gap-2">
            <Button variant="outline" onClick={onDiscard} disabled={status.kind === "applying"}>
              Discard
            </Button>
            <Button onClick={onApply} disabled={errors > 0 || status.kind === "applying"}>
              {status.kind === "applying" ? "Applying…" : "Apply"}
            </Button>
          </div>
        </>
      ) : status.kind === "stuck" ? (
        <span role="status">Applied, but the numbers couldn't be calculated. Check the plan for a mistake.</span>
      ) : (
        <span role="status" className="inline-flex items-center gap-2">
          <Loader2Icon className="size-4 animate-spin" aria-hidden />
          Applied. Recalculating…
        </span>
      )}
    </div>
  );
}
