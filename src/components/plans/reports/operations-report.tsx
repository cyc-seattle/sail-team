import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AccountAmount, CapitalItem, IndirectCost, PlanWarning, Product } from "@/model/reports";
import { about } from "@/model/warnings";
import { AccountTable } from "../account-table";
import { Money } from "../money";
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

/** An indirect cost's recovered and under-recovered parts, and its total. */
const amounts = (c: Pick<IndirectCost, "recovered_cents" | "total_cents">) => [
  <Money key="recovered" cents={c.recovered_cents} whole />,
  <Money key="under-recovered" cents={c.total_cents - c.recovered_cents} whole />,
  <Money key="total" cents={c.total_cents} whole />,
];

const add = <T,>(rows: T[], of: (row: T) => number) => rows.reduce((total, r) => total + of(r), 0);

/**
 * What CSC sells outside the programs, with its direct costs, then each indirect cost by pool and account: the part
 * the indirect cost rates recover, the part they under-recover, and its total. Then contributions and grants with
 * fundraising, and capital purchases.
 */
export function OperationsReport({
  products,
  indirect,
  fundraising,
  capital,
  warnings = [],
}: {
  products: Product[];
  indirect: IndirectCost[];
  fundraising: { revenue: AccountAmount[]; costs: AccountAmount[] };
  capital: { items: CapitalItem[]; available_cents: number };
  /** Every warning in the Financial Plan; each shows on the row it names. */
  warnings?: PlanWarning[];
}) {
  const total = {
    revenue_cents: add(products, (p) => p.revenue_cents),
    direct_cents: add(products, (p) => p.direct_cents),
  };
  const pools = [...new Set(indirect.map((c) => c.pool))].sort((a, b) => a.localeCompare(b));
  return (
    <>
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
          <TableRow>
            <TableCell className={pinned}>Total</TableCell>
            <Amount cents={total.revenue_cents} />
            <Amount cents={total.direct_cents} />
            <Amount cents={total.revenue_cents - total.direct_cents} colored />
          </TableRow>
        </TableFooter>
      </Table>

      <ReportSection
        id="indirect-costs"
        title="Indirect costs"
        warnings={warnings.filter((w) => w.code === "no_indirect_costs" || w.code === "pool_without_offerings")}
      >
        <AccountTable
          label="Indirect costs"
          columns={[{ head: "Recovered" }, { head: "Under-recovered" }, { head: "Total" }]}
          groups={pools.map((pool, i) => ({
            title: pool,
            rows: indirect
              .filter((c) => c.pool === pool)
              .map((c) => ({
                key: `${c.number} ${c.name}`,
                number: c.number,
                name: c.name,
                values: amounts(c),
              })),
            ...(i === pools.length - 1 && {
              footers: [
                {
                  name: "Total",
                  values: amounts({
                    recovered_cents: add(indirect, (c) => c.recovered_cents),
                    total_cents: add(indirect, (c) => c.total_cents),
                  }),
                },
              ],
            }),
          }))}
        />
      </ReportSection>

      <FundraisingCapitalReport fundraising={fundraising} capital={capital} warnings={warnings} />
    </>
  );
}
