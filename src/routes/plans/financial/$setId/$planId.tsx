import { createFileRoute, redirect } from "@tanstack/react-router";
import { PlanReport } from "../-plan-report";

/** The calendar's day, kept in the address, on the Calendar and on a program area's report. */
export interface CalendarSearch {
  day?: string;
}

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export const Route = createFileRoute("/plans/financial/$setId/$planId")({
  validateSearch: (search: Record<string, unknown>): CalendarSearch => ({
    ...(isDay(search["day"]) && { day: search["day"] }),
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
