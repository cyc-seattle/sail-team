// How an amount is calculated, written from the values platform stores for it, never read from its words
// (cyc-seattle/platform#554).
import { formatCents, formatExactCents } from "./money.ts";

/** What a whole's shares are by, and the words for one share's and for all of them. */
export interface Basis {
  money: boolean;
  /** Such as "target enrollment" or "own MTDC". None for a share by the line's own amount, named for the line. */
  unit: string | null;
  /** Such as "programs' MTDC". */
  of: string;
  /** An MTDC share, which its line names as "MTDC share" and states only on Indirect costs' heading. */
  mtdc?: boolean;
}

/** What a share is of: a shared cost, a position's salary, or a program's part of a bonus or its shared costs. */
export interface Whole {
  id: string;
  name: string;
  cents: number;
  basis: Basis;
  /** What all its shares are by, such as 160 target enrollment. */
  total: number;
  /** How the whole is calculated, the result first, one step a line. None for an amount a planner entered. */
  steps: string[];
}

/** The values an amount is calculated from, as platform stores them. */
export interface Values {
  calculated_as: "entered" | "quantity_at_rate" | "percent_of_amount" | "share";
  quantity: number | null;
  quantity_unit: string | null;
  unit_rate_cents: number | null;
  percent_rate: number | null;
  percent_of_cents: number | null;
  percent_of: string | null;
  share_percent: number | null;
  share_basis: number | null;
  whole: Whole | null;
  rounding_cents: number;
}

/** A line as an explanation reads it. */
export interface ExplainedLine {
  name: string;
  amount_cents: number;
  /** Its kind, the same on every offering, which lines added up across offerings are grouped by. */
  kind?: string | null | undefined;
  /** What it's calculated from. None in results from before platform stored them. */
  values?: Values | null | undefined;
  /** Platform's own words, shown whole for results with no values, and never read. */
  explanation?: string | null | undefined;
  /** Why it's left out, for an amount a bonus base leaves out: "$533.42: <reason>". */
  reason?: string | undefined;
  /** The reason for several, when theirs differ in name only, such as "their programs have no bonus". */
  reasons?: string | undefined;
  /** For what a bonus base counts of a line less a part of it, that part. */
  less?: { cents: number; label: string } | undefined;
  /** For an indirect cost, its pool, which tells apart two kinds with one name. */
  pool?: { name: string | null } | null | undefined;
}

const counts = new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 });
const roughCounts = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const percents = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2 });

/** A rate as a percent, such as "6.2%". */
export const formatPercent = (rate: number) => percents.format(rate);

/** "an hour", "a boat hour", "an enrollment": one of a quantity's unit. */
function oneOf(unit: string): string {
  const one = unit.replace(/(?<!s)s$/, "");
  return `${/^(?:[aeiou]|hour)/i.test(one) ? "an" : "a"} ${one}`;
}

const rounding = (cents: number) =>
  cents === 0 ? "" : ` ${cents < 0 ? "−" : "+"} ${formatCents(Math.abs(cents))} rounding`;

/** The step for `quantity` of `unit` at a rate, the average of a blend when `rate` is none. */
function quantityStep(cents: number, quantity: number, unit: string, rate: number | null, off = 0): string {
  if (rate !== null)
    return `${formatCents(cents)} = ${counts.format(quantity)} ${unit} at ${formatExactCents(rate)} ${oneOf(unit)}${rounding(off)}`;
  const average = cents / quantity;
  const shown = Math.abs(average) >= 100 ? Math.round(average) : Math.round(average * 1000) / 1000;
  return `${formatCents(cents)} = ${roughCounts.format(quantity)} ${unit} at ${formatExactCents(shown)} ${oneOf(unit)} (avg.)`;
}

const basisOf = (basis: Basis, value: number, own: string) =>
  `${basis.money ? formatCents(value) : counts.format(value)} ${basis.unit ?? own}`;

/** A share's steps: its percent of the whole, what that percent is, then how the whole is calculated. */
function shareSteps(name: string, cents: number, percent: number, basisValue: number, whole: Whole, off: number) {
  if (percent === 1 && off === 0) return whole.steps.length > 0 ? whole.steps : null;
  const rate = formatPercent(percent);
  return [
    `${formatCents(cents)} = ${rate}${whole.basis.mtdc ? " MTDC share" : ""} × ${formatCents(whole.cents)} ${whole.name}${rounding(off)}`,
    // An MTDC share is stated once, on Indirect costs' heading.
    ...(whole.basis.mtdc
      ? []
      : [
          `${rate} = ${basisOf(whole.basis, basisValue, name)} ÷ ${basisOf({ ...whole.basis, unit: whole.basis.of }, whole.total, name)}`,
        ]),
    ...whole.steps,
  ];
}

/** How one amount is calculated from its values, the result first, one step a line. None for an entered amount. */
export function stepsOf(name: string, cents: number, v: Values): string[] | null {
  switch (v.calculated_as) {
    case "entered":
      return null;
    case "quantity_at_rate":
      if (v.quantity === null || v.quantity === 0 || v.quantity_unit === null) return null;
      return [quantityStep(cents, v.quantity, v.quantity_unit, v.unit_rate_cents, v.rounding_cents)];
    case "percent_of_amount":
      if (v.percent_rate === null || v.percent_of_cents === null) return null;
      return [
        `${formatCents(cents)} = ${formatPercent(v.percent_rate)} × ${formatCents(v.percent_of_cents)} ${v.percent_of ?? ""}`.trimEnd() +
          rounding(v.rounding_cents),
      ];
    case "share":
      if (!v.whole || v.share_percent === null) return null;
      return shareSteps(name, cents, v.share_percent, v.share_basis ?? 0, v.whole, v.rounding_cents);
  }
}

const same = <T>(values: T[]): T | undefined => (values.every((x) => x === values[0]) ? values[0] : undefined);

/**
 * How amounts of one kind added up are calculated: shares of one whole as one share, else a quantity in one unit at
 * its rate, or its average rate, else one percent of every amount. None when they've no single unit.
 */
function mergedSteps(name: string, cents: number, all: Values[]): string[] | null {
  if (all.every((v) => v.calculated_as === "entered")) return null;
  if (all.length === 1) return stepsOf(name, cents, all[0]!);
  const whole = same(all.map((v) => v.whole?.id ?? null));
  if (whole && all.every((v) => v.calculated_as === "share" && v.share_percent !== null)) {
    const w = all[0]!.whole!;
    const percent = all.reduce((t, v) => t + v.share_percent!, 0);
    if (cents === w.cents) return w.steps.length > 0 ? w.steps : null;
    const basis = all.reduce((t, v) => t + (v.share_basis ?? 0), 0);
    return shareSteps(name, cents, percent, basis, w, cents - Math.round(percent * w.cents));
  }
  const unit = same(all.map((v) => v.quantity_unit));
  if (unit && all.every((v) => v.quantity !== null)) {
    const quantity = all.reduce((t, v) => t + v.quantity!, 0);
    if (quantity === 0) return null;
    const rate = same(all.map((v) => v.unit_rate_cents)) ?? null;
    const exact = rate !== null && Math.round(quantity * rate) === cents;
    return [quantityStep(cents, Math.round(quantity * 10_000) / 10_000, unit, exact ? rate : null)];
  }
  const rate = same(all.map((v) => v.percent_rate));
  const of = same(all.map((v) => v.percent_of));
  if (all.every((v) => v.calculated_as === "percent_of_amount") && rate != null && of !== undefined) {
    const base = all.reduce((t, v) => t + (v.percent_of_cents ?? 0), 0);
    return stepsOf(name, cents, {
      ...all[0]!,
      percent_of_cents: base,
      rounding_cents: cents - Math.round(rate * base),
    });
  }
  return null;
}

/** "$12,100.61 = $10,480.49 Coach wages + $1,620.12 Social Security": a sum written out. */
export function sumStep(total: number, parts: { cents: number; label: string }[]): string {
  const text = parts
    .map((p, i) =>
      i === 0
        ? `${formatCents(p.cents)} ${p.label}`
        : `${p.cents < 0 ? "−" : "+"} ${formatCents(Math.abs(p.cents))} ${p.label}`,
    )
    .join(" ");
  return `${formatCents(total)} = ${text}`;
}

/**
 * How lines of one kind are calculated, the result first, one step a line, from their values. Lines added up across
 * offerings read as one share of their whole, or one quantity at its average rate (cyc-seattle/platform#554). None
 * for an entered amount, for lines with no single unit, and for several lines from before platform stored values,
 * whose own words show only for a line alone.
 */
export function explainLines(lines: ExplainedLine[]): string | null {
  const own = lines.filter((l) => l.amount_cents !== 0);
  if (own.length === 0) return null;
  const cents = own.reduce((t, l) => t + l.amount_cents, 0);
  const reason = same(own.map((l) => l.reason)) ?? same(own.map((l) => l.reasons));
  if (reason !== undefined) return `${formatCents(cents)}: ${reason}`;
  if (own.some((l) => l.reason !== undefined)) return null;
  const label = same(own.map((l) => l.less?.label));
  if (label !== undefined) {
    const less = own.reduce((t, l) => t + l.less!.cents, 0);
    return `${formatCents(cents)} = ${formatCents(cents + less)} ${own[0]!.name} − ${formatCents(less)} ${label}`;
  }
  if (own.some((l) => l.less !== undefined)) return null;
  if (own.some((l) => !l.values)) return own.length === 1 ? (own[0]!.explanation ?? null) : null;
  if (new Set(own.map((l) => l.kind ?? l.name)).size > 1) return null;
  return (
    mergedSteps(
      own[0]!.name,
      cents,
      own.map((l) => l.values!),
    )?.join("\n") ?? null
  );
}

/** One kind of line in an account: every line of one kind and unit, merged across offerings, with how it's calculated. */
export interface Subline {
  name: string;
  cents: number;
  explanation: string | null;
}

/**
 * Items by their line's kind and unit, as an account's sublines group them, each with its name: the line's, and its
 * pool's after it where two kinds share a name. Entered lines, and lines from before platform stored values, by name.
 */
export function kindsOf<T>(items: T[], lineOf: (item: T) => ExplainedLine): { name: string; items: T[] }[] {
  const kinds = new Map<string, T[]>();
  for (const item of items) {
    const l = lineOf(item);
    // Entered amounts have nothing to explain, so those of one name stay one.
    const id =
      l.kind && l.values?.calculated_as !== "entered"
        ? `${l.kind}\n${l.values?.quantity_unit ?? ""}`
        : `name\n${l.name}`;
    kinds.set(id, [...(kinds.get(id) ?? []), item]);
  }
  const named = [...kinds.values()].map((own) => ({ line: lineOf(own[0]!), items: own }));
  return named.map(({ line, items: own }) => {
    const shared = named.filter((n) => n.line.name === line.name).length > 1;
    return { name: shared && line.pool?.name ? `${line.name} (${line.pool.name})` : line.name, items: own };
  });
}

/** An account's lines by kind, merged across offerings, largest first. None when it's one kind of line. */
export function sublinesOf<T extends ExplainedLine>(lines: T[], sign: (line: T) => number = () => 1): Subline[] {
  const kinds = kindsOf(
    lines.filter((l) => l.amount_cents !== 0),
    (l) => l,
  );
  if (kinds.length < 2) return [];
  return kinds
    .map(({ name, items: own }) => ({
      name,
      cents: own.reduce((t, l) => t + sign(l) * l.amount_cents, 0),
      explanation: explainLines(own),
    }))
    .sort((a, b) => Math.abs(b.cents) - Math.abs(a.cents) || a.name.localeCompare(b.name));
}

/**
 * An offering's, program's or area's MTDC share, which its indirect costs are, as Indirect costs' heading names it,
 * and how it's found. None in results from before platform stored it.
 */
export function mtdcShareOf(
  row: { indirect_share_percent?: number | null; mtdc_cents?: number; program_mtdc_cents?: number } | undefined,
): { name: string; how: string | null } | null {
  const share = row?.indirect_share_percent;
  if (share == null) return null;
  return {
    name: `${formatPercent(share)} MTDC share`,
    how:
      row!.mtdc_cents === undefined || !row!.program_mtdc_cents
        ? null
        : `${formatPercent(share)} = ${formatCents(row!.mtdc_cents)} MTDC ÷ ${formatCents(row!.program_mtdc_cents)} programs' MTDC`,
  };
}
