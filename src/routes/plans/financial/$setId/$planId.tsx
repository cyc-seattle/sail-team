import { createFileRoute, redirect } from "@tanstack/react-router";
import type { Per } from "@/model/reports";
import { PlanReport } from "../-plan-report";

/**
 * Kept in the address: the calendar's day, on the Calendar and on a program area's report, and on a program area's
 * report, whether its Offerings show their money for each participant, and what its revenue and
 * expenses are for.
 */
export interface CalendarSearch {
  day?: string;
  per?: Exclude<Per, "overall"> | undefined;
  /** What a program area's revenue and expenses show: `program:<name>` or `offering:<id>`, or the whole area. */
  for?: string | undefined;
}

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isPer = (v: unknown): v is Exclude<Per, "overall"> => v === "participant";

export const Route = createFileRoute("/plans/financial/$setId/$planId")({
  validateSearch: (search: Record<string, unknown>): CalendarSearch => ({
    ...(isDay(search["day"]) && { day: search["day"] }),
    ...(isPer(search["per"]) && { per: search["per"] }),
    ...(typeof search["for"] === "string" && /^(program|offering):/.test(search["for"]) && { for: search["for"] }),
  }),
  // The Form 990 tab is now the Overview's Revenue and expenses.
  beforeLoad: ({ params }) => {
    if (params.planId === "form-990") {
      throw redirect({
        to: "/plans/financial/$setId",
        params: { setId: params.setId },
        hash: "revenue-and-expenses",
        replace: true,
      });
    }
  },
  component: Report,
});

/**
 * One of a Financial Plan's other reports: the Calendar, Assumptions, a program area's, or Operations.
 */
function Report() {
  const { setId, planId } = Route.useParams();
  return <PlanReport setId={setId} report={planId} />;
}
