import type { ReactNode } from "react";
import { SectionPage } from "@/components/section-page";
import { weeksSearch, type MonitoringWeeks } from "@/directus/monitoring";
import { WeeksSelect } from "./weeks-select";

const pages = [
  { key: "monitoring", name: "Monitoring", to: "/website" },
  { key: "problems", name: "Problems", to: "/website/problems" },
];

export type WebsitePageKey = "monitoring" | "problems";

/** One page of Website, looking back over the same weeks as the others. */
export function WebsitePage({
  current,
  weeks,
  onWeeksChange,
  children,
}: {
  current: WebsitePageKey;
  weeks: MonitoringWeeks;
  onWeeksChange: (weeks: MonitoringWeeks) => void;
  children: ReactNode;
}) {
  return (
    <SectionPage
      title="Website"
      pages={pages.map((p) => ({ ...p, search: weeksSearch(weeks) }))}
      current={current}
      actions={<WeeksSelect weeks={weeks} onChange={onWeeksChange} />}
    >
      {children}
    </SectionPage>
  );
}
