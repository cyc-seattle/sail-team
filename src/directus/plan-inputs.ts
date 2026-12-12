import type {
  PlanActivity,
  PlanBonusOwner,
  PlanActivityBoats,
  PlanActivityStaff,
  PlanBudgetLine,
  PlanClosedDate,
  PlanLaborLine,
  PlanOffering,
  PlanProgram,
  PlanPayrollTax,
  PlanRevenueCharge,
  PlanSalariedPosition,
  PlanStaffLevel,
  StaffLevel,
} from "@cyc-seattle/platform/planning";
import { sortStaffLevels } from "@cyc-seattle/platform/planning";
import { byStart, type Term } from "@/model/terms";
import { queryOptions } from "@tanstack/react-query";
import {
  plannedEnrollment,
  ratesOf,
  type Bonus,
  type FixedCost,
  type BookingTarget,
  type OperationsAssumptions,
  type SalariedHours,
  type StaffTime,
} from "@/model/assumptions";
import { type FinancialPlanSummary, type Plan } from "@/model/financial-plans";
import { engineRows } from "@/model/plan-data";
import { reportKey, reportName, reportOffering, type ProgramSettings, type ReportOffering } from "@/model/reports";
import { blockName, scheduleOf, type BlockParts, type ScheduleBlock } from "@/model/schedule";
import { readAll } from "./plans.ts";

/** A table's rows in some plans, decimals as numbers. */
async function rowsOf<T>(table: string, planIds: string[], fields = ["*"]): Promise<T[]> {
  if (planIds.length === 0) {
    return [];
  }
  return engineRows(table, await readAll(table, { plan_id: { _in: planIds } }, fields)) as T[];
}

const byName = <T extends { name: string }>(rows: T[]) => [...rows].sort((a, b) => a.name.localeCompare(b.name));

type Account = { number: string | null; name: string };
const accountFields = ["account_id.number", "account_id.name"];
/** An account with whether its costs count in MTDC, which is set on the account, not on each line. */
type MtdcAccount = Account & { included_in_mtdc: boolean };
const mtdcAccountFields = [...accountFields, "account_id.included_in_mtdc"];

/** What a cost or labor line is charged to, by name: a pool, an offering, a product, a program area, or CSC. */
type ChargedTo = (row: { cost_center_type: string; cost_center_id: string | null }) => string;

type CostRow<T> = T & {
  plan_id: string;
  cost_center_type: string;
  cost_center_id: string | null;
  account_id: Account;
};

type BudgetRow = CostRow<Pick<PlanBudgetLine, "id" | "name" | "amount_cents" | "note">> & {
  account_id: MtdcAccount & { type: string };
};
type LaborRow = CostRow<Pick<PlanLaborLine, "id" | "name" | "hours" | "note">> & {
  staff_level_id: (Named & { id: string }) | null;
};

/** A row's staff level, read through its link to the catalog. */
type Named = { name: string };

/** A row another links to, with its name. */
type Row = { id: string; name: string };

/** A plan's rate for a staff level, with the level, its role and its grade from the catalog. */
type StaffLevelRow = Pick<PlanStaffLevel, "id" | "hourly_rate_cents"> & {
  staff_level_id: Pick<StaffLevel, "id" | "name" | "grade"> & {
    role_id: { id: string; name: string; sort: number | null };
  };
};

type BonusRow = Pick<PlanBonusOwner, "id" | "role_name" | "position_id"> & {
  account_id: Account;
  term_id: { name: string | null } | null;
};

/** The plan's staff levels with their rates, by role, then grade, as planning lists them. */
function staffLevelsInOrder(rows: StaffLevelRow[]): OperationsAssumptions["staffLevels"] {
  const levels = rows.map((r) => ({ ...r.staff_level_id, role_id: r.staff_level_id.role_id.id, row: r }));
  const roles = rows.map((r) => r.staff_level_id.role_id);
  return sortStaffLevels(levels, roles).map(({ id, name, row }) => ({
    key: row.id,
    id,
    name,
    hourly_rate_cents: row.hourly_rate_cents,
  }));
}

/** The Operations Plan's rates for the year, with every plan's bonuses. */
async function operationsAssumptions(
  operations: string,
  planIds: string[],
  year: number,
): Promise<Omit<OperationsAssumptions, "fixedCosts" | "staffTime" | "bookingTargets">> {
  const [
    rates,
    payrollTaxes,
    staffLevels,
    positions,
    charges,
    boatRates,
    providers,
    providerRates,
    bonuses,
    bonusProducts,
    bookings,
    closed,
  ] = await Promise.all([
    // Every field, since platform makes the rates a list (cyc-seattle/platform#493), and Directus refuses a field it
    // doesn't have.
    rowsOf<Record<string, unknown>>("plan_rates", [operations]),
    rowsOf<PlanPayrollTax>("plan_payroll_taxes", [operations], ["id", "name", "wage_share", "hourly_cents", "sort"]),
    rowsOf<StaffLevelRow>(
      "plan_staff_levels",
      [operations],
      [
        "id",
        "hourly_rate_cents",
        "staff_level_id.id",
        "staff_level_id.name",
        "staff_level_id.grade",
        "staff_level_id.role_id.id",
        "staff_level_id.role_id.name",
        "staff_level_id.role_id.sort",
      ],
    ),
    rowsOf<PlanSalariedPosition>(
      "plan_salaried_positions",
      [operations],
      ["id", "name", "annual_salary_cents", "hourly_coaching_rate_cents"],
    ),
    rowsOf<PlanRevenueCharge & { account_id: MtdcAccount }>(
      "plan_revenue_charges",
      [operations],
      ["*", ...mtdcAccountFields],
    ),
    rowsOf<{
      id: string;
      boat_class_id: { id: string; name: string };
      maintenance_per_boat_hour_cents: number;
      fuel_per_hour_cents?: number | null;
    }>(
      "plan_boat_rates",
      [operations],
      ["id", "maintenance_per_boat_hour_cents", "fuel_per_hour_cents", "boat_class_id.id", "boat_class_id.name"],
    ),
    rowsOf<{ id: string; name: string; owned_by_organization: boolean }>(
      "plan_boat_providers",
      [operations],
      ["id", "name", "owned_by_organization"],
    ),
    rowsOf<{ id: string; provider_id: string; boat_class_id: { name: string }; per_day_cents: number }>(
      "plan_boat_provider_rates",
      [operations],
      ["id", "provider_id", "per_day_cents", "boat_class_id.name"],
    ),
    rowsOf<BonusRow>("plan_bonus_owners", planIds, [
      "id",
      "role_name",
      "position_id",
      "term_id.name",
      ...accountFields,
    ]),
    rowsOf<{
      id: string;
      bonus_owner_id: string;
      product_id: { name: string };
      bonus_rate: number;
      shared_cost_rate: number;
    }>("plan_bonus_owner_products", planIds, [
      "id",
      "bonus_owner_id",
      "product_id.name",
      "bonus_rate",
      "shared_cost_rate",
    ]),
    rowsOf<{
      id: string;
      position_id: Row;
      product_id: Row | null;
      program_area_id: Row | null;
      pool_id: Row | null;
      hours: number;
    }>(
      "plan_salaried_bookings",
      [operations],
      [
        "id",
        "hours",
        ...["position_id", "product_id", "program_area_id", "pool_id"].flatMap((f) => [`${f}.id`, `${f}.name`]),
      ],
    ),
    rowsOf<PlanClosedDate>("plan_closed_dates", [operations], ["id", "date", "name"]),
  ]);
  const positionName = new Map(positions.map((p) => [p.id, p.name]));
  const all: Bonus[] = bonuses
    .map((b) => ({
      key: b.id,
      role_name: b.role_name,
      programs: bonusProducts
        .filter((p) => p.bonus_owner_id === b.id)
        .map((p) => ({
          key: p.id,
          program: p.product_id.name,
          bonus_rate: p.bonus_rate,
          shared_cost_rate: p.shared_cost_rate,
        }))
        .sort((x, y) => x.program.localeCompare(y.program)),
      account: { number: b.account_id.number, name: b.account_id.name },
      // A bonus naming a position that isn't there pays no one.
      position: (b.position_id && positionName.get(b.position_id)) ?? null,
      // The term with no name is the whole year, which the reports head with the year.
      term: b.term_id ? (b.term_id.name ?? String(year)) : null,
    }))
    .sort((a, b) => a.role_name.localeCompare(b.role_name));
  return {
    rates: ratesOf(rates),
    payrollTaxes: [...payrollTaxes]
      .sort((a, b) => (a.sort ?? Infinity) - (b.sort ?? Infinity) || a.name.localeCompare(b.name))
      .map(({ id, name, wage_share, hourly_cents }) => ({ key: id, name, wage_share, hourly_cents })),
    staffLevels: staffLevelsInOrder(staffLevels),
    positions: byName(positions).map((p) => ({
      key: p.id,
      name: p.name,
      annual_salary_cents: p.annual_salary_cents,
      hourly_coaching_rate_cents: p.hourly_coaching_rate_cents ?? null,
    })),
    charges: byName(charges).map(({ account_id, id, ...c }) => ({
      ...c,
      key: id,
      in_mtdc: account_id.included_in_mtdc,
      account: { number: account_id.number, name: account_id.name },
    })),
    boatRates: boatRates
      .map((b) => ({
        key: b.id,
        boat_class: b.boat_class_id.name,
        boat_class_id: b.boat_class_id.id,
        fuel_per_hour_cents: b.fuel_per_hour_cents ?? null,
        maintenance_per_boat_hour_cents: b.maintenance_per_boat_hour_cents,
      }))
      .sort((a, b) => a.boat_class.localeCompare(b.boat_class)),
    // CSC's own first, then the rest by name.
    boatProviders: [...providers]
      .sort((a, b) => Number(b.owned_by_organization) - Number(a.owned_by_organization) || a.name.localeCompare(b.name))
      .map((p) => ({
        key: p.id,
        name: p.name,
        owned_by_organization: p.owned_by_organization,
        rates: providerRates
          .filter((r) => r.provider_id === p.id)
          .map((r) => ({ key: r.id, boat_class: r.boat_class_id.name, per_day_cents: r.per_day_cents }))
          .sort((a, b) => a.boat_class.localeCompare(b.boat_class, undefined, { numeric: true })),
      })),
    bonuses: all,
    salariedHours: bookings
      .map((b): SalariedHours => {
        const [kind, target] = b.product_id
          ? (["product", b.product_id] as const)
          : b.program_area_id
            ? (["program_area", b.program_area_id] as const)
            : b.pool_id
              ? (["pool", b.pool_id] as const)
              : [null, null];
        return {
          key: b.id,
          position: b.position_id.name,
          position_id: b.position_id.id,
          booked_to: target?.name ?? "",
          target: kind && target ? { kind, id: target.id } : null,
          hours: b.hours,
        };
      })
      .sort((a, b) => a.position.localeCompare(b.position) || a.booked_to.localeCompare(b.booked_to)),
    closedDays: [...closed]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(({ id, date, name }) => ({ key: id, date, name })),
  };
}

/** When a staff or boat row is on its activity, when it's for less than all of it (cyc-seattle/platform#538). */
type RowTimes = { start_time?: string | null; end_time?: string | null };

/** The program areas' blocks, and what each activity is given. */
async function blockRows(planIds: string[]) {
  const [blocks, staff, boats, costs] = await Promise.all([
    rowsOf<{ id: string; plan_id: string; date: string; name: string }>("plan_activity_blocks", planIds, [
      "id",
      "plan_id",
      "date",
      "name",
    ]),
    rowsOf<Omit<PlanActivityStaff, "staff_level_id"> & { staff_level_id: Named | null } & RowTimes>(
      "plan_activity_staff",
      planIds,
      ["activity_id", "staff_level_id.name", "position_id", "count", "pay", "start_time", "end_time"],
    ),
    rowsOf<
      Omit<PlanActivityBoats, "boat_class_id" | "provider_id"> & {
        boat_class_id: { name: string; max_capacity: number };
        provider_id: { name: string; owned_by_organization: boolean } | null;
      } & RowTimes
    >("plan_activity_boats", planIds, [
      "*",
      "boat_class_id.name",
      "boat_class_id.max_capacity",
      "provider_id.name",
      "provider_id.owned_by_organization",
    ]),
    // Every field, since platform adds a rate and a quantity (cyc-seattle/platform#493).
    rowsOf<{
      activity_id: string;
      name: string;
      amount_cents: number | null;
      rate_id?: string | null;
      quantity?: number | null;
    }>("plan_activity_costs", planIds),
  ]);
  return { blocks, staff, boats, costs };
}

/** The names of what a cost can be charged to besides a pool or an offering, from the catalog. */
async function costCenterNames() {
  const [products, areas, organizations] = await Promise.all([
    readAll<{ id: string; name: string }>("products", undefined, ["id", "name"]),
    readAll<{ id: string; name: string }>("program_areas", undefined, ["id", "name"]),
    readAll<{ name: string }>("organizations", undefined, ["name"]),
  ]);
  const named = (rows: { id: string; name: string }[]) => new Map(rows.map((r) => [r.id, r.name]));
  return { products: named(products), areas: named(areas), organization: organizations[0]?.name ?? "" };
}

/**
 * What salaried hours can be charged to, each kind by name: the programs with an offering in the plan, its program
 * areas, and its pools.
 */
function bookingTargets(offerings: { product_id: Row }[], plans: Plan[], pools: Row[]): BookingTarget[] {
  const byName = (rows: BookingTarget[]) => [...rows].sort((a, b) => a.name.localeCompare(b.name));
  const products = new Map(offerings.map((o) => [o.product_id.id, o.product_id.name]));
  return [
    ...byName([...products].map(([id, name]) => ({ kind: "product" as const, id, name }))),
    ...byName(
      plans.flatMap((p) =>
        p.kind === "program_area" && p.program_area_id
          ? [{ kind: "program_area" as const, id: p.program_area_id, name: reportName(p) }]
          : [],
      ),
    ),
    ...byName(pools.map((p) => ({ kind: "pool" as const, id: p.id, name: p.name }))),
  ];
}

/** What a Financial Plan's reports show besides its results: what planners entered in its plans. */
export interface PlanInputs {
  /** Each plan's notes, by its report's key; the Operations Plan's under `rates`, for the Overview. */
  notes: Record<string, string[] | null>;
  /** Each program area's offerings, by its report's key. */
  offerings: Record<string, ReportOffering[]>;
  /** The Operations Plan's terms, by start date. */
  terms: Term[];
  /** What each of the Operations Plan's offerings sells, such as boat storage. */
  products: { key: string; product: string; product_id?: string }[];
  /** Each program area's programs' settings, by its report's key. */
  programs: Record<string, ProgramSettings[]>;
  operations: OperationsAssumptions | null;
  /** Each program area's blocks by date, by its report's key. */
  schedule: Record<string, ScheduleBlock[]>;
  /** Each program area's own fixed costs and staff time, by its report's key. */
  fixedCosts: Record<string, FixedCost[]>;
  staffTime: Record<string, StaffTime[]>;
  /** Each capital item's note and link, by its key. */
  capital: Record<string, { note: string | null; link: string | null }>;
}

type PlannedProduct = {
  id: string;
  name: string;
  programs: { id: string; color: string | null; sort: number | null }[];
};

const productFields = (path: string) =>
  ["id", "name", "programs.id", "programs.color", "programs.sort"].map((f) => `${path}.${f}`);

/**
 * A Financial Plan's inputs, read from the plans it holds. They're read again only when its numbers are, since platform
 * calculates those again after every change to them (`useFinancialPlan`).
 */
export const planInputsQuery = (set: Pick<FinancialPlanSummary, "id" | "fiscal_year">, plans: Plan[]) =>
  queryOptions({
    queryKey: ["plan-inputs", set.id, plans.map((p) => p.id).join(",")],
    queryFn: async (): Promise<PlanInputs> => {
      const planIds = plans.map((p) => p.id);
      const ops = plans.find((p) => p.kind === "operations");
      const [
        offerings,
        activities,
        programs,
        operations,
        budget,
        labor,
        pools,
        catalog,
        blocks,
        capitalItems,
        termRows,
      ] = await Promise.all([
        // Its product is its own, and its name and dates its planned session's; one made before either reads its
        // catalog offering's, and a plan-only one has no catalog offering (cyc-seattle/platform#430).
        rowsOf<
          Omit<PlanOffering, "offering_id" | "product_id"> & {
            product_id: PlannedProduct | null;
            plan_session_id: { name: string; starts_on: string; ends_on: string } | null;
            offering_id: { id: string; session_id: { name: string } | null; product_id: PlannedProduct } | null;
          }
        >("plan_offerings", planIds, [
          "*",
          ...productFields("product_id"),
          "plan_session_id.name",
          "plan_session_id.starts_on",
          "plan_session_id.ends_on",
          "offering_id.id",
          "offering_id.session_id.name",
          ...productFields("offering_id.product_id"),
        ]).then((rows) =>
          rows.map(({ offering_id: planned, product_id, plan_session_id, ...o }) => {
            const product = product_id ?? planned!.product_id;
            return {
              ...o,
              offering_id: planned?.id ?? null,
              name: plan_session_id?.name ?? planned?.session_id?.name ?? product.name,
              product_id: product,
              // Every plan offering has a planned session since platform's cyc0039.
              starts_on: plan_session_id?.starts_on ?? "",
              ends_on: plan_session_id?.ends_on ?? "",
            };
          }),
        ),
        rowsOf<PlanActivity>("plan_activities", planIds, [
          "id",
          "plan_id",
          "block_id",
          "offering_id",
          "date",
          "kind",
          "start_time",
          "end_time",
        ]),
        rowsOf<
          Omit<PlanProgram, "staff_level_id"> & {
            product_id: { id: string; name: string };
            staff_level_id: (Named & { id: string }) | null;
          }
        >("plan_programs", planIds, [
          "id",
          "plan_id",
          "product_id.id",
          "product_id.name",
          "staff_level_id.id",
          "staff_level_id.name",
          "sailors_per_coach",
          "sailboats_per_powerboat",
          "notes",
        ]),
        ops ? operationsAssumptions(ops.id, planIds, set.fiscal_year) : null,
        rowsOf<BudgetRow>("plan_budget_lines", planIds, [
          "plan_id",
          "id",
          "name",
          "cost_center_type",
          "cost_center_id",
          "amount_cents",
          "note",
          ...mtdcAccountFields,
          "account_id.type",
        ]),
        rowsOf<LaborRow>("plan_labor_lines", planIds, [
          "plan_id",
          "id",
          "name",
          "cost_center_type",
          "cost_center_id",
          "staff_level_id.id",
          "staff_level_id.name",
          "hours",
          "note",
          ...accountFields,
        ]),
        rowsOf<{ id: string; name: string }>("plan_pools", planIds, ["id", "name"]),
        costCenterNames(),
        blockRows(planIds),
        rowsOf<{ id: string; note: string | null; link: string | null }>("plan_capital_items", ops ? [ops.id] : [], [
          "id",
          "note",
          "link",
        ]),
        rowsOf<Omit<Term, "key"> & { id: string }>("plan_terms", ops ? [ops.id] : [], [
          "id",
          "name",
          "starts_on",
          "ends_on",
        ]),
      ]);
      const terms = byStart(termRows.map(({ id, ...t }) => ({ key: id, ...t })));
      const termName = new Map(terms.map((t) => [t.key, t.name]));
      const keyOf = new Map(plans.map((p) => [p.id, p.kind === "operations" ? "rates" : reportKey(p)]));
      const byReport = <T>(rows: (T & { plan_id: string })[]) => {
        const out: Record<string, T[]> = {};
        for (const row of rows) {
          (out[keyOf.get(row.plan_id) ?? ""] ??= []).push(row);
        }
        return out;
      };
      const named = (rows: { id: string; name: string }[]) => new Map(rows.map((r) => [r.id, r.name]));
      const centers: Record<string, Map<string, string>> = {
        pool: named(pools),
        offering: named(offerings),
        product: catalog.products,
        program_area: catalog.areas,
      };
      const chargedTo: ChargedTo = ({ cost_center_type: type, cost_center_id: key }) =>
        type === "org"
          ? catalog.organization
          : type === "fundraising"
            ? "Fundraising"
            : ((key && centers[type]?.get(key)) ?? key ?? "");
      const fixedCosts = byName(budget).map((l): FixedCost & { plan_id: string } => ({
        plan_id: l.plan_id,
        key: l.id,
        name: l.name,
        amount_cents: l.amount_cents,
        in_mtdc: l.account_id.included_in_mtdc,
        note: l.note,
        account: { number: l.account_id.number, name: l.account_id.name },
        charged_to: chargedTo(l),
        revenue: l.account_id.type === "revenue",
      }));
      const staffTime = byName(labor).map((l): StaffTime & { plan_id: string } => ({
        plan_id: l.plan_id,
        key: l.id,
        name: l.name,
        hours: l.hours,
        note: l.note,
        staff_level: l.staff_level_id?.name ?? null,
        staff_level_id: l.staff_level_id?.id ?? null,
        account: { number: l.account_id.number, name: l.account_id.name },
        charged_to: chargedTo(l),
      }));
      const ofOperations = (l: { plan_id: string }) => l.plan_id === ops?.id;
      const positionName = new Map(operations?.positions.map((p) => [p.key, p.name]));
      const priceOf = new Map(operations?.rates.map((r) => [r.key, r]));
      const parts: BlockParts = {
        staff: blocks.staff.map((s) => ({
          activity_id: s.activity_id,
          staff_level: s.staff_level_id?.name ?? null,
          position: (s.position_id && positionName.get(s.position_id)) ?? null,
          count: s.count,
          pay: s.pay,
          start_time: s.start_time ?? null,
          end_time: s.end_time ?? null,
        })),
        boats: blocks.boats.map((b) => ({
          activity_id: b.activity_id,
          boat_class: b.boat_class_id.name,
          max_capacity: b.boat_class_id.max_capacity,
          count: b.count,
          provider: !b.provider_id || b.provider_id.owned_by_organization ? null : b.provider_id.name,
          start_time: b.start_time ?? null,
          end_time: b.end_time ?? null,
        })),
        costs: blocks.costs.map((c) => {
          const rate = c.rate_id == null ? undefined : priceOf.get(c.rate_id);
          return rate === undefined
            ? { activity_id: c.activity_id, name: c.name, amount_cents: c.amount_cents ?? 0, at: null }
            : {
                activity_id: c.activity_id,
                name: c.name,
                amount_cents: Math.round((c.quantity ?? 1) * rate.amount_cents),
                at: { quantity: c.quantity ?? 1, unit: rate.unit, rate_cents: rate.amount_cents },
              };
        }),
      };
      const ofPlan = <T extends { plan_id: string }>(rows: T[], m: Plan) => rows.filter((r) => r.plan_id === m.id);
      const knownNames = (m: Plan) => [
        reportName(m),
        ...ofPlan(programs, m).map((p) => p.product_id.name),
        ...ofPlan(offerings, m).flatMap((o) => [o.name, o.product_id.name]),
      ];
      return {
        notes: Object.fromEntries(plans.map((p) => [keyOf.get(p.id) ?? p.id, p.notes])),
        terms,
        offerings: byReport(
          offerings
            .filter((o) => o.plan_id !== ops?.id)
            .map((o) => ({
              plan_id: o.plan_id,
              ...reportOffering(
                {
                  ...o,
                  // An offering whose term isn't in the Operations Plan is in none.
                  term_id: (o.term_id && termName.has(o.term_id) && o.term_id) || null,
                  term: (o.term_id && termName.get(o.term_id)) || null,
                  program: o.product_id.name,
                  product_id: o.product_id.id,
                  program_id: o.product_id.programs[0]?.id ?? null,
                  program_color: o.product_id.programs[0]?.color ?? null,
                  program_sort: o.product_id.programs[0]?.sort ?? null,
                  estimated: plannedEnrollment(o) ?? 0,
                },
                activities.filter((a) => a.offering_id === o.id),
              ),
            })),
        ),
        products: offerings
          .filter((o) => o.plan_id === ops?.id)
          .map((o) => ({ key: o.id, product: o.product_id.name, product_id: o.product_id.id })),
        programs: byReport(
          byName(
            programs.map((p) => ({
              plan_id: p.plan_id,
              id: p.id,
              name: p.product_id.name,
              program_id: p.product_id.id,
              staff_level: p.staff_level_id?.name ?? null,
              staff_level_id: p.staff_level_id?.id ?? null,
              sailors_per_coach: p.sailors_per_coach,
              sailboats_per_powerboat: p.sailboats_per_powerboat ?? null,
              notes: p.notes,
            })),
          ),
        ),
        operations: operations && {
          ...operations,
          fixedCosts: fixedCosts.filter(ofOperations),
          staffTime: staffTime.filter(ofOperations),
          bookingTargets: bookingTargets(offerings, plans, pools),
        },
        schedule: Object.fromEntries(
          plans
            .filter((m) => m.kind === "program_area")
            .map((m) => [
              reportKey(m),
              scheduleOf(
                ofPlan(blocks.blocks, m).map((b) => ({ ...b, name: blockName(b.name, b.date, knownNames(m)) })),
                ofPlan(activities, m),
                parts,
              ),
            ]),
        ),
        fixedCosts: byReport(fixedCosts.filter((l) => !ofOperations(l))),
        staffTime: byReport(staffTime.filter((l) => !ofOperations(l))),
        capital: Object.fromEntries(capitalItems.map((c) => [c.id, { note: c.note, link: c.link }])),
      };
    },
  });
