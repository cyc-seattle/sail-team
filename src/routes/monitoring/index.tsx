import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useDeferredValue } from "react";
import { MonitoringPage } from "@/components/monitoring/monitoring-page";
import { WebsiteReport } from "@/components/monitoring/website-report";
import { WeeksSelect } from "@/components/monitoring/weeks-select";
import { NoAccess } from "@/components/shell/no-access";
import { canSeeMonitoring } from "@/directus/access";
import { monitoringWeeks, websiteMonitoringQuery, type MonitoringWeeks } from "@/directus/monitoring";
import { useSession } from "@/directus/use-session";

/** How far back the page looks, kept in the address: 8 weeks, unless it says. */
function monitoringSearch(search: Record<string, unknown>): { weeks?: MonitoringWeeks } {
  const weeks = monitoringWeeks.find((w) => w === Number(search["weeks"]));
  return weeks === undefined || weeks === 8 ? {} : { weeks };
}

export const Route = createFileRoute("/monitoring/")({
  validateSearch: monitoringSearch,
  component: Monitoring,
});

function Monitoring() {
  const session = useSession();
  const permissions = session.kind === "signed-in" ? session.permissions : undefined;
  return canSeeMonitoring(permissions) ? <Website /> : <NoAccess what="Monitoring" />;
}

function Website() {
  const { weeks = 8 } = Route.useSearch();
  const navigate = Route.useNavigate();
  // The figures shown stay until the new ones load.
  const { data: website } = useSuspenseQuery(websiteMonitoringQuery(useDeferredValue(weeks)));
  return (
    <MonitoringPage
      current="website"
      actions={
        <WeeksSelect
          weeks={weeks}
          onChange={(next) => void navigate({ search: next === 8 ? {} : { weeks: next }, replace: true })}
        />
      }
    >
      <WebsiteReport website={website} />
    </MonitoringPage>
  );
}
