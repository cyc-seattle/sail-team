import { PlusIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { RowMenu } from "@/components/crew/row-menu";
import { ReportSection } from "@/components/plans/reports/report-page";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { offeringsByProgram, type CatalogOffering, type CatalogProduct } from "@/model/catalog";
import { formatDays } from "@/model/dates";
import { formatCents } from "@/model/money";
import type { SessionsData } from "@/model/sessions";
import { OfferingDialog } from "./offering-dialog";
import { offeringMenu, type OfferingActions } from "./menus";

type Pending = { kind: "edit"; offering: CatalogOffering } | { kind: "add" };

/**
 * What CSC sells that hasn't ended, under its program, with its dates, price and capacity. A Catalog Writer adds an
 * offering, and edits or archives one, here.
 */
export function OfferingsList({
  offerings,
  products,
  today,
  actions,
  edit,
}: {
  offerings: CatalogOffering[];
  products: CatalogProduct[];
  today: string;
  /** Its buttons, such as Sync from plan for a Catalog Writer. */
  actions?: ReactNode;
  /** The sessions an offering can be in, and what the person may change. None for someone who reads only. */
  edit?: { data: SessionsData; actions: OfferingActions } | undefined;
}) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const groups = offeringsByProgram(offerings, products, today);
  const editable = edit !== undefined && edit.actions.canUpdate;
  const columns = editable ? 5 : 4;
  const buttons = (
    <div className="flex flex-wrap gap-2">
      {actions}
      {edit?.actions.canCreate && (
        <Button className="h-tap md:h-8" onClick={() => setPending({ kind: "add" })}>
          <PlusIcon aria-hidden />
          Add offering
        </Button>
      )}
    </div>
  );
  return (
    <ReportSection id="offerings" title="Offerings" actions={buttons}>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {failed}
        </p>
      )}
      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">No offerings coming up.</p>
      ) : (
        <Table aria-label="Offerings">
          <TableHeader>
            <TableRow>
              <TableHead>Offering</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Capacity</TableHead>
              {editable && (
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          {groups.map(({ program, offerings }) => (
            <TableBody key={program.id}>
              <TableRow highlight={false} className="bg-muted/50">
                <TableHead scope="rowgroup" colSpan={columns}>
                  {program.name}
                </TableHead>
              </TableRow>
              {offerings.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>{o.name}</TableCell>
                  <TableCell>{formatDays(o.starts_on, o.ends_on)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {o.price_cents === null ? "" : formatCents(o.price_cents, o.price_cents % 100 === 0)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{o.capacity ?? ""}</TableCell>
                  {editable && (
                    <TableCell className="text-right">
                      <RowMenu
                        label={`More for ${program.name} ${o.name ?? ""}`}
                        items={offeringMenu(
                          o,
                          edit.actions,
                          () => setPending({ kind: "edit", offering: o }),
                          setFailed,
                        )}
                      />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          ))}
        </Table>
      )}
      {edit && (
        <OfferingDialog
          open={pending !== null}
          onOpenChange={(open) => !open && setPending(null)}
          offering={pending?.kind === "edit" ? pending.offering : null}
          products={products}
          data={edit.data}
          today={today}
          clubspot={edit.actions.clubspot}
          onSave={(input) =>
            pending?.kind === "edit" ? edit.actions.onUpdate(pending.offering, input) : edit.actions.onCreate(input)
          }
        />
      )}
    </ReportSection>
  );
}
