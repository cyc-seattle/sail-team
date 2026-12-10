import { Link } from "@tanstack/react-router";
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { InlineMarkdown } from "@/components/inline-markdown";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  defaultSort,
  enrollment,
  feeOf,
  fees,
  grossMarginOf,
  netOf,
  nextSort,
  notesOf,
  sortRows,
  totalOf,
  changeInNetAssetsOfActivity,
  netOperatingIncomeOf,
  type Activity,
  type YearTotals,
  type ActivitySection,
  type EnrollmentRow,
  type Explained,
  type Fee,
  type OverviewRow,
  type PlanWarning,
  type ProgramRow,
  type ReportOffering,
  type Sort,
  type SortKey,
  type Steps,
} from "@/model/reports";
import { distinct, isCapital } from "@/model/warnings";
import { cn } from "@/lib/utils";
import { Figure } from "../figure";
import { Money } from "../money";
import { ColumnGroups, SubtotalRow, TintedCell, type TintScale } from "../report-table";
import { WarningCount, WarningMark } from "../warning-mark";
import { CollapsibleSection } from "./collapsible-section";
import { Form990, type Form990Area } from "./form-990-report";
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

const sharePercent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 });

/** A figure's share of its column's total, in a narrow column of its own, so every figure keeps one right edge. */
function ShareCell({ cents, of }: { cents: number; of: number | undefined }) {
  return (
    <TableCell className="w-12 pl-0 text-right text-xs font-normal text-muted-foreground tabular-nums">
      {of ? sharePercent.format(cents / of) : ""}
    </TableCell>
  );
}

/** The header over a share column. */
function ShareHead({ of }: { of: string }) {
  return (
    <TableHead className="w-12 pl-0 text-right text-xs font-normal text-muted-foreground">
      <span aria-hidden>%</span>
      <span className="sr-only">{of}, share of all programs</span>
    </TableHead>
  );
}

/**
 * Revenue to net, revenue opening to how it's calculated, where platform says. Given `total`, revenue and each cost
 * show their share of it; given `tint`, the biggest gross margin and net either way, those two are tinted by size.
 */
function StepCells({
  row,
  label,
  total,
  tint,
}: {
  row: Steps & { explained?: Explained | undefined };
  label: string;
  total?: Steps | undefined;
  tint?: { gross: TintScale; net: TintScale } | undefined;
}) {
  // Only where the figure is the P&L row's own, so an explanation never sits beside another number.
  const how = row.explained?.revenue_cents === row.revenue_cents ? row.explained.revenue_explanation : null;
  const signed = (cents: number, most: TintScale | undefined) =>
    most === undefined ? (
      <Amount cents={cents} colored />
    ) : (
      <TintedCell cents={cents} most={most}>
        <Money cents={cents} whole />
      </TintedCell>
    );
  return (
    <>
      <TableCell className="text-right">
        <Figure how={how} label={`${label} revenue`}>
          <Money cents={row.revenue_cents} whole />
        </Figure>
      </TableCell>
      <ShareCell cents={row.revenue_cents} of={total?.revenue_cents} />
      <Amount cents={row.direct_cents} />
      <ShareCell cents={row.direct_cents} of={total?.direct_cents} />
      {signed(grossMarginOf(row), tint?.gross)}
      <Amount cents={row.indirect_cents} />
      <ShareCell cents={row.indirect_cents} of={total?.indirect_cents} />
      {signed(netOf(row), tint?.net)}
    </>
  );
}

// What an area spends outside its programs, such as its director's time, when platform charges it to the area itself.
const CHARGED = "Outside its programs";

/**
 * Every program from revenue to net. By name, each is under its area's subtotal, then other revenue, what's not charged
 * to a program, and the net operating income. By any figure, the programs are one ranked list, each with its area's name, and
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
  const ranked = sort.key !== "name";
  // Tinted only in the ranked list, where no subtotal rows sit among the programs.
  const scaleOf = (values: number[]): TintScale => ({
    positive: Math.max(0, ...values),
    negative: Math.max(0, ...values.map((v) => -v)),
  });
  const tint = { gross: scaleOf(every.map(grossMarginOf)), net: scaleOf(every.map(netOf)) };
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
        total={total}
        tint={ranked ? tint : undefined}
      />
    </TableRow>
  );
  return (
    <Table aria-label="Programs">
      <TableHeader>
        <TableRow>
          {head("name", "Program")}
          {head("revenue_cents", "Revenue")}
          <ShareHead of="Revenue" />
          {head("direct_cents", "Direct costs")}
          <ShareHead of="Direct costs" />
          {head("gross_margin_cents", "Gross margin")}
          {head("indirect_cents", "Indirect costs")}
          <ShareHead of="Indirect costs" />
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
                    total={total}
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
              <TableCell className={pinned}>Net operating income</TableCell>
              <StepCells row={operating} label="Net operating income" />
            </SubtotalRow>
          </>
        )}
      </TableFooter>
    </Table>
  );
}

/** One row of the Statement of activity: a name and its amount. */
function ActivityRow({
  name,
  cents,
  indent = 0,
  colored = false,
}: {
  name: ReactNode;
  cents: number;
  indent?: number;
  colored?: boolean;
}) {
  return (
    <TableRow>
      <TableCell className={cn(pinned, "whitespace-normal", ["", "pl-6", "pl-10"][indent])}>{name}</TableCell>
      <Amount cents={cents} colored={colored} />
    </TableRow>
  );
}

/** A subtotal row: a section's total, plain, or a result, such as the net operating income, tinted by its sign. */
function Result({
  name,
  cents,
  total = false,
  result = true,
}: {
  name: ReactNode;
  cents: number;
  total?: boolean;
  result?: boolean;
}) {
  return (
    <SubtotalRow total={total}>
      <TableCell className={pinned}>{name}</TableCell>
      <Amount cents={cents} colored={result} />
    </SubtotalRow>
  );
}

/** A section's heading, each account under its parent, and its total. */
function ActivityRows({ title, section, total }: { title: string; section: ActivitySection; total: string }) {
  return (
    <>
      <TableRow highlight={false}>
        <TableCell colSpan={2} className={cn(pinned, "pt-5 font-semibold")}>
          {title}
        </TableCell>
      </TableRow>
      {section.groups.map((g) => (
        <Fragment
          key={g.parent ? `${g.parent.number} ${g.parent.name}` : `${g.accounts[0]?.number} ${g.accounts[0]?.name}`}
        >
          {g.parent &&
            (g.own === undefined ? (
              <TableRow highlight={false}>
                <TableCell colSpan={2} className={cn(pinned, "pl-6 text-muted-foreground")}>
                  {accountName(g.parent)}
                </TableCell>
              </TableRow>
            ) : (
              <ActivityRow name={accountName(g.parent)} cents={g.own} indent={1} />
            ))}
          {g.accounts.map((a) => (
            <ActivityRow
              key={`${a.number} ${a.name}`}
              name={accountName(a)}
              cents={a.cents}
              indent={g.parent ? 2 : 1}
            />
          ))}
        </Fragment>
      ))}
      <Result name={total} cents={section.cents} result={false} />
    </>
  );
}

const accountName = (a: { number: string | null; name: string }) => (
  <>
    {a.number && <span className="text-muted-foreground tabular-nums">{a.number}</span>} {a.name}
  </>
);

/**
 * The year by account, as the treasurer's Statement of Activities lays it out: operating revenue, then variable costs
 * and general and administrative to the net operating income, then outside support to the change in net assets, and
 * capital purchases to the net change in cash.
 */
function StatementOfActivity({
  setId,
  activity,
  capital,
}: {
  setId: string;
  activity: Activity;
  /** The warnings about capital purchases, marked on their row, which links to where each shows. */
  capital: PlanWarning[];
}) {
  const change = changeInNetAssetsOfActivity(activity);
  return (
    <ReportSection id="statement-of-activity" title="Statement of activity">
      <Table aria-label="Statement of activity">
        <TableHeader>
          <TableRow>
            <TableHead className={cn(pinned, "w-full")}>Account</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <ActivityRows title="Operating revenue" section={activity.operating} total="Total operating revenue" />
          <ActivityRows title="Variable costs" section={activity.variable} total="Total variable costs" />
          <ActivityRows
            title="General and administrative"
            section={activity.administrative}
            total="Total general and administrative"
          />
          <Result name="Net operating income" cents={netOperatingIncomeOf(activity)} />
          <ActivityRows title="Outside support" section={activity.outside} total="Total outside support" />
          <Result name="Change in net assets" cents={change} />
          {/* Taken away, so the column adds up to the net change in cash. */}
          <ActivityRow
            name={
              <span className="inline-flex items-center gap-1">
                <Link
                  to="/plans/financial/$setId/$planId"
                  params={{ setId, planId: "fundraising" }}
                  hash="capital"
                  className="text-link underline"
                >
                  Capital purchases
                </Link>
                <WarningMark warnings={capital} />
              </span>
            }
            cents={-activity.capital_purchases_cents}
            colored
          />
        </TableBody>
        <TableFooter className="bg-transparent">
          <Result name="Net change in cash" cents={change - activity.capital_purchases_cents} total />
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
  /** The year by account, for the Statement of activity. */
  activity: Activity;
  /** The year as Form 990 groups it, with each report's part of program service revenue and program services. */
  form990?: { year: YearTotals; areas: Form990Area[] } | null;
  /** Each program area's and program's P&L row, whose explanations their revenue opens to. */
  explained?: Map<string, Explained>;
  /** The salaried positions' keys: a warning about one links to Salaried staff on Assumptions. */
  positions?: string[];
}

/**
 * A Financial Plan's year, for the board: its notes and warnings, then its Statement of activity, by account down to
 * the net change in cash, each program from revenue to net, and their enrollment and fees beside what each participant
 * costs. Enrollment and fees list program areas A to Z.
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
  activity,
  form990 = null,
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
        // Capital's show on their rows in Capital purchases, and are marked on the statement's.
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

      {form990 && <Form990 setId={setId} year={form990.year} areas={form990.areas} />}

      <StatementOfActivity setId={setId} activity={activity} capital={distinct(warnings.filter(isCapital))} />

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
