import type {
  PlanBonusOwner,
  PlanBudgetLine,
  PlanClosedDate,
  PlanLaborLine,
  PlanOffering,
  PlanPayrollTax,
  PlanRevenueCharge,
  PlanSalariedPosition,
  PlanStaffLevel,
} from "@cyc-seattle/platform/planning";

/** A plan row as the reports list it, by its `id`. */
export interface Keyed {
  key: string;
}

/** One of the year's standard prices, such as Lodging, a night, which an activity's cost can be at. */
export interface Rate extends Keyed {
  name: string;
  /** For one. */
  amount_cents: number;
  /** What it's for, as it reads after a number, such as "nights". */
  unit: string;
  /** Whether it's a row of its own, which can be changed, and not one of the two columns the rates were. */
  listed: boolean;
}

/**
 * The year's rates from `plan_rates`, as a row for each price, or as the one row of lodging and mileage it was
 * before platform made them a list (cyc-seattle/platform#493), keyed by those fields so their warnings still show.
 */
export function ratesOf(rows: Record<string, unknown>[]): Rate[] {
  const cents = (v: unknown) => (typeof v === "number" ? v : null);
  const rates = rows.flatMap((r): Rate[] => {
    if (typeof r["name"] === "string" && cents(r["amount_cents"]) !== null) {
      const unit = typeof r["unit"] === "string" ? r["unit"] : "";
      return [{ key: String(r["id"]), name: r["name"], amount_cents: cents(r["amount_cents"])!, unit, listed: true }];
    }
    return [
      ["lodging_per_night_cents", "Lodging, a night", "nights"],
      ["mileage_rate_cents", "Mileage, a mile", "miles"],
    ].flatMap(([field, name, unit]) =>
      cents(r[field!]) === null
        ? []
        : [{ key: field!, name: name!, amount_cents: cents(r[field!])!, unit: unit!, listed: false }],
    );
  });
  return rates.sort((a, b) => a.name.localeCompare(b.name));
}

/** The rates the Operations Plan sets for the year, which every plan's numbers come from. */
export interface OperationsAssumptions {
  /** The year's standard prices, which an activity's cost can be at. */
  rates: Rate[];
  /** Each payroll tax, in the plan's order: a share of wages, or an amount for each hour worked, such as L&I. */
  payrollTaxes: (Pick<PlanPayrollTax, "name" | "wage_share" | "hourly_cents"> & Keyed)[];
  /** Each staff level's rate, by role, then grade, keyed by its plan row; `id` is the catalog's level. A volunteer's is 0. */
  staffLevels: (Pick<PlanStaffLevel, "hourly_rate_cents"> & Keyed & { id: string; name: string })[];
  /** Each salaried position, whose salary is split over the hours booked to it and the hours it coaches on salary. */
  positions: (Pick<PlanSalariedPosition, "name" | "annual_salary_cents"> &
    Keyed & {
      /** What it's paid an hour to coach an offering that pays it by the hour. */
      hourly_coaching_rate_cents: number | null;
    })[];
  charges: (Pick<PlanRevenueCharge, "name" | "rate" | "product_kinds" | "note"> &
    Keyed & {
      /** Whether it counts in MTDC, which its account sets. */
      in_mtdc: boolean;
      account: Account;
    })[];
  /** Each boat class's rates for the year: fuel and upkeep for each hour one of CSC's boats is on the water. */
  boatRates: {
    key: string;
    boat_class: string;
    /** Its boat class's id, which the engine's warnings about the class name. */
    boat_class_id?: string;
    fuel_per_hour_cents: number | null;
    maintenance_per_boat_hour_cents: number;
  }[];
  /**
   * Who provides boats, such as CSC, a charter company or participants (cyc-seattle/platform#532), each with what one
   * of its boats of a class costs a day. A class with no cost a day is free.
   */
  boatProviders: (Keyed & {
    name: string;
    /** Its boats are CSC's own, which count against Inventory and cost upkeep. */
    owned_by_organization: boolean;
    rates: (Keyed & { boat_class: string; per_day_cents: number })[];
  })[];
  /** Every plan's bonuses. */
  bonuses: Bonus[];
  fixedCosts: FixedCost[];
  staffTime: StaffTime[];
  salariedHours: SalariedHours[];
  /** What salaried hours can be charged to, in that order: the programs, the program areas, and the pools. */
  bookingTargets: BookingTarget[];
  closedDays: (Pick<PlanClosedDate, "date" | "name"> & Keyed)[];
}

/** A bonus on some programs' bonus bases, each with its own rates (cyc-seattle/platform#498). */
export type Bonus = Pick<PlanBonusOwner, "role_name"> &
  Keyed & {
    programs: BonusProgram[];
    account: Account;
    /** The salaried position it pays, if any. */
    position: string | null;
    /** The one term it's paid for, or null when it's paid for each term its programs run in. */
    term: string | null;
  };

/** One of a bonus's programs: its share of the program's bonus base, and the set charge on its MTDC for shared costs. */
export interface BonusProgram extends Keyed {
  program: string;
  bonus_rate: number;
  shared_cost_rate: number;
}

/**
 * A budget line, with what it's charged to: a pool, an offering, a product, a program area, or CSC. Most are fixed
 * costs or indirect costs; one on a revenue account, such as a gala's gifts, is revenue.
 */
export type FixedCost = Pick<PlanBudgetLine, "name" | "amount_cents" | "note"> &
  Keyed & {
    /** Whether it counts in MTDC, which its account sets. */
    in_mtdc: boolean;
    account: Account;
    charged_to: string;
    revenue: boolean;
  };

/** Hourly staff time outside the programs, such as boat repairs. */
export type StaffTime = Pick<PlanLaborLine, "name" | "hours" | "note"> &
  Keyed & {
    staff_level: string | null;
    /** Its staff level's id, which a Plan Writer changes. */
    staff_level_id?: string | null;
    account: Account;
    charged_to: string;
  };

/** Hours of a salaried position booked to a program or a program area. */
export interface SalariedHours {
  key: string;
  position: string;
  /** The position's row. */
  position_id: string;
  /** The program, program area, or indirect cost pool, such as Management and general. */
  booked_to: string;
  /** Which of them it is, or null when it names none. */
  target: Pick<BookingTarget, "kind" | "id"> | null;
  hours: number;
}

/** What a salaried position's hours can be charged to: a program, a program area, or an indirect cost pool. */
export interface BookingTarget {
  kind: "product" | "program_area" | "pool";
  id: string;
  name: string;
}

/** The field of a booking that names each kind of target. */
export const targetFields = {
  product: "product_id",
  program_area: "program_area_id",
  pool: "pool_id",
} as const satisfies Record<BookingTarget["kind"], string>;

/** An account in the chart of accounts. */
export interface Account {
  number: string | null;
  name: string;
}

/** An account as people know it: its number and name. */
export const accountName = (a: Account) => (a.number ? `${a.number} ${a.name}` : a.name);

/** The sailors an offering plans for, as the engine counts them: its target enrollment. */
export const plannedEnrollment = (offering: Pick<PlanOffering, "target_enrollment">): number | null =>
  offering.target_enrollment;

const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2 });

/** A share as a percentage: `0.0525` → `5.25%`. */
export function formatShare(share: number): string {
  return percent.format(share);
}

/** Each kind of product a charge can apply to, by what it's called. */
export const productKinds: Record<string, string> = {
  program: "programs",
  charter: "charters",
  storage_lease: "storage",
  merchandise: "merchandise",
  event_hosting: "event hosting",
  other: "other sales",
};

/** What a charge applies to, in words: `programs and charters`, or `everything` when it names no kinds. */
export function appliesTo(kinds: string[] | null): string {
  if (!kinds?.length) {
    return "everything";
  }
  const names = kinds.map((k) => productKinds[k] ?? k);
  return names.length <= 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`;
}

/** Accounts in the order of the chart of accounts, then by name. */
export const byAccount = <T extends { account: Account; name: string }>(rows: T[]) =>
  [...rows].sort(
    (a, b) =>
      (a.account.number ?? "￿").localeCompare(b.account.number ?? "￿", undefined, { numeric: true }) ||
      a.name.localeCompare(b.name),
  );

/** Rows grouped under what they're charged to, such as Management and general, in alphabetical order. */
export const byChargedTo = <T extends { charged_to: string }>(rows: T[]) =>
  [...new Set(rows.map((r) => r.charged_to))]
    .sort((a, b) => a.localeCompare(b))
    .map((title) => ({ title, rows: rows.filter((r) => r.charged_to === title) }));
