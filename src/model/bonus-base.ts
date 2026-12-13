// A bonus base beside the net: what it counts of each line, and how it's reached (cyc-seattle/sail-team#215).
import { explainLines, kindsOf, sumStep, type ExplainedLine, type Values } from "./explain.ts";
import type { PlanLine, ResultBonus, ResultBonusLine, ResultBonusProgram } from "./financial-plans.ts";
import { formatCents } from "./money.ts";
import type { ReportOffering, Steps } from "./reports.ts";

/** What platform stored about a Financial Plan's bonuses. */
export interface BonusResults {
  bonuses: ResultBonus[];
  bonus_programs: ResultBonusProgram[];
  bonus_lines: ResultBonusLine[];
}

/** An account in the bonus view: what its base leaves out, and what it counts, each with how. */
export interface SplitAccount {
  number: string | null;
  name: string;
  excluded: number;
  included: number;
  excludedHow: string | null;
  includedHow: string | null;
  /** Its lines by kind, merged across offerings, when it's more than one kind. */
  sublines?: SplitSubline[];
}

/** One kind of line in an account, as the bonus base splits it. */
export type SplitSubline = Omit<SplitAccount, "number" | "sublines">;

export interface SplitGroup {
  parent: { number: string | null; name: string } | null;
  /** What's on the parent account itself. */
  own?: SplitAccount;
  accounts: SplitAccount[];
}

export interface SplitSection {
  groups: SplitGroup[];
  excluded: number;
  included: number;
}

/**
 * Revenue and expenses in two columns, the same rows in the net and a bonus base, so switching between them moves
 * amounts from one column to the other.
 */
export interface SplitStatement {
  revenue: SplitSection;
  direct: SplitSection;
  gross: number;
  /**
   * Indirect costs, or the shared costs a bonus base takes in their place, each indirect account with its part: its
   * title, and the one rate they're by, such as "12.5% MTDC share", with how, when there is one.
   */
  indirect: SplitSection & { title: string; rate: { name: string; how: string | null } | null };
  /** The net, or the bonus base, which opens to its bonus. */
  bottom: { name: string; cents: number; how: string | null };
}

type Line = Pick<
  PlanLine,
  "key" | "name" | "account_number" | "account_name" | "amount_cents" | "revenue" | "cost_center_id"
> &
  Partial<Pick<PlanLine, "id" | "explanation" | "values" | "kind" | "account_parent" | "pool" | "in_mtdc">>;

/** Values with nothing set, which others start from. */
const entered: Values = {
  calculated_as: "entered",
  quantity: null,
  quantity_unit: null,
  unit_rate_cents: null,
  percent_rate: null,
  percent_of_cents: null,
  percent_of: null,
  share_percent: null,
  share_basis: null,
  whole: null,
  rounding_cents: 0,
};

/** An indirect cost: a pool's line on an offering. */
const pooled = (l: Pick<PlanLine, "key">) => l.key.startsWith("pool:");

const percent = (rate: number) =>
  new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2 }).format(rate);

/** The products with a bonus, which the view is for. */
export const bonusProducts = (results: BonusResults) => new Set(results.bonus_programs.map((p) => p.product_id));

/** Whether any of `offerings` is in a program with a bonus, so the bonus view applies. */
export const hasBonus = (offerings: Pick<ReportOffering, "product_id">[], results: BonusResults | undefined) =>
  !!results && offerings.some((o) => !!o.product_id && bonusProducts(results).has(o.product_id));

/** The bonuses on `offerings`, all one owner's: the first owner's, by role, when there's more than one. */
function bonusesFor(offerings: ReportOffering[], results: BonusResults): ResultBonus[] {
  const products = new Set(offerings.flatMap((o) => (o.product_id ? [o.product_id] : [])));
  const ids = new Set(results.bonus_programs.filter((p) => products.has(p.product_id)).map((p) => p.bonus));
  const mine = results.bonuses.filter((b) => b.id && ids.has(b.id));
  const owner = [...mine].sort((a, b) => (a.name ?? a.owner).localeCompare(b.name ?? b.owner))[0]?.owner;
  return mine.filter((b) => b.owner === owner);
}

const termOf = (b: Pick<ResultBonus, "term_name"> | undefined) => (b?.term_name ? ` in ${b.term_name}` : "");

/** One line, as the bonus view splits it, each part with how it's reached. */
interface Split {
  line: Line;
  excluded: ExplainedLine;
  included: ExplainedLine;
}

/** Why a bonus base leaves out what it does of a line, in words, for an owner such as the Program Director. */
function reasonOf(reason: ResultBonusLine["left_out_reason"], owner: string): string | undefined {
  switch (reason) {
    case "scholarship":
      return "scholarships never count in a bonus base";
    case "owner_pay":
      return `${owner}'s own salary never counts in their bonus base`;
    case "owner_pay_taxes":
      return `the taxes on ${owner}'s own salary never count in their bonus base`;
    case "indirect_costs":
      return "indirect costs never count in a bonus base; shared costs take their place";
    case "bonus":
      return "bonuses and their taxes never count in a bonus base";
    default:
      return undefined;
  }
}

function splitOf(line: Line, counted: ResultBonusLine | undefined, program: string | undefined, owner: string): Split {
  const at = (amount_cents: number, fields: Partial<ExplainedLine> = {}): ExplainedLine => ({
    name: line.name,
    amount_cents,
    kind: line.kind,
    ...fields,
  });
  const amount = line.amount_cents;
  if (!counted) {
    return {
      line,
      excluded: at(amount, {
        reason: `${program ?? "its program"} has no bonus`,
        reasons: "their programs have no bonus",
      }),
      included: at(0),
    };
  }
  const included = counted.counted_cents;
  const reason = reasonOf(counted.left_out_reason ?? null, owner);
  const left = pooled(line) ? amount : amount - included;
  const excluded = at(left, reason ? { reason } : {});
  if (pooled(line))
    return { line, excluded, included: at(included, { kind: "shared", values: counted.counted ?? null }) };
  if (included === amount)
    return { line, excluded, included: at(amount, { values: line.values, explanation: line.explanation }) };
  if (counted.left_out_reason === "owner_pay_taxes") {
    return { line, excluded, included: at(included, { less: { cents: left, label: `on ${owner}'s own salary` } }) };
  }
  return { line, excluded, included: at(included) };
}

const byNumber = (a: { number: string | null; name: string }, b: { number: string | null; name: string }) =>
  (a.number ?? "￿").localeCompare(b.number ?? "￿", undefined, { numeric: true }) || a.name.localeCompare(b.name);

/** Splits added up by account, under each account's parent, as Revenue and expenses lays them out. */
function sectionOf(splits: Split[]): SplitSection {
  const accounts = new Map<string, { account: SplitAccount; parent: SplitGroup["parent"]; splits: Split[] }>();
  for (const s of splits) {
    const id = `${s.line.account_number ?? ""} ${s.line.account_name}`;
    const entry = accounts.get(id) ?? {
      account: {
        number: s.line.account_number,
        name: s.line.account_name,
        excluded: 0,
        included: 0,
        excludedHow: null,
        includedHow: null,
      },
      parent: s.line.account_parent ?? null,
      splits: [],
    };
    entry.account.excluded += s.excluded.amount_cents;
    entry.account.included += s.included.amount_cents;
    entry.splits.push(s);
    accounts.set(id, entry);
  }
  for (const { account, splits: own } of accounts.values()) {
    const kinds = kindsOf(own, (s) => s.line);
    if (kinds.length > 1) {
      account.sublines = kinds
        .map(({ name, items: list }) => ({
          name,
          excluded: list.reduce((t, s) => t + s.excluded.amount_cents, 0),
          included: list.reduce((t, s) => t + s.included.amount_cents, 0),
          excludedHow: explainLines(list.map((s) => s.excluded)),
          includedHow: explainLines(list.map((s) => s.included)),
        }))
        .filter((l) => l.excluded !== 0 || l.included !== 0)
        .sort((a, b) => b.excluded + b.included - (a.excluded + a.included) || a.name.localeCompare(b.name));
    }
    // An account with sublines is only their sum, so they're explained and it isn't.
    account.excludedHow = account.sublines ? null : explainLines(own.map((s) => s.excluded));
    account.includedHow = account.sublines ? null : explainLines(own.map((s) => s.included));
  }
  const groups = new Map<string, SplitGroup>();
  for (const { account, parent } of [...accounts.values()].sort((a, b) => byNumber(a.account, b.account))) {
    const key = parent ? `${parent.number ?? ""} ${parent.name}` : `own ${account.number ?? ""} ${account.name}`;
    const group = groups.get(key) ?? { parent, accounts: [] };
    group.accounts.push(account);
    groups.set(key, group);
  }
  // A parent with lines of its own is one group, its own amount on its heading.
  for (const [key, group] of groups) {
    const account = group.parent === null && group.accounts.length === 1 ? group.accounts[0]! : null;
    const under = account && [...groups.values()].find((g) => g.parent?.number === account.number);
    if (account && under) {
      under.own = account;
      groups.delete(key);
    }
  }
  const list = [...groups.values()];
  const all = list.flatMap((g) => [...(g.own ? [g.own] : []), ...g.accounts]);
  return {
    groups: list,
    excluded: all.reduce((t, a) => t + a.excluded, 0),
    included: all.reduce((t, a) => t + a.included, 0),
  };
}

/** What a level of Revenue and expenses shows: the whole area, a program, or one offering. */
export type BonusLevel =
  { kind: "area" } | { kind: "program"; program: string } | { kind: "offering"; offering: ReportOffering };

/**
 * Revenue and expenses as a bonus base counts them, for `offerings` and their `lines`: each account's excluded and
 * included amounts, shared costs in place of indirect costs, then the bonus base.
 */
export function bonusStatementOf(
  lines: Line[],
  offerings: ReportOffering[],
  level: BonusLevel,
  results: BonusResults,
): SplitStatement | null {
  const bonuses = bonusesFor(offerings, results);
  if (bonuses.length === 0) return null;
  const ids = new Set(bonuses.map((b) => b.id));
  const counted = new Map(results.bonus_lines.filter((b) => ids.has(b.bonus)).map((b) => [b.line, b]));
  const programOf = new Map(offerings.map((o) => [o.key, o.program]));
  const keys = new Set(offerings.map((o) => o.key));
  const own = lines.filter((l) => keys.has(l.cost_center_id ?? ""));
  const owner = bonuses[0]!.name ?? "the owner";
  const splits = own.map((l) =>
    splitOf(l, l.id ? counted.get(l.id) : undefined, programOf.get(l.cost_center_id ?? ""), owner),
  );
  const revenue = sectionOf(splits.filter((s) => s.line.revenue));
  const direct = sectionOf(splits.filter((s) => !s.line.revenue && !pooled(s.line)));
  const sharedLines = splits.filter((s) => pooled(s.line));
  const shared = sectionOf(sharedLines);

  const products = new Set(offerings.flatMap((o) => (o.product_id ? [o.product_id] : [])));
  const programs = results.bonus_programs.filter((p) => ids.has(p.bonus) && products.has(p.product_id));
  const rates = new Set(programs.map((p) => p.shared_cost_rate));
  const rate =
    rates.size === 1
      ? `${percent([...rates][0]!)} shared cost rate × bonus direct costs`
      : "each program's shared cost rate × bonus direct costs";
  const sharedHow = (): string | null => {
    if (level.kind === "offering") {
      // Its indirect cost lines' parts, and any row of its own, are shares of its offering's shared costs.
      const parts = [
        ...sharedLines.map((s) => s.included),
        ...results.bonus_lines
          .filter((b) => ids.has(b.bonus) && !b.line && b.offering === level.offering.key)
          .map((b) => ({ name: "Shared costs", amount_cents: b.counted_cents, values: b.counted ?? null })),
      ];
      return explainLines(parts.map((p) => ({ ...p, kind: "shared" })));
    }
    if (programs.length === 1) return programs[0]!.shared.steps.join("\n") || null;
    return explainLines(
      programs.map((p) => ({
        name: "Shared costs",
        amount_cents: p.shared_cents,
        kind: "shared",
        values: {
          ...entered,
          calculated_as: "percent_of_amount",
          percent_rate: p.shared_cost_rate,
          percent_of_cents: p.direct_cents,
          percent_of: "bonus direct costs",
        },
      })),
    );
  };

  const gross = revenue.included - direct.included;
  return {
    revenue,
    direct,
    gross,
    indirect: { ...shared, title: "Shared costs", rate: { name: rate, how: sharedHow() } },
    bottom: { name: "Bonus base", cents: gross - shared.included, how: bonusHowOf(offerings, own, results) },
  };
}

/**
 * Revenue and expenses as the net counts them, in the bonus view's columns: each direct cost on an account outside
 * MTDC in the first, and everything else in the second, so switching views moves amounts between them.
 */
export function netStatementOf(lines: Line[], share: { name: string; how: string | null } | null): SplitStatement {
  const splits = lines.map((line): Split => {
    const at = (amount_cents: number): ExplainedLine => ({
      name: line.name,
      amount_cents,
      kind: line.kind,
      values: line.values,
      explanation: line.explanation,
    });
    const outside = !line.revenue && !pooled(line) && line.in_mtdc === false;
    return { line, excluded: at(outside ? line.amount_cents : 0), included: at(outside ? 0 : line.amount_cents) };
  });
  const revenue = sectionOf(splits.filter((s) => s.line.revenue));
  const direct = sectionOf(splits.filter((s) => !s.line.revenue && !pooled(s.line)));
  const indirect = sectionOf(splits.filter((s) => pooled(s.line)));
  const gross = revenue.included - direct.excluded - direct.included;
  return {
    revenue,
    direct,
    gross,
    indirect: { ...indirect, title: "Indirect costs", rate: share && indirect.included !== 0 ? share : null },
    bottom: { name: "Net", cents: gross - indirect.included, how: null },
  };
}

/**
 * How `own` offerings' bonus is reached, which their bonus base opens to: one offering's share, a program's part of
 * each term's bonus, or each term's bonus.
 */
export function bonusHowOf(own: ReportOffering[], lines: Line[], results: BonusResults): string | null {
  const bonuses = bonusesFor(own, results);
  if (bonuses.length === 0) return null;
  const keys = new Set(own.map((o) => o.key));
  const shares = lines.filter(
    (l) => keys.has(l.cost_center_id ?? "") && bonuses.some((b) => l.key.startsWith(`bonus:${b.owner}`)),
  );
  const cents = shares.reduce((t, l) => t + l.amount_cents, 0);
  const head = `${formatCents(cents)} bonus`;
  if (own.length === 1) return explainLines(shares) ?? head;
  const terms = new Set(own.map((o) => o.term_id ?? null));
  const inTerms = bonuses.filter((b) => terms.has(b.term_id ?? null));
  const products = new Set(own.map((o) => o.product_id));
  // A program's part of each term's bonus, or each term's whole bonus.
  const parts =
    products.size === 1
      ? results.bonus_programs
          .filter((p) => inTerms.some((b) => b.id === p.bonus) && products.has(p.product_id))
          .map((p) => ({ cents: p.bonus_cents, label: `bonus${termOf(bonusOf(p.bonus))}`, steps: p.part.steps }))
      : inTerms.map((b) => ({
          cents: b.bonus_cents,
          label: `bonus${termOf(b)}`,
          steps:
            b.bonus_rate === null
              ? []
              : [
                  `${formatCents(b.bonus_cents)} = ${percent(b.bonus_rate)} × ${formatCents(b.net_cents)} bonus base${termOf(b)}`,
                ],
        }));
  const total = parts.reduce((t, p) => t + p.cents, 0);
  if (parts.length === 0 || total !== cents) return head;
  if (parts.length === 1) return parts[0]!.steps.join("\n") || head;
  return [sumStep(cents, parts), ...parts.flatMap((p) => p.steps)].join("\n");

  function bonusOf(id: string) {
    return bonuses.find((b) => b.id === id);
  }
}

/**
 * Each offering's money as its bonus base counts it, from its own lines, so its program's base is its offerings'
 * added up. Null for an offering in a program with no bonus.
 */
export function bonusStepsOf(
  offerings: ReportOffering[],
  lines: Line[],
  results: BonusResults,
): Map<string, Steps | null> {
  const bonuses = bonusesFor(offerings, results);
  const ids = new Set(bonuses.map((b) => b.id));
  const mine = results.bonus_lines.filter((b) => ids.has(b.bonus));
  const counted = new Map(mine.flatMap((b) => (b.line ? [[b.line, b.counted_cents] as const] : [])));
  const products = bonusProducts(results);
  const steps = new Map<string, Steps | null>();
  for (const o of offerings) {
    if (!o.product_id || !products.has(o.product_id)) {
      steps.set(o.key, null);
      continue;
    }
    const own = lines.filter((l) => l.cost_center_id === o.key);
    const of = (list: Line[]) => list.reduce((t, l) => t + (l.id ? (counted.get(l.id) ?? 0) : 0), 0);
    steps.set(o.key, {
      revenue_cents: of(own.filter((l) => l.revenue)),
      direct_cents: of(own.filter((l) => !l.revenue && !pooled(l))),
      // An offering with no indirect cost lines has its shared costs on a row of their own.
      indirect_cents:
        of(own.filter(pooled)) +
        mine.filter((b) => !b.line && b.offering === o.key).reduce((t, b) => t + b.counted_cents, 0),
    });
  }
  return steps;
}
