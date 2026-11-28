import type { ReactNode } from "react";
import { PageHeader, type PageHeaderProps } from "@/components/plans/page-header";
import { SectionNav, type SectionPage as Page } from "@/components/section-nav";

/**
 * One page of a section such as Inventory: a back link, if any, the section's title, its buttons, the page switcher,
 * then the page.
 */
export function SectionPage({
  title,
  pages,
  current,
  actions,
  back,
  children,
}: {
  title: string;
  back?: PageHeaderProps["back"];
  pages: Page[];
  current: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto grid max-w-6xl gap-6 p-card">
      <PageHeader title={title} actions={actions} back={back} />
      <SectionNav label={`${title} pages`} pages={pages} current={current} />
      <div className="grid gap-12">{children}</div>
    </main>
  );
}
