import type { MouseEvent } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { bonusOfferingRows, type BonusResults } from "@/model/bonus-base";
import { byTermAndProgram, type ReportOffering } from "@/model/reports";
import type { PlanLine } from "@/model/financial-plans";
import { cn } from "@/lib/utils";
import { Money } from "../money";
import { SubtotalRow } from "../report-table";
import { pinned } from "./statement-rows";

const HEADS = ["Revenue", "Direct costs", "Gross margin", "Shared costs", "Bonus base", "Bonus"];

/** An amount, or a dash where the row has none. */
const cell = (cents: number | null, colored = false) => (
  <TableCell className="text-right">
    {cents === null ? (
      <span className="text-muted-foreground">–</span>
    ) : (
      <Money cents={cents} colored={colored} whole />
    )}
  </TableCell>
);

/**
 * Offerings by term, then program, as their bonus bases count them: a program's row from revenue to its bonus base
 * and its part of the bonus, and an offering's its revenue, which splits its program's part, and its share.
 */
export function BonusOfferingsTable({
  offerings,
  lines,
  bonus,
  year,
  linkTo,
}: {
  offerings: ReportOffering[];
  lines: PlanLine[];
  bonus: BonusResults;
  year?: number | undefined;
  linkTo?: ((show: string) => { href: string; onClick: (event: MouseEvent) => void }) | undefined;
}) {
  const rows = bonusOfferingRows(byTermAndProgram(offerings), lines, bonus, year);
  return (
    <Table aria-label="Offerings">
      <TableHeader>
        <TableRow>
          <TableHead className={cn(pinned, "w-full")}>Offering</TableHead>
          {HEADS.map((h) => (
            <TableHead key={h} className="text-right">
              {h}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => {
          const gross = r.direct === null ? null : r.revenue - r.direct;
          const values = (
            <>
              {cell(r.revenue)}
              {cell(r.direct)}
              {cell(gross, true)}
              {cell(r.shared)}
              {cell(r.base, true)}
              {cell(r.bonus)}
            </>
          );
          const link = r.show ? linkTo?.(r.show) : undefined;
          const name = link ? (
            <a {...link} className="text-link underline underline-offset-4">
              {r.name}
            </a>
          ) : (
            r.name
          );
          return r.kind === "term" ? (
            <SubtotalRow key={r.key}>
              <TableCell className={pinned}>{name}</TableCell>
              {values}
            </SubtotalRow>
          ) : (
            <TableRow key={r.key} className={cn(r.kind === "program" && "font-medium")}>
              <TableCell className={cn(pinned, r.kind === "program" ? "pl-6" : "pl-10")}>{name}</TableCell>
              {values}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
