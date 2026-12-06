// The shapes the Planning reports show, and how they're made from a Financial Plan's results and inputs.
import { offeringNames, type OfferingInPlan, type PlanActivity } from "@cyc-seattle/platform/planning";
import type { Plan, PlanLine, PnlRow, ResultWarning, Results } from "./financial-plans.ts";

/** Lines that are worked out the same way, added up, such as every offering's coach wages. */
export interface LineAmount {
  name: string;
  /** How the engine worked them out, such as "0.1 × wages". */
  explanation: string | null;
  /** How many offerings they're on. */
  offerings: number;
  cents: number;
}

/** One account's amount in a statement, such as coach wages. */
export interface AccountAmount {
  /** Its number in the chart of accounts. None for a share of a pool, such as G&A. */
  number: string | null;
  name: string;
  cents: number;
  /** The lines it adds up, largest first. */
  lines?: LineAmount[];
}

/** Revenue, direct costs, and indirect costs: the steps from revenue to net. */
export interface Steps {
  revenue_cents: number;
  direct_cents: number;
  indirect_cents: number;
}

export const expensesOf = (s: Steps) => s.direct_cents + s.indirect_cents;
export const grossOf = (s: Steps) => s.revenue_cents - s.direct_cents;
export const netOf = (s: Steps) => s.revenue_cents - s.direct_cents - s.indirect_cents;

/** A program area on the Overview, or Non-program, with its counts. Non-program has no offerings. */
export interface OverviewRow extends Steps {
  /** Its report's key: a plan's id, or `non-program`. */
  report: string;
  name: string;
  offerings: number;
  sailors: number;
  days: number;
  sailor_days: number;
}

export type SortKey = "name" | "revenue_cents" | "direct_cents" | "gross_cents" | "indirect_cents" | "net_cents";
export interface Sort {
  key: SortKey;
  descending: boolean;
}

/** The Overview opens with the largest revenue first. */
export const defaultSort: Sort = { key: "revenue_cents", descending: true };

/** Program areas in the given order. Non-program, which sells no offerings, always stays last. */
export function sortRows(rows: OverviewRow[], sort: Sort): OverviewRow[] {
  const value = (row: OverviewRow) =>
    sort.key === "net_cents" ? netOf(row) : sort.key === "gross_cents" ? grossOf(row) : row[sort.key];
  const sorted = rows
    .filter((r) => r.offerings > 0)
    .sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      const order = typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y);
      return sort.descending ? -order : order;
    });
  return [...sorted, ...rows.filter((r) => r.offerings === 0)];
}

/** The next sort when a column's header is pressed: the same column turns around, another starts from the top. */
export function nextSort(current: Sort, key: SortKey): Sort {
  if (current.key === key) {
    return { key, descending: !current.descending };
  }
  return { key, descending: key !== "name" };
}

export function totalOf(rows: OverviewRow[]): OverviewRow {
  const sum = (field: keyof Steps | "offerings" | "sailors" | "days" | "sailor_days") =>
    rows.reduce((total, r) => total + r[field], 0);
  return {
    report: "total",
    name: "Total",
    revenue_cents: sum("revenue_cents"),
    direct_cents: sum("direct_cents"),
    indirect_cents: sum("indirect_cents"),
    offerings: sum("offerings"),
    sailors: sum("sailors"),
    days: sum("days"),
    sailor_days: sum("sailor_days"),
  };
}

/** A program's settings, which hold for every one of its offerings. */
export interface ProgramSettings {
  /** Its row in the plan, which a Plan Writer changes. */
  id?: string;
  name: string;
  /** Its product's id, which the engine's warnings about it name. */
  program_id?: string;
  /** The staff level that leads it, such as an instructor or a coach. */
  staff_level: string | null;
  staff_level_id?: string | null;
  sailors_per_coach: number | null;
  /** How many of its sailboats on the water one coach boat can watch, or none when it needs no coach boats. */
  sailboats_per_coach_boat: number | null;
  /** The share of its program fees it pays toward the shared costs, fixed for the year. */
  indirect_cost_rate?: number | null;
  /** Short notes the planning agent reads, each in inline markdown. */
  notes: string[] | null;
}

/** One offering in a program area's report. */
export interface ReportOffering {
  key: string;
  program: string;
  /** When it runs, as staff name it: Week 3 of summer, or Spring. */
  session: string;
  /** The key of the term it's in, or null for one in none. */
  term_id?: string | null;
  /** The term's name without its year, such as Spring, or null for the term that covers the whole year, or none. */
  term?: string | null;
  /** Its own name, such as "Adult Learn to Sail Weekday Jul 2026". */
  name?: string;
  /** Its program's id and the color the catalog gives it, for the program's color on the Calendar. */
  program_id?: string | null;
  program_color?: string | null;
  /** Its program's place in lists, from the catalog. Programs with none come after, by name. */
  program_sort?: number | null;
  starts_on: string;
  ends_on: string;
  /** What one sailor pays for the whole offering. */
  fee_cents: number;
  /** How many sailors the plan expects. */
  estimated: number;
  max: number;
  /** Whether the plan sets its max, rather than taking the sailors expected. */
  max_set?: boolean;
  /** The most sailors its blocks can take, from the results. Null when nothing limits it. */
  room?: number | null;
  /** The fewest sailors at which it pays for itself, from the results. Null when it doesn't even when full. */
  breakeven?: number | null;
  /** What it takes in and spends, from the results. */
  revenue_cents?: number;
  expense_cents?: number;
  days: number;
  /** Hours on the water for one sailor, across the whole offering. */
  hours: number;
  /** The share of its revenue that goes to the cost of what it sells. */
  cogs_rate: number | null;
  note: string | null;
}

/**
 * An offering with its name apart from its program, such as "Fall · Tuesdays & Wednesdays", for where its program is
 * already shown, and its label with it, such as "K Pod · Fall · Tuesdays & Wednesdays".
 */
export type NumberedOffering = ReportOffering & { own: string; label: string };

const byStart = <T extends ReportOffering>(offerings: T[]): T[] =>
  [...offerings].sort(
    (a, b) =>
      a.starts_on.localeCompare(b.starts_on) ||
      (a.name ?? "").localeCompare(b.name ?? "") ||
      a.key.localeCompare(b.key),
  );

/** The programs `offerings` are in, by the catalog's sort order, then A to Z for programs with none. */
function programsOf(offerings: ReportOffering[]): string[] {
  const sortOf = new Map(offerings.map((o) => [o.program, o.program_sort ?? Number.POSITIVE_INFINITY]));
  return [...sortOf.keys()].sort((a, b) => sortOf.get(a)! - sortOf.get(b)! || a.localeCompare(b));
}

const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const formatShort = (date: string) => shortDay.format(new Date(`${date}T00:00:00Z`));

/**
 * Offerings grouped by program, each program's by start date and named by their labels (cyc-seattle/platform#457): the
 * program, then the term's name unless it has none or holds all of the program's offerings, then the session where
 * the program has more than one offering in that term, such as "J Pod · Spring" or "Guppies Sailing · Week 3". Two
 * that would still share a label add the day they start. Programs come in the catalog's sort order, then A to Z.
 */
export function numberedOfferings(offerings: ReportOffering[]): { program: string; offerings: NumberedOffering[] }[] {
  const sorted = byStart(offerings);
  const terms = new Map(sorted.flatMap((o) => (o.term_id ? [[o.term_id, o.term ?? null] as const] : [])));
  const names = offeringNames(
    0,
    sorted.map((o) => ({
      id: o.key,
      product_id: o.program,
      program: o.program,
      session: o.session,
      term_id: o.term_id ?? null,
    })),
    [...terms].map(([id, name]) => ({ id, name })),
  );
  return programsOf(sorted).map((program) => {
    const own = sorted.filter((o) => o.program === program);
    const labelOf = (o: ReportOffering) => names.get(o.key)?.label ?? program;
    const labels = own.map(labelOf);
    const shared = (label: string) => labels.filter((l) => l === label).length > 1;
    return {
      program,
      offerings: own.map((o) => {
        const label = shared(labelOf(o)) ? `${labelOf(o)} · ${formatShort(o.starts_on)}` : labelOf(o);
        const rest = label.startsWith(`${program} · `) ? label.slice(program.length + 3) : "";
        return { ...o, own: rest || o.session || program, label };
      }),
    };
  });
}

/**
 * A term's offerings, by program, each program's in the order they start. `term` is the term's name, or null for the
 * term that covers the whole year, which also holds any offering in no term.
 */
export interface TermGroup {
  key: string;
  term: string | null;
  programs: { program: string; offerings: NumberedOffering[] }[];
}

/**
 * Offerings by term, the term that covers the whole year first, then in the order their offerings start, then by
 * program, in the catalog's order, then by start date. A term is told by its key, since the whole year's has no name.
 * Under its term and program, an offering is named by its session, unless two there share one.
 */
export function byTermAndProgram(offerings: ReportOffering[]): TermGroup[] {
  const sorted = byStart(numberedOfferings(offerings).flatMap((g) => g.offerings));
  const yearTerm = sorted.find((o) => o.term_id && !o.term)?.term_id ?? "";
  // An offering in no term is shown with the whole year's, so no group says "No term".
  const keyOf = (o: ReportOffering) => (o.term_id && o.term ? o.term_id : yearTerm);
  const keys = [...new Set(sorted.map(keyOf))].sort((a, b) => Number(a !== yearTerm) - Number(b !== yearTerm));
  return keys.map((key) => {
    const own = sorted.filter((o) => keyOf(o) === key);
    return {
      key,
      term: key === yearTerm ? null : (own[0]!.term ?? null),
      programs: programsOf(own).map((program) => {
        const listed = own.filter((o) => o.program === program);
        const sessions = listed.map((o) => o.session);
        const bySession = sessions.every((n) => n !== "") && new Set(sessions).size === sessions.length;
        return { program, offerings: bySession ? listed.map((o) => ({ ...o, own: o.session })) : listed };
      }),
    };
  });
}

/** Revenue and expenses, in cents. */
export interface InAndOut {
  revenue_cents: number;
  expense_cents: number;
}

/** What `offerings` take in and spend, from the results. */
export const moneyOf = (offerings: ReportOffering[]): InAndOut => ({
  revenue_cents: offerings.reduce((t, o) => t + (o.revenue_cents ?? 0), 0),
  expense_cents: offerings.reduce((t, o) => t + (o.expense_cents ?? 0), 0),
});

/** A program area's total revenue and expenses, from its P&L row. Null when it has none. */
export function areaTotal(
  pnl: Pick<PnlRow, "level" | "subject_id" | "revenue_cents" | "expense_cents">[],
  areaId: string | null,
): InAndOut | null {
  const row = pnl.find((p) => p.level === "program_area" && p.subject_id === areaId);
  return row ? { revenue_cents: row.revenue_cents, expense_cents: row.expense_cents } : null;
}

/**
 * What's charged to a program area itself rather than to any of its offerings, such as its director's time: the
 * area's total less its offerings'. Null when there's nothing, or no total to compare.
 */
export function chargedToArea(offerings: ReportOffering[], area: InAndOut | null): InAndOut | null {
  if (!area) {
    return null;
  }
  const own = moneyOf(offerings);
  const rest = {
    revenue_cents: area.revenue_cents - own.revenue_cents,
    expense_cents: area.expense_cents - own.expense_cents,
  };
  return rest.revenue_cents === 0 && rest.expense_cents === 0 ? null : rest;
}

/** Offerings by program, in the catalog's order, each program's in the order they start. */
function groupsOf(offerings: ReportOffering[]): { name: string; offerings: ReportOffering[] }[] {
  const sorted = byStart(offerings);
  return programsOf(sorted).map((name) => ({ name, offerings: sorted.filter((o) => o.program === name) }));
}

/** What a sailor pays in a program, on average: for an offering, for a day, and for an hour on the water. */
export interface Fee {
  name: string;
  per_offering_cents: number;
  per_day_cents: number;
  per_hour_cents: number;
}

/** Offerings' average fees, weighted by the sailors expected in each. */
export function feeOf(name: string, offerings: ReportOffering[]): Fee {
  const sum = (of: (o: ReportOffering) => number) => offerings.reduce((total, o) => total + of(o), 0);
  const paid = sum((o) => o.fee_cents * o.estimated);
  const per = (by: number) => (by > 0 ? Math.round(paid / by) : 0);
  return {
    name,
    per_offering_cents: per(sum((o) => o.estimated)),
    per_day_cents: per(sum((o) => o.estimated * o.days)),
    per_hour_cents: per(sum((o) => o.estimated * o.hours)),
  };
}

/** Each program's average fees, programs A to Z. */
export function fees(offerings: ReportOffering[]): Fee[] {
  return groupsOf(offerings).map((group) => feeOf(group.name, group.offerings));
}

/** One row of enrollment: a program. */
export interface EnrollmentRow {
  name: string;
  offerings: number;
  sailors: number;
  max: number;
  sailor_days: number;
}

/** Offerings added up by program, A to Z. */
export function enrollment(offerings: ReportOffering[]): EnrollmentRow[] {
  return groupsOf(offerings).map(({ name, offerings: own }) => ({
    name,
    offerings: own.length,
    sailors: own.reduce((total, o) => total + o.estimated, 0),
    max: own.reduce((total, o) => total + o.max, 0),
    sailor_days: own.reduce((total, o) => total + o.estimated * o.days, 0),
  }));
}

/** Each program's revenue and expenses, from its offerings' results, A to Z. */
export function budget(offerings: ReportOffering[]): (InAndOut & { name: string })[] {
  return groupsOf(offerings).map(({ name, offerings: own }) => ({ name, ...moneyOf(own) }));
}

/** The year's expenses by what they're for, as Form 990 splits them. Capital isn't an expense. */
export interface FunctionalExpenses {
  program_cents: number;
  management_cents: number;
  fundraising_cents: number;
}

/**
 * Every expense line added up by its function. A share of G&A keeps G&A's function wherever it's charged, and a line
 * with none counts as management, as the engine defaults it.
 */
export function functionalExpenses(lines: Line[]): FunctionalExpenses {
  const expenses = lines.filter((l) => !l.revenue && !l.capital);
  const of = (fn: NonNullable<PlanLine["function"]>) =>
    sum(expenses.filter((l) => (l.function ?? "management") === fn));
  return { program_cents: of("program"), management_cents: of("management"), fundraising_cents: of("fundraising") };
}

/** One of the engine's warnings, on a date, about a program area or Non-program, when it names them. */
export interface PlanWarning {
  key: string;
  /** Its kind, such as `over_capacity`. */
  code: string;
  category: ResultWarning["category"];
  /** Results from before platform set a severity are warnings. */
  severity: "warning" | "error";
  /** The key of the row it's about, when platform names one. */
  subject: string | null;
  /** The report key of the plan it's about: a program area's, or `non-program` for the Operations Plan or none. */
  area: string;
  date: string | null;
  message: string;
}

/** A notes list as it's shown: blank notes dropped. */
export const notesOf = (notes: string[] | null) => (notes ?? []).map((note) => note.trim()).filter(Boolean);

/**
 * A report's key: a Program Plan's program area, which every Financial Plan's copy of it shares, or `non-program` for
 * the Operations Plan.
 */
export const reportKey = (plan: Pick<Plan, "kind" | "program_area_id">) =>
  plan.kind === "operations" ? "non-program" : plan.program_area_id!;

/** What a plan's report is called: its program area's name, or Non-program. */
export const reportName = (plan: Plan) =>
  plan.kind === "operations" ? "Non-program" : (plan.area_name ?? "Program Plan");

/** A Financial Plan's reports, in the order the switcher lists them: program areas A to Z between Assumptions and Non-program. */
export function reportsOf(plans: Plan[]): { key: string; name: string }[] {
  const areas = plans
    .filter((m) => m.kind === "program_area")
    .map((m) => ({ key: reportKey(m), name: reportName(m) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return [
    { key: "overview", name: "Overview" },
    { key: "calendar", name: "Calendar" },
    { key: "rates", name: "Assumptions" },
    ...areas,
    { key: "non-program", name: "Non-program" },
  ];
}

type Line = Pick<
  PlanLine,
  "key" | "name" | "account_number" | "account_name" | "amount_cents" | "revenue" | "capital" | "function"
> &
  Partial<Pick<PlanLine, "explanation" | "cost_center_id" | "cost_center_type">>;

/** The lines in the operating net: neither fundraising nor capital. */
export const operating = <T extends Line>(lines: T[]) =>
  lines.filter((l) => !l.capital && l.function !== "fundraising");

/** A share of a pool, such as G&A, which the engine spreads over every offering. */
export const isShare = (line: Pick<PlanLine, "key">) => line.key.startsWith("pool:");

/** The pool a share is from, from its name: "G&A share: Insurance" is from G&A. */
const poolOf = (line: Pick<PlanLine, "name">) => line.name.split(" share: ")[0]!;

const sum = (lines: Pick<PlanLine, "amount_cents">[]) => lines.reduce((total, l) => total + l.amount_cents, 0);

/** Lines' revenue, their own costs, and their shares of the pools. */
export function stepsOf(lines: Line[]): Steps {
  const costs = operating(lines).filter((l) => !l.revenue);
  return {
    revenue_cents: sum(operating(lines).filter((l) => l.revenue)),
    direct_cents: sum(costs.filter((l) => !isShare(l))),
    indirect_cents: sum(costs.filter(isShare)),
  };
}

const byNumber = (a: AccountAmount, b: AccountAmount) =>
  (a.number ?? "\uffff").localeCompare(b.number ?? "\uffff", undefined, { numeric: true }) ||
  a.name.localeCompare(b.name);

/** Lines with the same name and explanation, added up, largest first. */
export function lineAmounts(lines: Line[]): LineAmount[] {
  const groups = new Map<string, Line[]>();
  for (const line of lines) {
    const id = `${line.name}\n${line.explanation ?? ""}`;
    groups.set(id, [...(groups.get(id) ?? []), line]);
  }
  return [...groups.values()]
    .map((own) => ({
      name: own[0]!.name,
      explanation: own[0]!.explanation ?? null,
      offerings: new Set(own.filter((l) => l.cost_center_type === "offering").map((l) => l.cost_center_id)).size,
      cents: sum(own),
    }))
    .sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name));
}

/** Lines added up by account, in account-number order, each with the lines it adds up. */
export function byAccount(lines: Line[]): AccountAmount[] {
  const accounts = new Map<string, { number: string | null; name: string; lines: Line[] }>();
  for (const line of lines) {
    const id = `${line.account_number ?? ""} ${line.account_name}`;
    const account = accounts.get(id) ?? { number: line.account_number, name: line.account_name, lines: [] };
    accounts.set(id, { ...account, lines: [...account.lines, line] });
  }
  return [...accounts.values()]
    .map((a) => ({ number: a.number, name: a.name, cents: sum(a.lines), lines: lineAmounts(a.lines) }))
    .sort(byNumber);
}

/** A plan's revenue and own costs by account, and its shares of the pools, one line a pool, such as G&A. */
export function statementOf(lines: Line[]): {
  revenue: AccountAmount[];
  direct: AccountAmount[];
  indirect: AccountAmount[];
} {
  const own = operating(lines);
  const shares = own.filter((l) => !l.revenue && isShare(l));
  const pools = [...new Set(shares.map(poolOf))].sort();
  return {
    revenue: byAccount(own.filter((l) => l.revenue)),
    direct: byAccount(own.filter((l) => !l.revenue && !isShare(l))),
    indirect: pools.map((pool) => {
      const own = shares.filter((l) => poolOf(l) === pool);
      return { number: null, name: pool, cents: sum(own), lines: lineAmounts(own) };
    }),
  };
}

/**
 * The Overview's rows: each program area, with its offerings' counts, then Non-program, the Operations Plan, which
 * has none to compare, so it stays last. Every operating line is in one row, so they add up to the plan's totals.
 */
export function overviewRows(
  plans: Plan[],
  lines: (Line & Pick<PlanLine, "plan">)[],
  offerings: Record<string, ReportOffering[]>,
): OverviewRow[] {
  return plans.map((plan) => {
    const own = plan.kind === "operations" ? [] : (offerings[reportKey(plan)] ?? []);
    return {
      report: reportKey(plan),
      name: reportName(plan),
      ...stepsOf(lines.filter((l) => l.plan === plan.id)),
      offerings: own.length,
      sailors: own.reduce((total, o) => total + o.estimated, 0),
      days: own.reduce((total, o) => total + o.days, 0),
      sailor_days: own.reduce((total, o) => total + o.estimated * o.days, 0),
    };
  });
}

/** One shared cost, such as G&A's insurance: what it costs, and how much of it the programs' offerings carry. */
export interface SharedCost {
  number: string | null;
  name: string;
  /** The pool it's spread from, such as G&A. */
  pool: string;
  total_cents: number;
  /**
   * The part the programs' indirect cost rates allocate. The rest is unallocated, and the organization keeps it, or
   * has a credit when they over-allocate.
   */
  allocated_cents: number;
}

/** What the organization keeps of a pooled line, and how its name joins the pool to the line. */
const KEPT: Record<string, RegExp> = {
  // cyc-seattle/platform#296: what the indirect cost rates leave unallocated. Platform 2.2.0 named these "not
  // recovered" and "over-recovered", which results it calculated keep.
  "unrecovered:": / (?:unallocated|over-allocated|not recovered|over-recovered): /,
  // Results from before #296: what non-program's net covered (cyc-seattle/platform#242).
  "offset:": / covered by non-program: /,
};
const keptPrefix = (line: Pick<PlanLine, "key">) => Object.keys(KEPT).find((p) => line.key.startsWith(p));

/** A pooled line's pool and its own name: "G&A share: Insurance" is G&A's Insurance. */
function splitShare(line: Pick<PlanLine, "key" | "name">): [string, string] {
  const kept = keptPrefix(line);
  const match = (kept ? KEPT[kept]! : / share: /).exec(line.name);
  if (!match) return [line.name, line.name];
  return [line.name.slice(0, match.index), line.name.slice(match.index + match[0].length)];
}

/**
 * Each pool's lines at their full amount, added back up from every offering's share and the part the organization
 * keeps, by pool and account.
 */
export function sharedCostsOf(lines: (Line & Pick<PlanLine, "plan">)[], operations: string | null): SharedCost[] {
  const costs = new Map<string, SharedCost>();
  for (const line of operating(lines).filter((l) => !l.revenue && (isShare(l) || keptPrefix(l)))) {
    const kept = keptPrefix(line);
    const key = kept ? `pool:${line.key.slice(kept.length)}` : line.key;
    const [pool, name] = splitShare(line);
    const cost = costs.get(key) ?? {
      number: line.account_number,
      name,
      pool,
      total_cents: 0,
      allocated_cents: 0,
    };
    costs.set(key, {
      ...cost,
      total_cents: cost.total_cents + line.amount_cents,
      allocated_cents: cost.allocated_cents + (kept || line.plan === operations ? 0 : line.amount_cents),
    });
  }
  return [...costs.values()].sort(
    (a, b) => a.pool.localeCompare(b.pool) || byNumber({ ...a, cents: 0 }, { ...b, cents: 0 }),
  );
}

/** Something sold outside the programs, such as boat storage, with its revenue and its own costs. */
export interface Product {
  name: string;
  /** The product's id, which the engine's warnings about it name. None for a row that isn't one product. */
  id?: string;
  revenue_cents: number;
  direct_cents: number;
}

/** The row for what the indirect cost rates leave unallocated of the shared costs (cyc-seattle/platform#296). */
const UNALLOCATED = "Unallocated indirect costs";

/**
 * What the Operations Plan sells, by product, from its offerings' lines, leaving out their shares of the pools. Its
 * costs that are no offering's, such as a salary's rest charged to the organization, are a row of their own, and what
 * the indirect cost rates leave unallocated is one more, last.
 */
export function productsOf(
  lines: (Line & Pick<PlanLine, "cost_center_id">)[],
  offerings: { key: string; product: string; product_id?: string }[],
): Product[] {
  const productOf = new Map(offerings.map((o) => [o.key, o.product]));
  const idOf = new Map(offerings.flatMap((o) => (o.product_id ? [[o.product, o.product_id] as const] : [])));
  const products = new Map<string, Product>();
  for (const line of operating(lines).filter((l) => !isShare(l))) {
    const name = line.key.startsWith("unrecovered:")
      ? UNALLOCATED
      : ((line.cost_center_id && productOf.get(line.cost_center_id)) ?? "Organization");
    const id = idOf.get(name);
    const product = products.get(name) ?? { name, ...(id && { id }), revenue_cents: 0, direct_cents: 0 };
    products.set(name, {
      ...product,
      revenue_cents: product.revenue_cents + (line.revenue ? line.amount_cents : 0),
      direct_cents: product.direct_cents + (line.revenue ? 0 : line.amount_cents),
    });
  }
  const last = (p: Product) => (p.name === UNALLOCATED ? 2 : p.name === "Organization" ? 1 : 0);
  return [...products.values()]
    .sort((a, b) => last(a) - last(b) || a.name.localeCompare(b.name))
    .map((p) => (p.name === UNALLOCATED && p.direct_cents < 0 ? { ...p, name: "Over-allocated indirect costs" } : p));
}

/** Fundraising's revenue and costs by account. */
export function fundraisingOf(lines: Line[]): { revenue: AccountAmount[]; costs: AccountAmount[] } {
  const fundraising = lines.filter((l) => !l.capital && l.function === "fundraising");
  return {
    revenue: byAccount(fundraising.filter((l) => l.revenue)),
    costs: byAccount(fundraising.filter((l) => !l.revenue)),
  };
}

/** A planned capital purchase, such as a coach boat, in the ranked list. */
export interface CapitalItem {
  key: string;
  /** Its place in the list, 1 the most needed. Null for capital entered as a budget line, which has no rank. */
  rank: number | null;
  name: string;
  account_number: string | null;
  account_name: string;
  amount_cents: number;
  /** Its amount and every amount above it. */
  running_cents: number;
  /** Whether the year's money covers it, with everything above it. */
  funded: boolean;
  note: string | null;
  link: string | null;
}

/**
 * The capital list, most needed first, then capital entered as a budget line, and what the year's operations and
 * fundraising leave to pay for it. Results from before capital was ranked list every capital line with no rank.
 */
export function capitalList(
  results: Pick<Results, "lines" | "capital" | "totals">,
  notes: Record<string, { note: string | null; link: string | null }>,
): { items: CapitalItem[]; available_cents: number } {
  const available = results.totals.operating_net_cents + results.totals.fundraising_net_cents;
  const lines = results.lines.filter((l) => l.capital);
  const lineOf = (key: string) => lines.find((l) => l.key === `capital:${key}` || l.key === `budget:${key}`);
  const ranked = results.capital.length
    ? results.capital.map((c) => ({ ...c, line: lineOf(c.key) }))
    : lines.map((l, i) => ({
        rank: i + 1,
        key: l.key,
        name: l.name,
        amount_cents: l.amount_cents,
        running_cents: lines.slice(0, i + 1).reduce((t, x) => t + x.amount_cents, 0),
        funded: false,
        line: l,
      }));
  return {
    available_cents: available,
    items: ranked.map(({ line, ...c }) => ({
      key: c.key,
      rank: line?.key.startsWith("capital:") ? c.rank : null,
      name: c.name,
      account_number: line?.account_number ?? null,
      account_name: line?.account_name ?? "",
      amount_cents: c.amount_cents,
      running_cents: c.running_cents,
      funded: c.running_cents <= available,
      note: notes[c.key]?.note ?? null,
      link: notes[c.key]?.link ?? null,
    })),
  };
}

/** The engine's warnings, each with the report of the plan it's about, or Non-program's when it names none. */
export function planWarnings(warnings: ResultWarning[], plans: Plan[]): PlanWarning[] {
  return warnings.map((w, i) => {
    const plan = plans.find((p) => p.id === w.plan);
    return {
      key: String(i),
      code: w.code,
      category: w.category,
      severity: w.severity ?? "warning",
      subject: w.subject_id ?? null,
      area: plan ? reportKey(plan) : "non-program",
      date: w.date,
      message: w.message,
    };
  });
}

/** The kinds that are the time around an activity, which make no day of an offering's. */
export const AROUND: ReadonlySet<PlanActivity["kind"]> = new Set(["travel", "setup", "clean_up"]);

/** An activity's minutes on the water, as the engine counts them: none for one without boats. */
export function onWaterMinutes(
  activity: Pick<PlanActivity, "uses_boats" | "start_time" | "end_time" | "on_water_minutes">,
): number {
  if (!activity.uses_boats) {
    return 0;
  }
  if (activity.on_water_minutes !== null) {
    return activity.on_water_minutes;
  }
  if (!activity.start_time || !activity.end_time) {
    return 0;
  }
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const span = minutes(activity.end_time) - minutes(activity.start_time);
  // One that ends before it starts runs past midnight.
  return span < 0 ? span + 24 * 60 : span;
}

/**
 * An offering as its program area's report shows it: its session, or its name when it has none, its sailors, its days,
 * which are the dates it has an activity other than travel, setup or clean up, and one sailor's hours on the water.
 */
/**
 * When an offering runs, as staff name it: the offering's name without its program's, such as Week 3 from "Guppies
 * Week 3". A term is too broad for that, since a summer term holds every week of camp.
 */
function sessionOf(offering: { name: string; program: string }): string {
  const rest = offering.name.startsWith(`${offering.program} `) ? offering.name.slice(offering.program.length + 1) : "";
  return rest || offering.name;
}

export function reportOffering(
  offering: Pick<OfferingInPlan, "id" | "name" | "price_cents" | "capacity" | "cogs_rate" | "note" | "term_id"> & {
    /** Its planned session's dates. */
    starts_on: string;
    ends_on: string;
    term?: string | null;
    program: string;
    program_id?: string | null;
    program_color?: string | null;
    program_sort?: number | null;
    estimated: number;
  },
  activities: Pick<PlanActivity, "date" | "kind" | "uses_boats" | "start_time" | "end_time" | "on_water_minutes">[],
): ReportOffering {
  return {
    key: offering.id,
    program: offering.program,
    session: sessionOf(offering),
    term_id: offering.term_id ?? null,
    term: offering.term ?? null,
    name: offering.name,
    program_id: offering.program_id ?? null,
    program_color: offering.program_color ?? null,
    program_sort: offering.program_sort ?? null,
    starts_on: offering.starts_on,
    ends_on: offering.ends_on,
    fee_cents: offering.price_cents ?? 0,
    estimated: offering.estimated,
    max: offering.capacity ?? offering.estimated,
    max_set: offering.capacity !== null,
    days: new Set(activities.filter((a) => !AROUND.has(a.kind)).map((a) => a.date)).size,
    hours: activities.reduce((total, a) => total + onWaterMinutes(a), 0) / 60,
    cogs_rate: offering.cogs_rate,
    note: offering.note,
  };
}

/** Offerings with the room their blocks have and the sailors they need to pay for themselves, from the results. */
export function withResults(
  offerings: ReportOffering[],
  pnl: Pick<
    PnlRow,
    "level" | "subject_id" | "revenue_cents" | "expense_cents" | "allocation_holds" | "breakeven_enrollment"
  >[],
): ReportOffering[] {
  const rows = new Map(pnl.filter((p) => p.level === "offering").map((p) => [p.subject_id, p]));
  return offerings.map((o) => {
    const row = rows.get(o.key);
    return {
      ...o,
      room: row?.allocation_holds ?? null,
      breakeven: row?.breakeven_enrollment ?? null,
      revenue_cents: row?.revenue_cents ?? 0,
      expense_cents: row?.expense_cents ?? 0,
    };
  });
}

/** A regatta trip, with what each coach's travel costs. */
export interface Trip {
  key: string;
  offering_id: string;
  name: string;
  nights: number | null;
  airfare_cents: number | null;
  miles: number | null;
}

/** Whether a line is storage: booked to the Storage account, under 7350 Occupancy/Rent (cyc-seattle/platform#251). */
export const isStorage = (line: Pick<PlanLine, "account_number" | "account_name">) =>
  line.account_number === "7351" || line.account_name === "Storage";

/** One storage cost, and who pays it: a program area, every program through the shared costs, or none. */
export interface StorageCost {
  payer: string;
  kind: "area" | "shared" | "unallocated";
  name: string;
  cents: number;
}

/**
 * The year's storage costs, as the Storage tab shows them: what each program area pays, then what every program shares
 * through the pools, then what no program pays. Results say only what each line came to, so a shared cost is named by
 * its line, and its total is what reached every offering.
 */
export function storageOf(lines: (Line & Pick<PlanLine, "plan">)[], plans: Plan[]): StorageCost[] {
  const costs = new Map<string, StorageCost>();
  const add = (cost: Omit<StorageCost, "cents">, cents: number) => {
    const id = `${cost.kind}|${cost.payer}|${cost.name}`;
    costs.set(id, { ...cost, cents: (costs.get(id)?.cents ?? 0) + cents });
  };
  const areaOf = new Map(plans.filter((p) => p.kind === "program_area").map((p) => [p.id, reportName(p)]));
  // What non-program sales covered of a pool (`offset:` lines, before cyc-seattle/platform#296) stays in the pool's
  // share, as on Non-program.
  for (const line of lines.filter((l) => !l.revenue && isStorage(l) && !l.key.startsWith("offset:"))) {
    if (isShare(line)) {
      add(
        {
          payer: `Shared (${poolOf(line)})`,
          kind: "shared",
          name: line.name.split(" share: ").slice(1).join(" share: ") || line.name,
        },
        line.amount_cents,
      );
      continue;
    }
    const area = line.plan ? areaOf.get(line.plan) : undefined;
    const name = keptPrefix(line) ? splitShare(line)[1] : line.name;
    add(
      area ? { payer: area, kind: "area", name } : { payer: "No program", kind: "unallocated", name },
      line.amount_cents,
    );
  }
  const order = { area: 0, shared: 1, unallocated: 2 };
  return [...costs.values()].sort(
    (a, b) => order[a.kind] - order[b.kind] || a.payer.localeCompare(b.payer) || a.name.localeCompare(b.name),
  );
}
