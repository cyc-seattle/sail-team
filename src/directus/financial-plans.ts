import { createItem, customEndpoint, deleteItem, updateItem } from "@directus/sdk";
import { queryOptions } from "@tanstack/react-query";
import {
  inForce,
  platformRelease,
  today,
  type CapitalResult,
  type Checkpoint,
  type FinancialPlanSummary,
  type InForce,
  type ListedPlan,
  type Plan,
  type PlanLine,
  type PnlRow,
  type ResultBonus,
  type ResultBonusLine,
  type ResultWarning,
  type Results,
  type Totals,
} from "@/model/financial-plans";
import { revenueSource, type Form990Line } from "@cyc-seattle/platform/planning";
import { appDirectus } from "./app.ts";
import { readAll } from "./plans.ts";
import {
  valuesReader,
  type BonusProgramRow,
  type PositionRow,
  type SharedCostRow,
  type ValueRow,
} from "@/model/values";

const setFields = [
  "id",
  "organization_id",
  "fiscal_year",
  "name",
  "note",
  "status",
  "effective_from",
  "frozen_at",
  "frozen_by",
  "archived_at",
  "user_created",
  "date_created",
  "parent_id.id",
  "parent_id.name",
];

type SetRow = Omit<FinancialPlanSummary, "parent"> & { parent_id: { id: string; name: string } | null };

const summary = ({ parent_id, ...set }: SetRow): FinancialPlanSummary => ({ ...set, parent: parent_id ?? null });

const totalFields = [
  "calculated_at",
  "revenue_cents",
  "expenses_cents",
  "change_in_net_assets_cents",
  "capital_purchases_cents",
  "net_change_in_cash_cents",
];

/**
 * Every Financial Plan, with its totals and warning count once platform has calculated them, for Planning. A draft
 * holds its checkpoints, which aren't listed on their own.
 */
export const financialPlansQuery = queryOptions({
  queryKey: ["financial-plans"],
  queryFn: async (): Promise<ListedPlan[]> => {
    const [sets, totals, warnings] = await Promise.all([
      readAll<SetRow>("financial_plans", undefined, setFields),
      readAll<Totals & { financial_plan_id: string; platform_version: string | null }>("plan_results", undefined, [
        "financial_plan_id",
        "platform_version",
        ...totalFields,
      ]),
      readAll<{ financial_plan_id: string }>("plan_result_warnings", undefined, ["financial_plan_id"]),
    ]);
    const savers = await userNames(sets.flatMap((set) => [set.frozen_by, set.user_created]));
    const forces = inForce(sets, today());
    const totalsOf = (id: string) => {
      const total = totals.find((t) => t.financial_plan_id === id);
      return {
        revenue_cents: total ? total.revenue_cents : null,
        expense_cents: total ? total.expenses_cents : null,
        cash_cents: total ? total.net_change_in_cash_cents : null,
      };
    };
    const warningsOf = (id: string) => warnings.filter((w) => w.financial_plan_id === id).length;
    const checkpointsOf = (draftId: string) =>
      sets
        .filter((set) => set.status === "checkpoint" && set.parent_id?.id === draftId)
        .map((set): Checkpoint => ({
          id: set.id,
          note: set.note,
          saved_at: set.date_created,
          saved_by: (set.user_created && savers.get(set.user_created)) ?? null,
          warnings: warningsOf(set.id),
          ...totalsOf(set.id),
        }))
        .sort((a, b) => (b.saved_at ?? "").localeCompare(a.saved_at ?? ""));
    return sets
      .filter((set) => set.status !== "checkpoint")
      .map(summary)
      .map((set): ListedPlan => {
        const total = totals.find((t) => t.financial_plan_id === set.id);
        return {
          id: set.id,
          name: set.name,
          year: set.fiscal_year,
          // Checkpoints are left out above.
          status: set.status as ListedPlan["status"],
          in_force: forces.get(set.id) ?? null,
          frozen_at: set.frozen_at,
          frozen_by: (set.frozen_by && savers.get(set.frozen_by)) ?? null,
          parent: set.parent,
          archived: set.archived_at !== null,
          checkpoints: checkpointsOf(set.id),
          note: set.note,
          platform: platformRelease(total?.platform_version ?? null),
          warnings: warningsOf(set.id),
          ...totalsOf(set.id),
        };
      });
  },
  // Until every plan's numbers are in, so a draft that's just been frozen or started shows them when they are.
  refetchInterval: (query) =>
    query.state.status !== "error" && query.state.data?.some((p) => p.cash_cents === null) ? 5_000 : false,
});

/** A Financial Plan's plans: its Operations Plan, and a Program Plan for each of its program areas. */
async function readPlans(setId: string): Promise<Plan[]> {
  const rows = await readAll<{
    id: string;
    kind: Plan["kind"];
    program_area_id: { id: string; name: string } | null;
    notes: string[] | null;
  }>("plans", { financial_plan_id: { _eq: setId } }, [
    "id",
    "kind",
    "program_area_id.id",
    "program_area_id.name",
    "notes",
  ]);
  return rows.map((p) => ({
    id: p.id,
    kind: p.kind,
    program_area_id: p.program_area_id?.id ?? null,
    area_name: p.program_area_id?.name ?? null,
    notes: p.notes,
  }));
}

/** A share's values and the whole it links to (cyc-seattle/platform#554). */
const shareFields = ["shared_cost_id", "bonus_program_id", "share_percent", "share_basis", "rounding_cents"];
/** The values an amount is calculated from. */
const valueFields = [
  "calculated_as",
  "quantity",
  "quantity_unit",
  "unit_rate_cents",
  "percent_rate",
  "percent_of_cents",
  "percent_of",
  ...shareFields,
];

/**
 * A Financial Plan's results, as platform last calculated them. Null until it has, or when the engine failed on a
 * draft.
 */
async function readResults(setId: string, organizationId: string): Promise<Results | null> {
  const bySet = { financial_plan_id: { _eq: setId } };
  const [
    totals,
    pnl,
    lines,
    warnings,
    capital,
    pools,
    form990Lines,
    cogsAccounts,
    bonuses,
    bonusPrograms,
    bonusLines,
    sharedCosts,
    positions,
  ] = await Promise.all([
    readAll<
      Totals & {
        calculated_at: string | null;
        platform_version: string | null;
        indirect_cents: number | null;
        program_mtdc_cents: number | null;
        indirect_cost_rate: string | null;
      }
    >("plan_results", bySet, [
      ...totalFields,
      "platform_version",
      "indirect_cents",
      "program_mtdc_cents",
      "indirect_cost_rate",
    ]),
    readAll<
      Omit<PnlRow, "plan" | "activity_hours" | "indirect_share_percent"> & {
        plan_id: string | null;
        activity_hours: string | null;
        indirect_share_percent: string | null;
        revenue_explanation: string | null;
      }
    >("plan_result_pnl", bySet, [
      "level",
      "subject_id",
      "name",
      "revenue_cents",
      "expense_cents",
      "mtdc_cents",
      "enrollment",
      "days",
      "sailor_days",
      "allocated_capacity",
      "breakeven_enrollment",
      "term_id",
      "term_name",
      "term_starts_on",
      "plan_id",
      "revenue_explanation",
      "breakeven_explanation",
      "indirect_share_percent",
      "breakeven_revenue_cents",
      "breakeven_costs_cents",
      "short_revenue_cents",
      "short_costs_cents",
      "activity_hours",
    ]),
    readAll<
      ValueRow & {
        id: string;
        line: string;
        line_name: string | null;
        line_kind: string | null;
        cost_center_id: string | null;
        cost_center_type: PlanLine["cost_center_type"];
        amount_cents: number;
        plan_id: string | null;
        function: PlanLine["function"];
        explanation: string | null;
        account_id: {
          id: string;
          type: string;
          number: string | null;
          name: string;
          form_990_line_id: string | null;
          included_in_mtdc: boolean;
          parent_id: { number: string | null; name: string } | null;
        };
        pool_id: string | null;
      }
    >("plan_result_lines", bySet, [
      "id",
      "line",
      "line_name",
      "line_kind",
      "cost_center_id",
      "cost_center_type",
      "amount_cents",
      "plan_id",
      "function",
      "explanation",
      "account_id.id",
      "account_id.type",
      "account_id.number",
      "account_id.name",
      "account_id.form_990_line_id",
      "account_id.included_in_mtdc",
      "account_id.parent_id.number",
      "account_id.parent_id.name",
      "pool_id",
      ...valueFields,
      "position_result_id",
    ]),
    readAll<Omit<ResultWarning, "plan"> & { plan_id: string | null }>("plan_result_warnings", bySet, [
      "code",
      "message",
      "category",
      "severity",
      "subject_id",
      "date",
      "plan_id",
    ]),
    readAll<CapitalResult & { item_id: string }>("plan_result_capital", bySet, [
      "rank",
      "item_id",
      "name",
      "amount_cents",
      "running_cents",
      "funded",
    ]),
    // A result line names its pool by id alone, so a draft's pool can go without changing its results.
    readAll<{ id: string; name: string }>("plan_pools", { plan_id: { financial_plan_id: { _eq: setId } } }, [
      "id",
      "name",
    ]),
    // Every line, since an account's source is the top line its own is part of.
    readAll<Form990Line>("form_990_lines", undefined, ["id", "part", "line", "name", "parent_id"]),
    readAll<{ account_id: string }>(
      "organization_cost_accounts",
      { _and: [{ organization_id: { _eq: organizationId } }, { cost_type: { _eq: "cogs" } }] },
      ["account_id"],
    ),
    readAll<
      Omit<ResultBonus, "owner" | "bonus_rate"> & {
        bonus_owner_id: string;
        // A decimal, which Directus returns as a string.
        bonus_rate: string | null;
      }
    >("plan_result_bonuses", bySet, [
      "id",
      "name",
      "term_name",
      "bonus_owner_id",
      "term_id",
      "bonus_cents",
      "bonus_rate",
      "net_cents",
    ]),
    readAll<
      Omit<BonusProgramRow, "bonus" | "shared_cost_rate" | "share_percent" | "rounding_cents"> & {
        bonus_id: string;
        shared_cost_rate: string;
        share_percent: string | null;
        rounding_cents: number | null;
      }
    >("plan_result_bonus_programs", bySet, [
      "id",
      "bonus_id",
      "product_id",
      "revenue_cents",
      "direct_cents",
      "shared_cost_rate",
      "shared_cents",
      "base_cents",
      "bonus_cents",
      "share_percent",
      "rounding_cents",
    ]),
    readAll<
      ValueRow & {
        bonus_id: string;
        line_id: string | null;
        offering_id: string | null;
        counted_cents: number;
        left_out_reason: ResultBonusLine["left_out_reason"];
      }
    >("plan_result_bonus_lines", bySet, [
      "bonus_id",
      "line_id",
      "offering_id",
      "counted_cents",
      "left_out_reason",
      ...shareFields,
    ]),
    readAll<SharedCostRow>("plan_result_shared_costs", bySet, [
      "id",
      "name",
      "amount_cents",
      "split_by",
      "split_total",
      ...valueFields,
      "position_result_id",
    ]),
    readAll<PositionRow>("plan_result_positions", bySet, [
      "id",
      "name",
      "salary_cents",
      "salaried_coaching_hours",
      "booking_hours",
    ]),
  ]);
  if (!totals[0]) {
    return null;
  }
  const { calculated_at, platform_version, indirect_cents, program_mtdc_cents, indirect_cost_rate, ...total } =
    totals[0];
  const poolNames = new Map(pools.map((p) => [p.id, p.name]));
  // Lines in results from before cyc-seattle/platform#475 explain themselves in another form, which isn't shown.
  const explained = pnl.some((p) => p.revenue_explanation !== null);
  const programs = bonusPrograms.map(({ bonus_id, shared_cost_rate, share_percent, rounding_cents, ...p }) => ({
    ...p,
    bonus: bonus_id,
    // Directus reads a decimal as a string.
    shared_cost_rate: Number(shared_cost_rate),
    share_percent: share_percent === null ? null : Number(share_percent),
    rounding_cents: rounding_cents ?? 0,
  }));
  const readBonuses = bonuses.map(({ bonus_owner_id, bonus_rate, ...b }) => ({
    ...b,
    owner: bonus_owner_id,
    bonus_rate: bonus_rate === null ? null : Number(bonus_rate),
  }));
  const values = valuesReader({
    shared: sharedCosts,
    positions,
    programs,
    bonuses: readBonuses,
    products: new Map(pnl.filter((p) => p.level === "product").map((p) => [p.subject_id, p.name])),
  });
  return {
    calculated_at,
    platform_version: platform_version ?? null,
    totals: total,
    indirect:
      indirect_cents === null || program_mtdc_cents === null
        ? null
        : {
            indirect_cents,
            program_mtdc_cents,
            indirect_cost_rate: indirect_cost_rate === null ? null : Number(indirect_cost_rate),
          },
    // Directus reads a decimal as a string.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    pnl: pnl.map(({ plan_id, activity_hours, indirect_share_percent, revenue_explanation: _, ...row }) => ({
      ...row,
      activity_hours: activity_hours === null ? null : Number(activity_hours),
      indirect_share_percent: indirect_share_percent === null ? null : Number(indirect_share_percent),
      plan: plan_id,
    })),
    lines: lines.map((l) => ({
      id: l.id,
      key: l.line,
      // Older results have no plain name, so fall back to the engine's own.
      name: l.line_name ?? l.line,
      kind: l.line_kind,
      account_number: l.account_id.number,
      account_name: l.account_id.name,
      // Expanded when its fields are read; an id alone names no parent to show.
      account_parent: typeof l.account_id.parent_id === "object" ? l.account_id.parent_id : null,
      cost_center_id: l.cost_center_id,
      cost_center_type: l.cost_center_type,
      amount_cents: l.amount_cents,
      revenue: l.account_id.type === "revenue",
      capital: l.account_id.type === "asset",
      function: l.function,
      source: l.account_id.type === "revenue" ? revenueSource(l.account_id.form_990_line_id, form990Lines) : null,
      cogs: cogsAccounts.some((c) => c.account_id === l.account_id.id),
      in_mtdc: l.account_id.included_in_mtdc,
      pool: l.pool_id ? { id: l.pool_id, name: poolNames.get(l.pool_id) ?? null } : null,
      values: values.valuesOf(l, "line"),
      explanation: explained ? l.explanation : null,
      plan: l.plan_id,
    })),
    warnings: warnings.map(({ plan_id, ...w }) => ({ ...w, plan: plan_id })),
    capital: capital.map(({ item_id, ...c }) => ({ ...c, key: item_id })).sort((a, b) => a.rank - b.rank),
    bonuses: readBonuses,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    bonus_programs: programs.map(({ id: _, ...p }, i) => ({
      ...p,
      part: values.partOf(programs[i]!),
      shared: values.sharedOf(programs[i]!),
    })),
    bonus_lines: bonusLines.map(({ bonus_id, line_id, offering_id, counted_cents, left_out_reason, ...share }) => ({
      bonus: bonus_id,
      line: line_id,
      offering: offering_id,
      counted_cents,
      left_out_reason: left_out_reason ?? null,
      counted: values.countedOf(share),
    })),
  };
}

/**
 * The names of these users, by id, in one request. Platform lets a Plan Reader or Writer read only a user's name
 * (cyc-seattle/platform#138); anyone else gets none, and the plans show without them.
 */
async function userNames(users: (string | null)[]): Promise<Map<string, string>> {
  const ids = [...new Set(users.filter((user): user is string => !!user))];
  if (ids.length === 0) {
    return new Map();
  }
  try {
    const rows = await appDirectus().client.request(
      customEndpoint<{ id: string; first_name: string | null; last_name: string | null }[]>({
        path: "/users",
        method: "GET",
        params: { limit: -1, filter: { id: { _in: ids } }, fields: ["id", "first_name", "last_name"] },
      }),
    );
    return new Map(
      rows.flatMap(({ id, first_name, last_name }) => {
        const name = [first_name, last_name].filter(Boolean).join(" ");
        return name ? [[id, name] as const] : [];
      }),
    );
  } catch {
    return new Map();
  }
}

export interface FinancialPlan {
  set: FinancialPlanSummary;
  /** When it's in force, among its year's Financial Plans, or null when it's never been made active. */
  inForce: InForce | null;
  /** When the plan it started from is in force, such as a checkpoint's draft. */
  parentInForce: InForce | null;
  plans: Plan[];
  /** Null until platform has calculated them. */
  results: Results | null;
}

/**
 * A Financial Plan, its plans, and its P&L as platform calculated it: for a frozen one, when it was frozen; for a draft,
 * after its latest change. Null when there's no such Financial Plan.
 */
export const financialPlanQuery = (setId: string) =>
  queryOptions({
    queryKey: ["financial-plans", setId],
    queryFn: async (): Promise<FinancialPlan | null> => {
      const [row] = await readAll<SetRow>("financial_plans", { id: { _eq: setId } }, setFields);
      if (!row) {
        return null;
      }
      const set = summary(row);
      const [plans, results, year] = await Promise.all([
        readPlans(setId),
        readResults(setId, set.organization_id),
        readAll<Pick<FinancialPlanSummary, "id" | "organization_id" | "fiscal_year" | "effective_from">>(
          "financial_plans",
          { _and: [{ organization_id: { _eq: set.organization_id } }, { fiscal_year: { _eq: set.fiscal_year } }] },
          ["id", "organization_id", "fiscal_year", "effective_from"],
        ),
      ]);
      const forces = inForce(year, today());
      return {
        set,
        inForce: forces.get(set.id) ?? null,
        parentInForce: (set.parent && forces.get(set.parent.id)) ?? null,
        plans,
        results,
      };
    },
  });

/**
 * When platform last calculated a Financial Plan's numbers, or null while it has none. Platform works a draft's out
 * again after every change to it, wherever it's made, so this changes whenever its inputs or numbers do, and reading
 * it is one small request in place of every table behind them (cyc-seattle/platform#426).
 */
export const planStampQuery = (setId: string) =>
  queryOptions({
    queryKey: ["financial-plans", setId, "stamp"],
    queryFn: async (): Promise<string | null> => {
      const [row] = await appDirectus().client.request(
        customEndpoint<{ calculated_at: string | null }[]>({
          path: "/items/plan_results",
          method: "GET",
          params: { limit: 1, fields: ["calculated_at"], filter: { financial_plan_id: { _eq: setId } } },
        }),
      );
      return row?.calculated_at ?? null;
    },
  });

/**
 * Renames a Financial Plan, changes its note, archives it or brings it back, freezes a draft, or sets the day it's
 * active from. Platform refuses unfreezing, archiving the plan in force, and two plans for a year active from one day.
 */
export async function updateFinancialPlan(
  id: string,
  changes: {
    name?: string;
    note?: string | null;
    status?: "frozen";
    effective_from?: string | null;
    archived_at?: string | null;
  },
): Promise<void> {
  await appDirectus().client.request(updateItem("financial_plans", id, changes));
}

/** Deletes a draft Financial Plan, and platform its plans with it. Platform refuses to delete a frozen one. */
export async function deleteFinancialPlan(id: string): Promise<void> {
  await appDirectus().client.request(deleteItem("financial_plans", id));
}

/**
 * Starts a draft Financial Plan from `parent`, in its year, and returns its id once platform's hook has copied the
 * parent's plans into it. The hook copies them after it answers, so this waits for them.
 */
export async function startFinancialPlan(
  parent: FinancialPlan,
  { name, note }: { name: string; note: string | null },
): Promise<string> {
  const id = crypto.randomUUID();
  await appDirectus().client.request(
    createItem("financial_plans", {
      id,
      organization_id: parent.set.organization_id,
      fiscal_year: parent.set.fiscal_year,
      name,
      note,
      parent_id: parent.set.id,
    }),
  );
  for (let tries = 0; tries < 30; tries++) {
    const copies = await readAll("plans", { financial_plan_id: { _eq: id } }, ["id"]);
    if (copies.length >= parent.plans.length) {
      return id;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return id;
}

/**
 * Saves a checkpoint of a draft: platform copies it, with `note`, and works out the copy's numbers once, before it
 * answers.
 */
export async function saveCheckpoint(draftId: string, note: string): Promise<void> {
  await appDirectus().client.request(
    customEndpoint({
      path: `/frozen-plans/drafts/${encodeURIComponent(draftId)}/checkpoints`,
      method: "POST",
      body: JSON.stringify({ note }),
    }),
  );
}

/**
 * Makes `to` active from the day `from` is, in its place. Platform refuses two plans for a year active from one day,
 * so `from`'s date is cleared first.
 */
export async function moveActiveDate(from: string, to: string, date: string): Promise<void> {
  await updateFinancialPlan(from, { effective_from: null });
  try {
    await updateFinancialPlan(to, { effective_from: date });
  } catch (error) {
    await updateFinancialPlan(from, { effective_from: date });
    throw error;
  }
}

const tryAgain = "That didn't work. Try again.";

/**
 * What to tell someone when Directus refuses a change to a Financial Plan: platform's own reason when it gives one, such
 * as "Another Financial Plan for the year is already active from that date.", or to try again.
 */
export function refusalOf(error: unknown): string {
  const [first] = (error as { errors?: { message?: string; extensions?: { code?: string } }[] } | null)?.errors ?? [];
  return first?.extensions?.code === "INVALID_PAYLOAD" && first.message ? first.message : tryAgain;
}

/**
 * The engine platform calculates numbers with now, to tell a draft's older numbers. Null when platform doesn't say,
 * such as before it could.
 */
export const engineQuery = queryOptions({
  queryKey: ["planning-engine"],
  queryFn: async (): Promise<string | null> => {
    try {
      const { platform_version } = await appDirectus().client.request(
        customEndpoint<{ platform_version: string }>({ path: "/frozen-plans/engine", method: "GET" }),
      );
      return platform_version;
    } catch {
      return null;
    }
  },
  // It changes only when platform deploys.
  staleTime: 5 * 60_000,
});

/** Has platform calculate a draft's numbers again now, with the engine it runs today, and waits until it has. */
export async function workOutAgain(setId: string): Promise<void> {
  await appDirectus().client.request(
    customEndpoint({ path: `/frozen-plans/drafts/${encodeURIComponent(setId)}/results`, method: "POST" }),
  );
}
