import { Children, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { useScrollLinked } from "@/hooks/use-scroll-linked";
import type { InForce } from "@/model/financial-plans";
import { PageHeader } from "../page-header";
import { PlanStatus, type VersionState } from "../version-badge";
import type { PlanWarning } from "@/model/reports";
import { ReportNav, type Report } from "./report-nav";
import { WarningMark } from "../warning-mark";
import { WarningsBadge } from "./warnings-badge";

/** A report's sections, one under the next, each full width. */
export const reportSections = "grid gap-10 *:min-w-0";

export interface ReportPageProps {
  setId: string;
  /** The Financial Plan's name, such as Budget. */
  name: string;
  status: VersionState;
  /** When it's in force, or null when it's never been made active. */
  inForce?: InForce | null;
  /** When a checkpoint was saved. */
  saved?: { at: string | null; by: string | null } | null;
  reports: Report[];
  current: string;
  /** The plan's buttons, on the right. */
  actions?: ReactNode;
  /** The release that calculated a frozen plan's results, such as "22.2.0", before its buttons. */
  release?: string | null;
  /** Every warning the engine left on it, counted beside its name. */
  warnings?: PlanWarning[];
  /** Fills the window, for a report wider than any page, such as the Calendar's year of weeks. */
  wide?: boolean;
  children: ReactNode;
}

/** One report of a Financial Plan: its name with its status beside it, its buttons, the report switcher, then the report's sections. */
export function ReportPage({
  setId,
  name,
  status,
  inForce = null,
  saved = null,
  reports,
  current,
  actions,
  release = null,
  warnings = [],
  wide = false,
  children,
}: ReportPageProps) {
  const report = reports.find((r) => r.key === current);
  return (
    <main className={cn("mx-auto grid gap-6 p-card", !wide && "max-w-6xl")}>
      <PageHeader
        title={name}
        path={["Planning", name, ...(report && report.key !== "overview" ? [report.name] : [])]}
        badge={
          <span className="inline-flex items-center gap-2 self-center">
            <PlanStatus state={status} inForce={inForce} saved={saved} />
            <WarningsBadge setId={setId} warnings={warnings} />
          </span>
        }
        back={{ to: "/plans", label: "Planning" }}
        actions={
          release || actions ? (
            <>
              {release && (
                <span className="self-center text-sm text-muted-foreground">Calculated by release {release}</span>
              )}
              {actions}
            </>
          ) : undefined
        }
      />
      <ReportNav setId={setId} reports={reports} current={current} />
      <div className={reportSections}>{children}</div>
    </main>
  );
}

/** A titled part of a report, spaced well apart from the next, with any controls for it on the right. */
export function ReportSection({
  id,
  title,
  controls,
  actions,
  warnings = [],
  sticky = false,
  children,
}: {
  id: string;
  title: string;
  /** What chooses what the section shows, such as a dropdown, beside its heading. */
  controls?: ReactNode;
  actions?: ReactNode;
  /** The engine's warnings about the whole section, marked beside its title. */
  warnings?: PlanWarning[];
  /**
   * Whether, on a laptop, its heading, its controls and its one table's column headings (`stickyHead`) stay at the top
   * of the window while the table scrolls by.
   */
  sticky?: boolean;
  children: ReactNode;
}) {
  const phone = useIsMobile();
  const linked = sticky && !phone;
  const { frame, stuck, height } = useScrollLinked(linked);
  return (
    <section ref={frame} aria-labelledby={id} style={linked ? { height } : undefined}>
      <div
        ref={stuck}
        className={cn("grid gap-3", linked && "sticky top-0 z-30 flex max-h-dvh flex-col bg-background")}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id={id} className="flex items-center gap-1 text-lg font-medium">
              {title}
              <WarningMark warnings={warnings} />
            </h2>
            {controls}
          </div>
          {actions}
        </div>
        {children}
      </div>
    </section>
  );
}

/**
 * Two related small sections side by side on a laptop, such as Rates and Payroll taxes. When only one of them is
 * there, it's full width, so a half-width table never stands alone.
 */
export function SectionPair({ children }: { children: ReactNode }) {
  const shown = Children.toArray(children);
  if (shown.length < 2) return <>{shown}</>;
  return <div className="grid items-start gap-x-8 gap-y-10 lg:grid-cols-2 *:min-w-0">{shown}</div>;
}
