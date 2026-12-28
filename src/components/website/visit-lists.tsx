import { Link } from "@tanstack/react-router";
import { ArrowRightIcon, ExternalLinkIcon, TriangleAlertIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  isAbout,
  weeksSearch,
  type MonitoringWeeks,
  type WebsiteProblem,
  type WebsiteVisits,
} from "@/directus/monitoring";
import { cn } from "@/lib/utils";

/** The most rows a list shows before "Show all". */
const SHORT = 10;

type ListKey = "source" | "page" | "domain";
interface Choice {
  list: ListKey;
  key: string;
}
/** One kind of visit: a referrer, the page it started on, and the site it left for, if it's one that did. */
interface Visit {
  source: string;
  page: string;
  domain?: string;
  visits: number;
}

/** Where a visit came from, as Google and Meta name it, to the name people use. */
const sources: Record<string, string> = {
  "(direct)": "Direct",
  "(not set)": "Unknown",
  "": "Unknown",
  fb: "Facebook",
  ig: "Instagram",
};
const isDomain = (name: string) => /^[\w-]+(\.[\w-]+)+$/.test(name);

function sourceName(source: string): string {
  if (isDomain(source)) return source.replace(/^www\./, "");
  return sources[source] ?? source.charAt(0).toUpperCase() + source.slice(1);
}

/** Visits by one list's rows, the most first. */
function count(visits: Visit[], list: ListKey): Map<string, number> {
  const counts = new Map<string, number>();
  for (const v of visits) counts.set(v[list]!, (counts.get(v[list]!) ?? 0) + v.visits);
  return new Map([...counts].sort((a, b) => b[1] - a[1]));
}

interface Item {
  key: string;
  name: string;
  /** Where the row's own link goes, if it's an address. */
  href: string | null;
  all: number;
  shown: number;
  problems: number;
}

function Row({
  item,
  most,
  picked,
  weeks,
  onPick,
}: {
  item: Item;
  most: number;
  picked: boolean;
  weeks: MonitoringWeeks;
  onPick: () => void;
}) {
  const { name, href, all, shown, problems } = item;
  return (
    <li className={cn("rounded-md", picked && "bg-muted ring-1 ring-foreground")}>
      <div className="flex items-center">
        <button
          type="button"
          aria-pressed={picked}
          onClick={onPick}
          title={name}
          className="grid min-h-tap min-w-0 flex-1 content-center gap-1 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 md:min-h-0"
        >
          <span className={cn("flex justify-between gap-2", shown === 0 && "text-muted-foreground")}>
            <span className="truncate">{name}</span>
            <span className="tabular-nums">{shown.toLocaleString("en-US")}</span>
          </span>
          <span aria-hidden className="relative block h-1.5 overflow-hidden rounded-full bg-muted">
            <span
              className="absolute inset-y-0 left-0 bg-chart-1 opacity-25"
              style={{ width: `${(all / most) * 100}%` }}
            />
            <span className="absolute inset-y-0 left-0 bg-chart-1" style={{ width: `${(shown / most) * 100}%` }} />
          </span>
        </button>
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${name}`}
            title={`Open ${name}`}
            className="grid size-tap shrink-0 place-items-center rounded-md text-link hover:bg-muted md:size-8"
          >
            <ExternalLinkIcon aria-hidden className="size-3.5" />
          </a>
        ) : (
          <span className="size-tap shrink-0 md:size-8" />
        )}
      </div>
      {problems > 0 && (
        <ProblemsLink weeks={weeks} page={item.key} label={`${problemCount(problems)} on ${name}`}>
          {problemCount(problems)}
        </ProblemsLink>
      )}
    </li>
  );
}

const problemCount = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "problem" : "problems"}`;

/** How many problems there are, linked to them. */
function ProblemsLink({
  weeks,
  page,
  label,
  children,
}: {
  weeks: MonitoringWeeks;
  page?: string;
  label?: string;
  children: string;
}) {
  return (
    <Link
      to="/website/problems"
      search={{ ...weeksSearch(weeks), ...(page !== undefined && { page }) }}
      aria-label={label}
      className="inline-flex min-h-tap items-center gap-1.5 px-2 pb-1 text-sm text-destructive hover:underline md:min-h-0"
    >
      <TriangleAlertIcon aria-hidden className="size-3.5" />
      {children}
    </Link>
  );
}

/**
 * Where visits come from, the pages they start on, and the sites they leave for. Choosing a row shows only its visits in
 * the other two lists, and choosing it again shows every visit. A page with problems links to them.
 */
export function VisitLists({
  visits: { pages, links },
  problems,
  site,
  weeks,
}: {
  visits: WebsiteVisits;
  problems: WebsiteProblem[] | null;
  site: string;
  weeks: MonitoringWeeks;
}) {
  const [chosen, setChosen] = useState<Choice | null>(null);
  const [long, setLong] = useState<Partial<Record<ListKey, boolean>>>({});

  const rows = { source: pages, page: pages, domain: links } satisfies Record<ListKey, Visit[]>;
  // A row that other dates don't have stops being chosen.
  const pick = chosen && rows[chosen.list].some((v: Visit) => v[chosen.list] === chosen.key) ? chosen : null;
  const matches = (v: Visit) => !pick || v[pick.list] === pick.key;
  // Only the visits that left for another site say which one, so choosing a site counts those.
  const from: Visit[] = pick?.list === "domain" ? links : pages;

  const titles = new Map(pages.map((p) => [p.page, p.title]));
  const pageName = (page: string) =>
    page === "/" ? "Home" : !page.startsWith("/") ? "Unknown" : titles.get(page) || page;

  const itemsOf = (list: ListKey): Item[] => {
    const all = count(rows[list], list);
    const shown = count((list === "domain" ? links : from).filter(matches), list);
    const items = [...all].map(([key, n]) => ({
      key,
      name: list === "page" ? pageName(key) : sourceName(key),
      href: list === "page" ? (key.startsWith("/") ? site + key : null) : isDomain(key) ? `https://${key}` : null,
      all: n,
      // The chosen list keeps its own numbers, so another of its rows can be chosen next.
      shown: pick?.list === list ? n : (shown.get(key) ?? 0),
      problems: list === "page" ? (problems ?? []).filter((p) => isAbout(p, key, site)).length : 0,
    }));
    // What the chosen row led to comes first, so none of it is past the end of a short list.
    return pick && pick.list !== list ? items.sort((a, b) => b.shown - a.shown || b.all - a.all) : items;
  };

  const list = (key: ListKey, title: string) => {
    const items = itemsOf(key);
    const most = Math.max(1, ...items.map((i) => i.all));
    const listed = long[key] ? items : items.slice(0, SHORT);
    // Such as an old address that no visit started on.
    const elsewhere =
      key === "page" ? (problems ?? []).filter((p) => !listed.some((item) => isAbout(p, item.key, site))).length : 0;
    return (
      <section aria-label={title} className="min-w-0">
        <h3 className="mb-1 px-2 text-sm font-medium">{title}</h3>
        {items.length === 0 ? (
          <p className="px-2 text-sm text-muted-foreground">No visits yet.</p>
        ) : (
          <ul className="grid gap-0.5">
            {listed.map((item) => {
              const picked = pick?.list === key && pick.key === item.key;
              return (
                <Row
                  key={item.key}
                  item={item}
                  most={most}
                  picked={picked}
                  weeks={weeks}
                  onPick={() => setChosen(picked ? null : { list: key, key: item.key })}
                />
              );
            })}
          </ul>
        )}
        {items.length > SHORT && !long[key] && (
          <Button variant="link" size="sm" onClick={() => setLong({ ...long, [key]: true })}>
            Show all {items.length}
          </Button>
        )}
        {elsewhere > 0 && <ProblemsLink weeks={weeks}>{`${problemCount(elsewhere)} on other pages`}</ProblemsLink>}
      </section>
    );
  };

  const arrow = <ArrowRightIcon aria-hidden className="mt-24 hidden size-4 text-muted-foreground md:block" />;
  return (
    <div className="grid items-start gap-x-2 gap-y-8 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
      {list("source", "Referrers")}
      {arrow}
      {list("page", "Landing pages")}
      {arrow}
      {list("domain", "Outgoing links")}
    </div>
  );
}
