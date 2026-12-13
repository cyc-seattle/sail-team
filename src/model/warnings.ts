// The engine's warnings grouped by kind, for the warnings section.
import type { PlanWarning } from "./reports.ts";

// Platform names each kind only by its code (`plan_result_warnings.code`), so the app names them, in a few words.
const kinds: Record<string, string> = {
  activity_without_offering: "Activity with no offering or activity block",
  area_on_non_program: "Not a program, but in a program area",
  block_date_mismatch: "Activity block on another day",
  bonus_outside_area: "Bonus outside its program area",
  bonus_program_twice: "Program named twice in a bonus",
  bonus_without_offerings: "Bonus with no offerings",
  bonus_without_revenue: "Bonus with no revenue",
  booking_cost_center: "Salaried hours not charged to one program, area or pool",
  boats_seat_too_few: "Boats seat too few",
  breakeven_above_target: "Breaks even above target",
  // Saved before platform stopped warning about it.
  capacity_below_max: "Allocated capacity below capacity",
  capital_not_asset: "Capital not on an asset account",
  // A budget line on an asset account, left out since capital goes in the capital list (cyc-seattle/platform#503).
  capital_budget_line: "Capital entered as a budget line",
  closed_date: "On a closed day",
  closed_date_in_area_plan: "Closed day in a program area's plan",
  cost_off_programs: "Cost moved off programs",
  expense_on_organization: "Cost not charged to a program",
  many_rates: "More than one set of rates",
  never_breaks_even: "Never breaks even",
  no_charter_rate: "No charter rate",
  no_cost_account: "No account for a cost",
  // Saved before platform counted boats from its asset list (cyc-seattle/platform#126).
  no_fleet_quantity: "No boat count",
  no_hourly_rate: "No hourly rate",
  // Saved before platform worked out the indirect cost rate for the year (cyc-seattle/platform#498).
  no_indirect_cost_rate: "No indirect cost rate",
  no_max_capacity: "No capacity",
  no_mtdc: "Nothing in MTDC",
  // Saved before platform split a salary over its allocated hours (cyc-seattle/platform#512).
  no_paid_hours_for_tax: "No hours a year for a tax",
  no_program_mtdc: "No program with MTDC",
  no_program_settings: "No staff level or sailors per coach",
  no_rate: "No trip rate",
  no_sailboats_per_powerboat: "No sailboats per powerboat",
  no_revenue_account: "No revenue account",
  no_indirect_costs: "No indirect costs",
  // Saved before platform renamed it no_max_capacity.
  no_sailors_per_boat: "No capacity",
  offering_in_wrong_plan: "Offering in the wrong plan",
  offering_planned_twice: "Offering planned twice",
  outside_term: "Outside its term",
  over_capacity: "Too many sailors",
  over_inventory_boats: "More boats than there are",
  // Saved before platform counted powerboats by boat class.
  over_inventory_resource: "More equipment than there is",
  payroll_tax_basis: "Payroll tax with no basis",
  pool_without_offerings: "Indirect cost pool with no offerings",
  position_double_booked: "Position double-booked",
  // Saved before platform split a salary over its allocated hours (cyc-seattle/platform#512).
  position_over_hours_a_year: "Booked past its hours a year",
  // Saved before platform split a salary by booked hours (cyc-seattle/platform#500).
  position_overbooked: "Charged more than its salary",
  product_without_offerings: "Product with no offerings",
  program_area_without_offerings: "Program area with no offerings",
  program_without_area: "Program with no program area",
  revenue_account_differs: "Revenue account ignored",
  salary_not_allocated: "Salary with no hours charged",
  short_of_boats: "Too few boats",
  short_of_powerboats: "Too few powerboats",
  short_of_staff: "Too few staff",
  trip_without_staff: "Trip with no staff",
  unallocated_activity: "Activity with no staff",
  unknown_block: "Missing activity block",
  unknown_bonus_term: "Bonus in a missing term",
  unknown_cost_center: "Charged to something missing",
  unknown_offering: "Missing offering",
  unknown_position: "Missing position",
  unknown_product: "Missing product",
  unknown_resource: "Missing boat or equipment",
  unknown_staff_level: "Staff level with no rate",
  unknown_term: "Missing term",
};

/** What a kind of warning is called, or its code in words for a kind the app doesn't know yet. */
export function kindName(code: string): string {
  const words = code.replaceAll("_", " ");
  return kinds[code] ?? words.charAt(0).toUpperCase() + words.slice(1);
}

/** Where a warning also shows in place: on a calendar day, its program, its offering, or only in the warnings table. */
export type WarningPlace = "day" | "program" | "offering" | "list";

// About a program's settings or its product, named by the product's id.
const programCodes = new Set([
  "no_indirect_cost_rate",
  "program_without_area",
  "revenue_account_differs",
  "no_revenue_account",
  "product_without_offerings",
  "no_sailboats_per_powerboat",
]);
// About an offering's break even or allocated capacity, named by the offering's key.
const offeringCodes = new Set(["breakeven_above_target", "never_breaks_even", "capacity_below_max"]);
// About an activity block, a trip, or an activity, on its date, though they're data.
const dayCodes = new Set(["no_charter_rate", "trip_without_staff", "no_program_settings"]);

export function placeOf(w: PlanWarning): WarningPlace {
  if (w.date && w.area !== "non-program" && (w.category === "allocation" || dayCodes.has(w.code))) {
    return "day";
  }
  if (w.subject && programCodes.has(w.code)) {
    return "program";
  }
  if (w.subject && offeringCodes.has(w.code)) {
    return "offering";
  }
  return "list";
}

/**
 * Whether it counts the organization's own boats, which every program area's blocks share, so it's looked into on the
 * plan's Calendar, where every area's blocks are, not in one area's report: more boats out than there are, too few
 * sailboats, and too few powerboats if every offering fills. Too few powerboats for the sailors expected is one block's.
 */
export const isFleet = (w: Pick<PlanWarning, "code" | "severity">) =>
  w.code === "over_inventory_boats" ||
  w.code === "short_of_boats" ||
  (w.code === "short_of_powerboats" && w.severity === "warning");

/** Each problem once: the engine repeats one about boats in every plan whose blocks it counts. */
export function distinct(warnings: PlanWarning[]): PlanWarning[] {
  const seen = new Set<string>();
  return warnings.filter((w) => {
    const id = [w.code, w.date, w.subject, w.message].join("|");
    if (seen.has(id)) {
      return false;
    }
    seen.add(id);
    return true;
  });
}

/** Errors first, then by date, a warning about no one date first. */
export const bySeverity = (a: PlanWarning, b: PlanWarning) =>
  (a.severity === b.severity ? 0 : a.severity === "error" ? -1 : 1) || (a.date ?? "").localeCompare(b.date ?? "");

/** The worst severity among them, or null when there are none. */
export const worstOf = (warnings: PlanWarning[]) =>
  warnings.length === 0 ? null : warnings.some((w) => w.severity === "error") ? "error" : "warning";

/** How many errors and warnings, in words: "1 error, 5 warnings". */
export function warningCount(warnings: PlanWarning[]): string {
  const errors = warnings.filter((w) => w.severity === "error").length;
  const rest = warnings.length - errors;
  return [
    errors > 0 && `${errors} ${errors === 1 ? "error" : "errors"}`,
    rest > 0 && `${rest} ${rest === 1 ? "warning" : "warnings"}`,
  ]
    .filter(Boolean)
    .join(", ");
}

/** The warnings about one row, which name its key as their subject. None for a row with no key. */
export const about = (warnings: PlanWarning[], key: string | null | undefined) =>
  key ? warnings.filter((w) => w.subject === key) : [];

/** The warnings shown on a program: about its settings or its product. */
export const programWarnings = (warnings: PlanWarning[], programId: string | null | undefined) =>
  programId ? warnings.filter((w) => placeOf(w) === "program" && w.subject === programId) : [];

/** A warning about a capital purchase, which shows on its row in Capital purchases, not in a list of warnings. */
export const isCapital = (w: Pick<PlanWarning, "code">) => w.code.startsWith("capital_");

/** One kind of problem in one plan, with every date it's on: one row of the warnings table. */
export interface WarningGroup {
  key: string;
  code: string;
  severity: PlanWarning["severity"];
  /** Each of its warnings, by date. */
  warnings: PlanWarning[];
}

/**
 * Warnings of a kind in a plan as one group, since the engine warns about the same shortage once a day, so a plan can
 * have hundreds. Errors first, then the biggest groups.
 */
export function groupsOf(warnings: PlanWarning[]): WarningGroup[] {
  const groups = new Map<string, WarningGroup>();
  for (const w of distinct(warnings)) {
    // One about the organization's boats is on each block out at once, in each one's area, but it's one problem.
    const key = [w.severity, w.code, isFleet(w) ? "" : w.area].join("|");
    const group = groups.get(key) ?? { key, code: w.code, severity: w.severity, warnings: [] };
    group.warnings.push(w);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, warnings: g.warnings.sort(bySeverity) }))
    .sort(
      (a, b) =>
        (a.severity === b.severity ? 0 : a.severity === "error" ? -1 : 1) ||
        b.warnings.length - a.warnings.length ||
        kindName(a.code).localeCompare(kindName(b.code)),
    );
}

const weekdays = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fullDay = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

/**
 * A group's dates in words: each of up to three ("Sat, Mar 6 and Sun, Mar 7"), "Fridays, Mar 5 to Nov 5" when more
 * fall on three weekdays or fewer, or just "Mar 1 to Nov 14". Empty when none has a date.
 */
export function datesOf(warnings: Pick<PlanWarning, "date">[]): string {
  const dates = [...new Set(warnings.flatMap((w) => (w.date ? [w.date] : [])))].sort();
  if (dates.length === 0) {
    return "";
  }
  const days = dates.map((d) => new Date(`${d}T00:00:00Z`));
  const first = days[0]!;
  const last = days.at(-1)!;
  // A few are listed, since a range would read as every day in it.
  if (dates.length <= 3) {
    const each = days.map((d) => fullDay.format(d));
    return each.length === 1 ? each[0]! : `${each.slice(0, -1).join(", ")} and ${each.at(-1)}`;
  }
  const range = `${monthDay.format(first)} to ${monthDay.format(last)}`;
  const on = [...new Set(days.map((d) => d.getUTCDay()))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (on.length > 3) {
    return range;
  }
  const names = on.map((d) => weekdays[d]);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `${list}, ${range}`;
}
