import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { YearTotals } from "@/model/reports";
import { Money } from "../money";
import { SubtotalRow } from "../report-table";
import { ReportSection } from "./report-page";

const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 });

/** A table of one Form 990 grouping: each row's amount and its share of their total. */
function ShareTable({
  label,
  rows,
  total,
}: {
  label: string;
  rows: { name: ReactNode; key: string; cents: number }[];
  total: string;
}) {
  const of = rows.reduce((t, r) => t + r.cents, 0);
  const cells = (cents: number) => (
    <>
      <TableCell className="text-right">
        <Money cents={cents} whole />
      </TableCell>
      <TableCell className="text-right tabular-nums">{of === 0 ? "—" : percent.format(cents / of)}</TableCell>
    </>
  );
  return (
    <Table aria-label={label}>
      <TableHeader>
        <TableRow>
          <TableHead className="w-full">{label}</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead className="text-right">Share</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.key}>
            <TableCell>{r.name}</TableCell>
            {cells(r.cents)}
          </TableRow>
        ))}
      </TableBody>
      <TableFooter className="bg-transparent">
        <SubtotalRow total>
          <TableCell>{total}</TableCell>
          {cells(of)}
        </SubtotalRow>
      </TableFooter>
    </Table>
  );
}

/**
 * The year as Form 990 groups it: revenue by source (Part VIII), by the top line of each revenue account's Form 990 line,
 * with cost of goods sold netted from other revenue, beside expenses by function (Part IX).
 */
export function Form990Report({ year }: { year: YearTotals }) {
  return (
    <div className="grid items-start gap-8 lg:grid-cols-2">
      <ReportSection id="revenue-by-source" title="Revenue by source">
        <ShareTable
          label="Revenue by source"
          total="Total revenue"
          rows={[
            { key: "program", name: "Program service revenue", cents: year.program_service_cents },
            { key: "contributions", name: "Contributions and grants", cents: year.contributions_cents },
            { key: "other", name: "Other revenue", cents: year.other_cents },
            // Revenue on an account with no Form 990 line, until someone gives it one.
            ...(year.unclassified_cents !== 0
              ? [{ key: "unclassified", name: "Not classified", cents: year.unclassified_cents }]
              : []),
          ]}
        />
      </ReportSection>
      <ReportSection id="expenses-by-function" title="Expenses by function">
        <ShareTable
          label="Expenses by function"
          total="Total expenses"
          rows={[
            { key: "program", name: "Program services", cents: year.program_cents },
            { key: "management", name: "Management and general", cents: year.management_cents },
            { key: "fundraising", name: "Fundraising", cents: year.fundraising_cents },
          ]}
        />
      </ReportSection>
    </div>
  );
}
