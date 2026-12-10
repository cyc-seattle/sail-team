// The shapes the Planning reports show, and how they're made from a Financial Plan's results and inputs.
import { offeringNames, type OfferingInPlan, type PlanActivity } from "@cyc-seattle/platform/planning";
import type { Plan, PlanLine, PnlRow, ResultWarning, Results } from "./financial-plans.ts";

/** Lines that are calculated the same way, added up, such as every offering's coach wages. */
export interface LineAmount {
  name: string;
  /** How the engine calculated them, the result first, one step a line. None for a line on offerings, whose own say. */
  explanation: string | null;
  cents: number;
  /** A line on offerings, such as their coach wages, by program, then offering (cyc-seattle/platform#475). */
  programs?: ProgramAmount[];
}

/** A program's part of a line on offerings, with each offering's own. */
export interface ProgramAmount {
  name: string;
  cents: number;
  offerings: { key: string; name: string; explanation: string | null; cents: number }[];
}

/** An offering's program and its name apart from it, such as Guppies Sailing and Week 1, in the order they're listed. */
export type OfferingNames = Map<string, { program: string; name: string }>;

/** Offerings' names for a statement, by program in the catalog's order, then by start date. */
export const offeringNamesOf = (offerings: ReportOffering[]): OfferingNames =>
  new Map(
    numberedOfferings(offerings).flatMap((g) => g.offerings.map((o) => [o.key, { program: g.program, name: o.own }])),
  );

/** One account's amount in a statement, such as coach wages. */
export interface AccountAmount {
  /** Its number in the chart of accounts. None for an indirect cost pool, such as Management and general. */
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
export const grossMarginOf = (s: Steps) => s.revenue_cents - s.direct_cents;
export const netOf = (s: Steps) => s.revenue_cents - s.direct_cents - s.indirect_cents;

/** A program area on the Overview, or Operations, with its counts. Operations has no offerings. */
export interface OverviewRow extends Steps {
  /** Its report's key: a plan's id, or `non-program`. */
  report: string;
  name: string;
  offerings: number;
  sailors: number;
  days: number;
  sailor_days: number;
}

export type SortKey = "name" | "revenue_cents" | "direct_cents" | "gross_margin_cents" | "indirect_cents" | "net_cents";
export interface Sort {
  key: SortKey;
  descending: boolean;
}

/** The Overview's Programs open by name: each program under its area. */
export const defaultSort: Sort = { key: "name", descending: false };

const valueOf = (row: Steps & { name: string }, key: SortKey): number | string =>
  key === "net_cents"
    ? netOf(row)
    : key === "gross_margin_cents"
      ? grossMarginOf(row)
      : key === "name"
        ? row.name
        : row[key];

/** Rows in the given order. */
export function sortRows<T extends Steps & { name: string }>(rows: T[], sort: Sort): T[] {
  return [...rows].sort((a, b) => {
    const [x, y] = [valueOf(a, sort.key), valueOf(b, sort.key)];
    const order = typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y);
    return sort.descending ? -order : order;
  });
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
  /** How many of its sailboats on the water one powerboat can watch, or none when it needs no powerboats. */
  sailboats_per_powerboat: number | null;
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
  /** Its program's product, whose P&L row is the program's. */
  product_id?: string | null;
  /** Its program's id and the color the catalog gives it, for the program's color on the Calendar. */
  program_id?: string | null;
  program_color?: string | null;
  /** Its program's place in lists, from the catalog. Programs with none come after, by name. */
  program_sort?: number | null;
  starts_on: string;
  ends_on: string;
  /** What one participant pays for the whole offering. */
  fee_cents: number;
  /** Its target enrollment. */
  estimated: number;
  /** The most enrollments it takes. */
  capacity: number;
  /** Whether the plan sets its capacity, rather than taking its target enrollment. */
  capacity_set?: boolean;
  /** The most participants its allocated boats can seat, from the results. Null when nothing limits it. */
  allocated_capacity?: number | null;
  /** The fewest enrollments at which it pays for itself, from the results. Null when it doesn't even when full. */
  breakeven?: number | null;
  /** What it takes in and spends, from the results. */
  revenue_cents?: number;
  expense_cents?: number;
  /** Its MTDC, which its share of indirect costs is by, from the results. */
  mtdc_cents?: number;
  /** How its revenue, expenses and break even are calculated, from the results. None in older results. */
  revenue_explanation?: string | null;
  expense_explanation?: string | null;
  breakeven_explanation?: string | null;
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

/** Revenue and expenses, in cents, with how platform calculated each when it's one of its rows. */
export interface InAndOut {
  revenue_cents: number;
  expense_cents: number;
  revenue_explanation?: string | null;
  expense_explanation?: string | null;
}

export type Explained = Pick<PnlRow, "revenue_cents" | "expense_cents"> &
  Partial<Pick<PnlRow, "revenue_explanation" | "expense_explanation">>;

/**
 * Figures with a row's explanations, each only where the figure is the row's own amount, so an explanation never sits
 * beside another number.
 */
export const explainedBy = (money: InAndOut, row: Explained | undefined): InAndOut => ({
  revenue_cents: money.revenue_cents,
  expense_cents: money.expense_cents,
  revenue_explanation: row?.revenue_cents === money.revenue_cents ? (row.revenue_explanation ?? null) : null,
  expense_explanation: row?.expense_cents === money.expense_cents ? (row.expense_explanation ?? null) : null,
});

/** Each product's and program area's P&L row, by `product:<id>` or `program_area:<id>`, for their explanations. */
export function pnlRows(pnl: (Pick<PnlRow, "level" | "subject_id"> & Explained)[]): Map<string, Explained> {
  return new Map(
    pnl
      .filter((p) => p.level === "product" || p.level === "program_area")
      .map((p) => [`${p.level}:${p.subject_id}`, p]),
  );
}

/** What `offerings` take in and spend, from the results. */
export const moneyOf = (offerings: ReportOffering[]): InAndOut => ({
  revenue_cents: offerings.reduce((t, o) => t + (o.revenue_cents ?? 0), 0),
  expense_cents: offerings.reduce((t, o) => t + (o.expense_cents ?? 0), 0),
});

/** A program area's total revenue and expenses, from its P&L row. Null when it has none. */
export function areaTotal(
  pnl: (Pick<PnlRow, "level" | "subject_id"> & Explained)[],
  areaId: string | null,
): InAndOut | null {
  const row = pnl.find((p) => p.level === "program_area" && p.subject_id === areaId);
  return row ? explainedBy(row, row) : null;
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

/** A program's MTDC, its share of every program's, and the indirect costs allocated to it by that share. */
export interface MtdcRow {
  name: string;
  mtdc_cents: number;
  /** Its MTDC ÷ every program's. Null when no program has any. */
  share: number | null;
  indirect_cents: number;
}

/**
 * Each program's MTDC and the indirect costs its offerings take, from their results, A to Z. The share is of
 * `programMtdc`, every program offering's, as platform stored it.
 */
export function mtdcRows(
  offerings: ReportOffering[],
  lines: Pick<PlanLine, "key" | "cost_center_id" | "amount_cents" | "revenue">[],
  programMtdc: number,
): MtdcRow[] {
  return groupsOf(offerings).map(({ name, offerings: own }) => {
    const keys = new Set(own.map((o) => o.key));
    const mtdc = own.reduce((total, o) => total + (o.mtdc_cents ?? 0), 0);
    return {
      name,
      mtdc_cents: mtdc,
      share: programMtdc === 0 ? null : mtdc / programMtdc,
      indirect_cents: sum(lines.filter((l) => !l.revenue && isShare(l) && keys.has(l.cost_center_id ?? ""))),
    };
  });
}

/** A program on the Overview, from revenue to net, with its area's report key and name. */
export interface ProgramRow extends Steps {
  name: string;
  area: string;
  area_name: string;
  /** Its product's id, whose P&L row explains its figures. */
  product_id: string | null;
}

/** Each program's revenue, direct costs and indirect costs, from its offerings' lines, A to Z. */
export function programRows(
  area: Pick<OverviewRow, "report" | "name">,
  offerings: ReportOffering[],
  lines: Line[],
): ProgramRow[] {
  return groupsOf(offerings).map(({ name, offerings: own }) => {
    const keys = new Set(own.map((o) => o.key));
    return {
      name,
      area: area.report,
      area_name: area.name,
      product_id: own.find((o) => o.product_id)?.product_id ?? null,
      ...stepsOf(lines.filter((l) => keys.has(l.cost_center_id ?? ""))),
    };
  });
}

/**
 * The Operations Plan's lines in two: what it sells as offerings, which is other revenue, and what's on the
 * organization rather than on any offering, such as scholarships or storage no program uses.
 */
export function operationsSplit(lines: Line[]): { other: Steps; organization: Steps } {
  const onOffering = (l: Line) => l.cost_center_type === "offering";
  return { other: stepsOf(lines.filter(onOffering)), organization: stepsOf(lines.filter((l) => !onOffering(l))) };
}

/** An account's amount in the Statement of activity: revenue, or a cost, as a positive amount in its section. */
export interface ActivityAccount {
  number: string | null;
  name: string;
  cents: number;
}

/** Accounts under one parent in the chart of accounts, or on their own when they name none. */
export interface ActivityGroup {
  parent: { number: string | null; name: string } | null;
  /** What's on the parent account itself, such as rent on 7350 Occupancy/Rent above 7351 Storage. */
  own?: number;
  accounts: ActivityAccount[];
}

/** One of the Statement of activity's sections, with its accounts by parent and its total. */
export interface ActivitySection {
  groups: ActivityGroup[];
  cents: number;
}

/**
 * The year by account, as the treasurer's Statement of Activities lays it out: operating revenue, variable costs
 * (the 6000 accounts, cost of goods sold among them), general and administrative (every other cost), then outside
 * support, which is contributions and grants less what it costs to raise them. Capital purchases are apart.
 */
export interface Activity {
  operating: ActivitySection;
  variable: ActivitySection;
  administrative: ActivitySection;
  outside: ActivitySection;
  capital_purchases_cents: number;
}

const byAccountNumber = (a: { number: string | null; name: string }, b: { number: string | null; name: string }) =>
  (a.number ?? "￿").localeCompare(b.number ?? "￿", undefined, { numeric: true }) || a.name.localeCompare(b.name);

/** Lines added up by account, under each account's parent, in the chart's order. `sign` turns a line's amount. */
function sectionOf(lines: Line[], sign: (line: Line) => number): ActivitySection {
  const accounts = new Map<string, ActivityAccount & { parent: ActivityGroup["parent"] }>();
  for (const line of lines) {
    const id = `${line.account_number ?? ""} ${line.account_name}`;
    const account = accounts.get(id) ?? {
      number: line.account_number,
      name: line.account_name,
      parent: line.account_parent ?? null,
      cents: 0,
    };
    account.cents += sign(line) * line.amount_cents;
    accounts.set(id, account);
  }
  const groups = new Map<string, ActivityGroup>();
  for (const { parent, ...account } of [...accounts.values()].sort(byAccountNumber)) {
    // An account with no parent is a group of its own, so it keeps its place in the chart's order.
    const key = parent ? `${parent.number ?? ""} ${parent.name}` : `own ${account.number ?? ""} ${account.name}`;
    const group = groups.get(key) ?? { parent, accounts: [] };
    group.accounts.push(account);
    groups.set(key, group);
  }
  // A parent with lines of its own is one group, its own amount on its heading, not a group of its own as well.
  for (const [key, group] of groups) {
    const account = group.parent === null && group.accounts.length === 1 ? group.accounts[0]! : null;
    const under = account && [...groups.values()].find((g) => g.parent?.number === account.number);
    if (account && under) {
      under.own = (under.own ?? 0) + account.cents;
      groups.delete(key);
    }
  }
  const list = [...groups.values()].filter((g) => (g.own ?? 0) !== 0 || g.accounts.some((a) => a.cents !== 0));
  return {
    groups: list,
    cents: list.reduce((t, g) => t + (g.own ?? 0) + g.accounts.reduce((s, a) => s + a.cents, 0), 0),
  };
}

/** Every line, into the Statement of activity's sections. Its net operating income is the operating net. */
export function activityOf(lines: Line[]): Activity {
  const kept = lines.filter((l) => !l.capital);
  const operating = kept.filter((l) => !isFundraising(l));
  const costs = operating.filter((l) => !l.revenue);
  const variable = (l: Line) => !!l.cogs || (l.account_number ?? "").startsWith("6");
  return {
    operating: sectionOf(
      operating.filter((l) => l.revenue),
      () => 1,
    ),
    variable: sectionOf(costs.filter(variable), () => 1),
    administrative: sectionOf(
      costs.filter((l) => !variable(l)),
      () => 1,
    ),
    outside: sectionOf(kept.filter(isFundraising), (l) => (l.revenue ? 1 : -1)),
    capital_purchases_cents: sum(lines.filter((l) => l.capital)),
  };
}

export const netOperatingIncomeOf = (a: Activity) => a.operating.cents - a.variable.cents - a.administrative.cents;
export const changeInNetAssetsOfActivity = (a: Activity) => netOperatingIncomeOf(a) + a.outside.cents;

/** What a sailor pays in a program, on average: for an offering, for a day, and for an hour on the water. */
export interface Fee {
  name: string;
  per_offering_cents: number;
  per_day_cents: number;
  per_hour_cents: number;
  /** What a participant costs: the offerings' expenses, their indirect costs included, over their participants. */
  cost_per_participant_cents: number;
  /** The same over their participants' hours on the water. Null when they have none. */
  cost_per_hour_cents: number | null;
}

/** Offerings' average fees, weighted by the sailors expected in each, and what each participant costs. */
export function feeOf(name: string, offerings: ReportOffering[]): Fee {
  const sum = (of: (o: ReportOffering) => number) => offerings.reduce((total, o) => total + of(o), 0);
  const paid = sum((o) => o.fee_cents * o.estimated);
  const cost = sum((o) => o.expense_cents ?? 0);
  const participants = sum((o) => o.estimated);
  const hours = sum((o) => o.estimated * o.hours);
  const per = (cents: number, by: number) => (by > 0 ? Math.round(cents / by) : 0);
  return {
    name,
    per_offering_cents: per(paid, participants),
    per_day_cents: per(
      paid,
      sum((o) => o.estimated * o.days),
    ),
    per_hour_cents: per(paid, hours),
    cost_per_participant_cents: per(cost, participants),
    cost_per_hour_cents: hours > 0 ? per(cost, hours) : null,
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
  capacity: number;
  sailor_days: number;
}

/** Offerings added up by program, A to Z. */
export function enrollment(offerings: ReportOffering[]): EnrollmentRow[] {
  return groupsOf(offerings).map(({ name, offerings: own }) => ({
    name,
    offerings: own.length,
    sailors: own.reduce((total, o) => total + o.estimated, 0),
    capacity: own.reduce((total, o) => total + o.capacity, 0),
    sailor_days: own.reduce((total, o) => total + o.estimated * o.days, 0),
  }));
}

/** The year's revenue by source, net of cost of goods sold, and its expenses by function, as Form 990 groups them. */
export interface YearTotals {
  program_service_cents: number;
  contributions_cents: number;
  other_cents: number;
  /** Revenue on an account with no Form 990 line, which the engine warns about. */
  unclassified_cents: number;
  program_cents: number;
  management_cents: number;
  fundraising_cents: number;
  capital_purchases_cents: number;
}

export const yearRevenueOf = (y: YearTotals) =>
  y.program_service_cents + y.contributions_cents + y.other_cents + y.unclassified_cents;
export const yearExpensesOf = (y: YearTotals) => y.program_cents + y.management_cents + y.fundraising_cents;
export const changeInNetAssetsOf = (y: YearTotals) => yearRevenueOf(y) - yearExpensesOf(y);
export const netChangeInCashOf = (y: YearTotals) => changeInNetAssetsOf(y) - y.capital_purchases_cents;

/** Where each revenue source is added up in the year. */
const sourceKeys = {
  contributions_and_grants: "contributions_cents",
  program_service_revenue: "program_service_cents",
  other_revenue: "other_cents",
} as const;

/** The year from every line: revenue by source, expenses by function, and capital purchases. */
export function yearOf(lines: Line[]): YearTotals {
  const year: YearTotals = {
    program_service_cents: 0,
    contributions_cents: 0,
    other_cents: 0,
    unclassified_cents: 0,
    program_cents: 0,
    management_cents: 0,
    fundraising_cents: 0,
    capital_purchases_cents: 0,
  };
  for (const line of lines) {
    if (line.capital) {
      year.capital_purchases_cents += line.amount_cents;
    } else if (line.revenue) {
      year[line.source ? sourceKeys[line.source] : "unclassified_cents"] += line.amount_cents;
    } else if (line.cogs) {
      // Netted from sales (Form 990 Part VIII line 10), as the engine's revenue is.
      year.other_cents -= line.amount_cents;
    } else {
      // An expense always has a function, but the engine defaults one to management and general.
      year[`${line.function ?? "management"}_cents`] += line.amount_cents;
    }
  }
  return year;
}

/** Each report's program service revenue and program services expenses: a program area's, or `non-program`'s. */
export interface AreaYear {
  program_service_cents: number;
  program_cents: number;
}

/**
 * Program service revenue and program services expenses split by the report each line's plan belongs to, as
 * `yearOf` adds them up, so each part adds up to its Form 990 line.
 */
export function yearByReport(
  lines: (Line & Pick<PlanLine, "plan">)[],
  keyOf: (plan: string | null) => string,
): Map<string, AreaYear> {
  const byReport = new Map<string, AreaYear>();
  const add = (line: Line & Pick<PlanLine, "plan">, field: keyof AreaYear) => {
    const key = keyOf(line.plan);
    const year = byReport.get(key) ?? { program_service_cents: 0, program_cents: 0 };
    byReport.set(key, { ...year, [field]: year[field] + line.amount_cents });
  };
  for (const line of lines.filter((l) => !l.capital)) {
    if (line.revenue) {
      if (line.source === "program_service_revenue") {
        add(line, "program_service_cents");
      }
    } else if (!line.cogs && line.function === "program") {
      add(line, "program_cents");
    }
  }
  return byReport;
}

/** Accounts, each opening to its lines added up by name, such as every offering's share of the insurance. */
function byAccountAndName(lines: Line[], sign = (l: Line) => l.amount_cents): AccountAmount[] {
  const accounts = new Map<string, { number: string | null; name: string; lines: Map<string, number> }>();
  for (const line of lines) {
    const id = `${line.account_number ?? ""} ${line.account_name}`;
    const account = accounts.get(id) ?? { number: line.account_number, name: line.account_name, lines: new Map() };
    account.lines.set(line.name, (account.lines.get(line.name) ?? 0) + sign(line));
    accounts.set(id, account);
  }
  return [...accounts.values()]
    .map((a) => {
      const own = [...a.lines].map(([name, cents]) => ({ name, explanation: null, cents }));
      return {
        number: a.number,
        name: a.name,
        cents: own.reduce((t, l) => t + l.cents, 0),
        lines: own.sort((x, y) => y.cents - x.cents || x.name.localeCompare(y.name)),
      };
    })
    .sort(byNumber);
}

/**
 * What no program area holds, as Form 990 groups it: the Operations Plan's program service revenue and program
 * services, other revenue less its cost of goods sold, and management and general, every plan's.
 */
export interface NonProgram {
  program_service: AccountAmount[];
  other: AccountAmount[];
  program: AccountAmount[];
  management: AccountAmount[];
}

export function nonProgramOf(
  lines: (Line & Pick<PlanLine, "plan">)[],
  isOperations: (plan: string | null) => boolean,
): NonProgram {
  const costs = lines.filter((l) => !l.capital && !l.revenue && !l.cogs);
  return {
    program_service: byAccountAndName(
      lines.filter((l) => l.revenue && l.source === "program_service_revenue" && isOperations(l.plan)),
    ),
    // Cost of goods sold is netted from sales, as Form 990 Part VIII line 10 does.
    other: byAccountAndName(
      lines.filter((l) => !l.capital && ((l.revenue && l.source === "other_revenue") || (!l.revenue && l.cogs))),
      (l) => (l.revenue ? l.amount_cents : -l.amount_cents),
    ),
    program: byAccountAndName(costs.filter((l) => l.function === "program" && isOperations(l.plan))),
    // The engine defaults an expense with no function to management and general.
    management: byAccountAndName(costs.filter((l) => (l.function ?? "management") === "management")),
  };
}

/** One of the engine's warnings, on a date, about a program area or the Operations Plan, when it names them. */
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
 * the Operations Plan, whose report is Operations. The key stays so old links still work.
 */
export const reportKey = (plan: Pick<Plan, "kind" | "program_area_id">) =>
  plan.kind === "operations" ? "non-program" : plan.program_area_id!;

/** What the Operations Plan's report is called. What it sells outside the programs is other revenue. */
export const OPERATIONS = "Non-program";

/** What a plan's report is called: its program area's name, or Non-program. */
export const reportName = (plan: Plan) =>
  plan.kind === "operations" ? OPERATIONS : (plan.area_name ?? "Program Plan");

/** A Financial Plan's reports, in the order the switcher lists them. */
export function reportsOf(plans: Plan[]): { key: string; name: string }[] {
  const areas = plans
    .filter((m) => m.kind === "program_area")
    .map((m) => ({ key: reportKey(m), name: reportName(m) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return [
    { key: "overview", name: "Overview" },
    { key: "calendar", name: "Calendar" },
    { key: "rates", name: "Assumptions" },
    // Then in the order of the Overview's Revenue and expenses lines.
    ...areas,
    { key: "non-program", name: OPERATIONS },
    { key: "fundraising", name: "Fundraising and capital" },
  ];
}

type Line = Pick<
  PlanLine,
  "key" | "name" | "account_number" | "account_name" | "amount_cents" | "revenue" | "capital" | "function"
> &
  Partial<
    Pick<
      PlanLine,
      "explanation" | "cost_center_id" | "cost_center_type" | "source" | "pool" | "cogs" | "account_parent"
    >
  >;

/** Contributions and grants, and what it costs to raise them. */
const isFundraising = (line: Line) =>
  line.revenue ? line.source === "contributions_and_grants" : line.function === "fundraising";

/** The lines of what the club sells and runs: neither contributions and grants, nor fundraising, nor capital. */
export const operating = <T extends Line>(lines: T[]) => lines.filter((l) => !l.capital && !isFundraising(l));

/** An offering's indirect costs: its rate × its MTDC, split over the pools' lines. */
export const isShare = (line: Pick<PlanLine, "key">) => line.key.startsWith("pool:");

/**
 * What an indirect cost line is under: its pool's name. Results calculated before cyc-seattle/platform#478 don't say,
 * and name the pool in each line's own name instead.
 */
const poolName = (line: Pick<Line, "pool">) => line.pool?.name ?? "Indirect costs";

const sum = (lines: Pick<PlanLine, "amount_cents">[]) => lines.reduce((total, l) => total + l.amount_cents, 0);

/** Lines' revenue, direct costs, and indirect costs. */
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

/**
 * A cost a planner entered, on a program or a program area: the engine splits it among offerings, each share keyed and
 * explained as the whole cost, so it stays one line.
 */
const isEntered = (line: Pick<PlanLine, "key">) => line.key.startsWith("budget:") || line.key.startsWith("labor:");

/**
 * Lines added up, largest first: each offering's own under one line by name, then by program and offering, so no
 * explanation sums many offerings; and the rest by name and explanation, such as a program cost's shares.
 */
export function lineAmounts(lines: Line[], offerings: OfferingNames = new Map()): LineAmount[] {
  const onOffering = (l: Line) =>
    l.cost_center_type === "offering" && !!l.cost_center_id && offerings.has(l.cost_center_id) && !isEntered(l);
  const trees = new Map<string, Line[]>();
  for (const line of lines.filter(onOffering)) {
    trees.set(line.name, [...(trees.get(line.name) ?? []), line]);
  }
  const order = [...offerings.keys()];
  const programs = (own: Line[]): ProgramAmount[] =>
    [...new Set(order.map((key) => offerings.get(key)!.program))].flatMap((program) => {
      const leaves = own
        .filter((l) => offerings.get(l.cost_center_id!)!.program === program)
        .sort((a, b) => order.indexOf(a.cost_center_id!) - order.indexOf(b.cost_center_id!))
        .map((l, i) => ({
          key: `${l.cost_center_id} ${i}`,
          name: offerings.get(l.cost_center_id!)!.name,
          explanation: l.explanation ?? null,
          cents: l.amount_cents,
        }));
      return leaves.length
        ? [{ name: program, cents: sum(leaves.map((l) => ({ amount_cents: l.cents }))), offerings: leaves }]
        : [];
    });
  return [
    ...[...trees.values()].map((own) => ({
      name: own[0]!.name,
      explanation: null,
      cents: sum(own),
      programs: programs(own),
    })),
    ...grouped(lines.filter((l) => !onOffering(l))),
  ].sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name));
}

/** Lines with the same name and explanation, added up. */
function grouped(lines: Line[]): LineAmount[] {
  const groups = new Map<string, Line[]>();
  for (const line of lines) {
    const id = `${line.name}\n${line.explanation ?? ""}`;
    groups.set(id, [...(groups.get(id) ?? []), line]);
  }
  return [...groups.values()].map((own) => ({
    name: own[0]!.name,
    explanation: own[0]!.explanation ?? null,
    cents: sum(own),
  }));
}

/** Lines added up by account, in account-number order, each with the lines it adds up. */
export function byAccount(lines: Line[], offerings: OfferingNames = new Map()): AccountAmount[] {
  const accounts = new Map<string, { number: string | null; name: string; lines: Line[] }>();
  for (const line of lines) {
    const id = `${line.account_number ?? ""} ${line.account_name}`;
    const account = accounts.get(id) ?? { number: line.account_number, name: line.account_name, lines: [] };
    accounts.set(id, { ...account, lines: [...account.lines, line] });
  }
  return [...accounts.values()]
    .map((a) => ({ number: a.number, name: a.name, cents: sum(a.lines), lines: lineAmounts(a.lines, offerings) }))
    .sort(byNumber);
}

/**
 * A plan's revenue and direct costs by account, and its indirect costs, one row a pool, such as Management and general.
 * A line on `offerings` opens to each program's, then each offering's.
 */
export function statementOf(
  lines: Line[],
  offerings: OfferingNames = new Map(),
): {
  revenue: AccountAmount[];
  direct: AccountAmount[];
  indirect: AccountAmount[];
} {
  const own = operating(lines);
  const shares = own.filter((l) => !l.revenue && isShare(l));
  const pools = [...new Set(shares.map(poolName))].sort();
  return {
    revenue: byAccount(
      own.filter((l) => l.revenue),
      offerings,
    ),
    direct: byAccount(
      own.filter((l) => !l.revenue && !isShare(l)),
      offerings,
    ),
    indirect: pools.map((pool) => {
      const own = shares.filter((l) => poolName(l) === pool);
      return { number: null, name: pool, cents: sum(own), lines: lineAmounts(own, offerings) };
    }),
  };
}

/**
 * The Overview's rows: each program area, with its offerings' counts, then Operations, the Operations Plan's, which
 * has none to compare, so it stays last. Every line of what the club sells and runs is in one row.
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

/**
 * What the organization keeps of a pooled line: what no program takes when none has MTDC (`unallocated:`), or, in
 * older results, what the indirect cost rates under- or over-recovered (`unrecovered:`, before
 * cyc-seattle/platform#498) or other revenue covered (`offset:`, before cyc-seattle/platform#296).
 */
const KEPT = ["unallocated:", "unrecovered:", "offset:"];
const keptPrefix = (line: Pick<PlanLine, "key">) => KEPT.find((p) => line.key.startsWith(p));

/** Contributions and grants by account, and fundraising expenses by account. */
export function fundraisingOf(lines: Line[]): { revenue: AccountAmount[]; costs: AccountAmount[] } {
  const fundraising = lines.filter((l) => !l.capital && isFundraising(l));
  return {
    revenue: byAccount(fundraising.filter((l) => l.revenue)),
    costs: byAccount(fundraising.filter((l) => !l.revenue)),
  };
}

/** A planned capital purchase, such as a powerboat, in the ranked list. */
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
  /** Whether the change in net assets covers it, with everything above it. */
  funded: boolean;
  note: string | null;
  link: string | null;
}

/**
 * The capital list, most needed first, then capital entered as a budget line, and the change in net assets that pays
 * for it. Results from before capital was ranked list every capital line with no rank.
 */
export function capitalList(
  results: Pick<Results, "lines" | "capital" | "totals">,
  notes: Record<string, { note: string | null; link: string | null }>,
): { items: CapitalItem[]; available_cents: number } {
  const available = results.totals.change_in_net_assets_cents;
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

/** The engine's warnings, each with the report of the plan it's about, or Operations' when it names none. */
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
    product_id?: string | null;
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
    product_id: offering.product_id ?? null,
    program_id: offering.program_id ?? null,
    program_color: offering.program_color ?? null,
    program_sort: offering.program_sort ?? null,
    starts_on: offering.starts_on,
    ends_on: offering.ends_on,
    fee_cents: offering.price_cents ?? 0,
    estimated: offering.estimated,
    capacity: offering.capacity ?? offering.estimated,
    capacity_set: offering.capacity !== null,
    days: new Set(activities.filter((a) => !AROUND.has(a.kind)).map((a) => a.date)).size,
    hours: activities.reduce((total, a) => total + onWaterMinutes(a), 0) / 60,
    cogs_rate: offering.cogs_rate,
    note: offering.note,
  };
}

/** Offerings with their allocated capacity and the enrollment they need to pay for themselves, from the results. */
export function withResults(
  offerings: ReportOffering[],
  pnl: (Pick<
    PnlRow,
    "level" | "subject_id" | "revenue_cents" | "expense_cents" | "allocated_capacity" | "breakeven_enrollment"
  > &
    Partial<Pick<PnlRow, "mtdc_cents" | "revenue_explanation" | "expense_explanation" | "breakeven_explanation">>)[],
): ReportOffering[] {
  const rows = new Map(pnl.filter((p) => p.level === "offering").map((p) => [p.subject_id, p]));
  return offerings.map((o) => {
    const row = rows.get(o.key);
    return {
      ...o,
      allocated_capacity: row?.allocated_capacity ?? null,
      breakeven: row?.breakeven_enrollment ?? null,
      revenue_cents: row?.revenue_cents ?? 0,
      expense_cents: row?.expense_cents ?? 0,
      mtdc_cents: row?.mtdc_cents ?? 0,
      revenue_explanation: row?.revenue_explanation ?? null,
      expense_explanation: row?.expense_explanation ?? null,
      breakeven_explanation: row?.breakeven_explanation ?? null,
    };
  });
}

/** Whether a line is storage: booked to the Storage account, under 7350 Occupancy/Rent (cyc-seattle/platform#251). */
export const isStorage = (line: Pick<PlanLine, "account_number" | "account_name">) =>
  line.account_number === "7351" || line.account_name === "Storage";

/** One storage cost, and who pays it: a program area, every product through indirect costs, or the organization. */
export interface StorageCost {
  payer: string;
  kind: "area" | "indirect" | "organization";
  name: string;
  cents: number;
}

/**
 * The year's storage costs, as the Storage tab shows them: what each program area pays, then what every product pays
 * as indirect costs, then what the organization keeps. Results say only what each line came to, so an indirect cost is
 * named by its line, and its total is what reached every offering.
 */
export function storageOf(lines: (Line & Pick<PlanLine, "plan">)[], plans: Plan[]): StorageCost[] {
  const costs = new Map<string, StorageCost>();
  const add = (cost: Omit<StorageCost, "cents">, cents: number) => {
    const id = `${cost.kind}|${cost.payer}|${cost.name}`;
    costs.set(id, { ...cost, cents: (costs.get(id)?.cents ?? 0) + cents });
  };
  const areaOf = new Map(plans.filter((p) => p.kind === "program_area").map((p) => [p.id, reportName(p)]));
  // What other revenue covered of a pool (`offset:` lines, before cyc-seattle/platform#296) stays in the pool's
  // indirect costs, as on Operations.
  for (const line of lines.filter((l) => !l.revenue && isStorage(l) && !l.key.startsWith("offset:"))) {
    if (isShare(line)) {
      const payer = line.pool?.name ?? "Indirect costs";
      add({ payer, kind: "indirect", name: line.name }, line.amount_cents);
      continue;
    }
    const area = line.plan ? areaOf.get(line.plan) : undefined;
    add(
      area
        ? { payer: area, kind: "area", name: line.name }
        : {
            payer: keptPrefix(line) ? "Unallocated" : "Organization",
            kind: "organization",
            name: line.name,
          },
      line.amount_cents,
    );
  }
  const order = { area: 0, indirect: 1, organization: 2 };
  return [...costs.values()].sort(
    (a, b) => order[a.kind] - order[b.kind] || a.payer.localeCompare(b.payer) || a.name.localeCompare(b.name),
  );
}
