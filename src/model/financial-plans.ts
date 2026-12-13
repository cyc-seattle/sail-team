import type { Pnl, RevenueSource } from "@cyc-seattle/platform/planning";
import { formatDay } from "./dates.ts";
import type { Values, Whole } from "./explain.ts";
import type { BonusProgramRow } from "./values.ts";

/** A Financial Plan: the organization's plan for a year, a draft, frozen, or a checkpoint of a draft. */
export interface FinancialPlanSummary {
  id: string;
  organization_id: string;
  fiscal_year: number;
  name: string;
  /** Its note, a one-line comment such as "Reviewed with the board": at most 280 characters, inline markdown. */
  note: string | null;
  /**
   * A draft's plans change; a frozen one's never do, though its name, note, and active date can. A checkpoint is a
   * copy of its draft, its `parent`, saved with a note, and never changes (cyc-seattle/platform#547).
   */
  status: "draft" | "frozen" | "checkpoint";
  /**
   * The day a Plan Admin made it active from, or none. The plan in force on a day is the one for its year with
   * the latest date on or before it (cyc-seattle/platform#251). A draft can be active.
   */
  effective_from: string | null;
  frozen_at: string | null;
  frozen_by: string | null;
  /** The Financial Plan it started as a copy of. */
  parent: { id: string; name: string } | null;
  /** When it was archived, which hides it from Planning's list. Never the plan in force. */
  archived_at: string | null;
  /** Who added it, or saved the checkpoint, and when. Empty for one added before platform recorded them. */
  user_created: string | null;
  date_created: string | null;
}

/** When a Financial Plan is in force: now, from a later date, or over a span that's past. */
export interface InForce {
  when: "now" | "later" | "past";
  /** The day it's active from, as `YYYY-MM-DD`. */
  from: string;
  /** The last day it's in force, the day before the next plan's date, or none while no later plan is dated. */
  to: string | null;
}

/**
 * When a plan is active, in words: "Since Jul 1, 2026", "From Sep 1, 2026", "Mar 1, 2026 to Jun 30, 2026". Beside a
 * plan's name, `activeText` says "Active" first.
 */
export function inForceText({ when, from, to }: InForce): string {
  if (when === "later") {
    return `From ${formatDay(from)}`;
  }
  return when === "past" ? `${formatDay(from)} to ${formatDay(to!)}` : `Since ${formatDay(from)}`;
}

/** "Active since Jul 1, 2026", "Active from Sep 1, 2026", "Active Mar 1, 2026 to Jun 30, 2026". */
export const activeText = (inForce: InForce) => {
  const text = inForceText(inForce);
  return `Active ${inForce.when === "past" ? text : text[0]!.toLowerCase() + text.slice(1)}`;
};

/** The day before `date`, both as `YYYY-MM-DD`. */
function dayBefore(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Today in Seattle, as `YYYY-MM-DD`. */
export const today = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now);

type Dated = { id: string; organization_id: string; fiscal_year: number; effective_from: string | null };

/**
 * When each of these Financial Plans is in force, by id, on `day`. Within an organization's year, a plan with a date is
 * in force from it until the next plan's date. Platform works the same out in its `planInForce`.
 */
export function inForce(sets: Dated[], day: string): Map<string, InForce> {
  const result = new Map<string, InForce>();
  const years = new Map<string, Dated[]>();
  for (const set of sets) {
    if (set.effective_from == null) {
      continue;
    }
    const year = `${set.organization_id}|${set.fiscal_year}`;
    years.set(year, [...(years.get(year) ?? []), set]);
  }
  for (const dated of years.values()) {
    const ordered = [...dated].sort((a, b) => a.effective_from!.localeCompare(b.effective_from!));
    ordered.forEach((set, i) => {
      const from = set.effective_from!;
      const next = ordered[i + 1]?.effective_from ?? null;
      const when = from > day ? "later" : next !== null && next <= day ? "past" : "now";
      result.set(set.id, { when, from, to: next === null ? null : dayBefore(next) });
    });
  }
  return result;
}

/** The release a plan's results were calculated with, without the engine's hash: "3.0.0" from "3.0.0+engine.<hash>". */
export const platformRelease = (version: string | null) => (version ? version.split("+engine.")[0]! : null);

/** The hash of the engine's code in a version, which changes only when the engine does, whatever the release. */
const engineHash = (version: string | null) => version?.split("+engine.")[1] ?? null;

/** A Financial Plan as the Planning page lists it, with its totals once platform has calculated them. */
export interface ListedPlan {
  id: string;
  name: string;
  year: number;
  /** Never a checkpoint, which only its draft lists. */
  status: Exclude<FinancialPlanSummary["status"], "checkpoint">;
  /** When it's in force, or null when it's never been made active. */
  in_force: InForce | null;
  frozen_at: string | null;
  /** Who froze it, by name. Null when the person looking can't read it. */
  frozen_by: string | null;
  parent: { id: string; name: string } | null;
  archived: boolean;
  /** Its checkpoints, newest first, which keep a draft from being deleted. */
  checkpoints: Checkpoint[];
  /** Its note, a one-line comment such as "Reviewed with the board", in inline Markdown, so it can link. */
  note: string | null;
  /** The release that calculated its results, draft or frozen, such as "3.0.0". Null until it has some that record one. */
  platform: string | null;
  warnings: number;
  /** Null until platform has calculated them. Revenue, expenses, and the net change in cash, after capital purchases. */
  revenue_cents: number | null;
  expense_cents: number | null;
  cash_cents: number | null;
}

/** A checkpoint of a draft, as its draft lists it. */
export interface Checkpoint {
  id: string;
  /** What it was saved before, such as "Before Summer staffing changes". */
  note: string | null;
  saved_at: string | null;
  /** Who saved it, by name. Null when the person looking can't read it. */
  saved_by: string | null;
  warnings: number;
  /** Null until platform has calculated them. */
  revenue_cents: number | null;
  expense_cents: number | null;
  cash_cents: number | null;
}

/**
 * The organization's totals in a Financial Plan, which the plan list shows. The Overview adds its own up from the
 * lines, by source and by function.
 */
export interface Totals {
  /** Every revenue line, with sales net of cost of goods sold. */
  revenue_cents: number;
  /** Every expense line but cost of goods sold. */
  expenses_cents: number;
  /** Revenue less expenses. */
  change_in_net_assets_cents: number;
  /** Spent on something lasting, such as a powerboat. */
  capital_purchases_cents: number;
  /** Change in net assets less capital purchases. */
  net_change_in_cash_cents: number;
}

/** The year's indirect costs, allocated to the program offerings by their share of MTDC (cyc-seattle/platform#498). */
export interface IndirectTotals {
  indirect_cents: number;
  /** Every program offering's MTDC. */
  program_mtdc_cents: number;
  /** Indirect costs ÷ programs' MTDC, as platform calculated it. Null with no program MTDC. */
  indirect_cost_rate: number | null;
}

/** One plan in a Financial Plan: its Operations Plan, or a program area's Program Plan. */
export interface Plan {
  id: string;
  kind: "program_area" | "operations";
  program_area_id: string | null;
  area_name: string | null;
  /** Short notes for the planning agent, each in inline markdown. */
  notes: string[] | null;
}

/**
 * One cost or revenue line, with its plain name, its account, whether that account is revenue, and the plan it's
 * charged in.
 */
export interface PlanLine {
  /** Its row's id, which a bonus base's lines name. */
  id?: string;
  /** The engine's key for it, such as `pool:<pool key>:<the line's key>` for an offering's indirect costs. */
  key: string;
  name: string;
  account_number: string | null;
  account_name: string;
  /** The account it's under in the chart of accounts, such as 7200 Payroll for 7220 Hourly wages, when it names one. */
  account_parent?: { number: string | null; name: string } | null;
  /** What it's charged to: an offering's key, for most lines. */
  cost_center_id: string | null;
  cost_center_type: "offering" | "product" | "program_area" | "pool" | "fundraising" | "org";
  amount_cents: number;
  revenue: boolean;
  /** On an asset account: a capital purchase, such as a powerboat. */
  capital: boolean;
  /**
   * Why an expense is spent: running programs, managing the club, or fundraising. Revenue and cost of goods sold have
   * none, though results calculated before cyc-seattle/platform#478 gave them one.
   */
  function: "program" | "management" | "fundraising" | null;
  /**
   * Where revenue comes from, by the top line of its account's Form 990 line. Null for anything but revenue, or an
   * account with no Part VIII line.
   */
  source: RevenueSource | null;
  /** On the organization's cost of goods sold account, which is netted from sales. */
  cogs: boolean;
  /** Whether its account counts in MTDC, which indirect costs are allocated by. Results read before it say nothing. */
  in_mtdc?: boolean;
  /**
   * For indirect costs, and what the rates under- or over-recover, the pool whose line it is, with its name, unless
   * the pool is gone. Results calculated before cyc-seattle/platform#478 may have none.
   */
  pool: { id: string; name: string | null } | null;
  /** Its kind, the same on every offering, which lines added up across offerings are grouped by. None in older results. */
  kind?: string | null;
  /** What its amount is calculated from (cyc-seattle/platform#554). None in results from before platform stored them. */
  values?: Values | null;
  /** Platform's words for how it's calculated, shown whole only where it has no values, and never read. */
  explanation: string | null;
  plan: string | null;
}

/** The term a row is for, as it was when platform calculated the row. All null for offerings in no term. */
export interface ResultTerm {
  /** The Operations Plan's key for it. */
  term_id: string | null;
  /** Such as Summer, without the year. */
  term_name: string | null;
  term_starts_on: string | null;
}

/**
 * One offering's, product's, or program area's P&L, with the plan it's charged in. A `program_area_term` row is an
 * area's offerings in one term, or in none.
 */
export interface PnlRow extends ResultTerm {
  level: Pnl["level"] | "program_area_term";
  subject_id: string;
  name: string;
  revenue_cents: number;
  expense_cents: number;
  /** Its MTDC, which its share of indirect costs is by. */
  mtdc_cents?: number;
  enrollment: number;
  days: number;
  sailor_days: number;
  /** The most participants an offering's allocated boats can seat. Null for a product or program area. */
  allocated_capacity: number | null;
  /** The fewest enrollments at which an offering pays for itself. Null when it doesn't even when full. */
  breakeven_enrollment: number | null;
  /** Its programs' MTDC ÷ every program's, which its indirect costs are a share of. None in older results. */
  indirect_share_percent?: number | null;
  /** Revenue and costs at break even, or at capacity when it never breaks even, and at one enrollment fewer. */
  breakeven_revenue_cents?: number | null;
  breakeven_costs_cents?: number | null;
  short_revenue_cents?: number | null;
  short_costs_cents?: number | null;
  /** Platform's words for how its break even is found, shown whole only in results with no values for it. */
  breakeven_explanation?: string | null;
  /** Its activities' hours, start to end. None in results from before platform stored them (cyc-seattle/platform#538). */
  activity_hours?: number | null;
  plan: string | null;
}

/** One of the engine's warnings, about a plan and a date when it names them. */
export interface ResultWarning {
  code: string;
  message: string;
  /** Allocation: the blocks break a limit, or run on a closed day. Data: a row is missing or wrong. */
  category: "allocation" | "data" | null;
  /** Error: the plan can't run as allocated for the sailors expected. None in results from before platform set it. */
  severity: "warning" | "error" | null;
  /** The key of the row it's about, such as a product's id or a boat class's name. None in older results. */
  subject_id: string | null;
  plan: string | null;
  date: string | null;
}

/** A bonus owner's bonus for one term, such as the Performance Director's in Spring. */
export interface ResultBonus {
  /** Its row's id, which its programs and lines name. */
  id?: string;
  /** Its owner, whose share each offering's `bonus:<owner>` line is. */
  owner: string;
  /** The owner's role, such as Performance Director. */
  name?: string;
  /** Its term's name, such as Spring, or null for the year. */
  term_name?: string | null;
  /** The term it's paid on, or null for the offerings in no term, whose bonus is worked out on the year. */
  term_id: string | null;
  bonus_cents: number;
  /** Its programs' bonus rate, or null when they differ. 0.9 is 90%. */
  bonus_rate: number | null;
  /** The bonus base it's figured on: its programs' net after their shared costs. */
  net_cents: number;
}

/** One program's part of a bonus: its bonus base, its shared costs, and its part of the bonus (cyc-seattle/platform#552). */
export interface ResultBonusProgram extends Omit<BonusProgramRow, "id"> {
  /** Its part of the bonus, which its offerings' bonus lines are shares of. */
  part: Whole;
  /** Its shared costs, which its offerings' are shares of. */
  shared: Whole;
}

/** What a bonus base counts of one line on its offerings, and why it leaves out the rest. */
export interface ResultBonusLine {
  /** Its bonus's id. */
  bonus: string;
  /** The line's id, or null for an offering's shared costs with no indirect cost lines to split them over. */
  line: string | null;
  /** For a row with no line, the offering whose shared costs it is. */
  offering?: string | null;
  /** For an indirect cost, its part of the shared costs, which the base takes in its place. */
  counted_cents: number;
  /** For an indirect cost's part, the share of its offering's shared costs it is. */
  counted?: Values | null;
  /** Why the base leaves out the rest of the line, when it leaves out any. */
  left_out_reason?: "scholarship" | "owner_pay" | "owner_pay_taxes" | "indirect_costs" | "bonus" | null;
}

/** One planned capital purchase, in the order platform ranks them, with how far the year's money goes. */
export interface CapitalResult {
  rank: number;
  /** The capital item's key, or for capital entered as a budget line, that line's. */
  key: string;
  name: string;
  amount_cents: number;
  /** Its amount and every amount ranked above it. */
  running_cents: number;
  /** Whether the change in net assets covers its running total. */
  funded: boolean;
}

export interface Results {
  calculated_at: string | null;
  /** The engine that calculated them. None in results from before platform recorded it. */
  platform_version: string | null;
  totals: Totals;
  /** The year's indirect costs and the programs' MTDC they're allocated by. None in results from before platform stored them. */
  indirect: IndirectTotals | null;
  pnl: PnlRow[];
  lines: PlanLine[];
  warnings: ResultWarning[];
  /** None in results calculated before capital was ranked. */
  capital: CapitalResult[];
  /** None in results calculated before platform stored bonuses. */
  bonuses: ResultBonus[];
  /** Each bonus's programs, and what its base counts of each line. None in results from before cyc-seattle/platform#552. */
  bonus_programs: ResultBonusProgram[];
  bonus_lines: ResultBonusLine[];
}

/**
 * Whether a draft's numbers came from another engine than the one platform runs now, such as before a new one
 * deployed. A new release with the same engine doesn't count. Platform never works them out again on its own, and a
 * frozen plan's never change. False while `engine` is unknown.
 */
export const fromOlderEngine = (
  plan: { set: Pick<FinancialPlanSummary, "status">; results: Pick<Results, "platform_version"> | null },
  engine: string | null | undefined,
) =>
  plan.set.status === "draft" &&
  !!plan.results &&
  !!engine &&
  (plan.results.platform_version === null || engineHash(plan.results.platform_version) !== engineHash(engine));

/** How long a Financial Plan's numbers may be missing before the page says they couldn't be calculated. */
export const stuckAfterMs = 30_000;

/**
 * How often to check when a Financial Plan's numbers were last calculated, in milliseconds, or false not to. Platform
 * calculates a draft's numbers about a second after each change, wherever it's made, so a draft is checked every few
 * seconds, and one whose numbers are missing sooner, until they arrive. A frozen one's numbers never change once
 * they're in, and a checkpoint's are worked out once, when it's saved.
 */
export function refreshEvery(
  plan: { set: Pick<FinancialPlanSummary, "status">; results: Results | null } | null | undefined,
  stuck: boolean,
): number | false {
  if (!plan) {
    return false;
  }
  if (!plan.results) {
    return stuck ? 5_000 : 2_000;
  }
  return plan.set.status === "draft" ? 5_000 : false;
}

/**
 * Whether a Financial Plan's numbers, and so its inputs, have changed since they were read: when platform last
 * calculated them differs from when the ones read were. A stamp read before them says nothing new.
 */
export function changedSince(
  plan: { results: Pick<Results, "calculated_at"> | null },
  readAt: number,
  stamp: { value: string | null | undefined; readAt: number },
): boolean {
  return stamp.value !== undefined && stamp.readAt >= readAt && stamp.value !== (plan.results?.calculated_at ?? null);
}
