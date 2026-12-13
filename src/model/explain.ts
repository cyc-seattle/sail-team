// How an amount made of several of platform's lines is explained: their sum, then each one's steps.
import { formatCents } from "./money.ts";

/** A line as an explanation reads it. */
export interface ExplainedLine {
  name: string;
  amount_cents: number;
  /** Platform's steps, the result first, one a line. None in results from before platform explained them. */
  explanation?: string | null | undefined;
  cost_center_id?: string | null | undefined;
  /** The engine's key for the line, which says what kind it is, such as `budget:<id>` for a fixed cost. */
  key?: string | undefined;
}

/**
 * A line a planner entered as an amount: a fixed cost, a capital purchase, or a pool's share of a fixed cost. Its
 * amount is what was entered, so there's nothing to explain.
 */
export const isFixed = (line: Pick<ExplainedLine, "key">) => /^(?:budget|capital|pool:.*:budget):/.test(line.key ?? "");

/**
 * A share of a program or area cost starts with its own step, by the offering's own MTDC or evenly, then the whole
 * cost's (cyc-seattle/platform#552).
 */
const SHARE = /(?: own MTDC| [\d,]+ offerings)(?: [+−] \$[\d,.]+ rounding)?$/;

/** The money a step starts with, in cents, such as 175001 for "$1,750.01 = …". */
function resultOf(step: string): number | null {
  const match = /^(−?)\$([\d,]+\.\d\d)/.exec(step);
  return match ? (match[1] ? -1 : 1) * Math.round(Number(match[2]!.replace(/,/g, "")) * 100) : null;
}

/** "$12,100.61 = $10,480.49 Coach wages + $1,620.12 Social Security": a sum written out, as platform writes one. */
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
 * The steps of lines with one name: its own, or a cost's whole when they're its every share. None for a fixed cost, or
 * for lines on several offerings that aren't one cost's shares, until platform stores what they're calculated from
 * (cyc-seattle/platform#554).
 */
function groupSteps(name: string, lines: ExplainedLine[], cents: number): string[] | null {
  if (lines.every(isFixed)) return null;
  const steps = lines.map((l) => l.explanation?.split("\n") ?? null);
  if (steps.some((s) => s === null)) return null;
  if (lines.length === 1) return steps[0]!;
  const rests = new Set(steps.map((s) => (SHARE.test(s![0]!) ? s!.slice(1).join("\n") : null)));
  const [rest] = rests;
  if (rests.size === 1 && rest && resultOf(rest) === cents) return rest.split("\n");
  const centers = new Set(lines.map((l) => l.cost_center_id ?? ""));
  if (centers.size > 1) return null;
  return [
    sumStep(
      cents,
      lines.map((l) => ({ cents: l.amount_cents, label: name })),
    ),
    ...steps.flatMap((s) => s!),
  ];
}

/**
 * How lines' amount is calculated, the result first, one step a line: the one line's own steps, or their sum by name
 * and then each name's. A cost split over offerings shows once, at its whole amount, where every share of it is here.
 * Null for a fixed cost, for lines merged across offerings, and when a line has no explanation, as in results from
 * before platform explained them.
 */
export function explainLines(lines: ExplainedLine[]): string | null {
  const own = lines.filter((l) => l.amount_cents !== 0);
  if (own.length === 0) return null;
  const byName = new Map<string, ExplainedLine[]>();
  for (const l of own) byName.set(l.name, [...(byName.get(l.name) ?? []), l]);
  const groups = [...byName].map(([name, list]) => {
    const cents = list.reduce((t, l) => t + l.amount_cents, 0);
    return { name, cents, steps: groupSteps(name, list, cents) };
  });
  if (groups.some((g) => g.steps === null)) return null;
  if (groups.length === 1) return groups[0]!.steps!.join("\n");
  const total = groups.reduce((t, g) => t + g.cents, 0);
  return [
    sumStep(
      total,
      groups.map((g) => ({ cents: g.cents, label: g.name })),
    ),
    ...groups.flatMap((g) => g.steps!),
  ].join("\n");
}

const sharePercent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });

/**
 * The MTDC share indirect costs are by, from a P&L's expenses as platform states it once: its name, such as "12.5%
 * MTDC share", and how the indirect costs are calculated from it (cyc-seattle/platform#552). None in results from
 * before platform stated it.
 */
export function mtdcShareOf(expense: string | null | undefined): { name: string; how: string } | null {
  const steps = expense?.split("\n") ?? [];
  const share = /× (\$[\d,.]+) (?:program )?MTDC ÷ (\$[\d,.]+) programs' MTDC/.exec(steps[1] ?? "");
  const [own, all] = [share?.[1], share?.[2]].map((m) => (m ? Number(m.replace(/[$,]/g, "")) : 0));
  if (!share || !all) return null;
  return { name: `${sharePercent.format(own! / all)} MTDC share`, how: steps.slice(1).join("\n") };
}

/** One kind of line in an account: every line of one name, merged across offerings, with how it's calculated. */
export interface Subline {
  name: string;
  cents: number;
  explanation: string | null;
}

/** An account's lines by kind, merged across offerings, largest first. None when it's one kind of line. */
export function sublinesOf(lines: ExplainedLine[], sign: (line: ExplainedLine) => number = () => 1): Subline[] {
  const byName = new Map<string, ExplainedLine[]>();
  for (const l of lines.filter((l) => l.amount_cents !== 0)) byName.set(l.name, [...(byName.get(l.name) ?? []), l]);
  if (byName.size < 2) return [];
  return [...byName]
    .map(([name, own]) => ({
      name,
      cents: own.reduce((t, l) => t + sign(l) * l.amount_cents, 0),
      explanation: explainLines(own),
    }))
    .sort((a, b) => Math.abs(b.cents) - Math.abs(a.cents) || a.name.localeCompare(b.name));
}
