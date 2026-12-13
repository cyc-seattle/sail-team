import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { InlineMarkdown } from "@/components/inline-markdown";
import { Table, TableBody, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  notesOf,
  totalOf,
  changeInNetAssetsOfActivity,
  netOperatingIncomeOf,
  type Activity,
  type YearTotals,
  type Explained,
  type OverviewRow,
  type Per,
  type PlanWarning,
  type ProgramRow,
  type ReportOffering,
  type Steps,
} from "@/model/reports";
import { distinct, isCapital, isFleet, programWarnings } from "@/model/warnings";
import { cn } from "@/lib/utils";
import { PerSelect } from "../report-table";
import { WarningCount, WarningMark } from "../warning-mark";
import { CollapsibleSection } from "./collapsible-section";
import { Form990, ReportLink, type Form990Area } from "./form-990-report";
import { NotesList } from "./notes-list";
import { ReportSection } from "./report-page";
import { pinned, SectionRows, StatementResult, StatementRow } from "./statement-rows";
import { StepsTable, type StepsFooterRow, type StepsRow } from "./steps-table";
import { WarningsSection } from "./warnings-section";

/**
 * A link to a program area's revenue and expenses, for the whole area, or set to one of its programs, with its
 * Offerings in all, or per participant or hour as Programs is.
 */
function StatementLink({
  setId,
  area,
  program,
  per,
  children,
}: {
  setId: string;
  area: string;
  program?: string | undefined;
  per: Per;
  children: ReactNode;
}) {
  return (
    <Link
      to="/plans/financial/$setId/$planId"
      params={{ setId, planId: area }}
      search={{
        ...(program !== undefined && { for: `program:${program}` }),
        ...(per !== "overall" && { per }),
      }}
      hash="revenue-and-expenses"
      className="text-link underline"
    >
      {children}
    </Link>
  );
}

/** How many errors and warnings an area has, linked to its own list of them. */
function AreaWarnings({ setId, row, warnings }: { setId: string; row: OverviewRow; warnings: PlanWarning[] }) {
  const own = distinct(warnings.filter((w) => w.area === row.report && !isFleet(w)));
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

// What an area spends outside its programs, such as its director's time, when platform charges it to the area itself.
const CHARGED = "Outside its programs";

/** A P&L row's revenue explanation, only where the figure is its own, so an explanation never sits beside another number. */
const howOf = (row: Explained | undefined, steps: Steps) =>
  row?.revenue_cents === steps.revenue_cents ? row.revenue_explanation : null;

/**
 * Every program from revenue to net, in a Steps Table: by name, each under its area's subtotal, then, in all, other
 * revenue, what's not charged to a program, and the net operating income; by any figure, one ranked list.
 */
function Programs({
  setId,
  areas,
  programs,
  offerings,
  operations,
  warnings,
  explained,
  per,
}: {
  setId: string;
  areas: OverviewRow[];
  programs: Record<string, ProgramRow[]>;
  /** Each area's offerings, by its report's key, whose participants and hours a program's money is divided by. */
  offerings: Record<string, ReportOffering[]>;
  operations: { other: Steps; organization: Steps };
  warnings: PlanWarning[];
  explained: Map<string, Explained>;
  per: Per;
}) {
  const isCharged = (s: Steps) => s.revenue_cents !== 0 || s.direct_cents !== 0 || s.indirect_cents !== 0;
  const areaRow = (area: OverviewRow): StepsRow => {
    const all = offerings[area.report] ?? [];
    const own: StepsRow[] = (programs[area.report] ?? []).map((p) => {
      const listed = all.filter((o) => o.program === p.name);
      return {
        key: `${area.report} ${p.name}`,
        name: (
          <span className="inline-flex items-center gap-1">
            <StatementLink setId={setId} area={area.report} program={p.name} per={per}>
              {p.name}
            </StatementLink>
            <WarningMark warnings={programWarnings(warnings, listed[0]?.program_id)} />
          </span>
        ),
        label: p.name,
        context: area.name,
        steps: p,
        offerings: listed,
        how: p.product_id ? howOf(explained.get(`product:${p.product_id}`), p) : null,
      };
    });
    const add = (field: keyof Steps) => (programs[area.report] ?? []).reduce((t, p) => t + p[field], 0);
    const charged: Steps = {
      revenue_cents: area.revenue_cents - add("revenue_cents"),
      direct_cents: area.direct_cents - add("direct_cents"),
      indirect_cents: area.indirect_cents - add("indirect_cents"),
    };
    return {
      key: area.report,
      name: (
        <span className="inline-flex items-center gap-2">
          <StatementLink setId={setId} area={area.report} per={per}>
            {area.name}
          </StatementLink>
          <AreaWarnings setId={setId} row={area} warnings={warnings} />
        </span>
      ),
      label: area.name,
      steps: area,
      offerings: all,
      how: howOf(explained.get(`program_area:${area.report}`), area),
      rows: isCharged(charged)
        ? [
            ...own,
            // Divided over the whole area's participants or hours.
            {
              key: `${area.report} charged`,
              name: CHARGED,
              label: `${area.name}, ${CHARGED.toLowerCase()}`,
              steps: charged,
              offerings: all,
              charged: true,
            },
          ]
        : own,
    };
  };
  const rows = [...areas].sort((a, b) => a.name.localeCompare(b.name)).map(areaRow);
  const all = rows.flatMap((r) => r.offerings ?? []);
  const total = totalOf(areas);
  const operating: Steps = {
    revenue_cents: total.revenue_cents + operations.other.revenue_cents + operations.organization.revenue_cents,
    direct_cents: total.direct_cents + operations.other.direct_cents + operations.organization.direct_cents,
    indirect_cents: total.indirect_cents + operations.other.indirect_cents + operations.organization.indirect_cents,
  };
  // What isn't a program has no participants to divide by.
  const footer: StepsFooterRow[] = [
    { key: "all", name: "All programs", label: "All programs", steps: total, offerings: all },
    {
      key: "other",
      name: (
        <OperationsLink setId={setId} hash="other-revenue">
          Other revenue
        </OperationsLink>
      ),
      label: "Other revenue",
      steps: operations.other,
      offerings: null,
      plain: true,
      grouped: true,
    },
    ...(isCharged(operations.organization)
      ? [
          {
            key: "organization",
            name: (
              <OperationsLink setId={setId} hash="other-revenue">
                Not charged to a program
              </OperationsLink>
            ),
            label: "Not charged to a program",
            steps: operations.organization,
            offerings: null,
            plain: true,
            grouped: true,
          },
        ]
      : []),
    {
      key: "operating",
      name: "Net operating income",
      label: "Net operating income",
      steps: operating,
      offerings: null,
      grouped: true,
    },
  ];
  return (
    <StepsTable
      label="Programs"
      nameHead="Program"
      whole="all programs"
      rows={rows}
      footer={footer}
      share={total}
      per={per}
    />
  );
}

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
          <SectionRows title="Operating revenue" section={activity.operating} total="Total operating revenue" />
          <SectionRows title="Variable costs" section={activity.variable} total="Total variable costs" />
          <SectionRows
            title="General and administrative"
            section={activity.administrative}
            total="Total general and administrative"
          />
          <StatementResult name="Net operating income" cents={netOperatingIncomeOf(activity)} />
          <SectionRows title="Outside support" section={activity.outside} total="Total outside support" />
          <StatementResult name="Change in net assets" cents={change} />
          {/* Taken away, so the column adds up to the net change in cash. */}
          <StatementRow
            name={
              <span className="inline-flex items-center gap-1">
                <ReportLink setId={setId} report="fundraising" hash="capital">
                  Capital purchases
                </ReportLink>
                <WarningMark warnings={capital} />
              </span>
            }
            cents={-activity.capital_purchases_cents}
            colored
          />
        </TableBody>
        <TableFooter className="bg-transparent">
          <StatementResult name="Net change in cash" cents={change - activity.capital_purchases_cents} total />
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
  /** Every warning: those about no program area or the organization's boats are listed here, and each area's counted beside it. */
  warnings: PlanWarning[];
  /** The year by account, for the Statement of activity. */
  activity: Activity;
  /** The year as Form 990 groups it, with each report's part of program service revenue and program services. */
  form990?: { year: YearTotals; areas: Form990Area[] } | null;
  /** Each program area's and program's P&L row, whose explanations their revenue opens to. */
  explained?: Map<string, Explained>;
  /** The salaried positions' keys: a warning about one links to Salaried staff on Assumptions. */
  positions?: string[];
  /** Whether Programs shows its money in all, or for each participant or hour of activity. Kept by the report when not given. */
  per?: Per;
  onPerChange?: (per: Per) => void;
}

/**
 * A Financial Plan's year, for the board: its notes and warnings, then its Statement of activity, by account down to
 * the net change in cash, then each program's participants and its revenue to net, in all or for each participant or hour
 * of activity.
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
  per,
  onPerChange,
}: OverviewReportProps) {
  const [ownPer, setOwnPer] = useState<Per>("overall");
  const areaRows = rows.filter((r) => r.report !== "non-program");
  return (
    <>
      <Notes note={note} notes={notes} />
      <WarningsSection
        // Capital's show on their rows in Capital purchases, and are marked on the statement's. The organization's boats
        // are every area's, so they're here; each date opens that day on the Calendar.
        warnings={warnings.filter((w) => (w.area === "non-program" && !isCapital(w)) || isFleet(w))}
        dayLink={(date, text) => (
          <Link
            to="/plans/financial/$setId/$planId"
            params={{ setId, planId: "calendar" }}
            search={{ day: date }}
            className="text-link underline"
          >
            {text}
          </Link>
        )}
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

      <ReportSection
        id="programs"
        title="Programs"
        controls={<PerSelect per={per ?? ownPer} onChange={onPerChange ?? setOwnPer} />}
      >
        <Programs
          setId={setId}
          areas={areaRows}
          programs={programs}
          offerings={offerings}
          operations={operations}
          warnings={warnings}
          explained={explained}
          per={per ?? ownPer}
        />
      </ReportSection>

      {form990 && <Form990 setId={setId} year={form990.year} areas={form990.areas} />}

      <StatementOfActivity setId={setId} activity={activity} capital={distinct(warnings.filter(isCapital))} />
    </>
  );
}
