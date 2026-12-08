import { Link } from "@tanstack/react-router";
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { InlineMarkdown } from "@/components/inline-markdown";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  budget,
  changeInNetAssetsOf,
  defaultSort,
  enrollment,
  explainedBy,
  grossMarginOf,
  feeOf,
  fees,
  moneyOf,
  netChangeInCashOf,
  netOf,
  nextSort,
  notesOf,
  sortRows,
  totalOf,
  type EnrollmentRow,
  type MtdcRow,
  type Explained,
  type Fee,
  type InAndOut,
  type OverviewRow,
  type PlanWarning,
  type ReportOffering,
  type Sort,
  type SortKey,
  type YearTotals,
} from "@/model/reports";
import type { IndirectTotals } from "@/model/financial-plans";
import { distinct } from "@/model/warnings";
import { cn } from "@/lib/utils";
import { Figure } from "../figure";
import { Money } from "../money";
import { WarningCount } from "../warning-mark";
import { CollapsibleSection } from "./collapsible-section";
import { NotesList } from "./notes-list";
import { ReportSection } from "./report-page";
import { WarningsSection } from "./warnings-section";

/** The name column stays put while the numbers scroll sideways on a phone. */
const pinned = "sticky left-0 z-10 bg-background";
const count = (n: number) => n.toLocaleString("en-US");

function AreaLink({ setId, row }: { setId: string; row: OverviewRow }) {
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

/** A program area's name as a row above its programs or sessions. */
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

function FeeRow({ fee, className }: { fee: Fee; className?: string }) {
  return (
    <TableRow>
      <TableCell className={cn(pinned, className)}>{fee.name}</TableCell>
      <Amount cents={fee.per_offering_cents} />
      <Amount cents={fee.per_day_cents} whole={false} />
      <Amount cents={fee.per_hour_cents} whole={false} />
    </TableRow>
  );
}

/** Revenue, expenses and net, revenue and expenses opening to how they're calculated, where platform says. */
function InOut({ money, label }: { money: InAndOut; label: string }) {
  return (
    <>
      <TableCell className="text-right">
        <Figure how={money.revenue_explanation} label={`${label} revenue`}>
          <Money cents={money.revenue_cents} whole />
        </Figure>
      </TableCell>
      <TableCell className="text-right">
        <Figure how={money.expense_explanation} label={`${label} expenses`}>
          <Money cents={money.expense_cents} whole />
        </Figure>
      </TableCell>
      <Amount cents={money.revenue_cents - money.expense_cents} />
    </>
  );
}

/** A program area's total, as Revenue and expenses has it. */
const areaMoney = (row: OverviewRow): InAndOut => ({
  revenue_cents: row.revenue_cents,
  expense_cents: row.direct_cents + row.indirect_cents,
});

/**
 * Each program area's revenue and expenses, with its programs' under it, as a program area's report has them, and
 * what's charged to the area itself rather than to its programs.
 */
function Budget({
  setId,
  areas,
  total,
  explained,
}: {
  setId: string;
  areas: AreaOfferings[];
  total: InAndOut;
  explained: Map<string, Explained>;
}) {
  return (
    <Table aria-label="Budget">
      <TableHeader>
        <TableRow>
          <TableHead className={pinned}>Program</TableHead>
          <TableHead className="text-right">Revenue</TableHead>
          <TableHead className="text-right">Expenses</TableHead>
          <TableHead className="text-right">Net</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {areas.map(({ row, offerings: own }) => {
          const area = explainedBy(areaMoney(row), explained.get(`program_area:${row.report}`));
          const programs = moneyOf(own);
          const programId = (name: string) => own.find((o) => o.program === name)?.product_id;
          const charged = {
            revenue_cents: area.revenue_cents - programs.revenue_cents,
            expense_cents: area.expense_cents - programs.expense_cents,
          };
          return (
            <Fragment key={row.report}>
              <TableRow highlight={false} className="font-medium">
                <TableCell className={cn(pinned, "pt-4")}>
                  <AreaLink setId={setId} row={row} />
                </TableCell>
                <InOut money={area} label={row.name} />
              </TableRow>
              {budget(own).map((p) => (
                <TableRow key={p.name}>
                  <TableCell className={cn(pinned, "pl-6")}>{p.name}</TableCell>
                  <InOut money={explainedBy(p, explained.get(`product:${programId(p.name)}`))} label={p.name} />
                </TableRow>
              ))}
              {(charged.revenue_cents !== 0 || charged.expense_cents !== 0) && (
                <TableRow>
                  <TableCell className={cn(pinned, "pl-6")}>Charged to the program area</TableCell>
                  <InOut money={charged} label="Charged to the program area" />
                </TableRow>
              )}
            </Fragment>
          );
        })}
      </TableBody>
      <TableFooter className="bg-transparent">
        <TableRow>
          <TableCell className={pinned}>All program areas</TableCell>
          <InOut money={total} label="All program areas" />
        </TableRow>
      </TableFooter>
    </Table>
  );
}

interface AreaOfferings {
  row: OverviewRow;
  offerings: ReportOffering[];
}

export interface OverviewReportProps {
  setId: string;
  /** The Financial Plan's own note, in inline Markdown. */
  note: string | null;
  /** The Operations Plan's notes, which every program follows. */
  notes: string[] | null;
  rows: OverviewRow[];
  /** Each program area's offerings with their results, by its report's key. */
  offerings: Record<string, ReportOffering[]>;
  /** Every warning: those about no program area are listed here, and each area's counted beside it. */
  warnings: PlanWarning[];
  /** The year's revenue by source and expenses by function, from every line. */
  year: YearTotals;
  /** Each program area's and program's P&L row, whose explanations their figures open to. */
  explained?: Map<string, Explained>;
  /** The year's indirect costs and the programs' MTDC. None in results from before platform stored them. */
  indirect?: IndirectTotals | null;
  /** Each program's MTDC and the indirect costs it takes, by its area's report's key. */
  mtdc?: Record<string, MtdcRow[]>;
}

const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 });

function Share({ cents, of }: { cents: number; of: number }) {
  return <Count>{of === 0 ? "—" : percent.format(cents / of)}</Count>;
}

/** What's sold outside the programs, with its indirect costs only when it pays some. */
function OtherRevenue({ setId, row }: { setId: string; row: OverviewRow }) {
  const paysIndirect = row.indirect_cents !== 0;
  return (
    <ReportSection id="non-program" title="Other revenue">
      <Table aria-label="Other revenue">
        <TableHeader>
          <TableRow>
            <TableHead className={pinned}>
              <span className="sr-only">What</span>
            </TableHead>
            <TableHead className="text-right">Revenue</TableHead>
            <TableHead className="text-right">Direct costs</TableHead>
            {paysIndirect && <TableHead className="text-right">Indirect costs</TableHead>}
            <TableHead className="text-right">Net</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell className={pinned}>
              <Link
                to="/plans/financial/$setId/$planId"
                params={{ setId, planId: row.report }}
                className="text-link underline"
              >
                Other revenue
              </Link>
            </TableCell>
            <Amount cents={row.revenue_cents} />
            <Amount cents={row.direct_cents} />
            {paysIndirect && <Amount cents={row.indirect_cents} />}
            <Amount cents={netOf(row)} colored />
          </TableRow>
        </TableBody>
      </Table>
    </ReportSection>
  );
}

/** One row of a Year table: a name, its amount, and its share of the total. */
function ShareRow({ name, cents, of }: { name: ReactNode; cents: number; of: number }) {
  return (
    <TableRow>
      <TableCell className={pinned}>{name}</TableCell>
      <Amount cents={cents} />
      <Share cents={cents} of={of} />
    </TableRow>
  );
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
        <ShareRow name={total} cents={of} of={of} />
      </TableFooter>
    </Table>
  );
}

/** A link to a section of the Operations report. */
function OtherRevenueLink({ setId, hash, children }: { setId: string; hash: string; children: ReactNode }) {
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

/**
 * The year as a statement of activities: revenue by source and expenses by function, each with its program line first,
 * then the change in net assets, less capital purchases, as the net change in cash.
 */
function Year({ setId, year }: { setId: string; year: YearTotals }) {
  const change = changeInNetAssetsOf(year);
  return (
    <ReportSection id="year" title="Year">
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <ShareTable
          label="Revenue by source"
          total="Total revenue"
          rows={[
            { key: "program", name: "Program service revenue", cents: year.program_service_cents },
            {
              key: "contributions",
              name: (
                <OtherRevenueLink setId={setId} hash="fundraising">
                  Contributions and grants
                </OtherRevenueLink>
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
        <div className="grid gap-2">
          <Table aria-label="Cash">
            <TableHeader>
              <TableRow>
                <TableHead className={pinned}>Cash</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className={pinned}>Change in net assets</TableCell>
                <Amount cents={change} colored />
              </TableRow>
              <TableRow>
                <TableCell className={pinned}>
                  <OtherRevenueLink setId={setId} hash="capital">
                    Capital purchases
                  </OtherRevenueLink>
                </TableCell>
                {/* Taken away, so the column adds up to the net change in cash. */}
                <Amount cents={-year.capital_purchases_cents} colored />
              </TableRow>
            </TableBody>
            <TableFooter className="bg-transparent">
              <TableRow>
                <TableCell className={pinned}>Net change in cash</TableCell>
                <Amount cents={netChangeInCashOf(year)} colored />
              </TableRow>
            </TableFooter>
          </Table>
          <p className="px-2 text-sm text-muted-foreground">No gifts with donor restrictions are planned.</p>
        </div>
      </div>
    </ReportSection>
  );
}

const exactPercent = new Intl.NumberFormat("en-US", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const exactShare = (share: number | null) => (share === null ? "—" : exactPercent.format(share));

/**
 * The year's indirect costs, the programs' MTDC they're allocated by, and the indirect cost rate, as platform stored
 * them, then each program's MTDC, its share, and the indirect costs it takes, by program area.
 */
function IndirectByMtdc({
  setId,
  indirect,
  areas,
}: {
  setId: string;
  indirect: IndirectTotals;
  areas: { row: OverviewRow; programs: MtdcRow[] }[];
}) {
  const every = areas.flatMap((a) => a.programs);
  return (
    <ReportSection id="indirect-costs-by-mtdc" title="Indirect costs by MTDC">
      <dl className="grid w-fit grid-cols-[auto_auto] gap-x-8 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Indirect costs</dt>
        <dd className="text-right tabular-nums">
          <Money cents={indirect.indirect_cents} whole />
        </dd>
        <dt className="text-muted-foreground">Program MTDC</dt>
        <dd className="text-right tabular-nums">
          <Money cents={indirect.program_mtdc_cents} whole />
        </dd>
        <dt className="text-muted-foreground">Indirect cost rate</dt>
        <dd className="text-right tabular-nums">{exactShare(indirect.indirect_cost_rate)}</dd>
      </dl>
      <Table aria-label="Indirect costs by MTDC">
        <TableHeader>
          <TableRow>
            <TableHead className={pinned}>Program</TableHead>
            <TableHead className="text-right">MTDC</TableHead>
            <TableHead className="text-right">Share of MTDC</TableHead>
            <TableHead className="text-right">Indirect costs</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {areas.map(({ row, programs }) => (
            <Fragment key={row.report}>
              <AreaRow setId={setId} row={row} span={3} />
              {programs.map((p) => (
                <TableRow key={p.name}>
                  <TableCell className={cn(pinned, "pl-6")}>{p.name}</TableCell>
                  <Amount cents={p.mtdc_cents} />
                  <Count>{exactShare(p.share)}</Count>
                  <Amount cents={p.indirect_cents} />
                </TableRow>
              ))}
            </Fragment>
          ))}
        </TableBody>
        <TableFooter className="bg-transparent">
          <TableRow>
            <TableCell className={pinned}>All programs</TableCell>
            <Amount cents={every.reduce((t, p) => t + p.mtdc_cents, 0)} />
            <Count>{exactShare(every.reduce((t, p) => t + (p.share ?? 0), 0))}</Count>
            <Amount cents={every.reduce((t, p) => t + p.indirect_cents, 0)} />
          </TableRow>
        </TableFooter>
      </Table>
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

/**
 * A Financial Plan's year: its notes, closed at first, and the engine's warnings about no program area, then each
 * program area from revenue to net, sortable, then each program's budget, other revenue on its own, the year's revenue
 * by source, expenses by function and cash, then indirect costs by MTDC, then each program's enrollment and fees, in the order a program area's
 * report shows them. Budget, enrollment and fees list program areas A to Z.
 */
export function OverviewReport({
  setId,
  note,
  notes,
  rows,
  offerings,
  warnings,
  year,
  explained = new Map(),
  indirect = null,
  mtdc = {},
}: OverviewReportProps) {
  const [sort, setSort] = useState<Sort>(defaultSort);
  const nonProgram = rows.find((r) => r.report === "non-program");
  const areaRows = rows.filter((r) => r.report !== "non-program");
  const sorted = sortRows(areaRows, sort);
  const everyArea: AreaOfferings[] = [...areaRows]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((row) => ({ row, offerings: offerings[row.report] ?? [] }));
  const areas = everyArea.filter((a) => a.row.offerings > 0);
  const total = totalOf(areaRows);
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
      <WarningsSection warnings={warnings.filter((w) => w.area === "non-program")} />

      <ReportSection id="revenue-and-expenses" title="Revenue and expenses">
        <Table aria-label="Revenue and expenses">
          <TableHeader>
            <TableRow>
              <SortHead sortKey="name" sort={sort} onSort={setSort}>
                Program area
              </SortHead>
              <SortHead sortKey="revenue_cents" sort={sort} onSort={setSort}>
                Revenue
              </SortHead>
              <SortHead sortKey="direct_cents" sort={sort} onSort={setSort}>
                Direct costs
              </SortHead>
              <SortHead sortKey="gross_margin_cents" sort={sort} onSort={setSort}>
                Gross margin
              </SortHead>
              <SortHead sortKey="indirect_cents" sort={sort} onSort={setSort}>
                Indirect costs
              </SortHead>
              <SortHead sortKey="net_cents" sort={sort} onSort={setSort}>
                Net
              </SortHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((row) => (
              <TableRow key={row.report}>
                <TableCell className={pinned}>
                  <span className="inline-flex items-center gap-2">
                    <AreaLink setId={setId} row={row} />
                    <AreaWarnings setId={setId} row={row} warnings={warnings} />
                  </span>
                </TableCell>
                <Amount cents={row.revenue_cents} />
                <Amount cents={row.direct_cents} />
                <Amount cents={grossMarginOf(row)} colored />
                <Amount cents={row.indirect_cents} />
                <Amount cents={netOf(row)} colored />
              </TableRow>
            ))}
          </TableBody>
          <TableFooter className="bg-transparent">
            <TableRow>
              <TableCell className={pinned}>All program areas</TableCell>
              <Amount cents={total.revenue_cents} />
              <Amount cents={total.direct_cents} />
              <Amount cents={grossMarginOf(total)} colored />
              <Amount cents={total.indirect_cents} />
              <Amount cents={netOf(total)} colored />
            </TableRow>
          </TableFooter>
        </Table>
      </ReportSection>

      <ReportSection id="budget" title="Budget">
        <Budget setId={setId} areas={everyArea} total={areaMoney(total)} explained={explained} />
      </ReportSection>

      {nonProgram && <OtherRevenue setId={setId} row={nonProgram} />}

      <Year setId={setId} year={year} />

      {indirect && (
        <IndirectByMtdc
          setId={setId}
          indirect={indirect}
          areas={areas.map(({ row }) => ({ row, programs: mtdc[row.report] ?? [] }))}
        />
      )}

      <ReportSection id="enrollment" title="Enrollment">
        <Table aria-label="Enrollment">
          <TableHeader>
            <TableRow>
              <TableHead className={pinned}>Program</TableHead>
              <TableHead className="text-right">Offerings</TableHead>
              <TableHead className="text-right">Target</TableHead>
              <TableHead className="text-right">Capacity</TableHead>
              <TableHead className="text-right">Sailor-days</TableHead>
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
            <TableRow>
              <TableCell className={pinned}>{allTotal.name}</TableCell>
              <EnrollmentCells row={allTotal} />
            </TableRow>
          </TableFooter>
        </Table>
      </ReportSection>

      <ReportSection id="fees" title="Fees">
        <Table aria-label="Fees">
          <TableHeader>
            <TableRow>
              <TableHead className={pinned}>Program</TableHead>
              <TableHead className="text-right">Per offering</TableHead>
              <TableHead className="text-right">Per day</TableHead>
              <TableHead className="text-right">Per hour</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {areas.map(({ row, offerings: own }) => (
              <Fragment key={row.report}>
                <AreaRow setId={setId} row={row} span={3} />
                {fees(own).map((fee) => (
                  <FeeRow key={fee.name} fee={fee} className="pl-6" />
                ))}
              </Fragment>
            ))}
          </TableBody>
          <TableFooter className="bg-transparent">
            <FeeRow fee={allFees} />
          </TableFooter>
        </Table>
      </ReportSection>
    </>
  );
}
