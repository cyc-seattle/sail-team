import type { ReactNode } from "react";
import { SectionPage } from "@/components/section-page";

const pages = [{ key: "website", name: "Website", to: "/monitoring" }];

export type MonitoringPageKey = "website";

/** One page of Monitoring: how something the club runs is doing. */
export function MonitoringPage({
  current,
  actions,
  children,
}: {
  current: MonitoringPageKey;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <SectionPage title="Monitoring" pages={pages} current={current} actions={actions}>
      {children}
    </SectionPage>
  );
}
