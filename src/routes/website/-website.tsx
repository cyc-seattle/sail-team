import { useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, type ReactNode } from "react";
import { NoAccess } from "@/components/shell/no-access";
import { WebsitePage, type WebsitePageKey } from "@/components/website/website-page";
import { canSeeWebsite } from "@/directus/access";
import {
  monitoringWeeks,
  websiteMonitoringQuery,
  type MonitoringWeeks,
  type WebsiteMonitoring,
} from "@/directus/monitoring";
import { useSession } from "@/directus/use-session";

export function websiteSearch(search: Record<string, unknown>): { weeks?: MonitoringWeeks } {
  const weeks = monitoringWeeks.find((w) => w === Number(search["weeks"]));
  return weeks === undefined || weeks === 8 ? {} : { weeks };
}

interface Props {
  current: WebsitePageKey;
  weeks: MonitoringWeeks | undefined;
  onWeeksChange: (weeks: MonitoringWeeks) => void;
  children: (website: WebsiteMonitoring) => ReactNode;
}

/** A Website page's content, for someone who can read the website; otherwise a page saying they can't. */
export function WithWebsite(props: Props) {
  const session = useSession();
  const permissions = session.kind === "signed-in" ? session.permissions : undefined;
  return canSeeWebsite(permissions) ? <Loaded {...props} /> : <NoAccess what="Website" />;
}

function Loaded({ current, weeks = 8, onWeeksChange, children }: Props) {
  // The figures shown stay until the new ones load.
  const { data } = useSuspenseQuery(websiteMonitoringQuery(useDeferredValue(weeks)));
  return (
    <WebsitePage current={current} weeks={weeks} onWeeksChange={onWeeksChange}>
      {children(data)}
    </WebsitePage>
  );
}
