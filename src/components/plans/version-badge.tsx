import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatDate } from "@/model/dates";
import { activeText, type InForce } from "@/model/financial-plans";

/** Whether a Financial Plan is a draft, frozen, or a checkpoint of a draft. */
export type VersionState = "draft" | "frozen" | "checkpoint";

const labels: Record<VersionState, string> = { draft: "Draft", frozen: "Frozen", checkpoint: "Checkpoint" };
const variants = { draft: "secondary", frozen: "outline", checkpoint: "outline" } as const;

/** Whether a Financial Plan is a draft, frozen, or a checkpoint. */
export function VersionBadge({ state }: { state: VersionState }) {
  return <Badge variant={variants[state]}>{labels[state]}</Badge>;
}

/**
 * A plan's badge, with when it's active beside it, the plan active now in bold, or, for a checkpoint, when it was
 * saved.
 */
export function PlanStatus({
  state,
  inForce,
  saved = null,
}: {
  state: VersionState;
  inForce: InForce | null;
  /** When a checkpoint was saved, and by whom when the person looking can read it. */
  saved?: { at: string | null; by: string | null } | null;
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <VersionBadge state={state} />
      {inForce && (
        <span
          className={cn("text-xs whitespace-nowrap", inForce.when === "now" ? "font-medium" : "text-muted-foreground")}
        >
          {activeText(inForce)}
        </span>
      )}
      {saved?.at && (
        <span className="text-xs whitespace-nowrap text-muted-foreground">
          Saved {formatDate(saved.at)}
          {saved.by && ` by ${saved.by}`}
        </span>
      )}
    </span>
  );
}
