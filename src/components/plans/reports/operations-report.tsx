import { Fragment } from "react";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { IndirectTotals } from "@/model/financial-plans";
import type { AccountAmount, CapitalItem, IndirectCost, MtdcRow, PlanWarning, Product } from "@/model/reports";
import { about } from "@/model/warnings";
import { AccountTable } from "../account-table";
import { Money } from "../money";
import { SubtotalRow } from "../report-table";
import { WarningMark } from "../warning-mark";
import { FundraisingCapitalReport } from "./fundraising-capital-report";
import { ReportSection } from "./report-page";

const pinned = "sticky left-0 z-10 bg-background";

function Amount({ cents, colored = false }: { cents: number; colored?: boolean }) {
  return (
    <TableCell className="text-right">
      <Money cents={cents} colored={colored} whole />
    </TableCell>
  );
}

const amount = (cents: number) => [<Money key="amount" cents={cents} whole />];

const add = <T,>(rows: T[], of: (row: T) => number) => rows.reduce((total, r) => total + of(r), 0);

const exactPercent = new Intl.NumberFormat("en-US", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const exactShare = (share: number | null) => (share === null ? "—" : exactPercent.format(share));

/** A program area's MTDC rows: its name, then each program's. */
export interface AreaMtdc {
  key: string;
  name: string;
  programs: MtdcRow[];
}

/**
 * The year's indirect costs, the programs' MTDC they're allocated by, and the indirect cost rate, as platform stored
 * them, then each program's MTDC, its share, and the indirect costs allocated to it by that share, by program area.
 */
function IndirectByMtdc({ totals, areas }: { totals: IndirectTotals; areas: AreaMtdc[] }) {
  const every = areas.flatMap((a) => a.programs);
  return (
    <ReportSection id="indirect-costs-by-mtdc" title="Indirect costs by MTDC">
      <dl className="grid w-fit grid-cols-[auto_auto] gap-x-8 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Indirect costs</dt>
        <dd className="text-right tabular-nums">
          <Money cents={totals.indirect_cents} whole />
        </dd>
        <dt className="text-muted-foreground">Program MTDC</dt>
        <dd className="text-right tabular-nums">
          <Money cents={totals.program_mtdc_cents} whole />
        </dd>
        <dt className="text-muted-foreground">Indirect cost rate</dt>
        <dd className="text-right tabular-nums">{exactShare(totals.indirect_cost_rate)}</dd>
      </dl>
      <Table aria-label="Indirect costs by MTDC">
        <TableHeader>
          <TableRow>
            <TableHead className={pinned}>Program</TableHead>
            <TableHead className="text-right">MTDC</TableHead>
            <TableHead className="text-right">Share of MTDC</TableHead>
            <TableHead className="text-right">Indirect costs</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {areas.map((a) => (
            <Fragment key={a.key}>
              <TableRow highlight={false}>
                <TableCell className={`${pinned} pt-4 font-medium`}>{a.name}</TableCell>
                <TableCell colSpan={3} />
              </TableRow>
              {a.programs.map((p) => (
                <TableRow key={p.name}>
                  <TableCell className={`${pinned} pl-6`}>{p.name}</TableCell>
                  <Amount cents={p.mtdc_cents} />
                  <TableCell className="text-right tabular-nums">{exactShare(p.share)}</TableCell>
                  <Amount cents={p.indirect_cents} />
                </TableRow>
              ))}
            </Fragment>
          ))}
        </TableBody>
        <TableFooter className="bg-transparent">
          <SubtotalRow total>
            <TableCell className={pinned}>All programs</TableCell>
            <Amount cents={add(every, (p) => p.mtdc_cents)} />
            <TableCell className="text-right tabular-nums">{exactShare(add(every, (p) => p.share ?? 0))}</TableCell>
            <Amount cents={add(every, (p) => p.indirect_cents)} />
          </SubtotalRow>
        </TableFooter>
      </Table>
    </ReportSection>
  );
}

/**
 * What CSC sells outside the programs, with its direct costs, then each indirect cost by pool and account, and how
 * they're allocated by MTDC. Then contributions and grants with fundraising, and capital purchases.
 */
export function OperationsReport({
  products,
  indirect,
  fundraising,
  capital,
  warnings = [],
  totals = null,
  mtdc = [],
}: {
  products: Product[];
  indirect: IndirectCost[];
  fundraising: { revenue: AccountAmount[]; costs: AccountAmount[] };
  capital: { items: CapitalItem[]; available_cents: number };
  /** Every warning in the Financial Plan; each shows on the row it names. */
  warnings?: PlanWarning[];
  /** The year's indirect costs and the programs' MTDC. None in results from before platform stored them. */
  totals?: IndirectTotals | null;
  /** Each program area's programs' MTDC, A to Z. */
  mtdc?: AreaMtdc[];
}) {
  const total = {
    revenue_cents: add(products, (p) => p.revenue_cents),
    direct_cents: add(products, (p) => p.direct_cents),
  };
  const pools = [...new Set(indirect.map((c) => c.pool))].sort((a, b) => a.localeCompare(b));
  return (
    <>
      <div id="other-revenue">
        <Table aria-label="Other revenue">
          <TableHeader>
            <TableRow>
              <TableHead className={pinned}>
                <span className="sr-only">What</span>
              </TableHead>
              <TableHead className="text-right">Revenue</TableHead>
              <TableHead className="text-right">Direct costs</TableHead>
              <TableHead className="text-right">Gross margin</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((p) => (
              <TableRow key={p.name}>
                <TableCell className={pinned}>
                  <span className="inline-flex items-center gap-1">
                    {p.name}
                    <WarningMark warnings={about(warnings, p.id)} />
                  </span>
                </TableCell>
                <Amount cents={p.revenue_cents} />
                <Amount cents={p.direct_cents} />
                <Amount cents={p.revenue_cents - p.direct_cents} colored />
              </TableRow>
            ))}
          </TableBody>
          <TableFooter className="bg-transparent">
            <SubtotalRow total>
              <TableCell className={pinned}>Total</TableCell>
              <Amount cents={total.revenue_cents} />
              <Amount cents={total.direct_cents} />
              <Amount cents={total.revenue_cents - total.direct_cents} colored />
            </SubtotalRow>
          </TableFooter>
        </Table>
      </div>

      <ReportSection
        id="indirect-costs"
        title="Indirect costs"
        warnings={warnings.filter((w) =>
          ["no_indirect_costs", "pool_without_offerings", "no_program_mtdc"].includes(w.code),
        )}
      >
        <AccountTable
          label="Indirect costs"
          columns={[{ head: "Amount" }]}
          groups={pools.map((pool, i) => {
            const own = indirect.filter((c) => c.pool === pool);
            return {
              title: pool,
              rows: own.map((c) => ({
                key: `${c.number} ${c.name}`,
                number: c.number,
                name: c.name,
                values: amount(c.total_cents),
              })),
              footers: [
                { name: `Total ${pool.toLowerCase()}`, values: amount(add(own, (c) => c.total_cents)) },
                ...(i === pools.length - 1
                  ? [{ name: "Total", values: amount(add(indirect, (c) => c.total_cents)) }]
                  : []),
              ],
            };
          })}
        />
      </ReportSection>

      {totals && <IndirectByMtdc totals={totals} areas={mtdc} />}

      <FundraisingCapitalReport fundraising={fundraising} capital={capital} warnings={warnings} />
    </>
  );
}
