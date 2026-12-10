import { createFileRoute } from "@tanstack/react-router";
import type { Per } from "@/model/reports";
import { PlanReport } from "../-plan-report";

/** Whether Programs shows its money for each participant or participant-hour, rather than in all. */
export interface OverviewSearch {
  per?: Exclude<Per, "overall"> | undefined;
}

export const Route = createFileRoute("/plans/financial/$setId/")({
  validateSearch: (search: Record<string, unknown>): OverviewSearch => ({
    ...((search["per"] === "participant" || search["per"] === "hour") && { per: search["per"] }),
  }),
  component: Overview,
});

/** A Financial Plan opens on its Overview. */
function Overview() {
  const { setId } = Route.useParams();
  return <PlanReport setId={setId} report="overview" />;
}
