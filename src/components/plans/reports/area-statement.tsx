import { Fragment, type ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  numberedOfferings,
  offeringsFor,
  operating,
  type Explained,
  type ReportOffering,
  type StatementFor,
} from "@/model/reports";
import { bonusStatementOf, hasBonus, netStatementOf, type BonusLevel, type BonusResults } from "@/model/bonus-base";
import { mtdcShareOf } from "@/model/explain";
import type { PlanLine } from "@/model/financial-plans";
import { ReportSection } from "./report-page";
import { SplitStatementTable } from "./split-statement";
import { ViewSelect, type ReportView } from "./view-select";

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
 * one of its programs or offerings: each direct cost outside MTDC in one column, everything else in the other. Every
 * amount opens to how platform calculated it, and the indirect costs to the MTDC share they're by. Where a program has
 * a bonus, it switches to the bonus base, in the same rows and columns.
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
  const keys = own ? new Set(own.map((o) => o.key)) : undefined;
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
  const statement =
    bonusStatement ??
    netStatementOf(
      operating(lines).filter((l) => !keys || keys.has(l.cost_center_id ?? "")),
      mtdcShareOf(expense),
    );
  return (
    <ReportSection
      id="revenue-and-expenses"
      title="Revenue and expenses"
      sticky
      controls={<ForSelect area={area} offerings={offerings} show={show} onShow={onShow} />}
      actions={applies && <ViewSelect view={view} onChange={onView} />}
    >
      <SplitStatementTable
        statement={statement}
        heads={bonusStatement ? ["Excluded", "Included"] : ["Excluded", "MTDC"]}
        stickyHead
      />
    </ReportSection>
  );
}
