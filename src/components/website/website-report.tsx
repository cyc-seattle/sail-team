import { ArrowDownIcon, ArrowUpIcon, CheckCircle2Icon, TriangleAlertIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { BarLineChart } from "@/components/bar-line-chart";
import { ReportSection, reportSections, SectionPair } from "@/components/plans/reports/report-page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { WebsiteDomain, WebsiteMonitoring, WebsiteProblem } from "@/directus/monitoring";
import { cn } from "@/lib/utils";
import { formatDay, formatRecent } from "@/model/dates";
import { seattleToday } from "@/model/roster";

const number = "text-right tabular-nums";
const count = (value: number) => value.toLocaleString("en-US");

/** A link to an address, underlined inside a sentence, where its color alone wouldn't set it apart. */
function Address({ href, inline = false, children }: { href: string; inline?: boolean; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={cn("text-link hover:underline", inline && "underline")}>
      {children}
    </a>
  );
}

/** What went wrong, up to the file or address it's about, if any. */
function problemWords({ kind, message, source }: WebsiteProblem): string {
  if (kind === "not-found") return "Page not found";
  if (kind === "status") return `Error ${message}`;
  if (kind === "script") return `Script error: ${message}`;
  if (kind === "blocked") return "Blocked";
  return /\.(avif|gif|jpe?g|png|svg|webp)$/i.test(source) ? "Picture didn't load" : "File didn't load";
}

/** A problem in words, with the file or address it's about as a link. */
function ProblemText({ problem, site }: { problem: WebsiteProblem; site: string }) {
  const { kind, source } = problem;
  const words = problemWords(problem);
  if (kind !== "file" && kind !== "blocked") return words;
  const href = source.startsWith("/") ? site + source : /^https?:/.test(source) ? source : null;
  return (
    <>
      {words}:{" "}
      {href ? (
        <Address href={href} inline>
          {source}
        </Address>
      ) : (
        source
      )}
    </>
  );
}

/** The page that linked to a problem, as shown: its path on the website, or another site's name. */
function referrerName(referrer: string, site: string): string {
  if (!/^https?:/.test(referrer) || !URL.canParse(referrer)) return referrer;
  const url = new URL(referrer);
  return url.origin === site ? url.pathname : url.host;
}

/** An address on one line, cut short to fit its column. Hovering it shows all of it. */
function ShortAddress({ href, full, children }: { href: string | null; full: string; children: string }) {
  return (
    <span className="block truncate" title={full}>
      {href ? <Address href={href}>{children}</Address> : children}
    </span>
  );
}

type ProblemKey = "page" | "problem" | "referrer" | "times" | "last_seen";
interface ProblemSort {
  key: ProblemKey;
  descending: boolean;
}

const problemColumns: { key: ProblemKey; name: string; numeric?: boolean }[] = [
  { key: "page", name: "Page" },
  { key: "problem", name: "Problem" },
  { key: "referrer", name: "Referrer" },
  { key: "times", name: "Times", numeric: true },
  { key: "last_seen", name: "Last seen" },
];

/** Problems by one column, the latest first among equals. One with no referrer comes after those with one. */
function sortProblems(problems: WebsiteProblem[], { key, descending }: ProblemSort, site: string): WebsiteProblem[] {
  const latest = (a: WebsiteProblem, b: WebsiteProblem) => b.last_seen.localeCompare(a.last_seen);
  const words = (p: WebsiteProblem) =>
    key === "page" ? p.page : key === "problem" ? `${problemWords(p)} ${p.source}` : referrerName(p.referrer, site);
  const compare = (a: WebsiteProblem, b: WebsiteProblem) => {
    if (key === "times") return a.times - b.times;
    if (key === "last_seen") return -latest(a, b);
    return words(a).localeCompare(words(b));
  };
  return [...problems].sort((a, b) => {
    if (key === "referrer" && !a.referrer !== !b.referrer) return a.referrer ? -1 : 1;
    return (descending ? -1 : 1) * compare(a, b) || latest(a, b);
  });
}

function Problems({ problems, site }: { problems: WebsiteProblem[]; site: string }) {
  const [sort, setSort] = useState<ProblemSort>({ key: "last_seen", descending: true });
  if (problems.length === 0) return <Empty>No problems.</Empty>;
  // Words start from A, and counts and times from the most or the latest.
  const sortBy = (key: ProblemKey) =>
    setSort({ key, descending: sort.key === key ? !sort.descending : key === "times" || key === "last_seen" });
  return (
    <Table aria-label="Problems" focusable>
      <TableHeader>
        <TableRow highlight={false}>
          {problemColumns.map(({ key, name, numeric }) => {
            const active = sort.key === key;
            const Arrow = sort.descending ? ArrowDownIcon : ArrowUpIcon;
            return (
              <TableHead
                key={key}
                aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined}
                className={cn(numeric && "text-right")}
              >
                <button
                  type="button"
                  onClick={() => sortBy(key)}
                  className={cn(
                    "inline-flex min-h-tap items-center gap-1 rounded-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 md:min-h-0",
                    numeric && "flex-row-reverse",
                  )}
                >
                  {name}
                  <Arrow aria-hidden className={cn("size-3.5", !active && "invisible")} />
                </button>
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {sortProblems(problems, sort, site).map((p) => (
          <TableRow key={[p.page, p.kind, p.message, p.source, p.referrer].join(" ")}>
            <TableCell className="max-w-40 md:max-w-64">
              <ShortAddress href={site + p.page} full={p.page}>
                {p.page}
              </ShortAddress>
            </TableCell>
            <TableCell className="min-w-48 whitespace-normal wrap-anywhere">
              <ProblemText problem={p} site={site} />
            </TableCell>
            <TableCell className="max-w-40 md:max-w-48">
              <ShortAddress href={/^https?:/.test(p.referrer) ? p.referrer : null} full={p.referrer}>
                {referrerName(p.referrer, site)}
              </ShortAddress>
            </TableCell>
            <TableCell className={number}>{count(p.times)}</TableCell>
            <TableCell>{formatRecent(p.last_seen)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Google's own names for where a visit came from, as people say them. */
const sources: Record<string, string> = { "(direct)": "Direct", "(not set)": "Unknown" };

function Source({ source }: { source: string }) {
  if (/^[\w-]+(\.[\w-]+)+$/.test(source)) return <Address href={`https://${source}`}>{source}</Address>;
  return sources[source] ?? source.charAt(0).toUpperCase() + source.slice(1);
}

function Status({ working }: { working: boolean | null }) {
  if (working === null) return "Not checked";
  const Icon = working ? CheckCircle2Icon : TriangleAlertIcon;
  return (
    <span className={`inline-flex items-center gap-1.5 ${working ? "text-success" : "text-destructive"}`}>
      <Icon className="size-4" aria-hidden />
      {working ? "Working" : "Failing"}
    </span>
  );
}

function lastVisitor({ visitors, last_visitor }: WebsiteDomain): string {
  // No visitors at all is Google not answering, not a domain no one uses.
  if (visitors === null) return "";
  if (last_visitor === null) return "Never";
  return last_visitor === seattleToday() ? "Today" : formatDay(last_visitor);
}

function Domains({ domains }: { domains: WebsiteDomain[] }) {
  return (
    <Table aria-label="Domains" focusable>
      <TableHeader>
        <TableRow>
          <TableHead>Domain</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Visitors</TableHead>
          <TableHead>Last visitor</TableHead>
          <TableHead>Renews</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {domains.map((d) => (
          <TableRow key={d.domain}>
            <TableCell>
              <Address href={`https://${d.domain}`}>{d.domain}</Address>
            </TableCell>
            <TableCell>
              <Status working={d.working} />
            </TableCell>
            <TableCell className={number}>{d.visitors === null ? "" : count(d.visitors)}</TableCell>
            <TableCell>{lastVisitor(d)}</TableCell>
            <TableCell>{d.renews && formatDay(d.renews)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** What was counted, such as pages, and how often, the most first. */
function Counts({
  label,
  what,
  counts,
}: {
  label: string;
  what: [string, string];
  counts: [string, ReactNode, number][];
}) {
  if (counts.length === 0) return <Empty>No visitors yet.</Empty>;
  return (
    <Table aria-label={label} focusable>
      <TableHeader>
        <TableRow>
          <TableHead>{what[0]}</TableHead>
          <TableHead className="text-right">{what[1]}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {counts.map(([key, name, n]) => (
          <TableRow key={key}>
            <TableCell className="whitespace-normal wrap-anywhere">{name}</TableCell>
            <TableCell className={number}>{count(n)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

/** A section's content, or that Google didn't answer for it. */
function Answer<T>({ of, children }: { of: T | null; children: (answer: T) => ReactNode }) {
  return of === null ? (
    <p className="text-sm text-destructive">Google didn&apos;t answer. Try again soon.</p>
  ) : (
    children(of)
  );
}

/** `2027-02-01` as Feb 1. */
const shortDay = (day: string) => formatDay(day).replace(/, \d+$/, "");

/** The website's visitors and page views: each day's in a short range, or each week's. */
function Visitors({
  weeks,
  days,
}: {
  weeks: NonNullable<WebsiteMonitoring["visitors"]>;
  days: WebsiteMonitoring["visitors_by_day"];
}) {
  return (
    <BarLineChart
      label={days ? "Visitors by day" : "Visitors by week"}
      bar="Visitors"
      line="Page views"
      points={
        days
          ? days.map((d) => ({ name: shortDay(d.day), bar: d.visitors, line: d.views }))
          : weeks.map((w) => ({ name: shortDay(w.week), bar: w.visitors, line: w.views }))
      }
      pointLabel={(name) => (days ? name : `Week of ${name}`)}
    />
  );
}

const siteOf = (website: WebsiteMonitoring) => `https://${website.domains[0]!.domain}`;

/** What's broken on the website. */
export function ProblemsReport({ website }: { website: WebsiteMonitoring }) {
  return <Answer of={website.problems}>{(problems) => <Problems problems={problems} site={siteOf(website)} />}</Answer>;
}

/** Who visits the website, how they get there, and whether its domains work. */
export function MonitoringReport({ website }: { website: WebsiteMonitoring }) {
  const site = siteOf(website);
  return (
    <div className={reportSections}>
      <ReportSection id="visitors" title="Visitors">
        <Answer of={website.visitors}>{(weeks) => <Visitors weeks={weeks} days={website.visitors_by_day} />}</Answer>
      </ReportSection>
      <SectionPair>
        <ReportSection id="pages" title="Pages">
          <Answer of={website.pages}>
            {(pages) => (
              <Counts
                label="Pages"
                what={["Page", "Views"]}
                counts={pages.map((p) => [
                  p.path,
                  <Address key={p.path} href={site + p.path}>
                    {p.title || p.path}
                  </Address>,
                  p.views,
                ])}
              />
            )}
          </Answer>
        </ReportSection>
        <ReportSection id="referrers" title="Referrers">
          <Answer of={website.referrers}>
            {(referrers) => (
              <Counts
                label="Referrers"
                what={["Referrer", "Visitors"]}
                counts={referrers.map((r) => [r.source, <Source key={r.source} source={r.source} />, r.visitors])}
              />
            )}
          </Answer>
        </ReportSection>
      </SectionPair>
      <ReportSection id="domains" title="Domains">
        <Domains domains={website.domains} />
      </ReportSection>
    </div>
  );
}
