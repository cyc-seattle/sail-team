// The values platform stores for each result, with each share linked to its whole (cyc-seattle/platform#554).
import { formatPercent, stepsOf, type Basis, type Values, type Whole } from "./explain.ts";
import { formatCents } from "./money.ts";

/** A result row's values as Directus returns them, its decimals as strings. */
export interface ValueRow {
  calculated_as?: Values["calculated_as"] | null;
  quantity?: string | null;
  quantity_unit?: string | null;
  unit_rate_cents?: string | null;
  percent_rate?: string | null;
  percent_of_cents?: number | null;
  percent_of?: string | null;
  shared_cost_id?: string | null;
  position_result_id?: string | null;
  bonus_program_id?: string | null;
  share_percent?: string | null;
  share_basis?: string | null;
  rounding_cents?: number | null;
}

export interface SharedCostRow extends ValueRow {
  id: string;
  name: string | null;
  amount_cents: number | null;
  split_by: string | null;
  split_total: string | null;
}

export interface PositionRow {
  id: string;
  name: string;
  salary_cents: number;
  salaried_coaching_hours: string | null;
  booking_hours: string | null;
}

/** A program's part of a bonus, with what's needed to say how it's reached. */
export interface BonusProgramRow {
  id: string;
  bonus: string;
  product_id: string;
  revenue_cents: number;
  direct_cents: number;
  shared_cost_rate: number;
  shared_cents: number;
  base_cents: number;
  bonus_cents: number;
  share_percent: number | null;
  rounding_cents: number;
}

export interface BonusRow {
  id?: string;
  term_name?: string | null;
  bonus_cents: number;
  bonus_rate: number | null;
  net_cents: number;
}

const decimal = (value: string | number | null | undefined) => (value == null ? null : Number(value));

const BASES: Record<string, Basis> = {
  target_enrollment: { money: false, unit: "target enrollment", of: "target enrollment" },
  own_mtdc: { money: true, unit: "own MTDC", of: "offerings' own MTDC" },
  mtdc: { money: true, unit: "MTDC", of: "programs' MTDC", mtdc: true },
  revenue: { money: true, unit: "revenue", of: "offerings' revenue" },
  boats: { money: false, unit: "boats", of: "boats" },
  bonus_direct_costs: { money: true, unit: "bonus direct costs", of: "offerings' bonus direct costs" },
  indirect_costs: { money: true, unit: null, of: "indirect costs" },
  evenly: { money: false, unit: "offering", of: "offerings" },
};

const termOf = (b: BonusRow | undefined) => (b?.term_name ? ` in ${b.term_name}` : "");

/** How a bonus is its rate × its bonus base, when its programs share one rate. */
function bonusSteps(b: BonusRow | undefined): string[] {
  if (!b || b.bonus_rate === null) return [];
  return [
    `${formatCents(b.bonus_cents)} = ${formatPercent(b.bonus_rate)} × ${formatCents(b.net_cents)} bonus base${termOf(b)}`,
  ];
}

/**
 * Reads results' values, linking each share to its whole: a shared cost, a position's salary, or a program's part of
 * a bonus (for a line) or its shared costs (for a shared cost or what a bonus base counts).
 */
export function valuesReader(results: {
  shared: SharedCostRow[];
  positions: PositionRow[];
  programs: BonusProgramRow[];
  bonuses: BonusRow[];
  /** Each product's name, by id. */
  products: Map<string, string>;
}) {
  const shared = new Map(results.shared.map((s) => [s.id, s]));
  const positions = new Map(results.positions.map((p) => [p.id, p]));
  const programs = new Map(results.programs.map((p) => [p.id, p]));
  const bonuses = new Map(results.bonuses.map((b) => [b.id, b]));
  const wholes = new Map<string, Whole | null>();
  const nameOf = (p: BonusProgramRow) => results.products.get(p.product_id) ?? "Program";

  /** A program's part of its bonus, which its offerings' bonus lines are shares of, by revenue. */
  const partOf = (p: BonusProgramRow): Whole => {
    const bonus = bonuses.get(p.bonus);
    const above = results.programs.filter((q) => q.bonus === p.bonus && q.base_cents > 0);
    const total = above.reduce((t, q) => t + q.base_cents, 0);
    const name = `${nameOf(p)} part of the bonus`;
    const steps =
      p.share_percent === null || (p.share_percent === 1 && p.rounding_cents === 0)
        ? bonusSteps(bonus)
        : [
            `${formatCents(p.bonus_cents)} = ${formatPercent(p.share_percent)} × ${formatCents(bonus?.bonus_cents ?? 0)} bonus${termOf(bonus)}${
              p.rounding_cents === 0
                ? ""
                : ` ${p.rounding_cents < 0 ? "−" : "+"} ${formatCents(Math.abs(p.rounding_cents))} rounding`
            }`,
            `${formatPercent(p.share_percent)} = ${formatCents(p.base_cents)} ${nameOf(p)} bonus base ÷ ${formatCents(total)} bonus bases above zero`,
            ...bonusSteps(bonus),
          ];
    return {
      id: `part:${p.id}`,
      name,
      cents: p.bonus_cents,
      basis: { money: true, unit: "revenue", of: `${nameOf(p)} revenue` },
      total: p.revenue_cents,
      steps,
    };
  };

  /** A program's shared costs in its bonus base, which its offerings' are shares of, by bonus direct costs. */
  const sharedOf = (p: BonusProgramRow): Whole => ({
    id: `shared:${p.id}`,
    name: `${nameOf(p)} shared costs`,
    cents: p.shared_cents,
    basis: { money: true, unit: "bonus direct costs", of: `${nameOf(p)} bonus direct costs` },
    total: p.direct_cents,
    steps: [
      `${formatCents(p.shared_cents)} = ${formatPercent(p.shared_cost_rate)} shared cost rate × ${formatCents(p.direct_cents)} bonus direct costs`,
    ],
  });

  const sharedCost = (id: string): Whole | null => {
    if (wholes.has(id)) return wholes.get(id)!;
    wholes.set(id, null);
    const row = shared.get(id);
    const basis = row?.split_by ? BASES[row.split_by] : undefined;
    if (!row || !basis) return null;
    // An offering's shared costs in a bonus base are named for its program, as its program's are.
    const name = row.split_by === "indirect_costs" ? "shared costs" : (row.name ?? "shared cost");
    const cents = row.amount_cents ?? 0;
    const own = valuesOf(row, "shared");
    const whole: Whole = {
      id,
      name,
      cents,
      basis,
      total: decimal(row.split_total) ?? 0,
      steps: (own && stepsOf(name, cents, own)) ?? [],
    };
    wholes.set(id, whole);
    return whole;
  };

  const position = (id: string): Whole | null => {
    const p = positions.get(id);
    if (!p) return null;
    return {
      id,
      name: `${p.name}'s salary`,
      cents: p.salary_cents,
      basis: { money: false, unit: "hours", of: "hours allocated" },
      total: (decimal(p.salaried_coaching_hours) ?? 0) + (decimal(p.booking_hours) ?? 0),
      steps: [],
    };
  };

  /**
   * A row's values, or null for a row from before platform stored them. A share of a program is of its part of the
   * bonus for a line, and of its shared costs for anything else.
   */
  function valuesOf(row: ValueRow, of: "line" | "shared"): Values | null {
    if (!row.calculated_as) return null;
    const program = row.bonus_program_id ? programs.get(row.bonus_program_id) : undefined;
    const whole = row.shared_cost_id
      ? sharedCost(row.shared_cost_id)
      : row.position_result_id
        ? position(row.position_result_id)
        : program
          ? of === "line"
            ? partOf(program)
            : sharedOf(program)
          : null;
    return {
      calculated_as: row.calculated_as,
      quantity: decimal(row.quantity),
      quantity_unit: row.quantity_unit ?? null,
      unit_rate_cents: decimal(row.unit_rate_cents),
      percent_rate: decimal(row.percent_rate),
      percent_of_cents: row.percent_of_cents ?? null,
      percent_of: row.percent_of ?? null,
      share_percent: decimal(row.share_percent),
      share_basis: decimal(row.share_basis),
      whole,
      rounding_cents: row.rounding_cents ?? 0,
    };
  }

  /** What a bonus base counts of an indirect cost line, as a share of its offering's shared costs or its program's. */
  function countedOf(row: ValueRow): Values | null {
    if (row.share_percent == null) return null;
    return valuesOf({ ...row, calculated_as: "share" }, "shared");
  }

  return { valuesOf, countedOf, partOf, sharedOf };
}
