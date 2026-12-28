import { createFileRoute } from "@tanstack/react-router";
import { ProblemsReport } from "@/components/website/website-report";
import { weeksSearch, type MonitoringWeeks } from "@/directus/monitoring";
import { websiteSearch, WithWebsite } from "./-website";

export const Route = createFileRoute("/website/problems")({
  validateSearch: (search: Record<string, unknown>): { weeks?: MonitoringWeeks; page?: string } => ({
    ...websiteSearch(search),
    // Only one page's problems, and those its links led to.
    ...(typeof search["page"] === "string" && search["page"].startsWith("/") && { page: search["page"] }),
  }),
  component: Problems,
});

function Problems() {
  const { weeks, page } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <WithWebsite
      current="problems"
      weeks={weeks}
      onWeeksChange={(next) =>
        void navigate({ search: { ...weeksSearch(next), ...(page && { page }) }, replace: true })
      }
    >
      {(website) => (
        <ProblemsReport
          website={website}
          page={page}
          onShowAll={() => void navigate({ search: weeksSearch(weeks ?? 8) })}
        />
      )}
    </WithWebsite>
  );
}
