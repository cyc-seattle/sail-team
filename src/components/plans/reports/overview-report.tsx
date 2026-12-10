import { Link } from "@tanstack/react-router";
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { InlineMarkdown } from "@/components/inline-markdown";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  changeInNetAssetsOf,
  defaultSort,
  enrollment,
  feeOf,
  fees,
  grossMarginOf,
  lineItemTotal,
  netChangeInCashOf,
  netOf,
  nextSort,
  notesOf,
  sortRows,
  totalOf,
  type EnrollmentRow,
  type Explained,
  type Fee,
  type LineItem,
  type OverviewRow,
  type PlanWarning,
  type ProgramRow,
  type ReportOffering,
  type Sort,
  type SortKey,
  type Steps,
  type YearTotals,
} from "@/model/reports";
import { distinct, isCapital } from "@/model/warnings";
import { cn } from "@/lib/utils";
import { Figure } from "../figure";
import { Money } from "../money";
import { ColumnGroups, SubtotalRow, TintedCell, WithShare } from "../report-table";
import { WarningCount, WarningMark } from "../warning-mark";
import { CollapsibleSection } from "./collapsible-section";
import { NotesList } from "./notes-list";
import { ReportSection } from "./report-page";
import { WarningsSection } from "./warnings-section";

/** The name column stays put while the numbers scroll sideways on a phone. */
const pinned = "sticky left-0 z-10 bg-background";
const count = (n: number) => n.toLocaleString("en-US");

function AreaLink({ setId, row }: { setId: string; row: Pick<OverviewRow, "report" | "name"> }) {
  return (
    <Link to="/plans/financial/$setId/$planId" params={{ setId, planId: row.report }} className="text-link underline">
      {row.name}
    </Link>
  );
}

/** How many errors and warnings an area has, linked to its own list of them. */
function AreaWarnings({ setId, row, warnings }: { setId: string; row: OverviewRow; warnings: PlanWarning[] }) {
  const own = distinct(warnings.filter((w) => w.area === row.report));
  if (own.length === 0) {
    return null;
  }
  return (
    <Link
      to="/plans/financial/$setId/$planId"
      params={{ setId, planId: row.report }}
      hash="warnings"
      className="rounded-full text-xs hover:underline"
    >
      <WarningCount warnings={own} />
    </Link>
  );
}

/** A link to a section of the Operations report. */
function OperationsLink({ setId, hash, children }: { setId: string; hash: string; children: ReactNode }) {
  return (
    <Link
      to="/plans/financial/$setId/$planId"
      params={{ setId, planId: "non-program" }}
      hash={hash}
      className="text-link underline"
    >
      {children}
    </Link>
  );
}

function Amount({ cents, colored = false, whole = true }: { cents: number; colored?: boolean; whole?: boolean }) {
  return (
    <TableCell className="text-right">
      <Money cents={cents} colored={colored} whole={whole} />
    </TableCell>
  );
}

function Count({ children }: { children: ReactNode }) {
  return <TableCell className="text-right tabular-nums">{children}</TableCell>;
}

function SortHead({
  sortKey,
  sort,
  onSort,
  children,
}: {
  sortKey: SortKey;
  sort: Sort;
  onSort: (sort: Sort) => void;
  children: ReactNode;
}) {
  const active = sort.key === sortKey;
  const Arrow = sort.descending ? ArrowDownIcon : ArrowUpIcon;
  return (
    <TableHead
      aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined}
      className={cn(sortKey === "name" ? pinned : "text-right")}
    >
      <button
        type="button"
        onClick={() => onSort(nextSort(sort, sortKey))}
        className={cn(
          "inline-flex min-h-tap items-center gap-1 font-medium md:min-h-0",
          sortKey !== "name" && "flex-row-reverse",
        )}
      >
        {children}
        <Arrow aria-hidden className={cn("size-3.5", !active && "invisible")} />
      </button>
    </TableHead>
  );
}

/** A program area's name as a row above its programs. */
function AreaRow({ setId, row, span }: { setId: string; row: OverviewRow; span: number }) {
  return (
    <TableRow highlight={false}>
      <TableCell className={cn(pinned, "pt-4 font-medium")}>
        <AreaLink setId={setId} row={row} />
      </TableCell>
      <TableCell colSpan={span} />
    </TableRow>
  );
}

function EnrollmentCells({ row }: { row: EnrollmentRow }) {
  return (
    <>
      <Count>{count(row.offerings)}</Count>
      <Count>{count(row.sailors)}</Count>
      <Count>{count(row.capacity)}</Count>
      <Count>{count(row.sailor_days)}</Count>
    </>
  );
}

/** A program's fee, cost and what's left, per participant and per hour on the water. */
function FeeCells({ fee }: { fee: Fee }) {
  const hourly = fee.cost_per_hour_cents;
  // With no hours on the water, there's nothing to divide by.
  const dash = <TableCell className="text-right">—</TableCell>;
  return (
    <>
      <Amount cents={fee.per_offering_cents} />
      <Amount cents={fee.cost_per_participant_cents} />
      <Amount cents={fee.per_offering_cents - fee.cost_per_participant_cents} colored />
      {hourly === null ? dash : <Amount cents={fee.per_hour_cents} whole={false} />}
      {hourly === null ? dash : <Amount cents={hourly} whole={false} />}
      {hourly === null ? dash : <Amount cents={fee.per_hour_cents - hourly} colored whole={false} />}
    </>
  );
}

/** A program, or what's charged to an area itself, in the Programs table. */
interface Listed extends Steps {
  key: string;
  name: string;
  area: string;
  area_name: string;
  /** Its P&L row, whose explanation its revenue opens to. */
  explained?: Explained | undefined;
}

/**
 * What a program's row is measured against: each column's total, for the shares of revenue and costs, and the biggest
 * gross margin and net either way, for their tints.
 */
interface Sizes {
  total: Steps;
  gross: number;
  net: number;
}

/**
 * Revenue to net. Revenue opens to how it's calculated, where platform says. A program's own row, given `sizes`, shows
 * revenue's and costs' shares of every program's, and tints gross margin and net by size.
 */
function StepCells({
  row,
  label,
  sizes,
}: {
  row: Steps & { explained?: Explained | undefined };
  label: string;
  sizes?: Sizes;
}) {
  // Only where the figure is the P&L row's own, so an explanation never sits beside another number.
  const how = row.explained?.revenue_cents === row.revenue_cents ? row.explained.revenue_explanation : null;
  const share = (cents: number, of: number) => (of === 0 ? null : cents / of);
  const shared = (cents: number, of: number, figure: ReactNode) => (
    <TableCell className="text-right">
      {sizes ? <WithShare share={share(cents, of)}>{figure}</WithShare> : figure}
    </TableCell>
  );
  const signed = (cents: number, most: number) =>
    sizes ? (
      <TintedCell cents={cents} most={most}>
        <Money cents={cents} whole />
      </TintedCell>
    ) : (
      <Amount cents={cents} colored />
    );
  return (
    <>
      {shared(
        row.revenue_cents,
        sizes?.total.revenue_cents ?? 0,
        <Figure how={how} label={`${label} revenue`}>
          <Money cents={row.revenue_cents} whole />
        </Figure>,
      )}
      {shared(row.direct_cents, sizes?.total.direct_cents ?? 0, <Money cents={row.direct_cents} whole />)}
      {signed(grossMarginOf(row), sizes?.gross ?? 0)}
      {shared(row.indirect_cents, sizes?.total.indirect_cents ?? 0, <Money cents={row.indirect_cents} whole />)}
      {signed(netOf(row), sizes?.net ?? 0)}
    </>
  );
}

// What an area spends outside its programs, such as its director's time, when platform charges it to the area itself.
const CHARGED = "Outside its programs";

/**
 * Every program from revenue to net. By name, each is under its area's subtotal, then other revenue, what's not charged
 * to a program, and the operating net. By any figure, the programs are one ranked list, each with its area's name, and
 * the only other row is every program's total: what an area spends outside its programs isn't a program, so it's only
 * under its area.
 */
function Programs({
  setId,
  areas,
  programs,
  operations,
  warnings,
  explained,
}: {
  setId: string;
  areas: OverviewRow[];
  programs: Record<string, ProgramRow[]>;
  operations: { other: Steps; organization: Steps };
  warnings: PlanWarning[];
  explained: Map<string, Explained>;
}) {
  const [sort, setSort] = useState<Sort>(defaultSort);
  const listed = (area: OverviewRow): Listed[] => {
    const own: Listed[] = (programs[area.report] ?? []).map((p) => ({
      ...p,
      key: `${area.report} ${p.name}`,
      explained: p.product_id ? explained.get(`product:${p.product_id}`) : undefined,
    }));
    const add = (field: keyof Steps) => own.reduce((t, p) => t + p[field], 0);
    const charged: Steps = {
      revenue_cents: area.revenue_cents - add("revenue_cents"),
      direct_cents: area.direct_cents - add("direct_cents"),
      indirect_cents: area.indirect_cents - add("indirect_cents"),
    };
    const any = charged.revenue_cents !== 0 || charged.direct_cents !== 0 || charged.indirect_cents !== 0;
    return any
      ? [...own, { ...charged, key: `${area.report} charged`, name: CHARGED, area: area.report, area_name: area.name }]
      : own;
  };
  const byArea = [...areas].sort((a, b) => a.name.localeCompare(b.name)).map((a) => ({ area: a, rows: listed(a) }));
  const every = byArea.flatMap((a) => a.rows);
  const total = totalOf(areas);
  const sizes: Sizes = {
    total,
    gross: Math.max(0, ...every.map((r) => Math.abs(grossMarginOf(r)))),
    net: Math.max(0, ...every.map((r) => Math.abs(netOf(r)))),
  };
  const operating: Steps = {
    revenue_cents: total.revenue_cents + operations.other.revenue_cents + operations.organization.revenue_cents,
    direct_cents: total.direct_cents + operations.other.direct_cents + operations.organization.direct_cents,
    indirect_cents: total.indirect_cents + operations.other.indirect_cents + operations.organization.indirect_cents,
  };
  const head = (key: SortKey, words: string) => (
    <SortHead sortKey={key} sort={sort} onSort={setSort}>
      {words}
    </SortHead>
  );
  const programRow = (r: Listed, ranked: boolean) => (
    <TableRow key={r.key}>
      <TableCell className={cn(pinned, !ranked && "pl-6")}>
        {r.name}
        {ranked && <span className="ml-2 text-xs text-muted-foreground">{r.area_name}</span>}
      </TableCell>
      <StepCells
        row={r}
        label={r.name === CHARGED ? `${r.area_name}, ${CHARGED.toLowerCase()}` : r.name}
        sizes={sizes}
      />
    </TableRow>
  );
  const ranked = sort.key !== "name";
  return (
    <Table aria-label="Programs">
      <TableHeader>
        <TableRow>
          {head("name", "Program")}
          {head("revenue_cents", "Revenue")}
          {head("direct_cents", "Direct costs")}
          {head("gross_margin_cents", "Gross margin")}
          {head("indirect_cents", "Indirect costs")}
          {head("net_cents", "Net")}
        </TableRow>
      </TableHeader>
      <TableBody>
        {sort.key === "name"
          ? (sort.descending ? [...byArea].reverse() : byArea).map(({ area, rows }) => (
              <Fragment key={area.report}>
                <SubtotalRow>
                  <TableCell className={pinned}>
                    <span className="inline-flex items-center gap-2">
                      <AreaLink setId={setId} row={area} />
                      <AreaWarnings setId={setId} row={area} warnings={warnings} />
                    </span>
                  </TableCell>
                  <StepCells
                    row={{ ...area, explained: explained.get(`program_area:${area.report}`) }}
                    label={area.name}
                  />
                </SubtotalRow>
                {(sort.descending ? [...rows].reverse() : rows).map((r) => programRow(r, false))}
              </Fragment>
            ))
          : sortRows(
              every.filter((r) => r.name !== CHARGED),
              sort,
            ).map((r) => programRow(r, true))}
      </TableBody>
      <TableFooter className="bg-transparent">
        <SubtotalRow total={ranked}>
          <TableCell className={pinned}>All programs</TableCell>
          <StepCells row={total} label="All programs" />
        </SubtotalRow>
        {!ranked && (
          <>
            <TableRow>
              <TableCell className={pinned}>
                <OperationsLink setId={setId} hash="other-revenue">
                  Other revenue
                </OperationsLink>
              </TableCell>
              <StepCells row={operations.other} label="Other revenue" />
            </TableRow>
            <TableRow>
              <TableCell className={pinned}>
                <OperationsLink setId={setId} hash="other-revenue">
                  Not charged to a program
                </OperationsLink>
              </TableCell>
              <StepCells row={operations.organization} label="Not charged to a program" />
            </TableRow>
            <SubtotalRow total>
              <TableCell className={pinned}>Operating net</TableCell>
              <StepCells row={operating} label="Operating net" />
            </SubtotalRow>
          </>
        )}
      </TableFooter>
    </Table>
  );
}

/**
 * Where the year's change in cash comes from: the programs, other revenue and what's not charged to a program, which
 * are the operating net, then contributions and grants less what it costs to raise them, then capital purchases.
 */
function Cash({
  setId,
  areas,
  operations,
  year,
  capital,
}: {
  setId: string;
  areas: OverviewRow[];
  operations: { other: Steps; organization: Steps };
  year: YearTotals;
  /** The warnings about capital purchases, marked on their row, which links to where each shows. */
  capital: PlanWarning[];
}) {
  const programs = netOf(totalOf(areas));
  const operating = programs + netOf(operations.other) + netOf(operations.organization);
  const row = (name: ReactNode, cents: number, subtotal = false) => {
    const cells = (
      <>
        <TableCell className={pinned}>{name}</TableCell>
        <Amount cents={cents} colored />
      </>
    );
    return subtotal ? <SubtotalRow>{cells}</SubtotalRow> : <TableRow>{cells}</TableRow>;
  };
  return (
    <ReportSection id="cash" title="Cash">
      <div className="grid max-w-xl gap-2">
        <Table aria-label="Cash">
          <TableHeader>
            <TableRow>
              <TableHead className={pinned}>
                <span className="sr-only">What</span>
              </TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {row(
              <a href="#programs" className="text-link underline">
                Programs
              </a>,
              programs,
            )}
            {row(
              <OperationsLink setId={setId} hash="other-revenue">
                Other revenue
              </OperationsLink>,
              netOf(operations.other),
            )}
            {row(
              <OperationsLink setId={setId} hash="other-revenue">
                Not charged to a program
              </OperationsLink>,
              netOf(operations.organization),
            )}
            {row("Operating net", operating, true)}
            {row(
              <OperationsLink setId={setId} hash="fundraising">
                Contributions and grants
              </OperationsLink>,
              year.contributions_cents,
            )}
            {year.fundraising_cents !== 0 && row("Fundraising costs", -year.fundraising_cents)}
            {row("Change in net assets", changeInNetAssetsOf(year), true)}
            {/* Taken away, so the column adds up to the net change in cash. */}
            {row(
              <span className="inline-flex items-center gap-1">
                <OperationsLink setId={setId} hash="capital">
                  Capital purchases
                </OperationsLink>
                <WarningMark warnings={capital} />
              </span>,
              -year.capital_purchases_cents,
            )}
          </TableBody>
          <TableFooter className="bg-transparent">
            <SubtotalRow total>
              <TableCell className={pinned}>Net change in cash</TableCell>
              <Amount cents={netChangeInCashOf(year)} colored />
            </SubtotalRow>
          </TableFooter>
        </Table>
        <p className="px-2 text-sm text-muted-foreground">No gifts with donor restrictions are planned.</p>
      </div>
    </ReportSection>
  );
}

const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 });

function Share({ cents, of }: { cents: number; of: number }) {
  return <Count>{of === 0 ? "—" : percent.format(cents / of)}</Count>;
}

/** One row of a Year table: a name, its amount, and its share of the total. */
function ShareRow({ name, cents, of, total = false }: { name: ReactNode; cents: number; of: number; total?: boolean }) {
  const cells = (
    <>
      <TableCell className={pinned}>{name}</TableCell>
      <Amount cents={cents} />
      <Share cents={cents} of={of} />
    </>
  );
  return total ? <SubtotalRow total>{cells}</SubtotalRow> : <TableRow>{cells}</TableRow>;
}

/** A Year table: its rows, each with its share, and their total. */
function ShareTable({
  label,
  rows,
  total,
}: {
  label: string;
  rows: { name: ReactNode; key: string; cents: number }[];
  total: string;
}) {
  const of = rows.reduce((t, r) => t + r.cents, 0);
  return (
    <Table aria-label={label}>
      <TableHeader>
        <TableRow>
          <TableHead className={pinned}>{label}</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead className="text-right">Share</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <ShareRow key={r.key} name={r.name} cents={r.cents} of={of} />
        ))}
      </TableBody>
      <TableFooter className="bg-transparent">
        <ShareRow name={total} cents={of} of={of} total />
      </TableFooter>
    </Table>
  );
}

/** One account's amounts in Line items. */
function ItemRow({ item }: { item: LineItem }) {
  const cell = (cents: number) => (cents === 0 ? <TableCell /> : <Amount cents={cents} />);
  return (
    <TableRow>
      <TableCell className={cn(pinned, "pl-6 whitespace-normal")}>
        {item.number && <span className="text-muted-foreground tabular-nums">{item.number}</span>} {item.name}
      </TableCell>
      {cell(item.direct_cents)}
      {cell(item.indirect_cents)}
      {cell(item.organization_cents)}
      <Amount cents={lineItemTotal(item)} />
    </TableRow>
  );
}

function ItemTotal({ name, items }: { name: string; items: LineItem[] }) {
  const add = (field: "direct_cents" | "indirect_cents" | "organization_cents") =>
    items.reduce((t, i) => t + i[field], 0);
  const total = {
    direct_cents: add("direct_cents"),
    indirect_cents: add("indirect_cents"),
    organization_cents: add("organization_cents"),
  };
  return (
    <SubtotalRow>
      <TableCell className={pinned}>{name}</TableCell>
      <Amount cents={total.direct_cents} />
      <Amount cents={total.indirect_cents} />
      <Amount cents={total.organization_cents} />
      <Amount cents={lineItemTotal(total)} />
    </SubtotalRow>
  );
}

/** Every account's revenue or expenses: a program's own, its share of indirect costs, and the organization's. */
function LineItems({ items }: { items: { revenue: LineItem[]; expenses: LineItem[] } }) {
  const group = (title: string, own: LineItem[], total: string) => (
    <>
      <TableRow highlight={false}>
        <TableCell className={cn(pinned, "pt-4 font-medium")}>{title}</TableCell>
        <TableCell colSpan={4} />
      </TableRow>
      {own.map((item) => (
        <ItemRow key={`${item.number} ${item.name}`} item={item} />
      ))}
      <ItemTotal name={total} items={own} />
    </>
  );
  return (
    <div className="mt-4 grid gap-2">
      <h3 className="font-medium">Line items</h3>
      <Table aria-label="Line items">
        <TableHeader>
          <TableRow>
            <TableHead className={pinned}>Account</TableHead>
            <TableHead className="text-right">Direct</TableHead>
            <TableHead className="text-right">Indirect</TableHead>
            <TableHead className="text-right">Not charged to a program</TableHead>
            <TableHead className="text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {group("Revenue", items.revenue, "Total revenue")}
          {group("Expenses", items.expenses, "Total expenses")}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * Where the money comes from and goes: revenue by source and expenses by function, as Form 990 groups them, then each
 * account, split into the programs' own, their indirect costs, and what's not charged to a program.
 */
function RevenueAndExpenses({
  setId,
  year,
  items,
}: {
  setId: string;
  year: YearTotals;
  items: { revenue: LineItem[]; expenses: LineItem[] };
}) {
  return (
    <ReportSection id="revenue-and-expenses" title="Revenue and expenses">
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <ShareTable
          label="Revenue by source"
          total="Total revenue"
          rows={[
            { key: "program", name: "Program service revenue", cents: year.program_service_cents },
            {
              key: "contributions",
              name: (
                <OperationsLink setId={setId} hash="fundraising">
                  Contributions and grants
                </OperationsLink>
              ),
              cents: year.contributions_cents,
            },
            { key: "other", name: "Other revenue", cents: year.other_cents },
            // Revenue on an account with no Form 990 line, until someone gives it one.
            ...(year.unclassified_cents !== 0
              ? [{ key: "unclassified", name: "Not classified", cents: year.unclassified_cents }]
              : []),
          ]}
        />
        <ShareTable
          label="Expenses by function"
          total="Total expenses"
          rows={[
            { key: "program", name: "Program services", cents: year.program_cents },
            { key: "management", name: "Management and general", cents: year.management_cents },
            { key: "fundraising", name: "Fundraising", cents: year.fundraising_cents },
          ]}
        />
      </div>
      <LineItems items={items} />
    </ReportSection>
  );
}

/** The Financial Plan's note, then the notes every program follows, closed at first. Nothing when there are none. */
function Notes({ note, notes }: { note: string | null; notes: string[] | null }) {
  if (!note?.trim() && notesOf(notes).length === 0) {
    return null;
  }
  return (
    <CollapsibleSection title="Notes">
      <div className="grid max-w-3xl gap-3 text-sm">
        {note?.trim() && (
          <p>
            <InlineMarkdown text={note} />
          </p>
        )}
        {notesOf(notes).length > 0 && <NotesList notes={notes} label="Notes" />}
      </div>
    </CollapsibleSection>
  );
}

export interface OverviewReportProps {
  setId: string;
  /** The Financial Plan's own note, in inline Markdown. */
  note: string | null;
  /** The Operations Plan's notes, which every program follows. */
  notes: string[] | null;
  /** Each program area, and Operations. */
  rows: OverviewRow[];
  /** Each program area's programs, by its report's key. */
  programs: Record<string, ProgramRow[]>;
  /** The Operations Plan's lines: what it sells as offerings, and what's on the organization. */
  operations: { other: Steps; organization: Steps };
  /** Each program area's offerings with their results, by its report's key. */
  offerings: Record<string, ReportOffering[]>;
  /** Every warning: those about no program area are listed here, and each area's counted beside it. */
  warnings: PlanWarning[];
  /** The year's revenue by source and expenses by function, from every line. */
  year: YearTotals;
  /** Every account's revenue and expenses. */
  items: { revenue: LineItem[]; expenses: LineItem[] };
  /** Each program area's and program's P&L row, whose explanations their revenue opens to. */
  explained?: Map<string, Explained>;
  /** The salaried positions' keys: a warning about one links to Salaried staff on Assumptions. */
  positions?: string[];
}

/**
 * A Financial Plan's year, for the board: its notes and warnings, then whether it ends with more cash or less, where
 * the money comes from and goes, each program from revenue to net, and their enrollment and fees beside what each
 * participant costs. Enrollment and fees list program areas A to Z.
 */
export function OverviewReport({
  setId,
  note,
  notes,
  rows,
  programs,
  operations,
  offerings,
  warnings,
  year,
  items,
  explained = new Map(),
  positions = [],
}: OverviewReportProps) {
  const areaRows = rows.filter((r) => r.report !== "non-program");
  const areas = [...areaRows]
    .sort((a, b) => a.name.localeCompare(b.name))
    .filter((r) => r.offerings > 0)
    .map((row) => ({ row, offerings: offerings[row.report] ?? [] }));
  const every = areas.flatMap((a) => a.offerings);
  const all = enrollment(every);
  const allTotal: EnrollmentRow = {
    name: "All programs",
    offerings: all.reduce((t, r) => t + r.offerings, 0),
    sailors: all.reduce((t, r) => t + r.sailors, 0),
    capacity: all.reduce((t, r) => t + r.capacity, 0),
    sailor_days: all.reduce((t, r) => t + r.sailor_days, 0),
  };
  const allFees = feeOf("All programs", every);
  return (
    <>
      <Notes note={note} notes={notes} />
      <WarningsSection
        // Capital's show on their rows in Capital purchases, and are marked on Cash's.
        warnings={warnings.filter((w) => w.area === "non-program" && !isCapital(w))}
        linkOf={(w) =>
          w.subject && positions.includes(w.subject) ? (
            <Link
              to="/plans/financial/$setId/$planId"
              params={{ setId, planId: "rates" }}
              hash="salaried-staff"
              className="text-link underline"
            >
              Salaried staff
            </Link>
          ) : null
        }
      />

      <Cash
        setId={setId}
        areas={areaRows}
        operations={operations}
        year={year}
        capital={distinct(warnings.filter(isCapital))}
      />

      <RevenueAndExpenses setId={setId} year={year} items={items} />

      <ReportSection id="programs" title="Programs">
        <Programs
          setId={setId}
          areas={areaRows}
          programs={programs}
          operations={operations}
          warnings={warnings}
          explained={explained}
        />
      </ReportSection>

      <ReportSection id="enrollment" title="Enrollment">
        <Table aria-label="Enrollment">
          <TableHeader>
            <TableRow>
              <TableHead className={pinned}>Program</TableHead>
              <TableHead className="text-right">Offerings</TableHead>
              <TableHead className="text-right">Participants</TableHead>
              <TableHead className="text-right">Capacity</TableHead>
              <TableHead className="text-right">Participant-days</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {areas.map(({ row, offerings: own }) => (
              <Fragment key={row.report}>
                <AreaRow setId={setId} row={row} span={4} />
                {enrollment(own).map((e) => (
                  <TableRow key={e.name}>
                    <TableCell className={cn(pinned, "pl-6")}>{e.name}</TableCell>
                    <EnrollmentCells row={e} />
                  </TableRow>
                ))}
              </Fragment>
            ))}
          </TableBody>
          <TableFooter className="bg-transparent">
            <SubtotalRow total>
              <TableCell className={pinned}>{allTotal.name}</TableCell>
              <EnrollmentCells row={allTotal} />
            </SubtotalRow>
          </TableFooter>
        </Table>
      </ReportSection>

      <ReportSection id="fees" title="Fees and costs">
        <Table aria-label="Fees and costs">
          <TableHeader>
            <ColumnGroups
              groups={[
                { name: "Per participant", span: 3 },
                { name: "Per hour", span: 3 },
              ]}
            />
            <TableRow>
              <TableHead className={pinned}>Program</TableHead>
              {["Fee", "Cost", "Net", "Fee", "Cost", "Net"].map((h, i) => (
                <TableHead key={i} className="text-right">
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {areas.map(({ row, offerings: own }) => (
              <Fragment key={row.report}>
                <AreaRow setId={setId} row={row} span={6} />
                {fees(own).map((fee) => (
                  <TableRow key={fee.name}>
                    <TableCell className={cn(pinned, "pl-6")}>{fee.name}</TableCell>
                    <FeeCells fee={fee} />
                  </TableRow>
                ))}
              </Fragment>
            ))}
          </TableBody>
          <TableFooter className="bg-transparent">
            <SubtotalRow total>
              <TableCell className={pinned}>{allFees.name}</TableCell>
              <FeeCells fee={allFees} />
            </SubtotalRow>
          </TableFooter>
        </Table>
      </ReportSection>
    </>
  );
}
