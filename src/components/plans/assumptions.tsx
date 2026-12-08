import { BooleanCheck } from "@/components/boolean-check";
import type { ReactNode } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  appliesTo,
  formatShare,
  type Account,
  type Bonus,
  type FixedCost,
  type OperationsAssumptions,
  type Rate,
  type StaffTime,
} from "@/model/assumptions";
import { formatDay } from "@/model/dates";
import type { BonusResult } from "@/model/financial-plans";
import { formatCents, formatExactCents } from "@/model/money";
import type { PlanWarning } from "@/model/reports";
import { about } from "@/model/warnings";
import { cn } from "@/lib/utils";
import { AccountTable, type AccountTableGroup } from "./account-table";
import { HeldNumber, HeldSelect, HeldText } from "./held-field";
import { usePlanEditing } from "./plan-editing";
import { Figure } from "./figure";
import { Money } from "./money";
import { NoteInfo } from "./note-info";
import { WarningMark } from "./warning-mark";
import { reportSections, SectionPair } from "./reports/report-page";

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

/**
 * A titled part of the assumptions: a section of its own, with an h2, on the Assumptions tab, and a smaller one, with
 * an h3, inside a program area's.
 */
export function TableSection({
  title,
  level,
  warnings = [],
  children,
}: {
  title: string;
  level: 2 | 3;
  /** The engine's warnings about the whole section, such as more than one set of rates. */
  warnings?: PlanWarning[];
  children: ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section aria-label={title} className={cn("grid content-start", level === 2 ? "gap-3" : "gap-1")}>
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

const shareText = (value: number | null) => (value === null ? "—" : formatShare(value));

/** What a bonus is, in words: "Summer Director: 10% of net, after indirect costs". */
const bonusTerms = (b: Bonus) =>
  `${b.role_name}: ${shareText(b.bonus_rate)} of net, ${b.basis === "before_indirect_costs" ? "before" : "after"} indirect costs`;

/** A position's bonuses as their shares of net, each bonus's role and basis on hover, or on a tap on a phone. */
function BonusCell({ bonuses }: { bonuses: Bonus[] }) {
  if (bonuses.length === 0) {
    return <Num>{none}</Num>;
  }
  return (
    <Num>
      <Popover>
        <PopoverTrigger
          openOnHover
          delay={100}
          className="cursor-default underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {bonuses.map((b) => shareText(b.bonus_rate)).join(", ")}
        </PopoverTrigger>
        <PopoverContent side="top" className="w-auto" aria-label="Bonus">
          {bonuses.map((b) => (
            <p key={b.key}>{bonusTerms(b)}</p>
          ))}
        </PopoverContent>
      </Popover>
    </Num>
  );
}

/** Each bonus in term order, then on its offerings in no term. */
const byTerm = (rows: BonusResult[]) =>
  [...rows].sort(
    (a, b) =>
      (a.term_starts_on ?? "￿").localeCompare(b.term_starts_on ?? "￿") || a.role_name.localeCompare(b.role_name),
  );

/** What each bonus pays in each term, on its products' net there. */
function BonusAmounts({ bonuses }: { bonuses: BonusResult[] }) {
  return (
    <RateTable label="Bonus amounts" head={["Role", "Term", "Net", "Bonus"]} text={["Term"]}>
      {byTerm(bonuses).map((b) => (
        <TableRow key={`${b.bonus_owner_id} ${b.term_name ?? ""}`}>
          <TableCell>{b.role_name}</TableCell>
          <TableCell>{b.term_name ?? (b.term_id ? b.term_starts_on?.slice(0, 4) : "No term")}</TableCell>
          <Num>
            <Money cents={b.net_cents} colored />
          </Num>
          <Num>
            <Figure how={b.bonus_explanation} label={`${b.role_name}'s bonus`}>
              <Money cents={b.bonus_cents} />
            </Figure>
          </Num>
        </TableRow>
      ))}
    </RateTable>
  );
}

/** A salary, with what it comes to an hour over its paid hours behind an info icon. */
function SalaryCell({ cents, hours }: { cents: number; hours: number | null }) {
  return (
    <Num>
      <span className="inline-flex items-center gap-1">
        {hours ? (
          <NoteInfo
            label="Per hour"
            note={`${formatCents(Math.round(cents / hours))} an hour, over ${hours.toLocaleString("en-US")} paid hours`}
          />
        ) : null}
        {money(cents, true)}
      </span>
    </Num>
  );
}

/** The salaried positions: what each is paid, and the hours booked to programs. */
function SalariedStaff({ a, warnings }: { a: OperationsAssumptions; warnings: PlanWarning[] }) {
  const pools = new Set(a.positions.map((p) => p.remainder_pool));
  // Where the rest of each salary goes is said once when it's the same for every position.
  const samePool = pools.size === 1 ? [...pools][0] : undefined;
  const head = ["Position", "Salary", "Paid hours", "Coaching rate", "Management and general share", "Bonus"];
  return (
    <TableSection title="Salaried staff" level={2}>
      <RateTable
        label="Salaried staff"
        head={samePool === undefined ? [...head, "Rest goes to"] : head}
        text={["Rest goes to"]}
      >
        {a.positions.map((p) => (
          <TableRow key={p.key}>
            <NameCell warnings={about(warnings, p.key)}>{p.name}</NameCell>
            <SalaryCell cents={p.annual_salary_cents} hours={p.paid_hours_per_year} />
            <Num>{count(p.paid_hours_per_year)}</Num>
            <Num>{money(p.hourly_coaching_rate_cents)}</Num>
            <Num>{share(p.ga_share)}</Num>
            <BonusCell bonuses={p.bonuses} />
            {samePool === undefined && <TableCell>{p.remainder_pool ?? none}</TableCell>}
          </TableRow>
        ))}
      </RateTable>
      {samePool && <p className="text-sm text-muted-foreground">The rest of each salary goes to {samePool}.</p>}
    </TableSection>
  );
}

/**
 * The rates the Operations Plan sets for the year, each kind in its own section when it has any.
 */
export function OperationsAssumptionsView({
  assumptions: a,
  bonusAmounts = [],
  warnings = [],
}: {
  assumptions: OperationsAssumptions;
  /** What each bonus pays, from the results. None until platform has worked them out. */
  bonusAmounts?: BonusResult[];
  /** Every warning in the Financial Plan; each shows on the row it names. */
  warnings?: PlanWarning[];
}) {
  return (
    <div className={reportSections}>
      <SectionPair>
        {a.rates.length > 0 && <RatesTable rates={a.rates} warnings={warnings} />}
        {a.payrollTaxes.length > 0 && (
          <TableSection title="Payroll taxes" level={2}>
            <RateTable label="Payroll taxes" head={["Tax", "Rate"]}>
              {a.payrollTaxes.map((t) => (
                <TableRow key={t.key}>
                  <NameCell warnings={about(warnings, t.key)}>{t.name}</NameCell>
                  <Num>
                    {t.wage_share !== null
                      ? `${formatShare(t.wage_share)} of wages`
                      : t.hourly_cents !== null
                        ? `${formatExactCents(t.hourly_cents)} an hour worked`
                        : none}
                  </Num>
                </TableRow>
              ))}
            </RateTable>
          </TableSection>
        )}
      </SectionPair>
      {a.staffLevels.length > 0 && (
        <TableSection title="Staff levels" level={2}>
          <RateTable label="Staff levels" head={["Level", "Per hour"]}>
            {a.staffLevels.map((l) => (
              <TableRow key={l.id}>
                <NameCell warnings={about(warnings, l.id)}>{l.name}</NameCell>
                <Num>{l.hourly_rate_cents === 0 ? "Volunteer" : money(l.hourly_rate_cents)}</Num>
              </TableRow>
            ))}
          </RateTable>
        </TableSection>
      )}
      {a.positions.length > 0 && <SalariedStaff a={a} warnings={warnings} />}
      {a.salariedHours.length > 0 && (
        <TableSection title="Salaried hours on programs" level={2}>
          <RateTable label="Salaried hours on programs" head={["Position", "Program", "Hours"]} text={["Program"]}>
            {a.salariedHours.map((h) => (
              <TableRow key={h.key}>
                <NameCell warnings={about(warnings, h.key)}>{h.position}</NameCell>
                <TableCell>{h.booked_to}</TableCell>
                <Num>{count(h.hours)}</Num>
              </TableRow>
            ))}
          </RateTable>
        </TableSection>
      )}
      {a.bonuses.length > 0 && (
        <TableSection title="Bonuses" level={2}>
          <AccountTable
            label="Bonuses"
            nameHead="Role"
            columns={[
              { head: "Share of net" },
              { head: "Counted", text: true },
              { head: "On the net of", text: true },
              { head: "Pays", text: true },
            ]}
            groups={[
              {
                rows: byAccount(a.bonuses.map((b) => ({ ...b, name: b.role_name }))).map((b) => ({
                  key: b.key,
                  number: b.account.number,
                  name: b.role_name,
                  warnings: about(warnings, b.key),
                  values: [
                    share(b.bonus_rate),
                    b.basis === "before_indirect_costs" ? "Before indirect costs" : "After indirect costs",
                    b.products.length > 0 ? <span className="whitespace-normal">{b.products.join(", ")}</span> : none,
                    b.position ?? none,
                  ],
                })),
              },
            ]}
          />
          {bonusAmounts.length > 0 && <BonusAmounts bonuses={bonusAmounts} />}
        </TableSection>
      )}
      {a.charges.length > 0 && (
        <TableSection title="Charges on revenue" level={2}>
          <AccountTable
            label="Charges on revenue"
            nameHead="Charge"
            columns={[{ head: "Rate" }, { head: "Applies to", text: true }, { head: mtdc, text: true }]}
            groups={[
              {
                rows: byAccount(a.charges).map((c) => ({
                  key: c.key,
                  number: c.account.number,
                  name: c.name,
                  note: c.note,
                  values: [share(c.rate), appliesTo(c.product_kinds), inMtdc(c.in_mtdc)],
                })),
              },
            ]}
          />
        </TableSection>
      )}
      {a.boatRates.length > 0 && (
        <TableSection title="Boat rates" level={2}>
          <RateTable label="Boat rates" head={["Boat class", "Fuel per hour", "Upkeep per hour", "Charter per day"]}>
            {[...a.boatRates]
              .sort((x, y) => x.boat_class.localeCompare(y.boat_class, undefined, { numeric: true }))
              .map((b) => (
                <TableRow key={b.key}>
                  <NameCell warnings={about(warnings, b.boat_class_id)}>{b.boat_class}</NameCell>
                  <Num>{money(b.fuel_per_hour_cents)}</Num>
                  <Num>{money(b.maintenance_per_boat_hour_cents)}</Num>
                  <Num>{money(b.charter_per_day_cents, true)}</Num>
                </TableRow>
              ))}
          </RateTable>
        </TableSection>
      )}
      <BudgetLines costsTitle="Fixed costs" lines={a.fixedCosts} level={2} warnings={warnings} />
      {a.staffTime.length > 0 && <StaffTimeTable lines={a.staffTime} level={2} warnings={warnings} />}
      {a.closedDays.length > 0 && (
        <TableSection title="Closed days" level={2}>
          <RateTable label="Closed days" head={["Date", "Closed for"]} text={["Closed for"]}>
            {a.closedDays.map((d) => (
              <TableRow key={d.key}>
                <TableCell className="tabular-nums">{formatDay(d.date)}</TableCell>
                <TableCell>{d.name}</TableCell>
              </TableRow>
            ))}
          </RateTable>
        </TableSection>
      )}
    </div>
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
  // A Program Plan's lines are changed in place on its report; an Operations Plan's, not yet (cyc-seattle/sail-team#119).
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
    <TableSection title="Rates" level={2}>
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
