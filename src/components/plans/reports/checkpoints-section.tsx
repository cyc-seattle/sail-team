import { Link } from "@tanstack/react-router";
import { InlineMarkdown } from "@/components/inline-markdown";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/model/dates";
import type { Checkpoint } from "@/model/financial-plans";
import { Money } from "../money";
import { ReportSection } from "./report-page";

/** An amount, or a dash while platform is still working it out. */
function Amount({ cents, colored = false }: { cents: number | null; colored?: boolean }) {
  return (
    <TableCell className="text-right">
      {cents === null ? (
        <span className="text-muted-foreground">—</span>
      ) : (
        <Money cents={cents} colored={colored} whole />
      )}
    </TableCell>
  );
}

/**
 * A draft's checkpoints, newest first, each opening to its reports. Nothing shows until it has one.
 */
export function CheckpointsSection({ checkpoints }: { checkpoints: Checkpoint[] }) {
  if (checkpoints.length === 0) {
    return null;
  }
  return (
    <ReportSection id="checkpoints" title="Checkpoints">
      <Table aria-labelledby="checkpoints">
        <TableHeader>
          <TableRow>
            <TableHead>Saved</TableHead>
            <TableHead>By</TableHead>
            <TableHead>Note</TableHead>
            <TableHead className="text-right">Revenue</TableHead>
            <TableHead className="text-right">Expenses</TableHead>
            <TableHead className="text-right">Net change in cash</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {checkpoints.map((c) => (
            <TableRow key={c.id}>
              <TableCell className="whitespace-nowrap">
                <Link to="/plans/financial/$setId" params={{ setId: c.id }} className="font-medium text-link underline">
                  {c.saved_at ? formatDate(c.saved_at) : "Checkpoint"}
                </Link>
              </TableCell>
              <TableCell className="whitespace-nowrap">{c.saved_by}</TableCell>
              <TableCell className="whitespace-normal">{c.note && <InlineMarkdown text={c.note} />}</TableCell>
              <Amount cents={c.revenue_cents} />
              <Amount cents={c.expense_cents} />
              <Amount cents={c.cash_cents} colored />
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ReportSection>
  );
}
