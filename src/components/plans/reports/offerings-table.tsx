import { Fragment, type MouseEvent, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  byTermAndProgram,
  divisorOf,
  grossMarginOf,
  hoursOf,
  netOf,
  perUnit,
  stepsOf,
  type Explained,
  type Per,
  type PlanWarning,
  type ReportOffering,
  type Steps,
} from "@/model/reports";
import type { PlanLine } from "@/model/financial-plans";
import { about, placeOf } from "@/model/warnings";
import { cn } from "@/lib/utils";
import { HeldNumber } from "../held-field";
import { usePlanEditing } from "../plan-editing";
import { Figure } from "../figure";
import { Money } from "../money";
import { NoteInfo } from "../note-info";
import { OfferingName } from "./offering-name";
import { SubtotalRow } from "../report-table";
import { WarningMark } from "../warning-mark";

const pinned = "sticky left-0 z-10 bg-background";
const count = (n: number) => n.toLocaleString("en-US");
const none = <span className="text-muted-foreground">—</span>;
const hoursText = (hours: number | null) =>
  hours === null ? none : hours.toLocaleString("en-US", { maximumFractionDigits: 1 });

function Num({ children }: { children?: ReactNode }) {
  return <TableCell className="text-right tabular-nums">{children}</TableCell>;
}

/** The engine's warnings about one offering's break even or capacity, from the given codes. */
const offeringWarnings = (warnings: PlanWarning[], o: ReportOffering, codes: string[]) =>
  warnings.filter((w) => placeOf(w) === "offering" && w.subject === o.key && codes.includes(w.code));

/** A number in an offering's row, with the engine's warnings about it beside it. */
function Marked({ children, warnings }: { children: ReactNode; warnings: PlanWarning[] }) {
  return (
    <TableCell className="text-right tabular-nums">
      <span className="inline-flex items-center gap-1">
        <WarningMark warnings={warnings} />
        {children}
      </span>
    </TableCell>
  );
}

/** The fewest enrollments at which the offering pays for itself. */
function Breakeven({ offering: o, warnings }: { offering: ReportOffering; warnings: PlanWarning[] }) {
  if (!o.capacity_set) return <Num>{none}</Num>;
  return (
    <Marked warnings={offeringWarnings(warnings, o, ["breakeven_above_target", "never_breaks_even"])}>
      <Figure how={o.breakeven_explanation} label={`${o.program} · ${o.session} break even`}>
        {o.breakeven == null ? "Never" : count(o.breakeven)}
      </Figure>
    </Marked>
  );
}

/** An offering's own value, as the plan sets it. */
const offeringFields = {
  capacity: { name: "capacity", kind: "count" },
  target_enrollment: { name: "target", kind: "count" },
  price_cents: { name: "fee", kind: "dollars" },
} as const;

/**
 * An offering's capacity, target or fee: changed in place, held until Apply, when the report can change it. A capacity
 * left blank takes the target. Its capacity is marked when its boats seat fewer.
 */
function OfferingNumber({
  offering: o,
  field,
  warnings,
}: {
  offering: ReportOffering;
  field: keyof typeof offeringFields;
  warnings: PlanWarning[];
}) {
  const editing = usePlanEditing();
  const marks = field === "capacity" ? offeringWarnings(warnings, o, ["capacity_below_max"]) : [];
  if (!editing?.can.offerings) {
    return (
      <Marked warnings={marks}>
        {field === "price_cents" ? (
          <Money cents={o.fee_cents} whole />
        ) : (
          count(field === "capacity" ? o.capacity : o.estimated)
        )}
      </Marked>
    );
  }
  const { name, kind } = offeringFields[field];
  const was =
    field === "capacity"
      ? o.capacity_set
        ? o.capacity
        : null
      : field === "target_enrollment"
        ? o.estimated
        : o.fee_cents;
  return (
    <TableCell className="py-1 text-right">
      <span className="inline-flex items-center gap-1">
        <WarningMark warnings={marks} />
        <HeldNumber
          refTo={{ table: "plan_offerings", id: o.key, field }}
          was={was}
          kind={kind}
          optional={field === "capacity"}
          label={`${o.program} ${o.session} ${name}`}
        />
      </span>
    </TableCell>
  );
}

/** Money as the table shows it, in whole dollars. */
function Amount({
  cents,
  per,
  colored = false,
  how,
  label,
}: {
  cents: number | null;
  per: Per;
  colored?: boolean;
  /** How platform calculated it, which only the whole amount opens to. */
  how?: string | null | undefined;
  label?: string;
}) {
  return (
    <TableCell className="text-right">
      {cents === null ? (
        none
      ) : (
        <Figure how={per === "overall" ? how : null} label={label ?? ""}>
          <Money cents={cents} colored={colored} whole />
        </Figure>
      )}
    </TableCell>
  );
}

/** Revenue to net, divided by `by`; revenue opens to how it's calculated, in all. */
function MoneyCells({
  steps,
  by,
  per,
  how,
  label,
}: {
  steps: Steps;
  by: number;
  per: Per;
  how?: string | null | undefined;
  label: string;
}) {
  const at = (cents: number) => perUnit(cents, by);
  return (
    <>
      <Amount cents={at(steps.revenue_cents)} per={per} how={how} label={`${label} revenue`} />
      <Amount cents={at(steps.direct_cents)} per={per} />
      <Amount cents={at(grossMarginOf(steps))} per={per} colored />
      <Amount cents={at(steps.indirect_cents)} per={per} />
      <Amount cents={at(netOf(steps))} per={per} colored />
    </>
  );
}

/** The columns before the money: per participant, an offering's fee and enrollment; per hour, its hours. */
const inputHeads: Record<Per, string[]> = {
  overall: [],
  participant: ["Fee", "Target", "Capacity", "Break even"],
  hour: ["Hours"],
};
const help: Record<string, string> = {
  "Break even": "The fewest enrollments at which its net is zero or more",
  Capacity: "The most enrollments it takes",
  Hours:
    "The time of its activities, start to end, and of those its activity blocks share, but for travel, setup and clean up. Time ashore counts",
};
const money = ["Revenue", "Direct costs", "Gross margin", "Indirect costs", "Net"];

/** Target and capacity added up over offerings, with no fee or break even of their own; or their hours. */
function SumCells({ offerings, per }: { offerings: ReportOffering[]; per: Per }) {
  if (per === "overall") return null;
  if (per === "hour") return <Num>{hoursText(hoursOf(offerings))}</Num>;
  return (
    <>
      <Num />
      <Num>{count(offerings.reduce((t, o) => t + o.estimated, 0))}</Num>
      <Num>{count(offerings.reduce((t, o) => t + o.capacity, 0))}</Num>
      <Num />
    </>
  );
}

const programWarnings = (warnings: PlanWarning[], programId: string | null | undefined) =>
  programId ? warnings.filter((w) => placeOf(w) === "program" && w.subject === programId) : [];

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
  /** A link to the program's or offering's revenue and expenses, given what to show them for. */
  linkTo?: ((show: string) => { href: string; onClick: (event: MouseEvent) => void }) | undefined;
}

/**
 * Offerings by term, then program, each from revenue to net, in all, for each participant, or for each hour on the
 * water. Per participant, each offering's fee, target, capacity and break even come first; per hour, its hours.
 * Each program's and offering's name links to its revenue and expenses.
 */
export function OfferingsTable({ offerings, lines, explained, warnings, year, per, linkTo }: OfferingsTableProps) {
  const terms = byTermAndProgram(offerings);
  const showTerms = terms.length > 1 || terms.some((t) => t.term !== null);
  const stepsFor = (own: ReportOffering[]) => {
    const keys = new Set(own.map((o) => o.key));
    return stepsOf(lines.filter((l) => keys.has(l.cost_center_id ?? "")));
  };
  const keys = new Set(offerings.map((o) => o.key));
  const charged = stepsOf(lines.filter((l) => !keys.has(l.cost_center_id ?? "")));
  const anyCharged = charged.revenue_cents !== 0 || charged.direct_cents !== 0 || charged.indirect_cents !== 0;
  const by = (own: ReportOffering[]) => divisorOf(own, per);
  const heads = inputHeads[per];
  const indent = showTerms ? ["pl-5", "pl-10"] : ["", "pl-5"];
  return (
    <Table aria-label="Offerings">
      <TableHeader>
        <TableRow>
          <TableHead className={pinned}>Offering</TableHead>
          {[...heads, ...money].map((h) => (
            <TableHead key={h} className="text-right">
              <span className="inline-flex items-center gap-0.5">
                {h}
                <NoteInfo note={help[h]} label={`What ${h} means`} />
              </span>
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {terms.map(({ key, term, programs }) => {
          const inTerm = programs.flatMap((p) => p.offerings);
          const name = String(term ?? year ?? "");
          return (
            <Fragment key={key}>
              {showTerms && (
                <SubtotalRow>
                  <TableCell className={cn(pinned, "pt-4")}>{name}</TableCell>
                  <SumCells offerings={inTerm} per={per} />
                  <MoneyCells steps={stepsFor(inTerm)} by={by(inTerm)} per={per} label={name} />
                </SubtotalRow>
              )}
              {programs.map(({ program, offerings: listed }) => {
                const product = listed.every((o) => o.product_id === listed[0]?.product_id)
                  ? listed[0]?.product_id
                  : null;
                const steps = stepsFor(listed);
                const row = product ? explained.get(`product:${product}`) : undefined;
                return (
                  <Fragment key={program}>
                    <SubtotalRow>
                      {/* A long name wraps, so the money's last column fits on a laptop. */}
                      <TableCell className={cn(pinned, "whitespace-normal", indent[0])}>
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
                      </TableCell>
                      <SumCells offerings={listed} per={per} />
                      <MoneyCells
                        steps={steps}
                        by={by(listed)}
                        per={per}
                        label={program}
                        how={row?.revenue_cents === steps.revenue_cents ? row.revenue_explanation : null}
                      />
                    </SubtotalRow>
                    {listed.map((o) => {
                      const mine = stepsFor([o]);
                      return (
                        <TableRow key={o.key}>
                          <TableCell className={cn(pinned, "whitespace-normal", indent[1])}>
                            <span className="inline-flex items-center gap-1">
                              <OfferingName offering={o} link={linkTo?.(`offering:${o.key}`)} />
                              <NoteInfo note={o.note} />
                              <WarningMark warnings={about(warnings, o.key).filter((w) => placeOf(w) === "list")} />
                            </span>
                          </TableCell>
                          {per === "participant" && (
                            <>
                              <OfferingNumber offering={o} field="price_cents" warnings={warnings} />
                              <OfferingNumber offering={o} field="target_enrollment" warnings={warnings} />
                              <OfferingNumber offering={o} field="capacity" warnings={warnings} />
                              <Breakeven offering={o} warnings={warnings} />
                            </>
                          )}
                          {per === "hour" && <Num>{hoursText(o.activity_hours ?? null)}</Num>}
                          <MoneyCells
                            steps={mine}
                            by={by([o])}
                            per={per}
                            label={`${o.program} · ${o.session}`}
                            how={o.revenue_cents === mine.revenue_cents ? o.revenue_explanation : null}
                          />
                        </TableRow>
                      );
                    })}
                  </Fragment>
                );
              })}
            </Fragment>
          );
        })}
        {/* What isn't an offering has no participants to divide by. */}
        {anyCharged && per === "overall" && (
          <TableRow>
            <TableCell className={pinned}>{CHARGED}</TableCell>
            <MoneyCells steps={charged} by={1} per={per} label={CHARGED} />
          </TableRow>
        )}
        <SubtotalRow total>
          <TableCell className={pinned}>Total</TableCell>
          <SumCells offerings={offerings} per={per} />
          <MoneyCells
            steps={per === "overall" ? stepsOf(lines) : stepsFor(offerings)}
            by={by(offerings)}
            per={per}
            label="Total"
          />
        </SubtotalRow>
      </TableBody>
    </Table>
  );
}
