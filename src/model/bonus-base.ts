// A bonus base beside the net: what it counts of each line, and how it's reached (cyc-seattle/sail-team#215).
import { explainLines, sumStep, type ExplainedLine } from "./explain.ts";
import type { PlanLine, ResultBonus, ResultBonusLine, ResultBonusProgram } from "./financial-plans.ts";
import { formatCents } from "./money.ts";
import type { ReportOffering } from "./reports.ts";

/** What platform stored about a Financial Plan's bonuses. */
export interface BonusResults {
  bonuses: ResultBonus[];
  bonus_programs: ResultBonusProgram[];
  bonus_lines: ResultBonusLine[];
}

/** An account in the bonus view: what its base leaves out, and what it counts, each with how. */
export interface BonusAccount {
  number: string | null;
  name: string;
  excluded: number;
  included: number;
  excludedHow: string | null;
  includedHow: string | null;
  /** Its lines by kind, merged across offerings, when it's more than one kind. */
  sublines?: BonusSubline[];
}

/** One kind of line in an account, as the bonus base splits it. */
export type BonusSubline = Omit<BonusAccount, "number" | "sublines">;

export interface BonusGroup {
  parent: { number: string | null; name: string } | null;
  /** What's on the parent account itself. */
  own?: BonusAccount;
  accounts: BonusAccount[];
}

export interface BonusSection {
  groups: BonusGroup[];
  excluded: number;
  included: number;
}

/** A row below the statement: the bonus base, its rate, and the bonus. */
export interface BonusFootRow {
  name: string;
  cents?: number;
  /** In place of an amount, such as a rate. */
  text?: string;
  how?: string | null;
  kind?: "base" | "total";
}

export interface BonusStatement {
  revenue: BonusSection;
  direct: BonusSection;
  gross: number;
  /** Shared costs, in place of indirect costs: the head row's one calculation, then each indirect account. */
  shared: BonusSection & { head: { name: string; cents: number; how: string | null } };
  foot: BonusFootRow[];
}

type Line = Pick<
  PlanLine,
  "key" | "name" | "account_number" | "account_name" | "amount_cents" | "revenue" | "cost_center_id"
> &
  Partial<Pick<PlanLine, "id" | "explanation" | "account_parent" | "pool">>;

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

const termOf = (b: Pick<ResultBonus, "term_name">) => (b.term_name ? ` in ${b.term_name}` : "");

/** One line, as the bonus view splits it, each part with how it's reached. */
interface Split {
  line: Line;
  excluded: ExplainedLine;
  included: ExplainedLine;
}

function splitOf(line: Line, counted: ResultBonusLine | undefined, program: string | undefined): Split {
  // Only a part reached by the line's own steps carries its key, so a fixed cost's isn't explained.
  const at = (amount_cents: number, explanation: string | null | undefined, key?: string): ExplainedLine => ({
    name: line.name,
    amount_cents,
    explanation,
    cost_center_id: line.cost_center_id,
    key,
  });
  const amount = line.amount_cents;
  if (!counted) {
    const why = `${formatCents(amount)}: ${program ?? "its program"} has no bonus`;
    return { line, excluded: at(amount, why), included: at(0, null) };
  }
  const included = counted.counted_cents;
  const full = !pooled(line) && included === amount;
  return {
    line,
    excluded: at(pooled(line) ? amount : amount - included, counted.left_out_explanation),
    included: full ? at(included, line.explanation, line.key) : at(included, counted.counted_explanation),
  };
}

const byNumber = (a: { number: string | null; name: string }, b: { number: string | null; name: string }) =>
  (a.number ?? "￿").localeCompare(b.number ?? "￿", undefined, { numeric: true }) || a.name.localeCompare(b.name);

/** Splits added up by account, under each account's parent, as Revenue and expenses lays them out. */
function sectionOf(splits: Split[]): BonusSection {
  const accounts = new Map<string, { account: BonusAccount; parent: BonusGroup["parent"]; splits: Split[] }>();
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
    const byName = new Map<string, Split[]>();
    for (const s of own) byName.set(s.line.name, [...(byName.get(s.line.name) ?? []), s]);
    if (byName.size > 1) {
      account.sublines = [...byName]
        .map(([name, list]) => ({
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
  const groups = new Map<string, BonusGroup>();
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

/** The steps among `explanation` that state `name`'s amount, such as a program's bonus base, then the step after. */
function stepFor(explanation: string | null, prefix: string): string | null {
  const steps = explanation?.split("\n") ?? [];
  const at = steps.findIndex((s) => s.startsWith(prefix));
  return at < 0 ? null : steps.slice(at, at + 2).join("\n");
}

/** What a level of Revenue and expenses shows: the whole area, a program, or one offering. */
export type BonusLevel =
  { kind: "area" } | { kind: "program"; program: string } | { kind: "offering"; offering: ReportOffering };

/**
 * Revenue and expenses as a bonus base counts them, for `offerings` and their `lines`: each account's excluded and
 * included amounts, shared costs in place of indirect costs, then the bonus base, its rate, and the bonus.
 */
export function bonusStatementOf(
  lines: Line[],
  offerings: ReportOffering[],
  level: BonusLevel,
  results: BonusResults,
): BonusStatement | null {
  const bonuses = bonusesFor(offerings, results);
  if (bonuses.length === 0) return null;
  const ids = new Set(bonuses.map((b) => b.id));
  const counted = new Map(results.bonus_lines.filter((b) => ids.has(b.bonus)).map((b) => [b.line, b]));
  const programOf = new Map(offerings.map((o) => [o.key, o.program]));
  const keys = new Set(offerings.map((o) => o.key));
  const own = lines.filter((l) => keys.has(l.cost_center_id ?? ""));
  const splits = own.map((l) =>
    splitOf(l, l.id ? counted.get(l.id) : undefined, programOf.get(l.cost_center_id ?? "")),
  );
  const revenue = sectionOf(splits.filter((s) => s.line.revenue));
  const direct = sectionOf(splits.filter((s) => !s.line.revenue && !pooled(s.line)));
  const sharedLines = splits.filter((s) => pooled(s.line));
  const shared = sectionOf(sharedLines);

  const products = new Set(offerings.flatMap((o) => (o.product_id ? [o.product_id] : [])));
  const programs = results.bonus_programs.filter((p) => ids.has(p.bonus) && products.has(p.product_id));
  const rates = new Set(programs.map((p) => p.shared_cost_rate));
  const rate = rates.size === 1 ? `${percent([...rates][0]!)} shared cost rate` : "each program's shared cost rate";
  const nameOf = new Map(offerings.flatMap((o) => (o.product_id ? [[o.product_id, o.program] as const] : [])));
  const bonusOf = new Map(bonuses.map((b) => [b.id, b]));
  const sharedHow = (): string | null => {
    if (level.kind === "offering") {
      // An indirect cost line's part names its offering's shared costs, after its own step.
      const part = sharedLines.find((s) => s.included.explanation)?.included.explanation;
      return part ? part.split("\n").slice(1).join("\n") || null : null;
    }
    const parts = programs.map((p) => ({
      cents: p.shared_cents,
      label: `${nameOf.get(p.product_id) ?? "Program"}${termOf(bonusOf.get(p.bonus) ?? {})}`,
      steps: p.shared_explanation?.split("\n") ?? [],
    }));
    if (parts.length === 0) return null;
    if (parts.length === 1) return parts[0]!.steps.join("\n");
    const total = parts.reduce((t, p) => t + p.cents, 0);
    return [sumStep(total, parts), ...(level.kind === "program" ? parts.flatMap((p) => p.steps) : [])].join("\n");
  };

  const foot: BonusFootRow[] = [];
  if (level.kind === "offering") {
    const o = level.offering;
    const bonus = bonuses.find((b) => (b.term_id ?? null) === (o.term_id ?? null));
    const program = programs.find((p) => p.bonus === bonus?.id && p.product_id === o.product_id);
    if (bonus && program) {
      const term = termOf(bonus);
      const shareLines = own.filter((l) => l.key.startsWith(`bonus:${bonus.owner}`));
      foot.push(
        {
          name: `${o.program} bonus base${term}`,
          cents: program.base_cents,
          how: stepFor(bonus.explanation, `${formatCents(program.base_cents)} ${o.program} bonus base`),
          kind: "base",
        },
        {
          name: `Bonus base${term}, every program`,
          cents: bonus.net_cents,
          how: stepFor(bonus.explanation, `${formatCents(bonus.net_cents)} bonus base`),
        },
        ...(bonus.bonus_rate === null ? [] : [{ name: "Bonus rate", text: percent(bonus.bonus_rate) }]),
        { name: `Bonus${term}`, cents: bonus.bonus_cents, how: bonus.explanation },
        {
          name: `Share for ${o.program} · ${o.session}`,
          cents: shareLines.reduce((t, l) => t + l.amount_cents, 0),
          how: explainLines(shareLines),
          kind: "total",
        },
      );
    }
  } else if (level.kind === "program") {
    for (const p of programs) {
      const bonus = bonusOf.get(p.bonus)!;
      const term = termOf(bonus);
      foot.push(
        {
          name: `${level.program} bonus base${term}`,
          cents: p.base_cents,
          how: stepFor(bonus.explanation, `${formatCents(p.base_cents)} ${level.program} bonus base`),
          kind: "base",
        },
        { name: `Its part of the bonus${term}`, cents: p.bonus_cents, how: p.bonus_explanation },
      );
    }
    foot.push({ name: "Bonus", cents: programs.reduce((t, p) => t + p.bonus_cents, 0), kind: "total" });
  } else {
    for (const b of bonuses) {
      const rateText =
        b.bonus_rate === null ? "" : `: ${percent(b.bonus_rate)} × ${formatCents(b.net_cents)} bonus base`;
      foot.push({ name: `Bonus${termOf(b)}${rateText}`, cents: b.bonus_cents, how: b.explanation });
    }
    foot.push({ name: "Bonus", cents: bonuses.reduce((t, b) => t + b.bonus_cents, 0), kind: "total" });
  }

  return {
    revenue,
    direct,
    gross: revenue.included - direct.included,
    shared: {
      ...shared,
      head: { name: `Shared costs: ${rate} × bonus MTDC`, cents: shared.included, how: sharedHow() },
    },
    foot,
  };
}

/** One row of the Offerings table's bonus view: a term, a program, or an offering. */
export interface BonusOfferingRow {
  key: string;
  name: string;
  kind: "term" | "program" | "offering";
  revenue: number;
  direct: number | null;
  shared: number | null;
  base: number | null;
  bonus: number | null;
  /** An offering's or program's own key, for its link to Revenue and expenses. */
  show?: string;
}

/**
 * Offerings by term, then program, as their bonus bases count them: a program's row has its base in the term, and an
 * offering's only its revenue, which splits its program's part of the bonus, and its share.
 */
export function bonusOfferingRows(
  terms: { key: string; term: string | null; programs: { program: string; offerings: ReportOffering[] }[] }[],
  lines: Line[],
  results: BonusResults,
  year?: number,
): BonusOfferingRow[] {
  const all = terms.flatMap((t) => t.programs.flatMap((p) => p.offerings));
  const bonuses = bonusesFor(all, results);
  const ids = new Set(bonuses.map((b) => b.id));
  const counted = new Map(results.bonus_lines.filter((b) => ids.has(b.bonus)).map((b) => [b.line, b]));
  const revenueOf = (own: ReportOffering[]) => {
    const keys = new Set(own.map((o) => o.key));
    return lines.filter((l) => l.revenue && keys.has(l.cost_center_id ?? "")).reduce((t, l) => t + l.amount_cents, 0);
  };
  const shareOf = (o: ReportOffering) =>
    lines
      .filter((l) => l.cost_center_id === o.key && bonuses.some((b) => l.key.startsWith(`bonus:${b.owner}`)))
      .reduce((t, l) => t + l.amount_cents, 0);
  const rows: BonusOfferingRow[] = [];
  for (const t of terms) {
    const inTerm = t.programs.flatMap((p) => p.offerings);
    const bonus = bonuses.find((b) => (b.term_id ?? null) === (inTerm[0]?.term_id ?? null));
    const programRows = t.programs.map(({ program, offerings }) => {
      const p = results.bonus_programs.find(
        (r) => r.bonus === bonus?.id && offerings.some((o) => o.product_id === r.product_id),
      );
      return { program, offerings, p };
    });
    const sum = (f: (r: ResultBonusProgram) => number) =>
      programRows.reduce((total, r) => total + (r.p ? f(r.p) : 0), 0);
    const anyBonus = programRows.some((r) => r.p);
    rows.push({
      key: t.key,
      name: String(t.term ?? year ?? ""),
      kind: "term",
      // Only its programs with a bonus, so it reads across to their bonus base.
      revenue: anyBonus ? sum((p) => p.revenue_cents) : revenueOf(inTerm),
      direct: anyBonus ? sum((p) => p.direct_cents) : null,
      shared: anyBonus ? sum((p) => p.shared_cents) : null,
      base: bonus ? bonus.net_cents : null,
      bonus: bonus ? bonus.bonus_cents : null,
    });
    for (const { program, offerings, p } of programRows) {
      rows.push({
        key: `${t.key} ${program}`,
        name: program,
        kind: "program",
        revenue: p?.revenue_cents ?? revenueOf(offerings),
        direct: p?.direct_cents ?? null,
        shared: p?.shared_cents ?? null,
        base: p?.base_cents ?? null,
        bonus: p?.bonus_cents ?? null,
        show: `program:${program}`,
      });
      for (const o of offerings) {
        const own = lines.filter((l) => l.cost_center_id === o.key && l.revenue);
        rows.push({
          key: o.key,
          name: o.session,
          kind: "offering",
          revenue: own.reduce(
            (t2, l) => t2 + (l.id && counted.get(l.id) ? counted.get(l.id)!.counted_cents : l.amount_cents),
            0,
          ),
          direct: null,
          shared: null,
          base: null,
          bonus: p ? shareOf(o) : null,
          show: `offering:${o.key}`,
        });
      }
    }
  }
  return rows;
}
