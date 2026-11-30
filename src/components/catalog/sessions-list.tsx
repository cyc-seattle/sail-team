import { Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { BooleanCheck } from "@/components/boolean-check";
import { DeleteDialog, RowMenu, type MenuItem } from "@/components/crew/row-menu";
import { programsIn, sessionMenu, type SessionActions } from "./menus";
import { LabeledSwitch } from "@/components/labeled-switch";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import type { CatalogOffering, CatalogProduct } from "@/model/catalog";
import { formatDays } from "@/model/dates";
import { hasEnded, sessionsByForm, type CatalogSession, type SessionsData } from "@/model/sessions";
import { SessionDialog } from "./session-dialog";

type Pending = { kind: "edit" | "delete"; session: CatalogSession } | { kind: "add" };

/**
 * Every session under its registration form, newest form first, with its dates, the programs in it, and whether it's
 * linked to its Clubspot session. Past and archived sessions show only when turned on. A Catalog Writer adds, edits,
 * archives, and deletes sessions here.
 */
export function SessionsList({
  data,
  offerings,
  products,
  today,
  actions,
}: {
  data: SessionsData;
  offerings: CatalogOffering[];
  products: CatalogProduct[];
  /** Today, `YYYY-MM-DD`. */
  today: string;
  actions: SessionActions;
}) {
  const [showPast, setShowPast] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const phone = useIsMobile();
  const groups = sessionsByForm(data, today, { past: showPast, archived: showArchived });
  const close = () => setPending(null);
  const row = (s: CatalogSession) => ({
    session: s,
    programs: programsIn(s, offerings, products),
    muted: s.archived_at !== null || hasEnded(s, today),
    menu: sessionMenu(
      s,
      offerings.some((o) => o.session_id === s.id),
      actions,
      (kind) => setPending({ kind, session: s }),
      setFailed,
    ),
  });

  return (
    <section aria-label="Sessions" className="grid gap-4">
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
        <LabeledSwitch label="Show past" checked={showPast} onChange={setShowPast} />
        <LabeledSwitch label="Show archived" checked={showArchived} onChange={setShowArchived} />
        {actions.canCreate && (
          <Button className="h-tap md:ml-auto md:h-8" onClick={() => setPending({ kind: "add" })}>
            <PlusIcon aria-hidden />
            Add session
          </Button>
        )}
      </div>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {failed}
        </p>
      )}
      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {data.sessions.length === 0 ? "No sessions yet." : "No sessions coming up."}
        </p>
      ) : phone ? (
        groups.map((g) => (
          <section
            key={g.form?.id ?? "none"}
            aria-label={g.form?.name ?? "No registration form"}
            className="grid gap-2"
          >
            <h2 className="text-sm font-medium">
              {g.form?.name ?? "No registration form"}{" "}
              <span className="font-normal text-muted-foreground tabular-nums">{g.sessions.length}</span>
            </h2>
            <ul className="grid gap-2">
              {g.sessions.map((s) => (
                <li key={s.id}>
                  <SessionCard {...row(s)} />
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <Table aria-label="Sessions">
          <TableHeader>
            <TableRow>
              <TableHead>Session</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead>Programs</TableHead>
              <TableHead>Clubspot</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          {groups.map((g) => (
            <TableBody key={g.form?.id ?? "none"}>
              <TableRow highlight={false} className="bg-muted/50">
                <TableHead scope="rowgroup" colSpan={5}>
                  {g.form?.name ?? "No registration form"}{" "}
                  <span className="font-normal text-muted-foreground tabular-nums">{g.sessions.length}</span>
                </TableHead>
              </TableRow>
              {g.sessions.map((s) => {
                const r = row(s);
                return (
                  <TableRow key={s.id} className={cn(r.muted && "text-muted-foreground")}>
                    <TableCell className="font-medium whitespace-nowrap">
                      <SessionLink session={s} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatDays(s.starts_on, s.ends_on)}
                    </TableCell>
                    <TableCell>
                      {r.programs.length > 0 ? (
                        r.programs.join(", ")
                      ) : (
                        <span className="text-muted-foreground">None</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <BooleanCheck checked={s.clubspot_session_id !== null} label="Linked to Clubspot" />
                    </TableCell>
                    <TableCell className="text-right">
                      <RowMenu label={`More for ${s.name}`} items={r.menu} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          ))}
        </Table>
      )}
      <SessionDialog
        open={pending?.kind === "add" || pending?.kind === "edit"}
        onOpenChange={(open) => !open && close()}
        session={pending && pending.kind !== "add" ? pending.session : null}
        data={data}
        clubspot={actions.clubspot}
        onSave={(input) =>
          pending?.kind === "edit" ? actions.onUpdate(pending.session, input) : actions.onCreate(input)
        }
      />
      <DeleteDialog
        title={`Delete ${pending?.kind === "delete" ? pending.session.name : ""}?`}
        description="This can't be undone. If it isn't offered any more, archive it instead."
        open={pending?.kind === "delete"}
        onClose={close}
        onDelete={() => (pending?.kind === "delete" ? actions.onDelete(pending.session) : Promise.resolve())}
      />
    </section>
  );
}

function SessionLink({ session, className }: { session: CatalogSession; className?: string }) {
  return (
    <Link
      to="/catalog/sessions/$sessionId"
      params={{ sessionId: session.id }}
      className={cn("text-link hover:underline", className)}
    >
      {session.name}
    </Link>
  );
}

/** One session on a phone, where the table's columns don't fit. */
function SessionCard({
  session,
  programs,
  muted,
  menu,
}: {
  session: CatalogSession;
  programs: string[];
  muted: boolean;
  menu: MenuItem[];
}) {
  return (
    <article
      aria-label={session.name}
      className={cn(
        "grid gap-1 rounded-lg bg-card p-card text-sm ring-1 ring-border",
        muted && "text-muted-foreground",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <SessionLink session={session} className="flex min-h-tap items-center text-base font-medium" />
        <span className="flex items-center gap-2">
          <span className="flex items-center gap-2 text-muted-foreground">
            <BooleanCheck checked={session.clubspot_session_id !== null} label="Linked to Clubspot" />
            <span aria-hidden>Clubspot</span>
          </span>
          <RowMenu label={`More for ${session.name}`} items={menu} />
        </span>
      </div>
      <p className="tabular-nums">{formatDays(session.starts_on, session.ends_on)}</p>
      <p>
        {programs.length > 0 ? programs.join(", ") : <span className="text-muted-foreground">No programs yet</span>}
      </p>
    </article>
  );
}
