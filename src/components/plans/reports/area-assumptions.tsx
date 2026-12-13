import { useMemo, type ReactNode } from "react";
import { BooleanCheck } from "@/components/boolean-check";
import { numberCheck } from "@/components/data-table/checks";
import { DataTable, type DataColumn } from "@/components/data-table/data-table";
import { InlineMarkdown } from "@/components/inline-markdown";
import { byAccount, byChargedTo, type FixedCost, type StaffTime } from "@/model/assumptions";
import { formatDay } from "@/model/dates";
import { NOTE_LENGTH } from "@/model/notes";
import type { PlanWarning, ProgramSettings, ReportOffering } from "@/model/reports";
import { about, placeOf, programWarnings } from "@/model/warnings";
import { useHeldTable } from "../held-table";
import { Money } from "../money";
import { NoteInfo } from "../note-info";
import { SectionPair } from "./report-page";
import { usePlanEditing } from "../plan-editing";
import { WarningMark } from "../warning-mark";
import { CollapsibleSection } from "./collapsible-section";
import { EditableNotes } from "./editable-notes";
import { NotesList } from "./notes-list";

const none = <span className="text-muted-foreground">—</span>;
/** By what they're charged to, then in the order of the chart of accounts, so each group comes in order. */
const inOrder = <T extends Parameters<typeof byAccount>[0][number] & { charged_to: string }>(rows: T[]) =>
  byChargedTo(rows).flatMap((g) => byAccount(g.rows));

/** A titled part of the assumptions, such as Programs. Not a landmark: the report's own sections have the same names. */
function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-2">
      <h3 className="text-sm font-medium">{title}</h3>
      {children}
    </div>
  );
}

interface ProgramRow {
  id: string;
  name: string;
  program_id: string | undefined;
  staff_level: string | null;
  staff_level_id: string | null;
  sailors_per_coach: number | null;
  sailboats_per_powerboat: number | null;
}

/** Each program's settings, a row each, which a Plan Writer changes in place. */
function ProgramsTable({ programs, warnings }: { programs: ProgramSettings[]; warnings: PlanWarning[] }) {
  const editing = usePlanEditing();
  const levels = useMemo(
    () => (editing?.staffLevels ?? []).map((l) => ({ value: l.id, label: l.name })),
    [editing?.staffLevels],
  );
  const rows = useMemo(
    (): ProgramRow[] =>
      programs.map((p) => ({
        id: p.id ?? p.name,
        name: p.name,
        program_id: p.program_id,
        staff_level: p.staff_level,
        staff_level_id: p.staff_level_id ?? null,
        sailors_per_coach: p.sailors_per_coach,
        sailboats_per_powerboat: p.sailboats_per_powerboat,
      })),
    [programs],
  );
  const columns = useMemo((): DataColumn<ProgramRow>[] => {
    const ratio = numberCheck();
    return [
      {
        id: "name",
        header: "Program",
        pinned: true,
        className: "font-medium",
        render: (p) => (
          <span className="inline-flex items-center gap-1">
            {p.name}
            <WarningMark warnings={programWarnings(warnings, p.program_id)} />
          </span>
        ),
      },
      {
        id: "staff_level_id",
        header: "Staff level",
        // A changed level is named from the Operations Plan's levels.
        render: (p) => levels.find((l) => l.value === p.staff_level_id)?.label ?? p.staff_level ?? none,
        sortValue: (p) => levels.find((l) => l.value === p.staff_level_id)?.label ?? p.staff_level ?? "",
        editor: () => ({ type: "select", options: levels }),
      },
      {
        id: "sailors_per_coach",
        header: "Sailors per coach",
        numeric: true,
        render: (p) => p.sailors_per_coach ?? none,
        editor: () => ({ type: "number" }),
        validate: ratio,
      },
      {
        id: "sailboats_per_powerboat",
        header: "Sailboats per powerboat",
        numeric: true,
        render: (p) => p.sailboats_per_powerboat ?? none,
        editor: () => ({ type: "number" }),
        validate: ratio,
      },
    ];
  }, [levels, warnings]);
  // A program with no row of its own in the plan can't be changed.
  const edits = useHeldTable("plan_programs", rows, columns, !!editing?.can.settings && programs.every((p) => !!p.id));
  return (
    <DataTable
      label="Programs"
      rows={rows}
      columns={columns}
      rowLabel={(p) => p.name}
      edits={edits}
      empty={<p className="text-sm text-muted-foreground">No programs.</p>}
    />
  );
}

interface OfferingRow {
  id: string;
  program: string;
  session: string;
  starts_on: string;
  ends_on: string;
  term: string;
  price_cents: number | null;
  target_enrollment: number | null;
  capacity: number | null;
  note: string | null;
}

/** By program, as the catalog orders them, then by when they start. */
const byProgram = (a: ReportOffering, b: ReportOffering) =>
  (a.program_sort ?? Infinity) - (b.program_sort ?? Infinity) ||
  a.program.localeCompare(b.program) ||
  a.starts_on.localeCompare(b.starts_on);

/** Each offering's fee, target, capacity and note, by program, which a Plan Writer changes in place. */
function OfferingsGrid({
  area,
  offerings,
  warnings,
  year,
}: {
  area: string;
  offerings: ReportOffering[];
  warnings: PlanWarning[];
  year?: number | undefined;
}) {
  const editing = usePlanEditing();
  const rows = useMemo(
    (): OfferingRow[] =>
      [...offerings].sort(byProgram).map((o) => ({
        id: o.key,
        program: o.program,
        session: o.session,
        starts_on: o.starts_on,
        ends_on: o.ends_on,
        // The term that covers the whole year is named by the year.
        term: o.term ?? String(year ?? ""),
        price_cents: o.fee_cents,
        target_enrollment: o.estimated,
        // Blank takes the target.
        capacity: o.capacity_set ? o.capacity : null,
        note: o.note ?? null,
      })),
    [offerings, year],
  );
  const columns = useMemo(
    (): DataColumn<OfferingRow>[] => [
      {
        id: "session",
        header: "Session",
        pinned: true,
        className: "font-medium",
        render: (o) => (
          <span className="inline-flex items-center gap-1">
            {o.session}
            <WarningMark warnings={about(warnings, o.id).filter((w) => placeOf(w) === "list")} />
          </span>
        ),
      },
      // An offering from before planned sessions may have no dates.
      {
        id: "starts_on",
        header: "Start",
        className: "tabular-nums",
        render: (o) => (o.starts_on ? formatDay(o.starts_on) : none),
      },
      {
        id: "ends_on",
        header: "End",
        className: "tabular-nums",
        render: (o) => (o.ends_on ? formatDay(o.ends_on) : none),
      },
      { id: "term", header: "Term" },
      {
        id: "price_cents",
        header: "Fee",
        numeric: true,
        render: (o) => (o.price_cents === null ? none : <Money cents={o.price_cents} whole />),
        editor: () => ({ type: "money" }),
        validate: (v) => (v === null ? "Enter a fee" : typeof v === "number" && v < 0 ? "Can't be below zero" : null),
      },
      {
        id: "target_enrollment",
        header: "Target",
        numeric: true,
        render: (o) => o.target_enrollment ?? none,
        editor: () => ({ type: "number" }),
        validate: numberCheck({ whole: true, optional: false }),
      },
      {
        id: "capacity",
        header: "Capacity",
        numeric: true,
        render: (o) => o.capacity ?? none,
        editor: () => ({ type: "number" }),
        validate: numberCheck({ whole: true }),
      },
      {
        id: "note",
        header: "Note",
        className: "min-w-48 whitespace-normal",
        render: (o) => o.note && <InlineMarkdown text={o.note} />,
        editor: () => ({ type: "text", maxLength: NOTE_LENGTH }),
      },
    ],
    [warnings],
  );
  const edits = useHeldTable("plan_offerings", rows, columns, !!editing?.can.offerings);
  return (
    <DataTable
      // Not "Offerings", which names the report's own table on the same page.
      label={`${area} offerings`}
      rows={rows}
      columns={columns}
      groupBy={(o) => o.program}
      groupLabel={(p) => p}
      rowLabel={(o) => `${o.program} ${o.session}`}
      edits={edits}
      empty={<p className="text-sm text-muted-foreground">No offerings.</p>}
    />
  );
}

interface StaffRow {
  id: string;
  account: string | null;
  name: string;
  note: string | null;
  staff_level: string | null;
  staff_level_id: string | null;
  hours: number | null;
  charged_to: string;
}

/** Hourly staff time outside the programs, at a staff level's rate, which a Plan Writer changes in place. */
function StaffTimeGrid({ lines, warnings }: { lines: StaffTime[]; warnings: PlanWarning[] }) {
  const editing = usePlanEditing();
  const levels = useMemo(
    () => (editing?.staffLevels ?? []).map((l) => ({ value: l.id, label: l.name })),
    [editing?.staffLevels],
  );
  const rows = useMemo(
    (): StaffRow[] =>
      inOrder(lines).map((l) => ({
        id: l.key,
        account: l.account.number,
        name: l.name,
        note: l.note,
        staff_level: l.staff_level,
        staff_level_id: l.staff_level_id ?? null,
        hours: l.hours,
        charged_to: l.charged_to,
      })),
    [lines],
  );
  const columns = useMemo(
    (): DataColumn<StaffRow>[] => [
      { id: "account", header: "Account", className: "text-muted-foreground tabular-nums" },
      { id: "name", header: "Work", className: "font-medium", render: (l) => <Named row={l} warnings={warnings} /> },
      {
        id: "staff_level_id",
        header: "Staff level",
        render: (l) => levels.find((x) => x.value === l.staff_level_id)?.label ?? l.staff_level ?? none,
        sortValue: (l) => levels.find((x) => x.value === l.staff_level_id)?.label ?? l.staff_level ?? "",
        editor: () => ({ type: "select", options: levels }),
      },
      {
        id: "hours",
        header: "Hours",
        numeric: true,
        render: (l) => l.hours?.toLocaleString("en-US") ?? none,
        editor: () => ({ type: "number" }),
        validate: numberCheck({ optional: false }),
      },
      { id: "charged_to", header: "Charged to" },
    ],
    [levels, warnings],
  );
  const edits = useHeldTable("plan_labor_lines", rows, columns, !!editing?.can.staffTime);
  return (
    <DataTable
      label="Staff time outside programs"
      rows={rows}
      columns={columns}
      rowLabel={(l) => l.name}
      edits={edits}
      empty={null}
    />
  );
}

interface CostRow {
  id: string;
  account: string | null;
  name: string;
  note: string | null;
  amount_cents: number | null;
  in_mtdc: boolean;
  charged_to: string;
}

/** A row's name, with its note behind ⓘ and the engine's warnings about it. */
function Named({ row, warnings }: { row: { id: string; name: string; note: string | null }; warnings: PlanWarning[] }) {
  return (
    <span className="inline-flex items-center gap-1">
      {row.name}
      {/* Opening the note doesn't start changing the row. */}
      <span onClick={(e) => e.stopPropagation()}>
        <NoteInfo note={row.note} label={`Note on ${row.name}`} />
      </span>
      <WarningMark warnings={about(warnings, row.id)} />
    </span>
  );
}

/**
 * The area's own fixed costs, or its revenue, under what each is charged to, which a Plan Writer changes in place.
 * Whether a cost counts in MTDC is its account's, so it shows but doesn't change here.
 */
function BudgetGrid({
  title,
  lines,
  cost,
  warnings,
}: {
  title: string;
  lines: FixedCost[];
  cost: boolean;
  warnings: PlanWarning[];
}) {
  const editing = usePlanEditing();
  const rows = useMemo(
    (): CostRow[] =>
      inOrder(lines).map((c) => ({
        id: c.key,
        account: c.account.number,
        name: c.name,
        note: c.note,
        amount_cents: c.amount_cents,
        in_mtdc: c.in_mtdc,
        charged_to: c.charged_to,
      })),
    [lines],
  );
  const columns = useMemo(
    (): DataColumn<CostRow>[] => [
      { id: "account", header: "Account", className: "text-muted-foreground tabular-nums" },
      {
        id: "name",
        header: cost ? "Cost" : "Revenue",
        className: "font-medium",
        render: (c) => <Named row={c} warnings={warnings} />,
      },
      {
        id: "amount_cents",
        header: "Amount",
        numeric: true,
        render: (c) => (c.amount_cents === null ? none : <Money cents={c.amount_cents} whole />),
        editor: () => ({ type: "money" }),
        validate: (v) => (v === null ? "Enter an amount" : null),
        total: (rows) => <Money cents={rows.reduce((n, c) => n + (c.amount_cents ?? 0), 0)} whole />,
      },
      ...(cost
        ? [
            {
              id: "in_mtdc",
              header: "MTDC",
              render: (c: CostRow) => <BooleanCheck checked={c.in_mtdc} label="In MTDC" />,
            } satisfies DataColumn<CostRow>,
          ]
        : []),
    ],
    [cost, warnings],
  );
  const edits = useHeldTable("plan_budget_lines", rows, columns, !!editing?.can.fixedCosts);
  return (
    <Part title={title}>
      <DataTable
        label={title}
        rows={rows}
        columns={columns}
        groupBy={(c) => c.charged_to}
        groupLabel={(g) => g}
        rowLabel={(c) => c.name}
        edits={edits}
        empty={null}
      />
    </Part>
  );
}

/**
 * A program area's assumptions, closed at first unless the person can change them: the area's notes, staff time and
 * fixed costs, then its programs' settings and notes, then its offerings. Notes save as they're written; the rest is
 * held until Save. The planning agent reads the notes; the engine checks only the rest.
 */
export function AreaAssumptions({
  area,
  notes,
  programs,
  offerings,
  fixedCosts,
  staffTime,
  warnings,
  year,
}: {
  area: string;
  notes: string[] | null;
  programs: ProgramSettings[];
  offerings: ReportOffering[];
  fixedCosts: FixedCost[];
  staffTime: StaffTime[];
  warnings: PlanWarning[];
  year?: number | undefined;
}) {
  const editing = usePlanEditing();
  const costs = fixedCosts.filter((l) => !l.revenue);
  const revenue = fixedCosts.filter((l) => l.revenue);
  return (
    <CollapsibleSection title="Assumptions" defaultOpen={!!editing}>
      <div className="grid gap-8">
        <section aria-labelledby="area-assumptions" className="grid gap-6">
          <h3 id="area-assumptions" className="text-sm font-medium">
            {area}
          </h3>
          {editing?.saveAreaNotes ? (
            <EditableNotes notes={notes} label={`${area} notes`} onSave={editing.saveAreaNotes} />
          ) : (
            <NotesList notes={notes} label={`${area} notes`} />
          )}
          {staffTime.length > 0 && (
            <Part title="Staff time outside programs">
              <StaffTimeGrid lines={staffTime} warnings={warnings} />
            </Part>
          )}
          <SectionPair>
            {costs.length > 0 && <BudgetGrid title="Fixed costs" lines={costs} cost warnings={warnings} />}
            {revenue.length > 0 && <BudgetGrid title="Revenue" lines={revenue} cost={false} warnings={warnings} />}
          </SectionPair>
        </section>
        <Part title="Programs">
          <ProgramsTable programs={programs} warnings={warnings} />
          <div className="grid items-start gap-x-8 gap-y-4 lg:grid-cols-2">
            {programs.map((p) => (
              <section key={p.name} aria-label={`${p.name} notes`} className="grid content-start gap-1">
                <h4 className="text-sm text-muted-foreground">{p.name}</h4>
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
          </div>
        </Part>
        {offerings.length > 0 && (
          <Part title="Offerings">
            <OfferingsGrid area={area} offerings={offerings} warnings={warnings} year={year} />
          </Part>
        )}
      </div>
    </CollapsibleSection>
  );
}
