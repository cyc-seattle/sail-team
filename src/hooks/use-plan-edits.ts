import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import type { ApplyStatus } from "@/components/plans/apply-bar";
import type { PlanEditing } from "@/components/plans/plan-editing";
import { canAdminPlans, canUpdateFields, canWrite, type Permissions } from "@/directus/access";
import { financialPlanQuery, type FinancialPlan } from "@/directus/financial-plans";
import { addRows, applyRows, removeRows, saveNotes } from "@/directus/plan-edits";
import type { PlanInputs } from "@/directus/plan-inputs";
import { stuckAfterMs } from "@/model/financial-plans";
import {
  batchesOf,
  countHeld,
  hold,
  heldErrors,
  withoutRows,
  type HeldEdits,
  type HeldTable,
} from "@/model/held-edits";
import { reportKey } from "@/model/reports";

/** What each table's rows are, as people call them. */
const tableWords: Record<HeldTable, string> = {
  plan_programs: "programs",
  plan_bonus_owner_products: "bonuses",
  plan_boat_rates: "boat rates",
  plan_boat_provider_rates: "boat providers' costs",
  plan_budget_lines: "fixed costs",
  plan_closed_dates: "closed days",
  plan_labor_lines: "staff time",
  plan_offerings: "offerings",
  plan_payroll_taxes: "payroll taxes",
  plan_rates: "rates",
  plan_revenue_charges: "charges on revenue",
  plan_salaried_bookings: "salaried hours",
  plan_salaried_positions: "salaried staff",
  plan_staff_levels: "staff levels",
};

/** What went wrong applying a table's changes, in words. Directus says why in its first error. */
const reasonOf = (table: HeldTable, e: unknown) =>
  `The changes to ${tableWords[table]} couldn't be applied. ${
    (e as { errors?: { message?: string }[] })?.errors?.[0]?.message ?? (e instanceof Error ? e.message : "")
  }`.trim();

/**
 * The changes a Plan Writer holds on a draft program area's report, until Apply writes them and platform calculates the
 * numbers again. Held changes belong to one report, and leaving it with any asks first.
 */
export function usePlanEdits(
  plan: FinancialPlan,
  report: string,
  inputs: PlanInputs | undefined,
  permissions: Permissions | undefined,
) {
  const queryClient = useQueryClient();
  const [held, setHeld] = useState<{ report: string; edits: HeldEdits }>({ report, edits: {} });
  const edits = held.report === report ? held.edits : {};
  const [applied, setStatus] = useState<ApplyStatus>({ kind: "idle" });
  const worked =
    (applied.kind === "recalculating" || applied.kind === "stuck") &&
    !!plan.results &&
    plan.results.calculated_at !== applied.before;
  const status: ApplyStatus = worked ? { kind: "idle" } : applied;
  const area = plan.plans.find((p) => p.kind === "program_area" && reportKey(p) === report);
  const operations = plan.plans.find((p) => p.kind === "operations");
  const draft = plan.set.status === "draft";
  const count = countHeld(edits);

  const recalculating = status.kind === "recalculating";
  // Read the numbers again sooner while waiting for them.
  useQuery({ ...financialPlanQuery(plan.set.id), refetchInterval: recalculating ? 2_000 : false });
  useEffect(() => {
    if (status.kind !== "recalculating") return;
    const { before } = status;
    const timer = setTimeout(() => setStatus({ kind: "stuck", before }), stuckAfterMs);
    return () => clearTimeout(timer);
    // Only when it starts or stops waiting, not on every read of the numbers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recalculating]);

  useBlocker({
    // Choosing a day on the calendar changes only the address's search, which isn't leaving.
    shouldBlockFn: ({ current, next }) =>
      current.pathname !== next.pathname && !window.confirm("Leave without applying your changes?"),
    enableBeforeUnload: count > 0,
    disabled: count === 0,
  });

  // A plan's notes come with the Financial Plan, and its rows with the inputs.
  const refreshInputs = async () => {
    await queryClient.invalidateQueries({ queryKey: ["financial-plans", plan.set.id] });
    await queryClient.invalidateQueries({ queryKey: ["plan-inputs", plan.set.id] });
  };

  const editing = useMemo((): PlanEditing | null => {
    // Assumptions are the Operations Plan's, whose rates a Plan Admin changes there.
    const assumptions = report === "rates";
    if (!draft || (!area && !assumptions)) return null;
    const can = (table: string, fields: string[]) => !!area && canUpdateFields(permissions, table, fields);
    // Only a Plan Admin changes the Operations Plan; a Plan Writer may update the same tables in a Program Plan.
    const ops = (table: string, fields: string[]) =>
      assumptions && canAdminPlans(permissions) && canUpdateFields(permissions, table, fields);
    const editing: PlanEditing = {
      edits,
      hold: (ref, was, value, error) =>
        setHeld((prev) => ({
          report,
          edits: hold(prev.report === report ? prev.edits : {}, ref, was, value, error),
        })),
      drop: (table, id) =>
        setHeld((prev) => ({ report, edits: withoutRows(prev.report === report ? prev.edits : {}, table, [id]) })),
      staffLevels: (inputs?.operations?.staffLevels ?? []).map(({ id, name }) => ({ id, name })),
      can: {
        settings: can("plan_programs", ["staff_level_id", "sailors_per_coach", "sailboats_per_powerboat"]),
        fixedCosts: can("plan_budget_lines", ["amount_cents"]) || ops("plan_budget_lines", ["amount_cents"]),
        staffTime:
          can("plan_labor_lines", ["staff_level_id", "hours"]) || ops("plan_labor_lines", ["staff_level_id", "hours"]),
        offerings: can("plan_offerings", ["capacity", "target_enrollment", "price_cents"]),
        rates: ops("plan_rates", ["name", "amount_cents", "unit"]),
        bonuses:
          assumptions && canUpdateFields(permissions, "plan_bonus_owner_products", ["bonus_rate", "shared_cost_rate"]),
        levelRates: ops("plan_staff_levels", ["hourly_rate_cents"]),
        // Like a position's pay, by permission alone (cyc-seattle/platform#512).
        salariedHours:
          assumptions &&
          canUpdateFields(permissions, "plan_salaried_bookings", [
            "position_id",
            "product_id",
            "program_area_id",
            "pool_id",
            "hours",
          ]),
        addSalariedHours: assumptions && canWrite(permissions, "plan_salaried_bookings", "create"),
        removeSalariedHours: assumptions && canWrite(permissions, "plan_salaried_bookings", "delete"),
        payrollTaxes: ops("plan_payroll_taxes", ["wage_share", "hourly_cents"]),
        charges: ops("plan_revenue_charges", ["rate", "product_kinds"]),
        boatRates: ops("plan_boat_rates", ["fuel_per_hour_cents", "maintenance_per_boat_hour_cents"]),
        providerRates: ops("plan_boat_provider_rates", ["per_day_cents"]),
        closedDays: ops("plan_closed_dates", ["date"]),
        positions:
          assumptions &&
          canUpdateFields(permissions, "plan_salaried_positions", [
            "annual_salary_cents",
            "hourly_coaching_rate_cents",
          ]),
      },
      saveAreaNotes:
        area && can("plans", ["notes"])
          ? async (notes) => {
              await saveNotes("plans", area.id, notes);
              await refreshInputs();
            }
          : undefined,
      saveProgramNotes: can("plan_programs", ["notes"])
        ? async (id, notes) => {
            await saveNotes("plan_programs", id, notes);
            await refreshInputs();
          }
        : undefined,
    };
    const { can: allowed, saveAreaNotes, saveProgramNotes } = editing;
    return Object.values(allowed).some(Boolean) || saveAreaNotes || saveProgramNotes ? editing : null;
    // refreshInputs only names the plan's id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, area, permissions, edits, report, inputs]);

  const apply = async () => {
    const before = plan.results?.calculated_at;
    setStatus({ kind: "applying" });
    let left = edits;
    for (const { table, rows, added, removed } of batchesOf(edits)) {
      try {
        if (rows.length > 0) {
          await applyRows(table, rows);
          left = withoutRows(
            left,
            table,
            rows.map((r) => r.id),
          );
        }
        if (added.length > 0) {
          // A row added on Assumptions is the Operations Plan's.
          await addRows(
            table,
            added.map((row) => ({
              plan_id: operations?.id ?? null,
              ...Object.fromEntries(Object.entries(row).filter(([field]) => field !== "id")),
            })),
          );
          left = withoutRows(
            left,
            table,
            added.map((r) => r.id),
          );
        }
        if (removed.length > 0) {
          await removeRows(table, removed);
          left = withoutRows(left, table, removed);
        }
      } catch (e) {
        await refreshInputs();
        setHeld({ report, edits: left });
        setStatus({ kind: "failed", reason: reasonOf(table, e) });
        return;
      }
    }
    // Show what was applied before letting go of the changes, so nothing flicks back to the old values.
    await refreshInputs();
    setHeld({ report, edits: {} });
    setStatus({ kind: "recalculating", before });
  };

  return {
    editing,
    bar: {
      count,
      errors: heldErrors(edits),
      status,
      onApply: () => void apply(),
      onDiscard: () => {
        setHeld({ report, edits: {} });
        setStatus({ kind: "idle" });
      },
    },
  };
}
