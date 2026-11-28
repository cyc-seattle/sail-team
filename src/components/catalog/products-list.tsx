import { BooleanCheck } from "@/components/boolean-check";
import { programColor } from "@cyc-seattle/platform/planning";
import { AccountCells, AccountHeads } from "@/components/account-cells";
import { ReportSection } from "@/components/plans/reports/report-page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { groupUrl } from "@/model/roster";
import {
  kindLabels,
  productsByArea,
  type CatalogAccount,
  type CatalogArea,
  type CatalogProduct,
} from "@/model/catalog";

const pinned = "sticky left-0 z-10 bg-background";

/**
 * Every product the club sells, under its program area, with the revenue account its sales are booked to: the area's,
 * or the product's own when it's in none. A program shows its color and its program group, and whether that's a race
 * team, with the race team's Google Group.
 */
export function ProductsList({
  areas,
  products,
  accounts,
}: {
  areas: CatalogArea[];
  products: CatalogProduct[];
  accounts: CatalogAccount[];
}) {
  const groups = productsByArea(areas, products);
  const accountOf = (id: string | null) => accounts.find((a) => a.id === id);
  return (
    <ReportSection id="products" title="Products">
      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">No products yet.</p>
      ) : (
        <Table aria-label="Products" focusable>
          <TableHeader>
            <TableRow>
              <TableHead className={pinned}>Name</TableHead>
              <TableHead>Kind</TableHead>
              <TableHead>Program group</TableHead>
              <TableHead>Race team</TableHead>
              <TableHead>Google Group</TableHead>
              <AccountHeads label="Revenue" />
            </TableRow>
          </TableHeader>
          {groups.map(({ area, products }) => (
            <TableBody key={area?.id ?? "none"}>
              <TableRow highlight={false} className="bg-muted/50">
                <TableHead scope="rowgroup" colSpan={5} className={pinned + " bg-transparent"}>
                  {area?.name ?? "No program area"}
                </TableHead>
                {area ? <AccountCells account={accountOf(area.revenue_account_id)} /> : <TableCell colSpan={2} />}
              </TableRow>
              {products.map((product) => {
                const program = product.programs[0];
                return (
                  <TableRow key={product.id}>
                    <TableCell className={pinned + " font-medium"}>
                      <span className="inline-flex items-center gap-2">
                        {program && (
                          <span
                            aria-hidden
                            className="size-3 shrink-0 rounded-full"
                            style={{ backgroundColor: programColor({ id: program.id, color: program.color }) }}
                          />
                        )}
                        {product.name}
                      </span>
                    </TableCell>
                    <TableCell>{kindLabels[product.kind]}</TableCell>
                    <TableCell>{program?.group?.name}</TableCell>
                    <TableCell>
                      {program && <BooleanCheck checked={program.group?.raceTeam ?? false} label="Race team" />}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {program?.group?.googleGroup && (
                        <a href={groupUrl(program.group.googleGroup.email)} className="text-link underline">
                          {program.group.googleGroup.email}
                        </a>
                      )}
                    </TableCell>
                    {/* A product in an area takes the area's account, on the area's row. */}
                    {area ? (
                      <TableCell colSpan={2} />
                    ) : (
                      <AccountCells account={accountOf(product.revenue_account_id)} />
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          ))}
        </Table>
      )}
    </ReportSection>
  );
}
