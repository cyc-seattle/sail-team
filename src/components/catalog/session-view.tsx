import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { DeleteDialog, RowMenu } from "@/components/crew/row-menu";
import { PageHeader } from "@/components/plans/page-header";
import { ReportSection } from "@/components/plans/reports/report-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { CatalogOffering, CatalogProduct } from "@/model/catalog";
import { formatDays } from "@/model/dates";
import { formatCents } from "@/model/money";
import { clubspotSessionLabel, type CatalogSession, type SessionsData } from "@/model/sessions";
import { OfferingDialog } from "./offering-dialog";
import { SessionDialog } from "./session-dialog";
import { offeringMenu, sessionMenu, type OfferingActions, type SessionActions } from "./menus";

type Pending =
  { kind: "edit" | "delete" } | { kind: "add-offering" } | { kind: "edit-offering"; offering: CatalogOffering };

const programName = (products: CatalogProduct[], id: string) => {
  const product = products.find((p) => p.id === id);
  return product?.programs[0]?.name ?? product?.name ?? "";
};

/**
 * One session: its dates, registration form and Clubspot session, then the programs offered in it, with each one's
 * price, capacity and Clubspot class. A Catalog Writer changes the session and its offerings here.
 */
export function SessionView({
  session,
  data,
  offerings,
  products,
  today,
  actions,
  offeringActions,
  onDeleted,
}: {
  session: CatalogSession;
  data: SessionsData;
  /** Every offering; the page shows those in this session. */
  offerings: CatalogOffering[];
  products: CatalogProduct[];
  /** Today, `YYYY-MM-DD`. */
  today: string;
  actions: SessionActions;
  offeringActions: OfferingActions;
  /** Where to go once it's deleted. */
  onDeleted: () => void;
}) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const close = () => setPending(null);
  const form = data.forms.find((f) => f.id === session.registration_form_id);
  const linked = data.clubspotSessions.find((c) => c.id === session.clubspot_session_id);
  const inSession = offerings
    .filter((o) => o.session_id === session.id)
    .sort(
      (a, b) =>
        Number(a.archived_at !== null) - Number(b.archived_at !== null) ||
        programName(products, a.product_id).localeCompare(programName(products, b.product_id)),
    );
  const className = (id: string | null) => data.classes.find((c) => c.id === id)?.name;

  return (
    <main className="mx-auto grid max-w-6xl gap-10 p-card">
      <PageHeader
        title={session.name}
        back={{ to: "/catalog/sessions", label: "Sessions" }}
        badge={session.archived_at !== null && <Badge variant="secondary">Archived</Badge>}
        actions={
          <RowMenu
            label={`More for ${session.name}`}
            items={sessionMenu(session, inSession.length > 0, actions, (kind) => setPending({ kind }), setFailed)}
          />
        }
      />
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {failed}
        </p>
      )}

      <ReportSection id="details" title="Details">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Dates</dt>
          <dd className="tabular-nums">{formatDays(session.starts_on, session.ends_on)}</dd>
          <dt className="text-muted-foreground">Registration form</dt>
          <dd>{form?.name ?? <span className="text-muted-foreground">None yet</span>}</dd>
          {actions.clubspot && (
            <>
              <dt className="text-muted-foreground">Clubspot session</dt>
              <dd>
                {linked ? clubspotSessionLabel(linked) : <span className="text-muted-foreground">Not linked</span>}
              </dd>
            </>
          )}
        </dl>
      </ReportSection>

      <ReportSection
        id="offerings"
        title="Offerings"
        actions={
          offeringActions.canCreate && (
            <Button className="h-tap md:h-8" onClick={() => setPending({ kind: "add-offering" })}>
              <PlusIcon aria-hidden />
              Add offering
            </Button>
          )
        }
      >
        {inSession.length === 0 ? (
          <p className="text-sm text-muted-foreground">No programs offered in it yet.</p>
        ) : (
          <Table aria-label="Offerings">
            <TableHeader>
              <TableRow>
                <TableHead>Program</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">Capacity</TableHead>
                {offeringActions.clubspot && <TableHead>Clubspot class</TableHead>}
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {inSession.map((o) => {
                const name = programName(products, o.product_id);
                return (
                  <TableRow key={o.id} className={cn(o.archived_at !== null && "text-muted-foreground")}>
                    <TableCell className="font-medium">
                      {name}
                      {o.archived_at !== null && (
                        <Badge variant="secondary" className="ml-2">
                          Archived
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {o.price_cents === null ? "" : formatCents(o.price_cents, o.price_cents % 100 === 0)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{o.capacity ?? ""}</TableCell>
                    {offeringActions.clubspot && (
                      <TableCell>
                        {className(o.clubspot_class_id) ?? <span className="text-muted-foreground">Not linked</span>}
                      </TableCell>
                    )}
                    <TableCell className="text-right">
                      <RowMenu
                        label={`More for ${name}`}
                        items={offeringMenu(
                          o,
                          offeringActions,
                          () => setPending({ kind: "edit-offering", offering: o }),
                          setFailed,
                        )}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </ReportSection>

      <SessionDialog
        open={pending?.kind === "edit"}
        onOpenChange={(open) => !open && close()}
        session={session}
        data={data}
        clubspot={actions.clubspot}
        onSave={(input) => actions.onUpdate(session, input)}
      />
      <OfferingDialog
        open={pending?.kind === "add-offering" || pending?.kind === "edit-offering"}
        onOpenChange={(open) => !open && close()}
        offering={pending?.kind === "edit-offering" ? pending.offering : null}
        sessionId={session.id}
        products={products}
        data={data}
        today={today}
        clubspot={offeringActions.clubspot}
        onSave={(input) =>
          pending?.kind === "edit-offering"
            ? offeringActions.onUpdate(pending.offering, input)
            : offeringActions.onCreate(input)
        }
      />
      <DeleteDialog
        title={`Delete ${session.name}?`}
        description="This can't be undone. If it isn't offered any more, archive it instead."
        open={pending?.kind === "delete"}
        onClose={close}
        onDelete={async () => {
          await actions.onDelete(session);
          onDeleted();
        }}
      />
    </main>
  );
}
