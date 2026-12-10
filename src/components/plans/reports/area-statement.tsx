import { Fragment, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  areaStatementOf,
  numberedOfferings,
  offeringsFor,
  type ActivitySection,
  type ReportOffering,
  type StatementFor,
} from "@/model/reports";
import type { PlanLine } from "@/model/financial-plans";
import { cn } from "@/lib/utils";
import { Figure } from "../figure";
import { Money } from "../money";
import { SubtotalRow } from "../report-table";
import { ReportSection } from "./report-page";

const pinned = "sticky left-0 z-10 bg-background";

function Amount({
  cents,
  colored = false,
  how,
  label,
}: {
  cents: number;
  colored?: boolean;
  how?: string | null | undefined;
  label?: string;
}) {
  return (
    <TableCell className="text-right">
      <Figure how={how} label={label ?? ""}>
        <Money cents={cents} colored={colored} whole />
      </Figure>
    </TableCell>
  );
}

const accountName = (a: { number: string | null; name: string }) => (
  <>
    {a.number && <span className="text-muted-foreground tabular-nums">{a.number}</span>} {a.name}
  </>
);

/** A section's heading, each account under its parent, and its total. */
function SectionRows({ title, section }: { title: string; section: ActivitySection }) {
  return (
    <>
      <TableRow highlight={false}>
        <TableCell colSpan={2} className={cn(pinned, "pt-5 font-semibold")}>
          {title}
        </TableCell>
      </TableRow>
      {section.groups.map((g) => (
        <Fragment
          key={g.parent ? `${g.parent.number} ${g.parent.name}` : `${g.accounts[0]?.number} ${g.accounts[0]?.name}`}
        >
          {g.parent &&
            (g.own === undefined ? (
              <TableRow highlight={false}>
                <TableCell colSpan={2} className={cn(pinned, "pl-6 text-muted-foreground")}>
                  {accountName(g.parent)}
                </TableCell>
              </TableRow>
            ) : (
              <TableRow>
                <TableCell className={cn(pinned, "pl-6")}>{accountName(g.parent)}</TableCell>
                <Amount cents={g.own} />
              </TableRow>
            ))}
          {g.accounts.map((a) => (
            <TableRow key={`${a.number} ${a.name}`}>
              <TableCell className={cn(pinned, "whitespace-normal", g.parent ? "pl-10" : "pl-6")}>
                {accountName(a)}
              </TableCell>
              <Amount cents={a.cents} how={a.explanation} label={a.name} />
            </TableRow>
          ))}
        </Fragment>
      ))}
      <SubtotalRow>
        <TableCell className={pinned}>Total {title.toLowerCase()}</TableCell>
        <Amount cents={section.cents} />
      </SubtotalRow>
    </>
  );
}

function Result({ name, cents, total = false }: { name: string; cents: number; total?: boolean }) {
  return (
    <SubtotalRow total={total}>
      <TableCell className={pinned}>{name}</TableCell>
      <Amount cents={cents} colored />
    </SubtotalRow>
  );
}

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
          <Result name="Gross margin" cents={gross} />
          <SectionRows title="Indirect costs" section={statement.indirect} />
        </TableBody>
        <TableFooter className="bg-transparent">
          <Result name="Net" cents={gross - statement.indirect.cents} total />
        </TableFooter>
      </Table>
    </ReportSection>
  );
}
