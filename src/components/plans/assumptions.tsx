import { PlusIcon, Trash2Icon, Undo2Icon } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { BooleanCheck } from "@/components/boolean-check";
import { numberCheck, shareCheck } from "@/components/data-table/checks";
import { DataTable, type DataColumn, type TableEdits } from "@/components/data-table/data-table";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  appliesTo,
  byAccount,
  byChargedTo,
  formatShare,
  productKinds,
  targetFields,
  type Bonus,
  type BookingTarget,
  type FixedCost,
  type OperationsAssumptions,
  type Rate,
  type StaffTime,
} from "@/model/assumptions";
import { heldKey, isNewRow, newRowId, REMOVED, type HeldValue } from "@/model/held-edits";
import { formatDay } from "@/model/dates";
import { formatCents, formatExactCents } from "@/model/money";
import type { PlanWarning } from "@/model/reports";
import { about } from "@/model/warnings";
import { cn } from "@/lib/utils";
import { useHeldTable } from "./held-table";
import { NoteInfo } from "./note-info";
import { usePlanEditing, type PlanEditing } from "./plan-editing";
import { WarningMark } from "./warning-mark";
import { reportSections } from "./reports/report-page";

const none = <span className="text-muted-foreground">—</span>;
// Prices, salaries and nightly rates are whole dollars; hourly and per-mile rates keep their cents.
const money = (cents: number | null, whole = false) => (cents === null ? none : formatCents(cents, whole));
const share = (value: number | null) => (value === null ? none : formatShare(value));
const count = (value: number | null) => (value === null ? none : value.toLocaleString("en-US"));
/** Whether a cost counts in MTDC, which its account sets. */
const inMtdc = (counts: boolean) => <BooleanCheck checked={counts} label="In MTDC" />;
const mtdc = "MTDC";
const required = (words: string) => (v: unknown) => (v === null ? words : null);
const amountCheck = (v: unknown) =>
  v === null ? "Enter an amount" : typeof v === "number" && v < 0 ? "Can't be below zero" : null;
const empty = null;

/** By what they're charged to, then in the order of the chart of accounts, so each group comes in order. */
const inOrder = <T extends Parameters<typeof byAccount>[0][number] & { charged_to: string }>(rows: T[]) =>
  byChargedTo(rows).flatMap((g) => byAccount(g.rows));

/** A titled table of the assumptions, with an h3 under a part of Assumptions or a program area's assumptions. */
export function TableSection({
  id,
  title,
  level,
  warnings = [],
  children,
}: {
  /** Where a link elsewhere, such as from a warning, takes the reader. */
  id?: string;
  title: string;
  level: 2 | 3;
  /** The engine's warnings about the whole section, such as more than one set of rates. */
  warnings?: PlanWarning[];
  children: ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section id={id} aria-label={title} className={cn("grid content-start", level === 2 ? "gap-3" : "gap-1")}>
      <Heading className={cn("flex items-center gap-1", level === 2 ? "text-lg font-medium" : "text-sm font-medium")}>
        {title}
        <WarningMark warnings={warnings} />
      </Heading>
      {children}
    </section>
  );
}

/** A name with the engine's warnings about it beside it. */
function Warned({ children, warnings }: { children: ReactNode; warnings: PlanWarning[] }) {
  return (
    <span className="inline-flex items-center gap-1">
      {children}
      <WarningMark warnings={warnings} />
    </span>
  );
}

/** A row's name, with its note behind ⓘ and the engine's warnings about it. */
function Named({ row, warnings }: { row: { id: string; name: string; note: string | null }; warnings: PlanWarning[] }) {
  return (
    <Warned warnings={about(warnings, row.id)}>
      {row.name}
      {/* Opening the note doesn't start changing the row. */}
      <span onClick={(e) => e.stopPropagation()}>
        <NoteInfo note={row.note} label={`Note on ${row.name}`} />
      </span>
    </Warned>
  );
}

/** The Operations Plan's staff levels, to choose from. */
function useLevels() {
  const editing = usePlanEditing();
  return useMemo(
    () => (editing?.staffLevels ?? []).map((l) => ({ value: l.id, label: l.name })),
    [editing?.staffLevels],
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
export function StaffTimeGrid({ lines, warnings = [] }: { lines: StaffTime[]; warnings?: PlanWarning[] }) {
  const editing = usePlanEditing();
  const levels = useLevels();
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
  const columns = useMemo((): DataColumn<StaffRow>[] => {
    const level = (l: StaffRow) => levels.find((x) => x.value === l.staff_level_id)?.label ?? l.staff_level;
    return [
      { id: "account", header: "Account", className: "text-muted-foreground tabular-nums" },
      { id: "name", header: "Work", className: "font-medium", render: (l) => <Named row={l} warnings={warnings} /> },
      {
        id: "staff_level_id",
        header: "Staff level",
        render: (l) => level(l) ?? none,
        sortValue: (l) => level(l) ?? "",
        editor: () => ({ type: "select", options: levels }),
      },
      {
        id: "hours",
        header: "Hours",
        numeric: true,
        render: (l) => count(l.hours),
        editor: () => ({ type: "number" }),
        validate: numberCheck({ optional: false }),
      },
      { id: "charged_to", header: "Charged to" },
    ];
  }, [levels, warnings]);
  const edits = useHeldTable("plan_labor_lines", rows, columns, !!editing?.can.staffTime);
  return (
    <DataTable
      label="Staff time outside programs"
      rows={rows}
      columns={columns}
      rowLabel={(l) => l.name}
      edits={edits}
      empty={empty}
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

/**
 * Budget lines, costs or revenue, under what each is charged to, which a Plan Writer changes in place. Whether a cost
 * counts in MTDC is its account's, so it shows but doesn't change here.
 */
export function BudgetGrid({
  label,
  lines,
  cost,
  warnings = [],
}: {
  label: string;
  lines: FixedCost[];
  cost: boolean;
  warnings?: PlanWarning[];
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
        render: (c) => money(c.amount_cents, true),
        editor: () => ({ type: "money" }),
        validate: required("Enter an amount"),
        total: (rows) =>
          formatCents(
            rows.reduce((n, c) => n + (c.amount_cents ?? 0), 0),
            true,
          ),
      },
      ...(cost
        ? [{ id: "in_mtdc", header: mtdc, render: (c: CostRow) => inMtdc(c.in_mtdc) } satisfies DataColumn<CostRow>]
        : []),
    ],
    [cost, warnings],
  );
  const edits = useHeldTable("plan_budget_lines", rows, columns, !!editing?.can.fixedCosts);
  return (
    <DataTable
      label={label}
      rows={rows}
      columns={columns}
      groupBy={(c) => c.charged_to}
      groupLabel={(g) => g}
      rowLabel={(c) => c.name}
      edits={edits}
      empty={empty}
    />
  );
}

interface LevelRow {
  id: string;
  level_id: string;
  name: string;
  hourly_rate_cents: number | null;
}

/** Each staff level's pay an hour; a volunteer's is 0. */
function StaffLevelsTable({
  levels,
  warnings,
}: {
  levels: OperationsAssumptions["staffLevels"];
  warnings: PlanWarning[];
}) {
  const editing = usePlanEditing();
  const rows = useMemo(
    (): LevelRow[] =>
      levels.map((l) => ({ id: l.key, level_id: l.id, name: l.name, hourly_rate_cents: l.hourly_rate_cents })),
    [levels],
  );
  const columns = useMemo(
    (): DataColumn<LevelRow>[] => [
      {
        id: "name",
        header: "Staff level",
        className: "font-medium",
        render: (l) => <Warned warnings={about(warnings, l.level_id)}>{l.name}</Warned>,
      },
      {
        id: "hourly_rate_cents",
        header: "Per hour",
        numeric: true,
        render: (l) => (l.hourly_rate_cents === 0 ? "Volunteer" : money(l.hourly_rate_cents)),
        editor: () => ({ type: "money" }),
        validate: amountCheck,
      },
    ],
    [warnings],
  );
  const edits = useHeldTable("plan_staff_levels", rows, columns, !!editing?.can.levelRates);
  return (
    <TableSection title="Staff levels" level={3}>
      <DataTable
        label="Staff levels"
        rows={rows}
        columns={columns}
        rowLabel={(l) => l.name}
        edits={edits}
        empty={empty}
      />
    </TableSection>
  );
}

interface PositionRow {
  id: string;
  name: string;
  annual_salary_cents: number | null;
  hourly_coaching_rate_cents: number | null;
}

/**
 * The salaried positions: what each is paid, which is set here and never worked out from hours. A Plan Writer changes
 * each one's pay in place.
 */
function SalariedStaff({ a, warnings }: { a: OperationsAssumptions; warnings: PlanWarning[] }) {
  const editing = usePlanEditing();
  const rows = useMemo(
    (): PositionRow[] =>
      a.positions.map((p) => ({
        id: p.key,
        name: p.name,
        annual_salary_cents: p.annual_salary_cents,
        hourly_coaching_rate_cents: p.hourly_coaching_rate_cents,
      })),
    [a.positions],
  );
  const columns = useMemo(
    (): DataColumn<PositionRow>[] => [
      {
        id: "name",
        header: "Position",
        className: "font-medium",
        render: (p) => <Warned warnings={about(warnings, p.id)}>{p.name}</Warned>,
      },
      {
        id: "annual_salary_cents",
        header: "Salary",
        numeric: true,
        render: (p) => money(p.annual_salary_cents, true),
        editor: () => ({ type: "money" }),
        validate: amountCheck,
      },
      {
        id: "hourly_coaching_rate_cents",
        header: "Hourly rate",
        numeric: true,
        render: (p) => money(p.hourly_coaching_rate_cents),
        editor: () => ({ type: "money" }),
        validate: (v) => (v === null ? null : amountCheck(v)),
      },
    ],
    [warnings],
  );
  const edits = useHeldTable("plan_salaried_positions", rows, columns, !!editing?.can.positions);
  return (
    <TableSection id="salaried-staff" title="Salaried staff" level={3}>
      <DataTable
        label="Salaried staff"
        rows={rows}
        columns={columns}
        rowLabel={(p) => p.name}
        edits={edits}
        empty={empty}
      />
    </TableSection>
  );
}

const BOOKINGS = "plan_salaried_bookings" as const;
const KINDS = ["product", "program_area", "pool"] as const;
const targetKey = (t: Pick<BookingTarget, "kind" | "id"> | null) => (t ? `${t.kind}:${t.id}` : null);
const kindNames: Record<BookingTarget["kind"], string> = {
  product: "Programs",
  program_area: "Program areas",
  pool: "Pools",
};

/** Holds a new row of salaried hours, with what it still needs, so Save waits until it's chosen. */
function addBooking(editing: PlanEditing) {
  const id = newRowId();
  const ref = (field: string) => ({ table: BOOKINGS, id, field });
  editing.hold(ref("position_id"), null, null, "Choose a position");
  editing.hold(ref("product_id"), null, null, "Choose what it's charged to");
  editing.hold(ref("hours"), null, null, "Enter a number");
}

interface BookingRow {
  id: string;
  position_id: string | null;
  /** What it's charged to, as `kind:id`, which is held as one field of each kind. */
  target: string | null;
  hours: number | null;
  /** Held to be removed at Save. */
  removed: boolean;
}

/**
 * Salaried hours' rows, saved and added, with their held changes: what it's charged to is one column, held as the
 * field of its kind, with the other kinds' cleared.
 */
function useBookings(a: OperationsAssumptions): { rows: BookingRow[]; edits: TableEdits<BookingRow> | undefined } {
  const editing = usePlanEditing();
  const held = editing?.edits ?? {};
  const saved = a.salariedHours.map((h): BookingRow => ({
    id: h.key,
    position_id: h.position_id,
    target: targetKey(h.target),
    hours: h.hours,
    removed: false,
  }));
  const added = [
    ...new Set(
      Object.values(held)
        .filter((h) => h.ref.table === BOOKINGS && isNewRow(h.ref.id))
        .map((h) => h.ref.id),
    ),
  ].map((id): BookingRow => ({ id, position_id: null, target: null, hours: null, removed: false }));
  const heldOf = (id: string, field: string) => held[heldKey({ table: BOOKINGS, id, field })];
  const value = (id: string, field: string, was: HeldValue) => {
    const h = heldOf(id, field);
    return h ? h.value : was;
  };
  const wasTarget = (row: BookingRow, kind: BookingTarget["kind"]) =>
    row.target?.startsWith(`${kind}:`) ? row.target.slice(kind.length + 1) : null;
  const rows = [...saved, ...added].map((r): BookingRow => {
    const target =
      KINDS.map((kind) => {
        const id = value(r.id, targetFields[kind], wasTarget(r, kind));
        return typeof id === "string" && id ? `${kind}:${id}` : null;
      }).find((k) => k !== null) ?? null;
    return {
      id: r.id,
      position_id: value(r.id, "position_id", r.position_id) as string | null,
      target,
      hours: value(r.id, "hours", r.hours) as number | null,
      removed: heldOf(r.id, REMOVED)?.value === true,
    };
  });
  const savedOf = (id: string) => saved.find((r) => r.id === id) ?? added.find((r) => r.id === id)!;
  const fieldsOf = (column: string) => (column === "target" ? KINDS.map((k) => targetFields[k] as string) : [column]);
  if (!editing || !editing.can.salariedHours) return { rows, edits: undefined };
  return {
    rows,
    edits: {
      rows,
      set: (id, column, v) => {
        const row = savedOf(id);
        if (column === "target") {
          const [kind, target] = String(v).split(/:(.*)/) as [BookingTarget["kind"], string];
          for (const k of KINDS) {
            const field = targetFields[k];
            editing.hold(
              { table: BOOKINGS, id, field },
              heldOf(id, field)?.was ?? wasTarget(row, k),
              k === kind ? target : null,
            );
          }
          return;
        }
        const check = column === "hours" ? numberCheck({ optional: false })(v) : required("Choose a position")(v);
        editing.hold(
          { table: BOOKINGS, id, field: String(column) },
          heldOf(id, String(column))?.was ?? (row[column] as HeldValue),
          v as HeldValue,
          check ?? undefined,
        );
      },
      isHeld: (id, column) => fieldsOf(column).some((f) => !!heldOf(id, f)),
      errorFor: (id, column) =>
        fieldsOf(column)
          .map((f) => heldOf(id, f)?.error)
          .find(Boolean),
    },
  };
}

/**
 * The hours of each salaried position charged to a program, a program area, or a pool such as Management and general.
 * Its salary is split over these and the hours it coaches on salary. A position with none is charged to no program,
 * so where the person may, they add, change and remove them here, held until Save.
 */
function SalariedHoursTable({ a, warnings }: { a: OperationsAssumptions; warnings: PlanWarning[] }) {
  const editing = usePlanEditing();
  const can = editing?.can;
  const { rows, edits } = useBookings(a);
  const columns = useMemo((): DataColumn<BookingRow>[] => {
    const positions = a.positions.map((p) => ({ value: p.key, label: p.name }));
    const targets = a.bookingTargets.map((t) => ({ value: targetKey(t)!, label: t.name, group: kindNames[t.kind] }));
    const struck = (r: BookingRow, text: ReactNode) => <span className={cn(r.removed && "line-through")}>{text}</span>;
    return [
      {
        id: "position_id",
        header: "Position",
        className: "font-medium",
        render: (r) => (
          <Warned warnings={about(warnings, r.id)}>
            {struck(r, positions.find((p) => p.value === r.position_id)?.label ?? none)}
          </Warned>
        ),
        sortValue: (r) => positions.find((p) => p.value === r.position_id)?.label ?? "",
        editor: (r) => (r.removed ? undefined : { type: "select", options: positions, required: true }),
      },
      {
        id: "target",
        header: "Charged to",
        render: (r) => struck(r, targets.find((t) => t.value === r.target)?.label ?? none),
        sortValue: (r) => targets.find((t) => t.value === r.target)?.label ?? "",
        editor: (r) => (r.removed ? undefined : { type: "select", options: targets, required: true }),
      },
      {
        id: "hours",
        header: "Hours",
        numeric: true,
        render: (r) => struck(r, count(r.hours)),
        editor: (r) => (r.removed ? undefined : { type: "number" }),
      },
    ];
  }, [a.positions, a.bookingTargets, warnings]);
  const label = (r: BookingRow) =>
    isNewRow(r.id)
      ? "New salaried hours"
      : `${a.positions.find((p) => p.key === r.position_id)?.name ?? ""} hours on ${
          a.bookingTargets.find((t) => targetKey(t) === r.target)?.name ?? ""
        }`;
  return (
    <TableSection title="Salaried hours" level={3}>
      <DataTable
        label="Salaried hours"
        rows={rows}
        columns={columns}
        rowLabel={label}
        edits={edits}
        rowClassName={(r) => (r.removed ? "bg-changed dark:bg-changed" : undefined)}
        rowActions={(r) => {
          const added = isNewRow(r.id);
          if (!editing || !(added || can?.removeSalariedHours)) return null;
          const name = label(r);
          return (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={r.removed ? `Keep ${name}` : `Remove ${name}`}
                    className="text-muted-foreground"
                    onClick={() =>
                      added
                        ? editing.drop(BOOKINGS, r.id)
                        : editing.hold({ table: BOOKINGS, id: r.id, field: REMOVED }, false, !r.removed)
                    }
                  />
                }
              >
                {r.removed ? <Undo2Icon /> : <Trash2Icon />}
              </TooltipTrigger>
              <TooltipContent>{r.removed ? "Keep" : "Remove"}</TooltipContent>
            </Tooltip>
          );
        }}
        empty={<p className="text-sm text-muted-foreground">No salaried hours.</p>}
      />
      {editing && can?.addSalariedHours && (
        <div>
          <Button variant="ghost" size="sm" className="-ml-2" onClick={() => addBooking(editing)}>
            <PlusIcon />
            Add salaried hours
          </Button>
        </div>
      )}
    </TableSection>
  );
}

interface BonusRow {
  id: string;
  bonus: string;
  program: string;
  bonus_rate: number | null;
  shared_cost_rate: number | null;
}

/**
 * Each bonus, by the position it pays, with each of its programs' bonus rate and shared cost rate, which a Plan Writer
 * changes in place.
 */
function BonusesTable({ bonuses, warnings }: { bonuses: Bonus[]; warnings: PlanWarning[] }) {
  const editing = usePlanEditing();
  const named = useMemo(
    () =>
      byAccount(bonuses.map((b) => ({ ...b, name: [b.position ?? b.role_name, b.term].filter(Boolean).join(" · ") }))),
    [bonuses],
  );
  const rows = useMemo(
    (): BonusRow[] =>
      named.flatMap((b) =>
        b.programs.map((p) => ({
          id: p.key,
          bonus: b.key,
          program: p.program,
          bonus_rate: p.bonus_rate,
          shared_cost_rate: p.shared_cost_rate,
        })),
      ),
    [named],
  );
  const columns = useMemo(
    (): DataColumn<BonusRow>[] => [
      {
        id: "program",
        header: "Program",
        className: "font-medium",
        render: (p) => <Warned warnings={about(warnings, p.id)}>{p.program}</Warned>,
      },
      {
        id: "bonus_rate",
        header: "Bonus rate",
        numeric: true,
        render: (p) => share(p.bonus_rate),
        editor: () => ({ type: "percent" }),
        validate: shareCheck(),
      },
      {
        id: "shared_cost_rate",
        header: "Shared cost rate",
        numeric: true,
        render: (p) => share(p.shared_cost_rate),
        editor: () => ({ type: "percent" }),
        validate: shareCheck(),
      },
    ],
    [warnings],
  );
  const edits = useHeldTable("plan_bonus_owner_products", rows, columns, !!editing?.can.bonuses);
  const bonusOf = (key: string) => named.find((b) => b.key === key);
  return (
    <TableSection title="Bonuses" level={3}>
      <DataTable
        label="Bonuses"
        rows={rows}
        columns={columns}
        groupBy={(p) => p.bonus}
        groupLabel={(key) => bonusOf(key)?.name ?? key}
        groupHead={(key) => {
          const b = bonusOf(key);
          return (
            <span className="inline-flex items-center gap-2">
              {b?.account.number && (
                <span className="font-normal text-muted-foreground tabular-nums">{b.account.number}</span>
              )}
              {b?.name}
            </span>
          );
        }}
        groupEnd={(key) => <WarningMark warnings={about(warnings, key)} />}
        rowLabel={(p) => `${bonusOf(p.bonus)?.name ?? ""} ${p.program}`}
        edits={edits}
        empty={empty}
      />
    </TableSection>
  );
}

interface TaxRow {
  id: string;
  name: string;
  wage_share: number | null;
  hourly_cents: number | null;
  /** A tax on wages, or by the hour, which isn't changed here. */
  on_wages: boolean;
}

/** Each payroll tax: a share of wages, or an amount for each hour worked, such as L&I. Its kind isn't changed here. */
function PayrollTaxes({ taxes, warnings }: { taxes: OperationsAssumptions["payrollTaxes"]; warnings: PlanWarning[] }) {
  const editing = usePlanEditing();
  const rows = useMemo(
    (): TaxRow[] =>
      taxes.map((t) => ({
        id: t.key,
        name: t.name,
        wage_share: t.wage_share,
        hourly_cents: t.hourly_cents,
        on_wages: t.wage_share !== null,
      })),
    [taxes],
  );
  const columns = useMemo(
    (): DataColumn<TaxRow>[] => [
      {
        id: "name",
        header: "Tax",
        className: "font-medium",
        render: (t) => <Warned warnings={about(warnings, t.id)}>{t.name}</Warned>,
      },
      {
        id: "wage_share",
        header: "Share of wages",
        numeric: true,
        render: (t) => (t.on_wages ? share(t.wage_share) : none),
        // To the six places of a share platform keeps.
        editor: (t) => (t.on_wages ? { type: "percent", places: 6 } : undefined),
        validate: shareCheck(),
      },
      {
        id: "hourly_cents",
        header: "An hour worked",
        numeric: true,
        render: (t) => (t.on_wages || t.hourly_cents === null ? none : formatExactCents(t.hourly_cents)),
        editor: (t) => (t.on_wages ? undefined : { type: "money", exact: true }),
        validate: amountCheck,
      },
    ],
    [warnings],
  );
  const edits = useHeldTable("plan_payroll_taxes", rows, columns, !!editing?.can.payrollTaxes);
  return (
    <TableSection title="Payroll taxes" level={3}>
      <DataTable
        label="Payroll taxes"
        rows={rows}
        columns={columns}
        rowLabel={(t) => t.name}
        edits={edits}
        empty={empty}
      />
    </TableSection>
  );
}

/** The kinds of product to choose from, each named as it stands alone in a list: "Programs". */
const kindChoices = Object.entries(productKinds).map(([value, name]) => ({
  value,
  label: name[0]!.toUpperCase() + name.slice(1),
}));

interface ChargeRow {
  id: string;
  account: string | null;
  name: string;
  note: string | null;
  rate: number | null;
  product_kinds: string[] | null;
  in_mtdc: boolean;
}

/** Each charge on revenue: its rate, and the kinds of product it applies to, every kind when none is chosen. */
function ChargesTable({ charges, warnings }: { charges: OperationsAssumptions["charges"]; warnings: PlanWarning[] }) {
  const editing = usePlanEditing();
  const rows = useMemo(
    (): ChargeRow[] =>
      byAccount(charges).map((c) => ({
        id: c.key,
        account: c.account.number,
        name: c.name,
        note: c.note,
        rate: c.rate,
        product_kinds: c.product_kinds,
        in_mtdc: c.in_mtdc,
      })),
    [charges],
  );
  const columns = useMemo(
    (): DataColumn<ChargeRow>[] => [
      { id: "account", header: "Account", className: "text-muted-foreground tabular-nums" },
      { id: "name", header: "Charge", className: "font-medium", render: (c) => <Named row={c} warnings={warnings} /> },
      {
        id: "rate",
        header: "Rate",
        numeric: true,
        render: (c) => share(c.rate),
        editor: () => ({ type: "percent" }),
        validate: shareCheck(),
      },
      {
        id: "product_kinds",
        header: "Applies to",
        render: (c) => appliesTo(c.product_kinds),
        sortValue: (c) => appliesTo(c.product_kinds),
        editor: () => ({ type: "choices", options: kindChoices }),
      },
      { id: "in_mtdc", header: mtdc, render: (c) => inMtdc(c.in_mtdc) },
    ],
    [warnings],
  );
  const edits = useHeldTable("plan_revenue_charges", rows, columns, !!editing?.can.charges);
  return (
    <TableSection title="Charges on revenue" level={3}>
      <DataTable
        label="Charges on revenue"
        rows={rows}
        columns={columns}
        rowLabel={(c) => c.name}
        edits={edits}
        empty={empty}
      />
    </TableSection>
  );
}

interface BoatRateRow {
  id: string;
  boat_class: string;
  boat_class_id: string | undefined;
  fuel_per_hour_cents: number | null;
  maintenance_per_boat_hour_cents: number | null;
}

/** Each boat class's fuel and upkeep for an hour one of CSC's boats is on the water. Fuel may be none. */
function BoatRatesTable({ rates, warnings }: { rates: OperationsAssumptions["boatRates"]; warnings: PlanWarning[] }) {
  const editing = usePlanEditing();
  const rows = useMemo(
    (): BoatRateRow[] =>
      [...rates]
        .sort((x, y) => x.boat_class.localeCompare(y.boat_class, undefined, { numeric: true }))
        .map((b) => ({
          id: b.key,
          boat_class: b.boat_class,
          boat_class_id: b.boat_class_id,
          fuel_per_hour_cents: b.fuel_per_hour_cents,
          maintenance_per_boat_hour_cents: b.maintenance_per_boat_hour_cents,
        })),
    [rates],
  );
  const columns = useMemo(
    (): DataColumn<BoatRateRow>[] => [
      {
        id: "boat_class",
        header: "Boat class",
        className: "font-medium",
        render: (b) => (
          <Warned warnings={b.boat_class_id ? about(warnings, b.boat_class_id) : []}>{b.boat_class}</Warned>
        ),
      },
      {
        id: "fuel_per_hour_cents",
        header: "Fuel per hour",
        numeric: true,
        render: (b) => money(b.fuel_per_hour_cents),
        editor: () => ({ type: "money" }),
        validate: (v) => (v === null ? null : amountCheck(v)),
      },
      {
        id: "maintenance_per_boat_hour_cents",
        header: "Upkeep per hour",
        numeric: true,
        render: (b) => money(b.maintenance_per_boat_hour_cents),
        editor: () => ({ type: "money" }),
        validate: amountCheck,
      },
    ],
    [warnings],
  );
  const edits = useHeldTable("plan_boat_rates", rows, columns, !!editing?.can.boatRates);
  return (
    <TableSection title="Boat rates" level={3}>
      <DataTable
        label="Boat rates"
        rows={rows}
        columns={columns}
        rowLabel={(b) => b.boat_class}
        edits={edits}
        empty={empty}
      />
    </TableSection>
  );
}

interface ProviderRow {
  id: string;
  provider: string;
  owned: boolean;
  boat_class: string;
  per_day_cents: number | null;
  /** Whether it's a class's cost a day, rather than a provider with none. */
  priced: boolean;
}

/**
 * Who provides boats, and what one of each provider's boats of a class costs a day, which a Plan Admin changes. A
 * class with no cost a day is free, and CSC's own boats cost their upkeep, under Boat rates (cyc-seattle/platform#532).
 */
function BoatProvidersTable({ providers }: { providers: OperationsAssumptions["boatProviders"] }) {
  const editing = usePlanEditing();
  const rows = useMemo(
    (): ProviderRow[] =>
      providers.flatMap((p): ProviderRow[] =>
        p.rates.length > 0
          ? p.rates.map((r): ProviderRow => ({
              id: r.key,
              provider: p.name,
              owned: p.owned_by_organization,
              boat_class: r.boat_class,
              per_day_cents: r.per_day_cents,
              priced: true,
            }))
          : [
              {
                id: p.key,
                provider: p.name,
                owned: p.owned_by_organization,
                boat_class: "Every class",
                per_day_cents: null,
                priced: false,
              } satisfies ProviderRow,
            ],
      ),
    [providers],
  );
  const columns = useMemo(
    (): DataColumn<ProviderRow>[] => [
      { id: "provider", header: "Provider", className: "font-medium" },
      { id: "owned", header: "CSC's own", render: (r) => <BooleanCheck checked={r.owned} label="CSC's own" /> },
      { id: "boat_class", header: "Boat class" },
      {
        id: "per_day_cents",
        header: "Per day",
        numeric: true,
        render: (r) => (r.priced ? money(r.per_day_cents, true) : r.owned ? none : "Free"),
        editor: (r) => (r.priced ? { type: "money" } : undefined),
        validate: amountCheck,
      },
    ],
    [],
  );
  const edits = useHeldTable("plan_boat_provider_rates", rows, columns, !!editing?.can.providerRates);
  return (
    <TableSection title="Boat providers" level={3}>
      <DataTable
        label="Boat providers"
        rows={rows}
        columns={columns}
        rowLabel={(r) => `${r.provider} ${r.boat_class}`}
        edits={edits}
        empty={empty}
      />
    </TableSection>
  );
}

interface ClosedRow {
  id: string;
  date: string | null;
  name: string;
}

/** The days the club is closed, whose dates a Plan Admin changes. */
function ClosedDaysTable({ days }: { days: OperationsAssumptions["closedDays"] }) {
  const editing = usePlanEditing();
  const rows = useMemo((): ClosedRow[] => days.map((d) => ({ id: d.key, date: d.date, name: d.name })), [days]);
  const columns = useMemo(
    (): DataColumn<ClosedRow>[] => [
      {
        id: "date",
        header: "Date",
        className: "tabular-nums",
        render: (d) => (d.date ? formatDay(d.date) : none),
        editor: () => ({ type: "date" }),
        validate: required("Choose a day"),
      },
      { id: "name", header: "Closed for" },
    ],
    [],
  );
  const edits = useHeldTable("plan_closed_dates", rows, columns, !!editing?.can.closedDays);
  return (
    <TableSection title="Closed days" level={3}>
      <DataTable
        label="Closed days"
        rows={rows}
        columns={columns}
        rowLabel={(d) => d.name}
        edits={edits}
        empty={empty}
      />
    </TableSection>
  );
}

interface RateRow {
  id: string;
  name: string | null;
  unit: string | null;
  amount_cents: number | null;
  /** Whether it's a row of its own, which can be changed. */
  listed: boolean;
}

/** The year's rates, each as it reads in a cost: its name, its unit, and its amount for one. A Plan Admin changes them. */
function RatesTable({ rates, warnings }: { rates: Rate[]; warnings: PlanWarning[] }) {
  const editing = usePlanEditing();
  const rows = useMemo(
    (): RateRow[] =>
      rates.map((r) => ({ id: r.key, name: r.name, unit: r.unit, amount_cents: r.amount_cents, listed: r.listed })),
    [rates],
  );
  const columns = useMemo(
    (): DataColumn<RateRow>[] => [
      {
        id: "name",
        header: "Rate",
        className: "font-medium",
        render: (r) => <Warned warnings={about(warnings, r.id)}>{r.name}</Warned>,
        editor: (r) => (r.listed ? { type: "text" } : undefined),
        validate: required("Enter a name"),
      },
      {
        id: "unit",
        header: "Unit",
        editor: (r) => (r.listed ? { type: "text" } : undefined),
        validate: required("Enter a unit"),
      },
      {
        id: "amount_cents",
        header: "Amount",
        numeric: true,
        render: (r) => money(r.amount_cents, r.amount_cents !== null && r.amount_cents % 100 === 0),
        editor: (r) => (r.listed ? { type: "money" } : undefined),
        validate: amountCheck,
      },
    ],
    [warnings],
  );
  const edits = useHeldTable("plan_rates", rows, columns, !!editing?.can.rates);
  return (
    <TableSection title="Rates" level={3}>
      <DataTable
        label="Rates"
        rows={rows}
        columns={columns}
        rowLabel={(r) => r.name ?? ""}
        edits={edits}
        empty={empty}
      />
    </TableSection>
  );
}

/**
 * A part of the assumptions, such as Staff, with an h2 over its tables' h3s. It's left out when none of its tables
 * has rows.
 */
function Part({ title, shown, children }: { title: string; shown: boolean; children: ReactNode }) {
  if (!shown) return null;
  return (
    <section aria-label={title} className="grid content-start gap-6">
      <h2 className="text-lg font-medium">{title}</h2>
      {children}
    </section>
  );
}

/**
 * The Operations Plan's inputs for the year, which every plan's numbers come from, in parts: Staff, Revenue,
 * Resources, Other costs and Calendar, each a Data Table. A Plan Admin changes them in a draft, held until Save.
 */
export function OperationsAssumptionsView({
  assumptions: a,
  warnings = [],
  storage,
}: {
  assumptions: OperationsAssumptions;
  /** Every warning in the Financial Plan; each shows on the row it names. */
  warnings?: PlanWarning[];
  /** What storage costs, read only, at the foot of Resources. */
  storage?: ReactNode;
}) {
  const can = usePlanEditing()?.can;
  const costs = a.fixedCosts.filter((l) => !l.revenue);
  const revenue = a.fixedCosts.filter((l) => l.revenue);
  return (
    <div className={reportSections}>
      <Part
        title="Staff"
        shown={
          a.staffLevels.length +
            a.positions.length +
            a.salariedHours.length +
            a.bonuses.length +
            a.payrollTaxes.length +
            a.staffTime.length >
          0
        }
      >
        {a.staffLevels.length > 0 && <StaffLevelsTable levels={a.staffLevels} warnings={warnings} />}
        {a.positions.length > 0 && <SalariedStaff a={a} warnings={warnings} />}
        {(a.salariedHours.length > 0 || !!can?.addSalariedHours) && <SalariedHoursTable a={a} warnings={warnings} />}
        {a.bonuses.length > 0 && <BonusesTable bonuses={a.bonuses} warnings={warnings} />}
        {a.payrollTaxes.length > 0 && <PayrollTaxes taxes={a.payrollTaxes} warnings={warnings} />}
        {a.staffTime.length > 0 && (
          <TableSection title="Staff time outside programs" level={3}>
            <StaffTimeGrid lines={a.staffTime} warnings={warnings} />
          </TableSection>
        )}
      </Part>
      <Part title="Revenue" shown={a.charges.length + revenue.length > 0}>
        {a.charges.length > 0 && <ChargesTable charges={a.charges} warnings={warnings} />}
        {revenue.length > 0 && (
          <TableSection title="Other revenue" level={3}>
            <BudgetGrid label="Other revenue" lines={revenue} cost={false} warnings={warnings} />
          </TableSection>
        )}
      </Part>
      <Part title="Resources" shown={a.boatRates.length + a.boatProviders.length > 0 || !!storage}>
        {a.boatRates.length > 0 && <BoatRatesTable rates={a.boatRates} warnings={warnings} />}
        {a.boatProviders.length > 0 && <BoatProvidersTable providers={a.boatProviders} />}
        {storage}
      </Part>
      <Part title="Other costs" shown={a.rates.length + costs.length > 0}>
        {a.rates.length > 0 && <RatesTable rates={a.rates} warnings={warnings} />}
        {costs.length > 0 && (
          <TableSection title="Fixed costs" level={3}>
            <BudgetGrid label="Fixed costs" lines={costs} cost warnings={warnings} />
          </TableSection>
        )}
      </Part>
      <Part title="Calendar" shown={a.closedDays.length > 0}>
        <ClosedDaysTable days={a.closedDays} />
      </Part>
    </div>
  );
}
