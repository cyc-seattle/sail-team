import { Link } from "@tanstack/react-router";
import { ChevronLeftIcon } from "lucide-react";
import type { ReactNode } from "react";
import { usePageTitle } from "@/hooks/use-page-title";

export interface PageHeaderProps {
  title: string;
  /** Where the page is, for the browser tab's title, such as Planning then 2027 Plan. The title alone, unless it says. */
  path?: string[] | undefined;
  /** Beside the title, such as its status. */
  badge?: ReactNode;
  /** Where the back link above the title goes, and what it says. */
  back?: { to: string; label: string } | undefined;
  /** Buttons for the page, on the right. */
  actions?: ReactNode;
}

/**
 * The top of a page: a back link, the title with any badge beside it, and its actions on the right. It also sets the
 * browser tab's title.
 */
export function PageHeader({ title, path = [title], badge, back, actions }: PageHeaderProps) {
  usePageTitle(path);
  return (
    <header className="grid gap-1 pb-card">
      {back && (
        <Link to={back.to} className="inline-flex items-center gap-1 text-sm text-link hover:underline">
          <ChevronLeftIcon className="size-4" aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {badge}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}
