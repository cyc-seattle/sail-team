import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { BooleanCheck } from "@/components/boolean-check";
import { DeleteDialog, RowMenu } from "@/components/crew/row-menu";
import { FormField } from "@/components/form-field";
import { LabeledSwitch } from "@/components/labeled-switch";
import { PageHeader } from "@/components/plans/page-header";
import { RegistrationCount } from "@/components/registration-count";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { refusalOf } from "@/directus/financial-plans";
import { cn } from "@/lib/utils";
import type { CatalogOffering, CatalogProduct } from "@/model/catalog";
import { formatDays } from "@/model/dates";
import { formatCents } from "@/model/money";
import {
  noRegistrations,
  sessionsIn,
  type CatalogSession,
  type ClubspotCamp,
  type Registrations,
  type SessionsData,
} from "@/model/sessions";
import { sessionMenu, type OfferingActions, type SessionActions } from "./menus";
import { OfferingDialog } from "./offering-dialog";
import { NONE, Pick, Problem } from "./pick";
import { SessionDialog } from "./session-dialog";

/** A row of the grid: one program, by its product. */
interface Row {
  productId: string;
  name: string;
}

type Pending =
  | { kind: "add-session" | "add-program" }
  | { kind: "edit-session" | "delete-session"; session: CatalogSession }
  | { kind: "offering"; row: Row; session: CatalogSession; offering: CatalogOffering | null }
  | { kind: "class"; row: Row };

const pinned = "sticky left-0 z-10 bg-background";

const programName = (product: CatalogProduct) => product.programs[0]?.name ?? product.name;

/**
 * One camp's offerings, as Clubspot lays them out: a row for each program, a column for each session, and in each
 * cell the program's offering in that session, with its price and how full it is. A Catalog Writer offers a program
 * in a session from its empty cell, changes or archives an offering from its cell, adds sessions and programs, and
 * links each program to its Clubspot class.
 */
export function OfferingGrid({
  camp,
  data,
  offerings,
  products,
  registrations,
  sessionActions,
  offeringActions,
}: {
  /** The camp, or none for the sessions planned before their camp is made in Clubspot. */
  camp: ClubspotCamp | null;
  data: SessionsData;
  /** Every offering; the grid shows those in the camp's sessions. */
  offerings: CatalogOffering[];
  products: CatalogProduct[];
  /** Each offering's registrations, by its id, or none for someone who can't read them. */
  registrations: Map<string, Registrations> | null;
  sessionActions: SessionActions;
  offeringActions: OfferingActions;
}) {
  const [showArchived, setShowArchived] = useState(false);
  const [added, setAdded] = useState<string[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const close = () => setPending(null);
  const campId = camp?.id ?? null;
  const sessions = sessionsIn(data, campId, showArchived);
  const inCamp = offerings.filter(
    (o) => sessions.some((s) => s.id === o.session_id) && (showArchived || o.archived_at === null),
  );
  const programs = products.filter((p) => p.programs.length > 0);
  const rows: Row[] = programs
    .filter((p) => added.includes(p.id) || inCamp.some((o) => o.product_id === p.id))
    .map((p) => ({ productId: p.id, name: programName(p) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const offeringAt = (row: Row, session: CatalogSession) =>
    inCamp.find((o) => o.product_id === row.productId && o.session_id === session.id) ?? null;
  const rowOfferings = (row: Row) => inCamp.filter((o) => o.product_id === row.productId);
  const classes = data.classes.filter((c) => c.camp_id === campId);
  /** The Clubspot classes a row's offerings are linked to: one, as Clubspot has it, or none yet. */
  const classesOf = (row: Row) => classes.filter((c) => rowOfferings(row).some((o) => o.clubspot_class_id === c.id));
  const classOf = (row: Row) => {
    const linked = classesOf(row);
    return linked.length === 1 ? linked[0]! : null;
  };
  const classLabel = (row: Row) => {
    const linked = classesOf(row);
    if (linked.length === 0) return "No Clubspot class";
    return linked.length === 1 ? `Clubspot: ${linked[0]!.name}` : "Several Clubspot classes";
  };
  const clubspot = camp !== null && offeringActions.clubspot;
  const title = camp?.name ?? "No camp yet";

  return (
    <main className="mx-auto grid max-w-screen-2xl gap-6 p-card">
      <PageHeader title={title} back={{ to: "/catalog/offerings", label: "Offerings" }} />
      <div className="flex flex-wrap items-center gap-2">
        <LabeledSwitch label="Show archived" checked={showArchived} onChange={setShowArchived} />
        <div className="ml-auto flex gap-2">
          {offeringActions.canCreate && (
            <Button variant="outline" className="h-8" onClick={() => setPending({ kind: "add-program" })}>
              <PlusIcon aria-hidden />
              Add program
            </Button>
          )}
          {sessionActions.canCreate && (
            <Button className="h-8" onClick={() => setPending({ kind: "add-session" })}>
              <PlusIcon aria-hidden />
              Add session
            </Button>
          )}
        </div>
      </div>
      {failed && <Problem>{failed}</Problem>}
      {sessions.length === 0 ? (
        <p className="text-sm text-muted-foreground">No sessions yet.</p>
      ) : (
        <Table aria-label={`${title} offerings`}>
          <TableHeader>
            <TableRow>
              <TableHead className={cn(pinned, "align-bottom")}>Program</TableHead>
              {sessions.map((s) => (
                <TableHead
                  key={s.id}
                  scope="col"
                  className={cn("min-w-36 py-2 align-bottom", s.archived_at !== null && "text-muted-foreground")}
                >
                  <div className="flex items-start justify-between gap-1">
                    <div className="grid gap-0.5">
                      <span>{s.name}</span>
                      <span className="text-xs font-normal whitespace-normal text-muted-foreground">
                        {formatDays(s.starts_on, s.ends_on)}
                      </span>
                      {clubspot && (
                        <span className="flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
                          <BooleanCheck
                            checked={s.clubspot_session_id !== null}
                            label={`${s.name} linked to Clubspot`}
                          />
                          <span aria-hidden>Clubspot</span>
                        </span>
                      )}
                    </div>
                    <RowMenu
                      label={`More for ${s.name}`}
                      items={sessionMenu(
                        s,
                        offerings.some((o) => o.session_id === s.id),
                        sessionActions,
                        () => setPending({ kind: "edit-session", session: s }),
                        () => setPending({ kind: "delete-session", session: s }),
                        setFailed,
                      )}
                    />
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow highlight={false}>
                <TableCell colSpan={sessions.length + 1} className="text-muted-foreground">
                  No programs offered yet.
                </TableCell>
              </TableRow>
            )}
            {rows.map((row) => {
              return (
                <TableRow key={row.productId} highlight={false}>
                  <TableHead scope="row" className={cn(pinned, "py-2 align-top")}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="grid gap-0.5">
                        <span>{row.name}</span>
                        {clubspot && (
                          <span className="text-xs font-normal text-muted-foreground">{classLabel(row)}</span>
                        )}
                      </div>
                      <RowMenu
                        label={`More for ${row.name}`}
                        items={
                          clubspot && offeringActions.canUpdate && rowOfferings(row).length > 0
                            ? [{ label: "Clubspot class", onClick: () => setPending({ kind: "class", row }) }]
                            : []
                        }
                      />
                    </div>
                  </TableHead>
                  {sessions.map((s) => (
                    <TableCell key={s.id} className="py-2 align-top">
                      <Cell
                        row={row}
                        session={s}
                        offering={offeringAt(row, s)}
                        registrations={registrations}
                        actions={offeringActions}
                        onOpen={(offering) => setPending({ kind: "offering", row, session: s, offering })}
                      />
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <SessionDialog
        open={pending?.kind === "add-session" || pending?.kind === "edit-session"}
        onOpenChange={(open) => !open && close()}
        session={pending?.kind === "edit-session" ? pending.session : null}
        campId={campId}
        data={data}
        clubspot={sessionActions.clubspot}
        onSave={(input) =>
          pending?.kind === "edit-session"
            ? sessionActions.onUpdate(pending.session, input)
            : sessionActions.onCreate(input)
        }
      />
      <DeleteDialog
        title={`Delete ${pending?.kind === "delete-session" ? pending.session.name : ""}?`}
        description="This can't be undone. If it isn't offered any more, archive it instead."
        open={pending?.kind === "delete-session"}
        onClose={close}
        onDelete={() =>
          pending?.kind === "delete-session" ? sessionActions.onDelete(pending.session) : Promise.resolve()
        }
      />
      {pending?.kind === "offering" && (
        <OfferingDialog
          open
          onOpenChange={(open) => !open && close()}
          title={`${pending.row.name}, ${pending.session.name}`}
          offering={pending.offering}
          onSave={(input) =>
            pending.offering
              ? offeringActions.onUpdate(pending.offering, input)
              : offeringActions.onCreate({
                  product_id: pending.row.productId,
                  session_id: pending.session.id,
                  ...input,
                })
          }
          onArchive={
            offeringActions.canUpdate && pending.offering
              ? (archived) => offeringActions.onArchive(pending.offering!, archived)
              : undefined
          }
        />
      )}
      <AddProgramDialog
        open={pending?.kind === "add-program"}
        onOpenChange={(open) => !open && close()}
        programs={programs
          .filter((p) => !rows.some((r) => r.productId === p.id))
          .map((p) => ({ value: p.id, label: programName(p) }))
          .sort((a, b) => a.label.localeCompare(b.label))}
        onAdd={(id) => setAdded((was) => [...was, id])}
      />
      {pending?.kind === "class" && (
        <ClassDialog
          program={pending.row.name}
          classes={classes.map((c) => ({ value: c.id, label: c.name }))}
          value={classOf(pending.row)?.id ?? NONE}
          onClose={close}
          onSave={(classId) => offeringActions.onSetClass(rowOfferings(pending.row), classId)}
        />
      )}
    </main>
  );
}

/** One program in one session: its offering's price and how full it is, or a button to offer it there. */
function Cell({
  row,
  session,
  offering,
  registrations,
  actions,
  onOpen,
}: {
  row: Row;
  session: CatalogSession;
  offering: CatalogOffering | null;
  registrations: Map<string, Registrations> | null;
  actions: OfferingActions;
  onOpen: (offering: CatalogOffering | null) => void;
}) {
  if (!offering) {
    return actions.canCreate && session.archived_at === null ? (
      <Button
        variant="ghost"
        size="icon"
        className="size-8 text-muted-foreground"
        aria-label={`Offer ${row.name} in ${session.name}`}
        onClick={() => onOpen(null)}
      >
        <PlusIcon aria-hidden />
      </Button>
    ) : null;
  }
  const archived = offering.archived_at !== null;
  const body = (
    <span className={cn("grid gap-1 text-left", archived && "text-muted-foreground")}>
      <span className="text-sm font-medium tabular-nums">
        {offering.price_cents === null
          ? "No price"
          : formatCents(offering.price_cents, offering.price_cents % 100 === 0)}
        {archived && <span className="font-normal"> · Archived</span>}
      </span>
      {registrations && (
        <RegistrationCount
          registrations={registrations.get(offering.id) ?? noRegistrations}
          capacity={offering.capacity}
        />
      )}
      {!registrations && offering.capacity !== null && (
        <span className="text-sm text-muted-foreground tabular-nums">{offering.capacity} places</span>
      )}
    </span>
  );
  return actions.canUpdate ? (
    <button
      type="button"
      aria-label={`${row.name}, ${session.name}`}
      className="-m-1 rounded-md p-1 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      onClick={() => onOpen(offering)}
    >
      {body}
    </button>
  ) : (
    body
  );
}

/** Adds a program's row, to offer it in the camp's sessions. Nothing is saved until it's offered in one. */
function AddProgramDialog({
  open,
  onOpenChange,
  programs,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  programs: { value: string; label: string }[];
  onAdd: (productId: string) => void;
}) {
  const [picked, setPicked] = useState("");
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        setPicked("");
      }}
    >
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            onAdd(picked);
            onOpenChange(false);
            setPicked("");
          }}
        >
          <DialogHeader>
            <DialogTitle>Add program</DialogTitle>
          </DialogHeader>
          <FormField label="Program">
            {(id) => (
              <Pick id={id} items={programs} value={picked} onChange={setPicked} placeholder="Choose a program" />
            )}
          </FormField>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button type="submit" disabled={!picked}>
              Add program
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Sets the Clubspot class a program is sold as in the camp, for each of its offerings there. */
function ClassDialog({
  program,
  classes,
  value,
  onClose,
  onSave,
}: {
  program: string;
  classes: { value: string; label: string }[];
  value: string;
  onClose: () => void;
  onSave: (classId: string | null) => Promise<void>;
}) {
  const [picked, setPicked] = useState(value);
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "failed"; reason: string }>({
    kind: "idle",
  });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setState({ kind: "saving" });
            try {
              await onSave(picked === NONE ? null : picked);
              onClose();
            } catch (error) {
              setState({ kind: "failed", reason: refusalOf(error) });
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>Clubspot class for {program}</DialogTitle>
          </DialogHeader>
          <FormField label="Clubspot class">
            {(id) => (
              <Pick
                id={id}
                items={[{ value: NONE, label: "Not linked" }, ...classes]}
                value={picked}
                onChange={(v) => setPicked(v || NONE)}
              />
            )}
          </FormField>
          {state.kind === "failed" && <Problem>{state.reason}</Problem>}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button type="submit" disabled={state.kind === "saving"}>
              {state.kind === "saving" ? "Working…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
