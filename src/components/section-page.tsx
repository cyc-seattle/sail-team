import type { ReactNode } from "react";
import { PageHeader, type PageHeaderProps } from "@/components/plans/page-header";
import { SectionNav, type SectionPage as Page } from "@/components/section-nav";

/**
 * One page of a section such as Inventory: a back link, if any, the section's title, its buttons, the page switcher,
 * then the page. The browser tab names the section and the page, leaving out an Overview, which is the section itself.
 */
export function SectionPage({
  title,
  within = [],
  pages,
  current,
  actions,
  back,
  children,
}: {
  title: string;
  /** What the section is inside, for the browser tab's title, such as Teams for a team. */
  within?: string[];
  back?: PageHeaderProps["back"];
  pages: Page[];
  current: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const page = pages.find((p) => p.key === current);
  const path = [...within, title, ...(page && page.key !== "overview" ? [page.name] : [])];
  return (
    <main className="mx-auto grid max-w-6xl gap-6 p-card">
      <PageHeader title={title} path={path} actions={actions} back={back} />
      <SectionNav label={`${title} pages`} pages={pages} current={current} />
      <div className="grid gap-12">{children}</div>
    </main>
  );
}
