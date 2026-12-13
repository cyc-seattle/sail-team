import { Link } from "@tanstack/react-router";
import { Fragment, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { AreaYear, YearTotals } from "@/model/reports";
import { Money } from "../money";
import { SubtotalRow } from "../report-table";
import { ReportSection, SectionPair } from "./report-page";

const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 });

/** A report's part of program service revenue and program services: a program area's, or `non-program`'s. */
export interface Form990Area extends AreaYear {
  key: string;
  name: string;
}

/** A link to one of the Financial Plan's reports, or a section of it. */
export function ReportLink({
  setId,
  report,
  hash,
  children,
}: {
  setId: string;
  report: string;
  hash?: string | undefined;
  children: ReactNode;
}) {
  return (
    <Link
      to="/plans/financial/$setId/$planId"
      params={{ setId, planId: report }}
      {...(hash && { hash })}
      className="text-link underline"
    >
      {children}
    </Link>
  );
}

/** A Form 990 line, with any parts under it, such as each program area's part of program services. */
interface Line {
  key: string;
  name: ReactNode;
  cents: number;
  parts?: Line[];
}

/** A table of one Form 990 grouping: each line's amount and its share of their total, with its parts under it. */
function ShareTable({ label, lines, total }: { label: string; lines: Line[]; total: string }) {
  const of = lines.reduce((t, l) => t + l.cents, 0);
  const cells = (cents: number) => (
    <>
      <TableCell className="text-right">
        <Money cents={cents} whole />
      </TableCell>
      <TableCell className="w-14 text-right tabular-nums">{of === 0 ? "—" : percent.format(cents / of)}</TableCell>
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
        {lines.map((l) => (
          <Fragment key={l.key}>
            <TableRow>
              <TableCell className={cn("whitespace-normal", l.parts && "font-medium")}>{l.name}</TableCell>
              {cells(l.cents)}
            </TableRow>
            {l.parts?.map((part) => (
              <TableRow key={part.key}>
                <TableCell className="pl-6">{part.name}</TableCell>
                {cells(part.cents)}
              </TableRow>
            ))}
          </Fragment>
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
 * The year as Form 990 groups it: revenue by source (Part VIII), by the top line of each revenue account's Form 990
 * line, with cost of goods sold netted from other revenue, beside expenses by function (Part IX). Both list their lines
 * in the same order, the order of the reports that hold them, and each links to its report: program service revenue
 * and program services by program area, then other revenue and management and general, then contributions and grants
 * and fundraising.
 */
export function Form990({ setId, year, areas }: { setId: string; year: YearTotals; areas: Form990Area[] }) {
  // An area shows on both sides when it has either, so the two tables' rows line up.
  const shown = areas.filter((a) => a.program_service_cents !== 0 || a.program_cents !== 0);
  const parts = (field: keyof AreaYear): Line[] =>
    shown.map((a) => ({
      key: a.key,
      name:
        a.key === "non-program" ? (
          <ReportLink
            setId={setId}
            report="non-program"
            hash={field === "program_cents" ? "program-services" : "program-service-revenue"}
          >
            Non-program
          </ReportLink>
        ) : (
          <ReportLink setId={setId} report={a.key} hash="revenue-and-expenses">
            {a.name}
          </ReportLink>
        ),
      cents: a[field],
    }));
  const link = (report: string, hash: string, name: string) => (
    <ReportLink setId={setId} report={report} hash={hash}>
      {name}
    </ReportLink>
  );
  return (
    <ReportSection id="revenue-and-expenses" title="Revenue and expenses">
      <SectionPair>
        <ShareTable
          label="Revenue by source"
          total="Total revenue"
          lines={[
            {
              key: "program",
              name: "Program service revenue",
              cents: year.program_service_cents,
              parts: parts("program_service_cents"),
            },
            { key: "other", name: link("non-program", "other-revenue", "Other revenue"), cents: year.other_cents },
            {
              key: "contributions",
              name: link("fundraising", "fundraising", "Contributions and grants"),
              cents: year.contributions_cents,
            },
            // Revenue on an account with no Form 990 line, until someone gives it one.
            ...(year.unclassified_cents !== 0
              ? [{ key: "unclassified", name: "Not classified", cents: year.unclassified_cents }]
              : []),
          ]}
        />
        <ShareTable
          label="Expenses by function"
          total="Total expenses"
          lines={[
            { key: "program", name: "Program services", cents: year.program_cents, parts: parts("program_cents") },
            {
              key: "management",
              name: link("non-program", "management-and-general", "Management and general"),
              cents: year.management_cents,
            },
            {
              key: "fundraising",
              name: link("fundraising", "fundraising", "Fundraising"),
              cents: year.fundraising_cents,
            },
          ]}
        />
      </SectionPair>
    </ReportSection>
  );
}
