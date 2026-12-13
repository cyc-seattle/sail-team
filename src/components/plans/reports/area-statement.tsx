import { Fragment, type ReactNode } from "react";
import { Table, TableBody, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  areaStatementOf,
  numberedOfferings,
  offeringsFor,
  operating,
  type Explained,
  type ReportOffering,
  type StatementFor,
} from "@/model/reports";
import { bonusStatementOf, hasBonus, type BonusLevel, type BonusResults } from "@/model/bonus-base";
import { mtdcShareOf } from "@/model/explain";
import type { PlanLine } from "@/model/financial-plans";
import { cn } from "@/lib/utils";
import { ReportSection } from "./report-page";
import { pinned, SectionRows, StatementResult, StatementRow } from "./statement-rows";
import { BonusStatementTable } from "./bonus-statement";
import { ViewSwitch, type ReportView } from "./view-switch";

/**
 * Chooses what the statement shows, as a tree: the whole area, then each program, then its offerings under it by their
 * own names. Chosen, an offering shows its program too.
 */
function ForSelect({
  area,
  offerings,
  show,
  onShow,
}: {
  area: string;
  offerings: ReportOffering[];
  show: StatementFor;
  onShow: (show: StatementFor) => void;
}) {
  const programs = numberedOfferings(offerings);
  const items = [
    { value: "all", label: area },
    ...programs.flatMap((p) => [
      { value: `program:${p.program}`, label: p.program },
      ...p.offerings.map((o) => ({ value: `offering:${o.key}`, label: o.label })),
    ]),
  ];
  return (
    <Select items={items} value={show ?? "all"} onValueChange={(v) => onShow(v === "all" || !v ? null : (v as string))}>
      <SelectTrigger size="sm" aria-label="Show revenue and expenses for">
        <SelectValue />
      </SelectTrigger>
      {/* As wide as its longest name, which the trigger's width would cut off. */}
      <SelectContent alignItemWithTrigger={false} align="start" className="w-max">
        <SelectItem value="all">{area}</SelectItem>
        {programs.map((p) => (
          <Fragment key={p.program}>
            <SelectItem value={`program:${p.program}`} className="pl-6">
              {p.program}
            </SelectItem>
            {p.offerings.map((o) => (
              <SelectItem key={o.key} value={`offering:${o.key}`} label={o.label} className="pl-10">
                {o.own}
              </SelectItem>
            ))}
          </Fragment>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * A program area's revenue and expenses, each account under its parent, from revenue to net, for the whole area or
 * one of its programs or offerings. Every amount opens to how platform calculated it, and the indirect costs to the
 * MTDC share they're by. Where a program has a bonus, it switches to the bonus base.
 */
export function AreaStatement({
  area,
  areaKey,
  offerings,
  lines,
  show,
  onShow,
  explained = new Map(),
  bonus,
  view = "net",
  onView,
}: {
  area: string;
  /** The program area's id, whose P&L row is the area's. */
  areaKey?: string;
  offerings: ReportOffering[];
  lines: PlanLine[];
  show: StatementFor;
  onShow: (show: StatementFor) => void;
  /** Its programs' and the area's P&L rows, by `product:<id>` and `program_area:<id>`. */
  explained?: Map<string, Explained>;
  bonus?: BonusResults | undefined;
  view?: ReportView;
  onView?: (view: ReportView) => void;
}): ReactNode {
  const own = offeringsFor(show, offerings);
  const statement = areaStatementOf(lines, own ? new Set(own.map((o) => o.key)) : undefined);
  const gross = statement.revenue.cents - statement.direct.cents;
  const listed = own ?? offerings;
  const level: BonusLevel = show?.startsWith("offering:")
    ? { kind: "offering", offering: listed[0]! }
    : show?.startsWith("program:")
      ? { kind: "program", program: show.slice("program:".length) }
      : { kind: "area" };
  const applies = !!onView && hasBonus(listed, bonus) && listed.length > 0;
  const bonusStatement = applies && view === "bonus" ? bonusStatementOf(operating(lines), listed, level, bonus!) : null;
  const expense =
    level.kind === "offering"
      ? level.offering.expense_explanation
      : level.kind === "program"
        ? explained.get(`product:${listed[0]?.product_id}`)?.expense_explanation
        : explained.get(`program_area:${areaKey}`)?.expense_explanation;
  const share = mtdcShareOf(expense);
  return (
    <ReportSection
      id="revenue-and-expenses"
      title="Revenue and expenses"
      controls={
        <>
          <ForSelect area={area} offerings={offerings} show={show} onShow={onShow} />
          {applies && <ViewSwitch view={view} onChange={onView} />}
        </>
      }
    >
      {bonusStatement ? (
        <BonusStatementTable statement={bonusStatement} />
      ) : (
        <Table aria-label="Revenue and expenses">
          <TableHeader>
            <TableRow>
              <TableHead className={cn(pinned, "w-full")}>Account</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <SectionRows title="Revenue" section={statement.revenue} />
            <SectionRows title="Direct costs" section={statement.direct} />
            <StatementResult name="Gross margin" cents={gross} />
            <SectionRows
              title="Indirect costs"
              section={statement.indirect}
              lead={
                share &&
                statement.indirect.cents !== 0 && (
                  <StatementRow
                    name={<span className="text-muted-foreground">{share.name}</span>}
                    cents={statement.indirect.cents}
                    indent={1}
                    how={share.how}
                    label="Indirect costs"
                  />
                )
              }
            />
          </TableBody>
          <TableFooter className="bg-transparent">
            <StatementResult name="Net" cents={gross - statement.indirect.cents} total />
          </TableFooter>
        </Table>
      )}
    </ReportSection>
  );
}
