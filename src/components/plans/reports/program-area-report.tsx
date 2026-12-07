import { Fragment, useState, type ReactNode } from "react";
import { formatShare, type FixedCost, type StaffTime } from "@/model/assumptions";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ScheduleBlock } from "@/model/schedule";
import {
  byTermAndProgram,
  chargedToArea,
  explainedBy,
  moneyOf,
  type Explained,
  type InAndOut,
  type AccountAmount,
  type PlanWarning,
  type ProgramSettings,
  type ReportOffering,
} from "@/model/reports";
import { about, placeOf } from "@/model/warnings";
import { cn } from "@/lib/utils";
import { BudgetLines, StaffTimeTable } from "../assumptions";
import { HeldNumber, HeldSelect } from "../held-field";
import { usePlanEditing } from "../plan-editing";
import { EditableNotes } from "./editable-notes";
import { Figure } from "../figure";
import { Money } from "../money";
import { NoteInfo } from "../note-info";
import { CollapsibleSection } from "./collapsible-section";
import { OfferingName } from "./offering-name";
import { ReportSection } from "./report-page";
import { NotesList } from "./notes-list";
import { WarningMark } from "../warning-mark";
import { WarningsSection } from "./warnings-section";
import { PlanCalendar } from "./plan-calendar";
import { StatementTable } from "./statement-table";

const pinned = "sticky left-0 z-10 bg-background";
const count = (n: number) => n.toLocaleString("en-US");
const none = <span className="text-muted-foreground">—</span>;

function Num({ children }: { children: ReactNode }) {
  return <TableCell className="text-right tabular-nums">{children}</TableCell>;
}

function Amount({ cents, whole = false }: { cents: number | null; whole?: boolean }) {
  return <TableCell className="text-right">{cents === null ? none : <Money cents={cents} whole={whole} />}</TableCell>;
}

/** The engine's warnings about one offering's break even or capacity, from the given code. */
const offeringWarnings = (warnings: PlanWarning[], o: ReportOffering, codes: string[]) =>
  warnings.filter((w) => placeOf(w) === "offering" && w.subject === o.key && codes.includes(w.code));

/** A number in an offering's row, with the engine's warnings about it beside it. */
function Marked({ children, warnings }: { children: ReactNode; warnings: PlanWarning[] }) {
  return (
    <TableCell className="text-right tabular-nums">
      <span className="inline-flex items-center gap-1">
        <WarningMark warnings={warnings} />
        {children}
      </span>
    </TableCell>
  );
}

/** Its allocated capacity: the most participants its allocated boats can seat. */
function AllocatedCapacity({ offering: o, warnings }: { offering: ReportOffering; warnings: PlanWarning[] }) {
  if (o.allocated_capacity == null) return <Num>{none}</Num>;
  return (
    <Marked warnings={offeringWarnings(warnings, o, ["capacity_below_max"])}>{count(o.allocated_capacity)}</Marked>
  );
}

/** The fewest enrollments at which the offering pays for itself. */
function Breakeven({ offering: o, warnings }: { offering: ReportOffering; warnings: PlanWarning[] }) {
  if (!o.capacity_set) return <Num>{none}</Num>;
  return (
    <Marked warnings={offeringWarnings(warnings, o, ["breakeven_above_target", "never_breaks_even"])}>
      <Figure how={o.breakeven_explanation} label={`${o.program} · ${o.session} break even`}>
        {o.breakeven == null ? "Never" : count(o.breakeven)}
      </Figure>
    </Marked>
  );
}

/** An offering's own value, as the plan sets it. */
const offeringFields = {
  capacity: { name: "capacity", kind: "count" },
  target_enrollment: { name: "target", kind: "count" },
  price_cents: { name: "fee", kind: "dollars" },
} as const;

/**
 * An offering's capacity, target or fee: changed in place, held until Apply, when the report can change it. A capacity
 * left blank takes the target.
 */
function OfferingNumber({
  offering: o,
  field,
  children,
}: {
  offering: ReportOffering;
  field: keyof typeof offeringFields;
  children: ReactNode;
}) {
  const editing = usePlanEditing();
  if (!editing?.can.offerings) {
    return <TableCell className="text-right tabular-nums">{children}</TableCell>;
  }
  const { name, kind } = offeringFields[field];
  const was =
    field === "capacity"
      ? o.capacity_set
        ? o.capacity
        : null
      : field === "target_enrollment"
        ? o.estimated
        : o.fee_cents;
  return (
    <TableCell className="py-1 text-right">
      <HeldNumber
        refTo={{ table: "plan_offerings", id: o.key, field }}
        was={was}
        kind={kind}
        optional={field === "capacity"}
        label={`${o.program} ${o.session} ${name}`}
      />
    </TableCell>
  );
}

/** A fee divided by days or hours, or nothing to show when the offering has none. */
const per = (cents: number, by: number) => (by > 0 ? Math.round(cents / by) : null);
const hoursOf = (n: number) => count(Math.round(n * 10) / 10);

/**
 * The program area's notes, then each program's settings and notes, closed until someone opens them. The planning
 * agent reads the notes; the engine checks only the settings.
 */
function AreaAssumptions({
  area,
  notes,
  programs,
  fixedCosts,
  staffTime,
  warnings,
}: {
  area: string;
  notes: string[] | null;
  warnings: PlanWarning[];
  programs: ProgramSettings[];
  fixedCosts: FixedCost[];
  staffTime: StaffTime[];
}) {
  const editing = usePlanEditing();
  return (
    <CollapsibleSection title="Assumptions">
      <div className="grid max-w-3xl gap-6">
        <section aria-labelledby="area-notes" className="grid gap-2">
          <h3 id="area-notes" className="text-sm font-medium">
            {area}
          </h3>
          {editing?.saveAreaNotes ? (
            <EditableNotes notes={notes} label={`${area} notes`} onSave={editing.saveAreaNotes} />
          ) : (
            <NotesList notes={notes} label={`${area} notes`} />
          )}
        </section>
        {programs.map((p) => (
          <section key={p.name} aria-label={p.name} className="grid gap-2 border-t pt-4">
            <h3 className="flex items-center gap-1 text-sm font-medium">
              {p.name}
              <WarningMark warnings={programWarnings(warnings, p.program_id)} />
            </h3>
            <ProgramSettingsList program={p} />
            {editing?.saveProgramNotes && p.id ? (
              <EditableNotes
                notes={p.notes}
                label={`${p.name} notes`}
                onSave={(next) => editing.saveProgramNotes!(p.id!, next)}
              />
            ) : (
              <NotesList notes={p.notes} label={`${p.name} notes`} />
            )}
          </section>
        ))}
        {fixedCosts.length > 0 && (
          <div className="border-t pt-4">
            <div className="grid gap-6">
              <BudgetLines costsTitle="Fixed costs" lines={fixedCosts} level={3} warnings={warnings} />
            </div>
          </div>
        )}
        {staffTime.length > 0 && (
          <div className="border-t pt-4">
            <StaffTimeTable lines={staffTime} level={3} warnings={warnings} />
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
}

/** A program's settings, each changed in place, held until Apply, when the report can change it. */
function ProgramSettingsList({ program: p }: { program: ProgramSettings }) {
  const editing = usePlanEditing();
  const row = (field: string) => ({ table: "plan_programs" as const, id: p.id!, field });
  const settings = !!editing?.can.settings && !!p.id;
  // The rate is the Operations Plan's, so a program with no row there has none to change here.
  const rate = !!editing?.can.indirectCostRate && !!p.indirect_cost_rate_id;
  return (
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 text-sm">
      <dt className="text-muted-foreground">Staff level</dt>
      <dd>
        {settings ? (
          <HeldSelect
            refTo={row("staff_level_id")}
            was={p.staff_level_id ?? null}
            options={editing!.staffLevels}
            label={`${p.name} staff level`}
          />
        ) : (
          (p.staff_level ?? none)
        )}
      </dd>
      <dt className="text-muted-foreground">Sailors per coach</dt>
      <dd className="tabular-nums">
        {settings ? (
          <HeldNumber
            refTo={row("sailors_per_coach")}
            was={p.sailors_per_coach}
            kind="decimal"
            optional
            label={`${p.name} sailors per coach`}
          />
        ) : (
          (p.sailors_per_coach ?? none)
        )}
      </dd>
      <dt className="text-muted-foreground">Sailboats per powerboat</dt>
      <dd className="tabular-nums">
        {settings ? (
          <HeldNumber
            refTo={row("sailboats_per_powerboat")}
            was={p.sailboats_per_powerboat}
            kind="decimal"
            optional
            label={`${p.name} sailboats per powerboat`}
          />
        ) : (
          (p.sailboats_per_powerboat ?? none)
        )}
      </dd>
      <dt className="text-muted-foreground">Indirect cost rate</dt>
      <dd className="tabular-nums">
        {rate ? (
          <HeldNumber
            refTo={{ table: "plan_indirect_cost_rates", id: p.indirect_cost_rate_id!, field: "indirect_cost_rate" }}
            was={p.indirect_cost_rate ?? null}
            kind="percent"
            label={`${p.name} indirect cost rate`}
          />
        ) : p.indirect_cost_rate == null ? (
          none
        ) : (
          formatShare(p.indirect_cost_rate)
        )}
      </dd>
    </dl>
  );
}

/** The warnings shown on a program: about its settings or its product. */
const programWarnings = (warnings: PlanWarning[], programId: string | null | undefined) =>
  programId ? warnings.filter((w) => placeOf(w) === "program" && w.subject === programId) : [];

/** A column of an offerings table, with what it means when that isn't plain from its name. */
interface Column {
  name: string;
  help?: string;
}

const enrollmentHead: Column[] = [
  { name: "Break even", help: "The fewest enrollments at which its net is zero or more" },
  { name: "Capacity", help: "The most enrollments it takes" },
  { name: "Allocated capacity", help: "The most participants the boats allocated to its activity blocks can seat" },
  { name: "Target" },
  { name: "Sailor-days" },
  { name: "Sailor-hours" },
];
// COGS applies only to merchandise, which the Operations Plan sells, so a program area shows none.
const feeHead: Column[] = [{ name: "Fee" }, { name: "Per day" }, { name: "Per hour" }];
const budgetHead: Column[] = [{ name: "Revenue" }, { name: "Expenses" }, { name: "Net" }];

/**
 * Offerings by term, then by program, each with its name first and then `cells`. Given `sums`, each term's and
 * program's row shows its subtotals; `footer` adds rows at the end, such as a total. The term rows are left out when
 * no offering is in a term.
 */
function GroupedTable({
  label,
  head,
  offerings,
  cells,
  sums,
  footer,
  warnings = [],
  year,
}: {
  label: string;
  /** The Financial Plan's year, which heads the term that covers the whole year. */
  year?: number | undefined;
  warnings?: PlanWarning[];
  head: Column[];
  offerings: ReportOffering[];
  cells: (o: ReportOffering) => ReactNode;
  sums?: (offerings: ReportOffering[]) => ReactNode;
  footer?: ReactNode;
}) {
  const terms = byTermAndProgram(offerings);
  const showTerms = terms.length > 1 || terms.some((t) => t.term !== null);
  const subtotals = (own: ReportOffering[]) => (sums ? sums(own) : <TableCell colSpan={head.length} />);
  return (
    <Table aria-label={label}>
      <TableHeader>
        <TableRow>
          <TableHead className={pinned}>Offering</TableHead>
          {head.map((h) => (
            <TableHead key={h.name} className="text-right">
              <span className="inline-flex items-center gap-0.5">
                {h.name}
                <NoteInfo note={h.help} label={`What ${h.name} means`} />
              </span>
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {terms.map(({ key, term, programs: own }) => (
          <Fragment key={key}>
            {showTerms && (
              <TableRow highlight={false} className="font-semibold">
                <TableCell className={cn(pinned, "pt-4")}>{term ?? year ?? ""}</TableCell>
                {subtotals(own.flatMap((p) => p.offerings))}
              </TableRow>
            )}
            {own.map(({ program, offerings: listed }) => (
              <Fragment key={program}>
                <TableRow highlight={false} className="font-medium">
                  <TableCell className={cn(pinned, showTerms ? "pl-5" : "pt-4")}>
                    <span className="inline-flex items-center gap-1">
                      {program}
                      <WarningMark warnings={programWarnings(warnings, listed[0]?.program_id)} />
                    </span>
                  </TableCell>
                  {subtotals(listed)}
                </TableRow>
                {listed.map((o) => (
                  <TableRow key={o.key}>
                    <TableCell className={cn(pinned, showTerms ? "pl-10" : "pl-6")}>
                      <span className="inline-flex items-center gap-1">
                        <OfferingName offering={o} />
                        <NoteInfo note={o.note} />
                        <WarningMark warnings={about(warnings, o.key).filter((w) => placeOf(w) === "list")} />
                      </span>
                    </TableCell>
                    {cells(o)}
                  </TableRow>
                ))}
              </Fragment>
            ))}
          </Fragment>
        ))}
        {footer}
      </TableBody>
    </Table>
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
      <Amount cents={money.revenue_cents - money.expense_cents} whole />
    </>
  );
}

/** Offerings' revenue and expenses: one offering's own, or a program's, explained when they're all of it. */
function OfferingsInOut({ offerings, explained }: { offerings: ReportOffering[]; explained: Map<string, Explained> }) {
  const [first] = offerings;
  if (offerings.length === 1 && first) {
    return (
      <InOut
        money={{ ...moneyOf(offerings), ...explanationsOf(first) }}
        label={`${first.program} · ${first.session}`}
      />
    );
  }
  const product = offerings.every((o) => o.product_id === first?.product_id) ? first?.product_id : null;
  return (
    <InOut
      money={explainedBy(moneyOf(offerings), product ? explained.get(`product:${product}`) : undefined)}
      label={first?.program ?? ""}
    />
  );
}

const explanationsOf = (o: ReportOffering) => ({
  revenue_explanation: o.revenue_explanation ?? null,
  expense_explanation: o.expense_explanation ?? null,
});

/**
 * Capacity, allocated capacity, target, sailor-days and sailor-hours added up; allocated capacity only over the
 * offerings that have one.
 */
function EnrollmentSums({ offerings }: { offerings: ReportOffering[] }) {
  const allocated = offerings.flatMap((o) => (o.allocated_capacity == null ? [] : [o.allocated_capacity]));
  return (
    <>
      <TableCell />
      <Num>{count(offerings.reduce((t, o) => t + o.capacity, 0))}</Num>
      <Num>{allocated.length === 0 ? none : count(allocated.reduce((t, n) => t + n, 0))}</Num>
      <Num>{count(offerings.reduce((t, o) => t + o.estimated, 0))}</Num>
      <Num>{count(offerings.reduce((t, o) => t + o.estimated * o.days, 0))}</Num>
      <Num>{hoursOf(offerings.reduce((t, o) => t + o.estimated * o.hours, 0))}</Num>
    </>
  );
}

const totalRow = "border-t-2 font-semibold";

export interface ProgramAreaReportProps {
  /** The program area's name, such as Summer. */
  area: string;
  /** Its programs' P&L rows, by `product:<id>`, whose explanations their figures open to. */
  explained?: Map<string, Explained>;
  /** The program area's own notes, for what spans its programs. */
  notes: string[] | null;
  /** Every warning in the Financial Plan: its own are listed and on its calendar, and any about one of its rows show there. */
  warnings: PlanWarning[];
  statement: { revenue: AccountAmount[]; direct: AccountAmount[]; indirect: AccountAmount[] };
  /** Its total revenue and expenses, which its offerings' and what's charged to the program area itself add up to. */
  total: InAndOut | null;
  programs: ProgramSettings[];
  offerings: ReportOffering[];
  /** This program area's report key. */
  areaKey: string;
  /** Its activity blocks, for its calendar, and the days CSC is closed. */
  schedule: ScheduleBlock[];
  closedDays: { date: string; name: string }[];
  /** The calendar's day. Kept by the report when not given. */
  day?: string | null;
  onDayChange?: (day: string) => void;
  /** The Program Plan's own fixed costs and staff time outside its programs. */
  fixedCosts: FixedCost[];
  staffTime: StaffTime[];
  /** The Financial Plan's year, which heads the term that covers the whole year. */
  year?: number;
}

/**
 * One program area: its warnings and its assumptions, both closed at first, its calendar, its revenue and expenses by
 * account, then its budget, enrollment and fees, each by term, then program, then offering.
 */
export function ProgramAreaReport({
  area,
  explained = new Map(),
  notes,
  warnings,
  statement,
  total,
  programs,
  offerings,
  areaKey,
  schedule,
  closedDays,
  day,
  onDayChange,
  fixedCosts,
  staffTime,
  year,
}: ProgramAreaReportProps) {
  const [ownDay, setOwnDay] = useState<string | null>(null);
  const charged = chargedToArea(offerings, total);
  const own = warnings.filter((w) => w.area === areaKey);
  return (
    <>
      <WarningsSection warnings={own} onDay={(d) => (onDayChange ?? setOwnDay)(d)} />
      <div className="grid gap-2">
        <AreaAssumptions
          area={area}
          notes={notes}
          programs={programs}
          fixedCosts={fixedCosts}
          staffTime={staffTime}
          warnings={warnings}
        />
      </div>

      <ReportSection id="calendar" title="Calendar">
        <PlanCalendar
          areas={[{ key: areaKey, name: area, blocks: schedule, offerings }]}
          closedDays={closedDays}
          day={day === undefined ? ownDay : day}
          onDayChange={onDayChange ?? setOwnDay}
          warnings={own}
        />
      </ReportSection>

      <ReportSection id="revenue-and-expenses" title="Revenue and expenses">
        <StatementTable
          label="Revenue and expenses"
          sections={[
            { title: "Revenue", accounts: statement.revenue },
            { title: "Direct costs", accounts: statement.direct, leaves: "Gross margin" },
            { title: "Indirect costs", accounts: statement.indirect, leaves: "Net" },
          ]}
        />
      </ReportSection>

      <ReportSection id="budget" title="Budget">
        <GroupedTable
          year={year}
          label="Budget"
          warnings={warnings}
          head={budgetHead}
          offerings={offerings}
          cells={(o) => <OfferingsInOut offerings={[o]} explained={explained} />}
          sums={(own) => <OfferingsInOut offerings={own} explained={explained} />}
          footer={
            <>
              {charged && (
                <TableRow highlight={false} className="border-t-2">
                  <TableCell className={pinned}>Charged to the program area</TableCell>
                  <InOut money={charged} label="Charged to the program area" />
                </TableRow>
              )}
              <TableRow highlight={false} className={totalRow}>
                <TableCell className={pinned}>Total</TableCell>
                <InOut money={total ?? moneyOf(offerings)} label={area} />
              </TableRow>
            </>
          }
        />
      </ReportSection>

      <ReportSection id="enrollment" title="Enrollment">
        <GroupedTable
          year={year}
          label="Enrollment"
          head={enrollmentHead}
          offerings={offerings}
          cells={(o) => (
            <>
              <Breakeven offering={o} warnings={warnings} />
              <OfferingNumber offering={o} field="capacity">
                {count(o.capacity)}
              </OfferingNumber>
              <AllocatedCapacity offering={o} warnings={warnings} />
              <OfferingNumber offering={o} field="target_enrollment">
                {count(o.estimated)}
              </OfferingNumber>
              <Num>{count(o.estimated * o.days)}</Num>
              <Num>{hoursOf(o.estimated * o.hours)}</Num>
            </>
          )}
          sums={(own) => <EnrollmentSums offerings={own} />}
          footer={
            <TableRow highlight={false} className={totalRow}>
              <TableCell className={pinned}>Total</TableCell>
              <EnrollmentSums offerings={offerings} />
            </TableRow>
          }
        />
      </ReportSection>

      <ReportSection id="fees" title="Fees">
        <GroupedTable
          year={year}
          label="Fees"
          head={feeHead}
          offerings={offerings}
          cells={(o) => (
            <>
              <OfferingNumber offering={o} field="price_cents">
                <Money cents={o.fee_cents} whole />
              </OfferingNumber>
              <Amount cents={per(o.fee_cents, o.days)} />
              <Amount cents={per(o.fee_cents, o.hours)} />
            </>
          )}
        />
      </ReportSection>
    </>
  );
}
