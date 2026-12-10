import { BooleanCheck } from "@/components/boolean-check";
import { Fragment, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  appliesTo,
  formatShare,
  productKinds,
  type Account,
  type Bonus,
  type BonusProgram,
  type FixedCost,
  type OperationsAssumptions,
  type Rate,
  type SalariedHours,
  type StaffTime,
} from "@/model/assumptions";
import { formatDay } from "@/model/dates";
import { formatCents, formatExactCents } from "@/model/money";
import type { PlanWarning } from "@/model/reports";
import { about } from "@/model/warnings";
import { cn } from "@/lib/utils";
import { AccountTable, type AccountTableGroup } from "./account-table";
import { HeldChoices, HeldDate, HeldNumber, HeldSelect, HeldText } from "./held-field";
import { usePlanEditing } from "./plan-editing";
import { WarningMark } from "./warning-mark";
import { reportSections } from "./reports/report-page";

const none = <span className="text-muted-foreground">—</span>;
// Prices, salaries and nightly rates are whole dollars; hourly and per-mile rates keep their cents.
const money = (cents: number | null, whole = false) => (cents === null ? none : formatCents(cents, whole));
const share = (value: number | null | undefined) => (value === null || value === undefined ? none : formatShare(value));
const count = (value: number | null) => (value === null ? none : value.toLocaleString("en-US"));
/** Whether a cost counts in MTDC, which its account sets. */
const inMtdc = (counts: boolean) => <BooleanCheck checked={counts} label="In MTDC" />;
const mtdc = "MTDC";

/** Accounts in the order of the chart of accounts, then by name. */
const byAccount = <T extends { account: Account; name: string }>(rows: T[]) =>
  [...rows].sort(
    (a, b) =>
      (a.account.number ?? "￿").localeCompare(b.account.number ?? "￿", undefined, { numeric: true }) ||
      a.name.localeCompare(b.name),
  );

/** Rows grouped under what they're charged to, such as Management and general, in alphabetical order. */
const byChargedTo = <T extends { charged_to: string }>(rows: T[]) =>
  [...new Set(rows.map((r) => r.charged_to))]
    .sort((a, b) => a.localeCompare(b))
    .map((title) => ({ title, rows: rows.filter((r) => r.charged_to === title) }));

function Num({ children, className }: { children: ReactNode; className?: string }) {
  return <TableCell className={cn("text-right tabular-nums", className)}>{children}</TableCell>;
}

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

/**
 * A small table of one kind of rate, such as each staff level's pay. Columns after the first are numbers, on the
 * right, unless named in `text`.
 */
function RateTable({
  label,
  head,
  text = [],
  children,
}: {
  label: string;
  head: string[];
  text?: string[];
  children: ReactNode;
}) {
  return (
    <Table aria-label={label} focusable>
      <TableHeader>
        <TableRow>
          {head.map((h, i) => (
            <TableHead key={h} className={cn(i > 0 && !text.includes(h) && "text-right")}>
              {h}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  );
}

/** A row's name, with the engine's warnings about it beside it. */
function NameCell({ children, warnings }: { children: ReactNode; warnings: PlanWarning[] }) {
  return (
    <TableCell>
      <span className="inline-flex items-center gap-1">
        {children}
        <WarningMark warnings={warnings} />
      </span>
    </TableCell>
  );
}

/**
 * Each bonus, by the position it pays, with each of its programs' bonus rate and shared cost rate, which a Plan Writer
 * changes in place.
 */
function BonusesTable({ bonuses, warnings }: { bonuses: Bonus[]; warnings: PlanWarning[] }) {
  const editable = !!usePlanEditing()?.can.bonuses;
  const field = (p: BonusProgram, name: string) => ({
    table: "plan_bonus_owner_products" as const,
    id: p.key,
    field: name,
  });
  const rate = (p: BonusProgram, name: "bonus_rate" | "shared_cost_rate", words: string) =>
    editable ? (
      <HeldNumber refTo={field(p, name)} was={p[name]} kind="percent" label={`${p.program} ${words}`} />
    ) : (
      formatShare(p[name])
    );
  return (
    <TableSection title="Bonuses" level={3}>
      <RateTable label="Bonuses" head={["Position", "Program", "Bonus rate", "Shared cost rate"]} text={["Program"]}>
        {byAccount(
          bonuses.map((b) => ({ ...b, name: [b.position ?? b.role_name, b.term].filter(Boolean).join(" · ") })),
        ).map((b) => (
          <Fragment key={b.key}>
            <TableRow className="bg-muted/50 font-medium">
              <TableCell colSpan={4}>
                <span className="inline-flex items-center gap-2">
                  {b.account.number && <span className="text-muted-foreground tabular-nums">{b.account.number}</span>}
                  {b.name}
                  <WarningMark warnings={about(warnings, b.key)} />
                </span>
              </TableCell>
            </TableRow>
            {b.programs.map((p) => (
              <TableRow key={p.key}>
                <TableCell />
                <NameCell warnings={about(warnings, p.key)}>{p.program}</NameCell>
                <Num>{rate(p, "bonus_rate", "bonus rate")}</Num>
                <Num>{rate(p, "shared_cost_rate", "shared cost rate")}</Num>
              </TableRow>
            ))}
          </Fragment>
        ))}
      </RateTable>
    </TableSection>
  );
}

/**
 * The salaried positions: what each is paid, which is set here and never worked out from hours, and the hours booked
 * to programs. A Plan Writer changes each one's pay in place.
 */
function SalariedStaff({ a, warnings }: { a: OperationsAssumptions; warnings: PlanWarning[] }) {
  const editable = !!usePlanEditing()?.can.positions;
  const pools = new Set(a.positions.map((p) => p.remainder_pool));
  // Where the rest of each salary goes is said once when it's the same for every position.
  const samePool = pools.size === 1 ? [...pools][0] : undefined;
  const head = ["Position", "Salary", "Hours a year", "Hourly rate", "Management and general share"];
  type Position = OperationsAssumptions["positions"][number];
  const field = (p: Position, name: string) => ({ table: "plan_salaried_positions" as const, id: p.key, field: name });
  return (
    <TableSection id="salaried-staff" title="Salaried staff" level={3}>
      <RateTable
        label="Salaried staff"
        head={samePool === undefined ? [...head, "Rest goes to"] : head}
        text={["Rest goes to"]}
      >
        {a.positions.map((p) => (
          <TableRow key={p.key}>
            <NameCell warnings={about(warnings, p.key)}>{p.name}</NameCell>
            {editable ? (
              <>
                <Num>
                  <HeldNumber
                    refTo={field(p, "annual_salary_cents")}
                    was={p.annual_salary_cents}
                    kind="dollars"
                    label={`${p.name} salary`}
                  />
                </Num>
                <Num>
                  <HeldNumber
                    refTo={field(p, "paid_hours_per_year")}
                    was={p.paid_hours_per_year}
                    kind="count"
                    optional
                    label={`${p.name} hours a year`}
                  />
                </Num>
                <Num>
                  <HeldNumber
                    refTo={field(p, "hourly_coaching_rate_cents")}
                    was={p.hourly_coaching_rate_cents}
                    kind="dollars"
                    optional
                    label={`${p.name} hourly rate`}
                  />
                </Num>
                <Num>
                  <HeldNumber
                    refTo={field(p, "ga_share")}
                    was={p.ga_share}
                    kind="percent"
                    label={`${p.name} management and general share`}
                  />
                </Num>
              </>
            ) : (
              <>
                <Num>{money(p.annual_salary_cents, true)}</Num>
                <Num>{count(p.paid_hours_per_year)}</Num>
                <Num>{money(p.hourly_coaching_rate_cents)}</Num>
                <Num>{share(p.ga_share)}</Num>
              </>
            )}
            {samePool === undefined && <TableCell>{p.remainder_pool ?? none}</TableCell>}
          </TableRow>
        ))}
      </RateTable>
      {samePool && <p className="text-sm text-muted-foreground">The rest of each salary goes to {samePool}.</p>}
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
 * Resources, Other costs and Calendar. A Plan Admin changes them in a draft, held until Apply.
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
        {a.staffLevels.length > 0 && (
          <StaffLevelsTable levels={a.staffLevels} editable={!!can?.levelRates} warnings={warnings} />
        )}
        {a.positions.length > 0 && <SalariedStaff a={a} warnings={warnings} />}
        {a.salariedHours.length > 0 && (
          <SalariedHoursTable hours={a.salariedHours} editable={!!can?.salariedHours} warnings={warnings} />
        )}
        {a.bonuses.length > 0 && <BonusesTable bonuses={a.bonuses} warnings={warnings} />}
        {a.payrollTaxes.length > 0 && (
          <PayrollTaxes taxes={a.payrollTaxes} editable={!!can?.payrollTaxes} warnings={warnings} />
        )}
        {a.staffTime.length > 0 && <StaffTimeTable lines={a.staffTime} level={3} warnings={warnings} />}
      </Part>
      <Part title="Revenue" shown={a.charges.length + revenue.length > 0}>
        {a.charges.length > 0 && <ChargesTable charges={a.charges} editable={!!can?.charges} warnings={warnings} />}
        <BudgetTable title="Other revenue" lines={revenue} cost={false} level={3} warnings={warnings} />
      </Part>
      <Part title="Resources" shown={a.boatRates.length > 0 || !!storage}>
        {a.boatRates.length > 0 && (
          <BoatRatesTable rates={a.boatRates} editable={!!can?.boatRates} warnings={warnings} />
        )}
        {storage}
      </Part>
      <Part title="Other costs" shown={a.rates.length + costs.length > 0}>
        {a.rates.length > 0 && <RatesTable rates={a.rates} warnings={warnings} />}
        <BudgetTable title="Fixed costs" lines={costs} cost level={3} warnings={warnings} />
      </Part>
      <Part title="Calendar" shown={a.closedDays.length > 0}>
        <ClosedDaysTable days={a.closedDays} editable={!!can?.closedDays} />
      </Part>
    </div>
  );
}

/** Each staff level's pay an hour; a volunteer's is 0. */
function StaffLevelsTable({
  levels,
  editable,
  warnings,
}: {
  levels: OperationsAssumptions["staffLevels"];
  editable: boolean;
  warnings: PlanWarning[];
}) {
  return (
    <TableSection title="Staff levels" level={3}>
      <RateTable label="Staff levels" head={["Staff level", "Per hour"]}>
        {levels.map((l) => (
          <TableRow key={l.id}>
            <NameCell warnings={about(warnings, l.id)}>{l.name}</NameCell>
            <Num>
              {editable ? (
                <HeldNumber
                  refTo={{ table: "plan_staff_levels", id: l.key, field: "hourly_rate_cents" }}
                  was={l.hourly_rate_cents}
                  kind="dollars"
                  label={`${l.name} per hour`}
                />
              ) : l.hourly_rate_cents === 0 ? (
                "Volunteer"
              ) : (
                money(l.hourly_rate_cents)
              )}
            </Num>
          </TableRow>
        ))}
      </RateTable>
    </TableSection>
  );
}

/** The hours of each salaried position booked to a program or a program area. */
function SalariedHoursTable({
  hours,
  editable,
  warnings,
}: {
  hours: SalariedHours[];
  editable: boolean;
  warnings: PlanWarning[];
}) {
  return (
    <TableSection title="Salaried hours on programs" level={3}>
      <RateTable label="Salaried hours on programs" head={["Position", "Program", "Hours"]} text={["Program"]}>
        {hours.map((h) => (
          <TableRow key={h.key}>
            <NameCell warnings={about(warnings, h.key)}>{h.position}</NameCell>
            <TableCell>{h.booked_to}</TableCell>
            <Num>
              {editable ? (
                <HeldNumber
                  refTo={{ table: "plan_salaried_bookings", id: h.key, field: "hours" }}
                  was={h.hours}
                  kind="decimal"
                  label={`${h.position} hours on ${h.booked_to}`}
                />
              ) : (
                count(h.hours)
              )}
            </Num>
          </TableRow>
        ))}
      </RateTable>
    </TableSection>
  );
}

/** Each payroll tax: a share of wages, or an amount for each hour worked, such as L&I. Its kind isn't changed here. */
function PayrollTaxes({
  taxes,
  editable,
  warnings,
}: {
  taxes: OperationsAssumptions["payrollTaxes"];
  editable: boolean;
  warnings: PlanWarning[];
}) {
  const field = (t: { key: string }, name: string) => ({
    table: "plan_payroll_taxes" as const,
    id: t.key,
    field: name,
  });
  return (
    <TableSection title="Payroll taxes" level={3}>
      <RateTable label="Payroll taxes" head={["Tax", "Rate"]}>
        {taxes.map((t) => (
          <TableRow key={t.key}>
            <NameCell warnings={about(warnings, t.key)}>{t.name}</NameCell>
            <Num>
              {t.wage_share !== null ? (
                editable ? (
                  <span className="inline-flex items-center gap-2">
                    <HeldNumber
                      refTo={field(t, "wage_share")}
                      was={t.wage_share}
                      kind="percent"
                      places={6}
                      label={`${t.name} share of wages`}
                    />
                    of wages
                  </span>
                ) : (
                  `${formatShare(t.wage_share)} of wages`
                )
              ) : t.hourly_cents !== null ? (
                editable ? (
                  <span className="inline-flex items-center gap-2">
                    <HeldNumber
                      refTo={field(t, "hourly_cents")}
                      was={t.hourly_cents}
                      kind="exactDollars"
                      label={`${t.name} an hour worked`}
                    />
                    an hour worked
                  </span>
                ) : (
                  `${formatExactCents(t.hourly_cents)} an hour worked`
                )
              ) : (
                none
              )}
            </Num>
          </TableRow>
        ))}
      </RateTable>
    </TableSection>
  );
}

/** The kinds of product to choose from, each named as it stands alone in a list: "Programs". */
const kindChoices = Object.entries(productKinds).map(([id, name]) => ({
  id,
  name: name[0]!.toUpperCase() + name.slice(1),
}));

/** Each charge on revenue: its rate, and the kinds of product it applies to, every kind when none is chosen. */
function ChargesTable({
  charges,
  editable,
  warnings,
}: {
  charges: OperationsAssumptions["charges"];
  editable: boolean;
  warnings: PlanWarning[];
}) {
  return (
    <TableSection title="Charges on revenue" level={3}>
      <AccountTable
        label="Charges on revenue"
        nameHead="Charge"
        columns={[{ head: "Rate" }, { head: "Applies to", text: true }, { head: mtdc, text: true }]}
        groups={[
          {
            rows: byAccount(charges).map((c) => ({
              key: c.key,
              number: c.account.number,
              name: c.name,
              note: c.note,
              warnings: about(warnings, c.key),
              values: [
                editable ? (
                  <HeldNumber
                    key="rate"
                    refTo={{ table: "plan_revenue_charges", id: c.key, field: "rate" }}
                    was={c.rate}
                    kind="percent"
                    label={`${c.name} rate`}
                  />
                ) : (
                  share(c.rate)
                ),
                editable ? (
                  <HeldChoices
                    key="kinds"
                    refTo={{ table: "plan_revenue_charges", id: c.key, field: "product_kinds" }}
                    was={c.product_kinds}
                    options={kindChoices}
                    label={`${c.name} applies to`}
                    describe={appliesTo}
                  />
                ) : (
                  appliesTo(c.product_kinds)
                ),
                inMtdc(c.in_mtdc),
              ],
            })),
          },
        ]}
      />
    </TableSection>
  );
}

/** Each boat class's fuel and upkeep an hour on the water, and a day's charter. Fuel and charter may be none. */
function BoatRatesTable({
  rates,
  editable,
  warnings,
}: {
  rates: OperationsAssumptions["boatRates"];
  editable: boolean;
  warnings: PlanWarning[];
}) {
  type Field = "fuel_per_hour_cents" | "maintenance_per_boat_hour_cents" | "charter_per_day_cents";
  const cell = (b: OperationsAssumptions["boatRates"][number], name: Field, words: string, whole = false) =>
    editable ? (
      <HeldNumber
        refTo={{ table: "plan_boat_rates", id: b.key, field: name }}
        was={b[name]}
        kind="dollars"
        optional={name !== "maintenance_per_boat_hour_cents"}
        label={`${b.boat_class} ${words}`}
      />
    ) : (
      money(b[name], whole)
    );
  return (
    <TableSection title="Boat rates" level={3}>
      <RateTable label="Boat rates" head={["Boat class", "Fuel per hour", "Upkeep per hour", "Charter per day"]}>
        {[...rates]
          .sort((x, y) => x.boat_class.localeCompare(y.boat_class, undefined, { numeric: true }))
          .map((b) => (
            <TableRow key={b.key}>
              <NameCell warnings={about(warnings, b.boat_class_id)}>{b.boat_class}</NameCell>
              <Num>{cell(b, "fuel_per_hour_cents", "fuel per hour")}</Num>
              <Num>{cell(b, "maintenance_per_boat_hour_cents", "upkeep per hour")}</Num>
              <Num>{cell(b, "charter_per_day_cents", "charter per day", true)}</Num>
            </TableRow>
          ))}
      </RateTable>
    </TableSection>
  );
}

/** The days the club is closed, whose dates a Plan Admin changes. */
function ClosedDaysTable({ days, editable }: { days: OperationsAssumptions["closedDays"]; editable: boolean }) {
  return (
    <TableSection title="Closed days" level={3}>
      <RateTable label="Closed days" head={["Date", "Closed for"]} text={["Closed for"]}>
        {days.map((d) => (
          <TableRow key={d.key}>
            <TableCell className="tabular-nums">
              {editable ? (
                <HeldDate
                  refTo={{ table: "plan_closed_dates", id: d.key, field: "date" }}
                  was={d.date}
                  label={`${d.name} date`}
                />
              ) : (
                formatDay(d.date)
              )}
            </TableCell>
            <TableCell>{d.name}</TableCell>
          </TableRow>
        ))}
      </RateTable>
    </TableSection>
  );
}

/**
 * A plan's budget lines: its fixed costs, then any revenue, each under what it's charged to, such as Management and
 * general. Whether a cost counts in MTDC is set on its account, so it's shown, not changed, here.
 */
export function BudgetLines({
  costsTitle,
  lines,
  level,
  warnings = [],
}: {
  costsTitle: string;
  lines: FixedCost[];
  level: 2 | 3;
  warnings?: PlanWarning[];
}) {
  return (
    <>
      <BudgetTable title={costsTitle} lines={lines.filter((l) => !l.revenue)} cost level={level} warnings={warnings} />
      <BudgetTable
        title="Revenue"
        lines={lines.filter((l) => l.revenue)}
        cost={false}
        level={level}
        warnings={warnings}
      />
    </>
  );
}

function BudgetTable({
  title,
  lines,
  cost,
  level,
  warnings,
}: {
  title: string;
  lines: FixedCost[];
  cost: boolean;
  level: 2 | 3;
  warnings: PlanWarning[];
}) {
  const editable = !!usePlanEditing()?.can.fixedCosts;
  if (lines.length === 0) {
    return null;
  }
  const line = (c: FixedCost, field: string) => ({ table: "plan_budget_lines" as const, id: c.key, field });
  const groups: AccountTableGroup[] = byChargedTo(lines).map((g) => ({
    title: g.title,
    rows: byAccount(g.rows).map((c) => ({
      key: c.key,
      number: c.account.number,
      name: c.name,
      note: c.note,
      warnings: about(warnings, c.key),
      values: editable
        ? [
            <HeldNumber
              key="amount"
              refTo={line(c, "amount_cents")}
              was={c.amount_cents}
              kind="dollars"
              label={`${c.name} amount`}
            />,
            ...(cost ? [inMtdc(c.in_mtdc)] : []),
          ]
        : [money(c.amount_cents, true), ...(cost ? [inMtdc(c.in_mtdc)] : [])],
    })),
  }));
  return (
    <TableSection title={title} level={level}>
      <AccountTable
        label={title}
        nameHead={cost ? "Cost" : "Revenue"}
        columns={[{ head: "Amount" }, ...(cost ? [{ head: mtdc, text: true }] : [])]}
        groups={groups}
      />
    </TableSection>
  );
}

/** The year's rates, each as it reads in a cost: its name, its unit, and its amount for one. A Plan Admin changes them. */
function RatesTable({ rates, warnings }: { rates: Rate[]; warnings: PlanWarning[] }) {
  const editable = !!usePlanEditing()?.can.rates;
  const field = (r: Rate, name: string) => ({ table: "plan_rates" as const, id: r.key, field: name });
  return (
    <TableSection title="Rates" level={3}>
      <RateTable label="Rates" head={["Rate", "Unit", "Amount"]} text={["Unit"]}>
        {rates.map((r) =>
          editable && r.listed ? (
            <TableRow key={r.key}>
              <TableCell>
                <HeldText refTo={field(r, "name")} was={r.name} label={`${r.name} name`} />
              </TableCell>
              <TableCell>
                <HeldText refTo={field(r, "unit")} was={r.unit} label={`${r.name} unit`} />
              </TableCell>
              <TableCell className="text-right">
                <HeldNumber
                  refTo={field(r, "amount_cents")}
                  was={r.amount_cents}
                  kind="dollars"
                  label={`${r.name} amount`}
                />
              </TableCell>
            </TableRow>
          ) : (
            <TableRow key={r.key}>
              <NameCell warnings={about(warnings, r.key)}>{r.name}</NameCell>
              <TableCell>{r.unit}</TableCell>
              <Num>{money(r.amount_cents, r.amount_cents % 100 === 0)}</Num>
            </TableRow>
          ),
        )}
      </RateTable>
    </TableSection>
  );
}

/** Hourly staff time outside the programs, at a staff level's rate. */
export function StaffTimeTable({
  lines,
  level,
  warnings = [],
}: {
  lines: StaffTime[];
  level: 2 | 3;
  warnings?: PlanWarning[];
}) {
  const title = "Staff time outside programs";
  const editing = usePlanEditing();
  const editable = !!editing?.can.staffTime;
  const line = (l: StaffTime, field: string) => ({ table: "plan_labor_lines" as const, id: l.key, field });
  return (
    <TableSection title={title} level={level}>
      <AccountTable
        label={title}
        nameHead="Work"
        columns={[{ head: "Staff level", text: true }, { head: "Hours" }, { head: "Charged to", text: true }]}
        groups={[
          {
            rows: byAccount(lines).map((l) => ({
              key: l.key,
              number: l.account.number,
              name: l.name,
              note: l.note,
              warnings: about(warnings, l.key),
              values: editable
                ? [
                    <HeldSelect
                      key="level"
                      refTo={line(l, "staff_level_id")}
                      was={l.staff_level_id ?? null}
                      options={editing!.staffLevels}
                      label={`${l.name} staff level`}
                    />,
                    <HeldNumber
                      key="hours"
                      refTo={line(l, "hours")}
                      was={l.hours}
                      kind="decimal"
                      label={`${l.name} hours`}
                    />,
                    l.charged_to,
                  ]
                : [l.staff_level ?? none, count(l.hours), l.charged_to],
            })),
          },
        ]}
      />
    </TableSection>
  );
}
