import { Fragment, type ReactNode } from "react";
import { Table, TableBody, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  areaStatementOf,
  numberedOfferings,
  offeringsFor,
  type ReportOffering,
  type StatementFor,
} from "@/model/reports";
import type { PlanLine } from "@/model/financial-plans";
import { cn } from "@/lib/utils";
import { ReportSection } from "./report-page";
import { pinned, SectionRows, StatementResult } from "./statement-rows";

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
 * one of its programs or offerings. An account's amount opens to how platform calculated it when one line makes it.
 */
export function AreaStatement({
  area,
  offerings,
  lines,
  show,
  onShow,
}: {
  area: string;
  offerings: ReportOffering[];
  lines: PlanLine[];
  show: StatementFor;
  onShow: (show: StatementFor) => void;
}): ReactNode {
  const own = offeringsFor(show, offerings);
  const statement = areaStatementOf(lines, own ? new Set(own.map((o) => o.key)) : undefined);
  const gross = statement.revenue.cents - statement.direct.cents;
  return (
    <ReportSection
      id="revenue-and-expenses"
      title="Revenue and expenses"
      controls={<ForSelect area={area} offerings={offerings} show={show} onShow={onShow} />}
    >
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
          <SectionRows title="Indirect costs" section={statement.indirect} />
        </TableBody>
        <TableFooter className="bg-transparent">
          <StatementResult name="Net" cents={gross - statement.indirect.cents} total />
        </TableFooter>
      </Table>
    </ReportSection>
  );
}
