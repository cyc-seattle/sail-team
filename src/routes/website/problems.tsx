import { createFileRoute } from "@tanstack/react-router";
import { ProblemsReport } from "@/components/website/website-report";
import { weeksSearch } from "@/directus/monitoring";
import { websiteSearch, WithWebsite } from "./-website";

export const Route = createFileRoute("/website/problems")({
  validateSearch: websiteSearch,
  component: Problems,
});

function Problems() {
  const { weeks } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <WithWebsite
      current="problems"
      weeks={weeks}
      onWeeksChange={(next) => void navigate({ search: weeksSearch(next), replace: true })}
    >
      {(website) => <ProblemsReport website={website} />}
    </WithWebsite>
  );
}
