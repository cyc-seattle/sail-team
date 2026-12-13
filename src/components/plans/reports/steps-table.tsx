import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  defaultSort,
  divisorOf,
  grossMarginOf,
  hoursOf,
  netOf,
  nextSort,
  perUnit,
  sortRows,
  type Per,
  type PlanWarning,
  type ReportOffering,
  type Sort,
  type SortKey,
  type Steps,
} from "@/model/reports";
import { placeOf } from "@/model/warnings";
import { cn } from "@/lib/utils";
import { HeldNumber } from "../held-field";
import { usePlanEditing } from "../plan-editing";
import { Figure } from "../figure";
import { Money } from "../money";
import { NoteInfo } from "../note-info";
import { SubtotalRow, TintedCell, type TintScale } from "../report-table";
import { WarningMark } from "../warning-mark";
import { pinned } from "./statement-rows";

const count = (n: number) => n.toLocaleString("en-US");
const none = <span className="text-muted-foreground">—</span>;
const hoursText = (hours: number | null) =>
  hours === null ? none : hours.toLocaleString("en-US", { maximumFractionDigits: 1 });

/** A row of a Steps Table: a program area, term, program or offering, from revenue to net, maybe with rows under it. */
export interface StepsRow {
  key: string;
  /** Its name, as the table shows it: a link, with its warnings beside it. */
  name: ReactNode;
  /** Its name in words, which names its explanations, and which a ranked list sorts by. */
  label: string;
  /** What it's part of, beside its name in a ranked list, such as its program area. */
  context?: string | undefined;
  /** In all. */
  steps: Steps;
  /** The offerings its money is divided by, and whose targets, capacity and hours it shows; none when it has no participants. */
  offerings: ReportOffering[] | null;
  /** How platform calculated its revenue, which it opens to in all. */
  how?: string | null | undefined;
  /** The offering it is, whose fee, target, capacity and break even it shows. */
  offering?: ReportOffering | undefined;
  /** What a program area spends outside its programs, such as its director's time, over all its offerings: never ranked. */
  charged?: boolean;
  rows?: StepsRow[];
}

/** A row after the rest, such as a total. The last one shown is the table's total. */
export interface StepsFooterRow extends StepsRow {
  /** A row among totals, not one itself, such as Other revenue. */
  plain?: boolean;
  /** Shown only by name, not in a ranked list. */
  grouped?: boolean;
}

/** An offering's own value, as the plan sets it. */
const offeringFields = {
  capacity: { name: "capacity", kind: "count" },
  target_enrollment: { name: "target", kind: "count" },
  price_cents: { name: "fee", kind: "dollars" },
} as const;

/** The engine's warnings about one offering's break even or capacity, from the given codes. */
const offeringWarnings = (warnings: PlanWarning[], o: ReportOffering, codes: string[]) =>
  warnings.filter((w) => placeOf(w) === "offering" && w.subject === o.key && codes.includes(w.code));

function Num({ children }: { children?: ReactNode }) {
  return <TableCell className="text-right tabular-nums">{children}</TableCell>;
}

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

/**
 * The columns before the money: per participant, its target and capacity, with an offering's fee and break even when
 * the table lists offerings; per hour, its hours.
 */
const inputHeads = (per: Per, offerings: boolean): string[] =>
  per === "participant"
    ? offerings
      ? ["Fee", "Target", "Capacity", "Break even"]
      : ["Target", "Capacity"]
    : per === "hour"
      ? ["Hours"]
      : [];
const help: Record<string, string> = {
  "Break even": "The fewest enrollments at which its net is zero or more",
  Capacity: "The most enrollments it takes",
  Hours:
    "The time of its activities, start to end, and of those its activity blocks share, but for travel, setup and clean up. Time ashore counts",
};

/** A row's columns before the money: an offering's own, or its offerings' added up, with no fee or break even. */
function InputCells({
  row,
  per,
  offerings: listsOfferings,
  warnings,
}: {
  row: StepsRow;
  per: Per;
  offerings: boolean;
  warnings: PlanWarning[];
}) {
  const heads = inputHeads(per, listsOfferings);
  if (heads.length === 0) return null;
  const o = row.offering;
  if (o) {
    return per === "hour" ? (
      <Num>{hoursText(o.activity_hours ?? null)}</Num>
    ) : (
      <>
        <OfferingNumber offering={o} field="price_cents" warnings={warnings} />
        <OfferingNumber offering={o} field="target_enrollment" warnings={warnings} />
        <OfferingNumber offering={o} field="capacity" warnings={warnings} />
        <Breakeven offering={o} warnings={warnings} />
      </>
    );
  }
  // What's outside an area's programs is divided by all its offerings, but their targets and hours are the area's.
  const all = row.charged ? null : row.offerings;
  if (all === null) return heads.map((h) => <TableCell key={h} />);
  if (per === "hour") return <Num>{hoursText(hoursOf(all))}</Num>;
  return (
    <>
      {listsOfferings && <Num />}
      <Num>{count(all.reduce((t, o) => t + o.estimated, 0))}</Num>
      <Num>{count(all.reduce((t, o) => t + o.capacity, 0))}</Num>
      {listsOfferings && <Num />}
    </>
  );
}

const sharePercent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 });

/** A figure's share of its column's total, in a narrow column of its own, so every figure keeps one right edge. */
function ShareCell({ cents, of }: { cents: number; of: number | undefined }) {
  return (
    <TableCell className="w-12 pl-0 text-right text-xs font-normal text-muted-foreground tabular-nums">
      {of ? sharePercent.format(cents / of) : ""}
    </TableCell>
  );
}

/** The header over a share column. */
function ShareHead({ of, whole }: { of: string; whole: string }) {
  return (
    <TableHead className="w-12 pl-0 text-right text-xs font-normal text-muted-foreground">
      <span aria-hidden>%</span>
      <span className="sr-only">
        {of}, share of {whole}
      </span>
    </TableHead>
  );
}

/** Steps divided by `by`, each to the cent, or null when there's nothing to divide by. */
function dividedBy(steps: Steps, by: number): Steps | null {
  if (by <= 0) return null;
  return {
    revenue_cents: perUnit(steps.revenue_cents, by)!,
    direct_cents: perUnit(steps.direct_cents, by)!,
    indirect_cents: perUnit(steps.indirect_cents, by)!,
  };
}

function Amount({ cents, colored = false }: { cents: number; colored?: boolean }) {
  return (
    <TableCell className="text-right">
      <Money cents={cents} colored={colored} whole />
    </TableCell>
  );
}

/**
 * Revenue to net, revenue opening to how it's calculated, in all. Given `share`, revenue and each cost show their
 * share of it; given `tint`, gross margin and net are tinted by size against the biggest either way.
 */
function MoneyCells({
  steps,
  label,
  how,
  share,
  tint,
  per,
}: {
  /** Null when there's nothing to divide by, such as no participants. */
  steps: Steps | null;
  label: string;
  how: string | null | undefined;
  share: Steps | undefined;
  tint: { gross: TintScale; net: TintScale } | undefined;
  per: Per;
}) {
  const shares = per === "overall";
  if (steps === null) {
    return Array.from({ length: shares ? 8 : 5 }, (_, i) => (
      <TableCell key={i} className="text-right text-muted-foreground">
        —
      </TableCell>
    ));
  }
  const signed = (cents: number, most: TintScale | undefined) =>
    most === undefined ? (
      <Amount cents={cents} colored />
    ) : (
      <TintedCell cents={cents} most={most}>
        <Money cents={cents} whole />
      </TintedCell>
    );
  // A total's share column is empty, so its figures keep the column's right edge.
  const shareOf = (cents: number, of: number | undefined) =>
    shares && <ShareCell cents={cents} of={share === undefined ? undefined : of} />;
  return (
    <>
      <TableCell className="text-right">
        <Figure how={shares ? how : null} label={`${label} revenue`}>
          <Money cents={steps.revenue_cents} whole />
        </Figure>
      </TableCell>
      {shareOf(steps.revenue_cents, share?.revenue_cents)}
      <Amount cents={steps.direct_cents} />
      {shareOf(steps.direct_cents, share?.direct_cents)}
      {signed(grossMarginOf(steps), tint?.gross)}
      <Amount cents={steps.indirect_cents} />
      {shareOf(steps.indirect_cents, share?.indirect_cents)}
      {signed(netOf(steps), tint?.net)}
    </>
  );
}

function SortHead({
  sortKey,
  sort,
  onSort,
  children,
}: {
  sortKey: SortKey;
  sort: Sort;
  onSort: (sort: Sort) => void;
  children: ReactNode;
}) {
  const active = sort.key === sortKey;
  const Arrow = sort.descending ? ArrowDownIcon : ArrowUpIcon;
  return (
    <TableHead
      aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined}
      className={cn(sortKey === "name" ? pinned : "text-right")}
    >
      <button
        type="button"
        onClick={() => onSort(nextSort(sort, sortKey))}
        className={cn(
          "inline-flex min-h-tap items-center gap-1 font-medium md:min-h-0",
          sortKey !== "name" && "flex-row-reverse",
        )}
      >
        {children}
        <Arrow aria-hidden className={cn("size-3.5", !active && "invisible")} />
      </button>
    </TableHead>
  );
}

const indents = ["", "pl-6", "pl-10"];

/** The biggest figure above zero and the biggest below. */
const scaleOf = (values: number[]): TintScale => ({
  positive: Math.max(0, ...values),
  negative: Math.max(0, ...values.map((v) => -v)),
});

const zero: Steps = { revenue_cents: 0, direct_cents: 0, indirect_cents: 0 };

export interface StepsTableProps {
  /** The table's name, such as Programs. */
  label: string;
  /** The name column's heading, such as Program. */
  nameHead: string;
  /** What the rows' shares are of, such as all programs. */
  whole: string;
  rows: StepsRow[];
  footer: StepsFooterRow[];
  /** What each row's revenue and costs are a share of, in all. */
  share: Steps;
  per: Per;
  /** Whether its rows are offerings, with their fee and break even per participant. */
  offerings?: boolean;
  /** Warnings about an offering's numbers, marked beside them. */
  warnings?: PlanWarning[];
}

/**
 * Rows from revenue to net, in all, for each participant after their target and capacity, or for each hour of activity
 * after their hours: every row's own money in all over its own offerings' targets or hours. By name, each row is under the one it's part of, subtotalled, in the order given; by any figure,
 * the rows with none under them are one ranked list, each with what it's part of beside it, and gross margin and net
 * tinted by size. What's outside a program area's programs is only under its area.
 */
export function StepsTable({
  label,
  nameHead,
  whole,
  rows,
  footer,
  share,
  per,
  offerings: listsOfferings = false,
  warnings = [],
}: StepsTableProps) {
  const [sort, setSort] = useState<Sort>(defaultSort);
  const ranked = sort.key !== "name";
  const overall = per === "overall";
  // A row with no participants has nothing to divide by, so shows only in all.
  const shows = (r: StepsRow) => overall || r.offerings !== null;
  const shown = (r: StepsRow) => dividedBy(r.steps, r.offerings === null ? 1 : divisorOf(r.offerings, per));
  const leaves = (list: StepsRow[]): StepsRow[] =>
    list.flatMap((r) => (r.rows ? leaves(r.rows) : r.charged ? [] : [r]));
  const rankedRows = sortRows(
    leaves(rows).map((r) => ({ ...(shown(r) ?? zero), key: r.key, name: r.label, row: r })),
    sort,
  ).map((r) => r.row);
  const visible = rankedRows.flatMap((r) => shown(r) ?? []);
  const tint = { gross: scaleOf(visible.map(grossMarginOf)), net: scaleOf(visible.map(netOf)) };

  const cells = (r: StepsRow, opts: { share?: Steps; ranked?: boolean } = {}) => (
    <>
      <InputCells row={r} per={per} offerings={listsOfferings} warnings={warnings} />
      <MoneyCells
        steps={shown(r)}
        label={r.label}
        how={r.how}
        share={opts.share}
        tint={opts.ranked ? tint : undefined}
        per={per}
      />
    </>
  );
  const grouped = (list: StepsRow[], depth: number): ReactNode => {
    // Turned around by name, what's outside an area's programs still comes after them.
    const ordered = sort.descending
      ? [...list.filter((r) => !r.charged).reverse(), ...list.filter((r) => r.charged)]
      : list;
    return ordered.filter(shows).map((r) =>
      r.rows ? (
        <Fragment key={r.key}>
          <SubtotalRow>
            <TableCell className={cn(pinned, "whitespace-normal", indents[depth])}>{r.name}</TableCell>
            {cells(r, { share })}
          </SubtotalRow>
          {grouped(r.rows, depth + 1)}
        </Fragment>
      ) : (
        <TableRow key={r.key}>
          {/* A long name wraps, so Net fits on a laptop. */}
          <TableCell className={cn(pinned, "whitespace-normal", indents[depth])}>{r.name}</TableCell>
          {cells(r, { share })}
        </TableRow>
      ),
    );
  };
  const footed = footer.filter((r) => shows(r) && !(ranked && r.grouped));

  const head = (key: SortKey, words: string) => (
    <SortHead sortKey={key} sort={sort} onSort={setSort}>
      {words}
    </SortHead>
  );
  return (
    <Table aria-label={label}>
      <TableHeader>
        <TableRow>
          {head("name", nameHead)}
          {inputHeads(per, listsOfferings).map((h) => (
            <TableHead key={h} className="text-right">
              <span className="inline-flex items-center gap-0.5">
                {h}
                <NoteInfo note={help[h]} label={`What ${h} means`} />
              </span>
            </TableHead>
          ))}
          {head("revenue_cents", "Revenue")}
          {overall && <ShareHead of="Revenue" whole={whole} />}
          {head("direct_cents", "Direct costs")}
          {overall && <ShareHead of="Direct costs" whole={whole} />}
          {head("gross_margin_cents", "Gross margin")}
          {head("indirect_cents", "Indirect costs")}
          {overall && <ShareHead of="Indirect costs" whole={whole} />}
          {head("net_cents", "Net")}
        </TableRow>
      </TableHeader>
      <TableBody>
        {ranked
          ? rankedRows.map((r) => (
              <TableRow key={r.key}>
                <TableCell className={cn(pinned, "whitespace-normal")}>
                  {r.name}
                  {r.context && <span className="ml-2 text-xs text-muted-foreground">{r.context}</span>}
                </TableCell>
                {cells(r, { share, ranked: true })}
              </TableRow>
            ))
          : grouped(rows, 0)}
      </TableBody>
      <TableFooter className="bg-transparent">
        {footed.map((r, i) =>
          r.plain ? (
            <TableRow key={r.key}>
              <TableCell className={pinned}>{r.name}</TableCell>
              {cells(r)}
            </TableRow>
          ) : (
            <SubtotalRow key={r.key} total={i === footed.length - 1}>
              <TableCell className={pinned}>{r.name}</TableCell>
              {cells(r)}
            </SubtotalRow>
          ),
        )}
      </TableFooter>
    </Table>
  );
}
