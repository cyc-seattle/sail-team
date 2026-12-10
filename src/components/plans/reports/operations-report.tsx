import type { IndirectTotals } from "@/model/financial-plans";
import type { AccountAmount, MtdcCosts, NonProgram, PlanWarning } from "@/model/reports";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { AccountTable } from "../account-table";
import { Money } from "../money";
import { SubtotalRow } from "../report-table";
import { accountRow } from "./account-row";
import { ReportSection } from "./report-page";

const indirectCodes = ["no_indirect_costs", "pool_without_offerings", "no_program_mtdc"];

const add = (accounts: AccountAmount[]) => accounts.reduce((total, a) => total + a.cents, 0);
const amount = (cents: number) => [<Money key="amount" cents={cents} whole />];

/** One Form 990 group's accounts, each opening to its lines, and their total. */
function Accounts({
  id,
  title,
  accounts,
  warnings = [],
}: {
  id: string;
  title: string;
  accounts: AccountAmount[];
  warnings?: PlanWarning[];
}) {
  return (
    <ReportSection id={id} title={title} warnings={warnings}>
      <AccountTable
        label={title}
        columns={[{ head: "Amount" }]}
        groups={[{ rows: accounts.map(accountRow), footers: [{ name: "Total", values: amount(add(accounts)) }] }]}
      />
    </ReportSection>
  );
}

const exactPercent = new Intl.NumberFormat("en-US", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/**
 * How the indirect cost rate is found: the programs' direct costs, less those on accounts outside MTDC, are their
 * MTDC, which the year's indirect costs are divided by. MTDC, indirect costs and the rate are platform's.
 */
function IndirectCostRate({ costs, totals }: { costs: MtdcCosts; totals: IndirectTotals }) {
  return (
    <ReportSection id="indirect-cost-rate" title="Indirect cost rate">
      <Table aria-label="MTDC">
        <TableBody>
          <TableRow>
            <TableCell className="w-full">Programs' direct costs</TableCell>
            <TableCell className="text-right">
              <Money cents={costs.direct_cents} whole />
            </TableCell>
          </TableRow>
          {costs.excluded.map((a) => (
            <TableRow key={`${a.number} ${a.name}`}>
              <TableCell>
                {a.number && <span className="text-muted-foreground tabular-nums">{a.number}</span>} {a.name}, not in
                MTDC
              </TableCell>
              <TableCell className="text-right">
                <Money cents={-a.cents} whole />
              </TableCell>
            </TableRow>
          ))}
          <SubtotalRow>
            <TableCell>MTDC</TableCell>
            <TableCell className="text-right">
              <Money cents={totals.program_mtdc_cents} whole />
            </TableCell>
          </SubtotalRow>
        </TableBody>
      </Table>
      <p className="text-sm tabular-nums">
        Indirect cost rate = <Money cents={totals.indirect_cents} whole /> indirect costs ÷{" "}
        <Money cents={totals.program_mtdc_cents} whole /> MTDC ={" "}
        <span className="font-semibold">
          {totals.indirect_cost_rate === null ? "—" : exactPercent.format(totals.indirect_cost_rate)}
        </span>
      </p>
    </ReportSection>
  );
}

/**
 * What no program area holds, as the Overview's Revenue and expenses groups it and in its order: the Operations
 * Plan's own program service revenue, other revenue, the Operations Plan's own program services, and management and
 * general, then how the indirect cost rate is found. Each links back from its line there.
 */
export function OperationsReport({
  year,
  warnings = [],
  mtdc = null,
}: {
  year: NonProgram;
  warnings?: PlanWarning[];
  /** The programs' MTDC and the year's indirect costs, as platform stored them, with what separates MTDC from direct costs. */
  mtdc?: { costs: MtdcCosts; totals: IndirectTotals } | null;
}) {
  return (
    <>
      {year.program_service.length > 0 && (
        <Accounts id="program-service-revenue" title="Program service revenue" accounts={year.program_service} />
      )}
      <Accounts id="other-revenue" title="Other revenue" accounts={year.other} />
      {year.program.length > 0 && <Accounts id="program-services" title="Program services" accounts={year.program} />}
      <Accounts
        id="management-and-general"
        title="Management and general"
        accounts={year.management}
        // The indirect costs are management and general's, so their warnings are marked here.
        warnings={warnings.filter((w) => indirectCodes.includes(w.code))}
      />
      {mtdc && <IndirectCostRate costs={mtdc.costs} totals={mtdc.totals} />}
    </>
  );
}
