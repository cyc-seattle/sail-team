import { createFileRoute } from "@tanstack/react-router";
import { MonitoringReport } from "@/components/website/website-report";
import { weeksSearch } from "@/directus/monitoring";
import { websiteSearch, WithWebsite } from "./-website";

export const Route = createFileRoute("/website/")({
  validateSearch: websiteSearch,
  component: Monitoring,
});

function Monitoring() {
  const { weeks } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <WithWebsite
      current="monitoring"
      weeks={weeks}
      onWeeksChange={(next) => void navigate({ search: weeksSearch(next), replace: true })}
    >
      {(website) => <MonitoringReport website={website} weeks={weeks ?? 8} />}
    </WithWebsite>
  );
}
