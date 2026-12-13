import type { MouseEvent } from "react";
import {
  byTermAndProgram,
  operating,
  stepsOf,
  type Explained,
  type Per,
  type PlanWarning,
  type ReportOffering,
  type Steps,
} from "@/model/reports";
import type { PlanLine } from "@/model/financial-plans";
import { bonusHowOf, bonusStepsOf, type BonusResults } from "@/model/bonus-base";
import { about, placeOf, programWarnings } from "@/model/warnings";
import { NoteInfo } from "../note-info";
import { WarningMark } from "../warning-mark";
import { OfferingName } from "./offering-name";
import { StepsTable, type StepsRow } from "./steps-table";

// What a program area spends outside its programs, such as its director's time, as on the Overview's Programs.
const CHARGED = "Outside its programs";

export interface OfferingsTableProps {
  offerings: ReportOffering[];
  /** The program area's lines, which each offering's money, and what's outside its programs, add up. */
  lines: PlanLine[];
  /** Its programs' P&L rows, by `product:<id>`, whose explanations their revenue opens to. */
  explained: Map<string, Explained>;
  warnings: PlanWarning[];
  /** The Financial Plan's year, which heads the term that covers the whole year. */
  year?: number | undefined;
  per: Per;
  /** Its bonuses, given to show the money as their bonus bases count it in place of the net. */
  bonus?: BonusResults | undefined;
  /** A link to the program's or offering's revenue and expenses, given what to show them for. */
  linkTo?: ((show: string) => { href: string; onClick: (event: MouseEvent) => void }) | undefined;
}

/**
 * Offerings by term, then program, each from revenue to net, in all, for each participant, or for each hour of
 * activity, in a Steps Table. Per participant, each offering's target, capacity and break even come first; per
 * hour, its hours. Each program's and offering's name links to its revenue and expenses. Given `bonus`, the same
 * rows and columns show what their bonus bases count, each base opening to its bonus.
 */
export function OfferingsTable({
  offerings,
  lines,
  explained,
  warnings,
  year,
  per,
  bonus,
  linkTo,
}: OfferingsTableProps) {
  const terms = byTermAndProgram(offerings);
  const showTerms = terms.length > 1 || terms.some((t) => t.term !== null);
  const bonusSteps = bonus ? bonusStepsOf(offerings, operating(lines), bonus) : null;
  // In the bonus view, offerings in a program with no bonus show nothing, and add nothing to the rows above them, not
  // even to what their money is divided by.
  const moneyOf = (own: ReportOffering[]): Pick<StepsRow, "steps" | "bonusHow" | "divisor"> => {
    if (bonusSteps) {
      const counted = own.filter((o) => bonusSteps.get(o.key));
      if (counted.length === 0) return { steps: null };
      const add = (f: (s: Steps) => number) => counted.reduce((t, o) => t + f(bonusSteps.get(o.key)!), 0);
      return {
        steps: {
          revenue_cents: add((s) => s.revenue_cents),
          direct_cents: add((s) => s.direct_cents),
          indirect_cents: add((s) => s.indirect_cents),
        },
        bonusHow: bonusHowOf(counted, operating(lines), bonus!),
        divisor: counted,
      };
    }
    const keys = new Set(own.map((o) => o.key));
    return { steps: stepsOf(lines.filter((l) => keys.has(l.cost_center_id ?? ""))) };
  };
  const keys = new Set(offerings.map((o) => o.key));
  const charged = stepsOf(lines.filter((l) => !keys.has(l.cost_center_id ?? "")));
  const anyCharged = charged.revenue_cents !== 0 || charged.direct_cents !== 0 || charged.indirect_cents !== 0;

  const byProgram = (programs: (typeof terms)[number]["programs"], termName: string | null) =>
    programs.map(({ program, offerings: listed }): StepsRow => {
      const product = listed.every((o) => o.product_id === listed[0]?.product_id) ? listed[0]?.product_id : null;
      const money = moneyOf(listed);
      const steps = money.steps;
      const row = product && !bonus ? explained.get(`product:${product}`) : undefined;
      return {
        key: `${termName ?? ""} ${program}`,
        name: (
          <span className="inline-flex items-center gap-1">
            {linkTo ? (
              <a {...linkTo(`program:${program}`)} className="text-link underline underline-offset-4">
                {program}
              </a>
            ) : (
              program
            )}
            <WarningMark warnings={programWarnings(warnings, listed[0]?.program_id)} />
          </span>
        ),
        label: program,
        ...money,
        offerings: listed,
        how: row && row.revenue_cents === steps?.revenue_cents ? row.revenue_explanation : null,
        rows: listed.map((o): StepsRow => {
          const money = moneyOf([o]);
          return {
            key: o.key,
            name: (
              <span className="inline-flex items-center gap-1">
                <OfferingName offering={o} link={linkTo?.(`offering:${o.key}`)} />
                <NoteInfo note={o.note} />
                <WarningMark warnings={about(warnings, o.key).filter((w) => placeOf(w) === "list")} />
              </span>
            ),
            label: `${o.program} · ${o.session}`,
            context: termName ? `${program} · ${termName}` : program,
            ...money,
            offerings: [o],
            how: !bonus && o.revenue_cents === money.steps?.revenue_cents ? o.revenue_explanation : null,
            offering: o,
          };
        }),
      };
    });

  const rows: StepsRow[] = [
    ...(showTerms
      ? terms.map(({ key, term, programs }): StepsRow => {
          const inTerm = programs.flatMap((p) => p.offerings);
          const name = String(term ?? year ?? "");
          return {
            key,
            name,
            label: name,
            ...moneyOf(inTerm),
            offerings: inTerm,
            rows: byProgram(programs, name),
          };
        })
      : terms.flatMap((t) => byProgram(t.programs, null))),
    ...(anyCharged
      ? [
          {
            key: "charged",
            name: CHARGED,
            label: CHARGED,
            // No bonus base counts what's outside its programs.
            steps: bonusSteps ? null : charged,
            offerings,
            charged: true,
          },
        ]
      : []),
  ];
  return (
    <StepsTable
      label="Offerings"
      nameHead="Offering"
      whole="the program area"
      rows={rows}
      footer={[
        {
          key: "total",
          name: "Total",
          label: "Total",
          ...(bonusSteps ? moneyOf(offerings) : { steps: stepsOf(lines) }),
          offerings,
        },
      ]}
      share={(bonusSteps ? moneyOf(offerings).steps : null) ?? stepsOf(lines)}
      per={per}
      offerings
      warnings={warnings}
      bonus={!!bonusSteps}
      stickyHead
    />
  );
}
