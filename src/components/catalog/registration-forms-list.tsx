import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { RowMenu } from "@/components/crew/row-menu";
import { LabeledSwitch } from "@/components/labeled-switch";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { refusalOf } from "@/directus/financial-plans";
import { cn } from "@/lib/utils";
import { formatDay } from "@/model/dates";
import { campOf, sortForms, type FormInput, type RegistrationForm, type SessionsData } from "@/model/sessions";
import { RegistrationFormDialog } from "./registration-form-dialog";

export interface FormActions {
  /** What the person may do, from `/permissions/me`. Directus still checks each request. */
  canCreate: boolean;
  canUpdate: boolean;
  /** Whether they read Clubspot's camps, to link one. */
  clubspot: boolean;
  onCreate: (input: FormInput) => Promise<void>;
  onUpdate: (form: RegistrationForm, input: FormInput) => Promise<void>;
  onArchive: (form: RegistrationForm, archived: boolean) => Promise<void>;
}

type Pending = { kind: "edit"; form: RegistrationForm } | { kind: "add" };

/**
 * Every registration form, newest first: the day it opens, the Clubspot camp it is, and how many sessions are on it.
 * Archived forms show only when turned on. A Catalog Writer adds, edits, and archives forms here.
 */
export function RegistrationFormsList({ data, actions }: { data: SessionsData; actions: FormActions }) {
  const [showArchived, setShowArchived] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const shown = sortForms(data.forms).filter((f) => showArchived || f.archived_at === null);
  const close = () => setPending(null);

  return (
    <section aria-label="Registration forms" className="grid gap-4">
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
        <LabeledSwitch label="Show archived" checked={showArchived} onChange={setShowArchived} />
        {actions.canCreate && (
          <Button className="h-tap md:ml-auto md:h-8" onClick={() => setPending({ kind: "add" })}>
            <PlusIcon aria-hidden />
            Add registration form
          </Button>
        )}
      </div>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {failed}
        </p>
      )}
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">No registration forms yet.</p>
      ) : (
        <Table aria-label="Registration forms">
          <TableHeader>
            <TableRow>
              <TableHead>Form</TableHead>
              <TableHead>Opens</TableHead>
              {actions.clubspot && <TableHead>Clubspot camp</TableHead>}
              <TableHead className="text-right">Sessions</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((f) => {
              const archive = (archived: boolean) => () =>
                actions.onArchive(f, archived).catch((error) => setFailed(refusalOf(error)));
              const sessions = data.sessions.filter((s) => s.registration_form_id === f.id && s.archived_at === null);
              return (
                <TableRow key={f.id} className={cn(f.archived_at !== null && "text-muted-foreground")}>
                  <TableCell className="font-medium">{f.name}</TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {f.opens_on ? formatDay(f.opens_on) : <span className="text-muted-foreground">Not set</span>}
                  </TableCell>
                  {actions.clubspot && (
                    <TableCell>
                      {campOf(f, data.camps)?.name ?? <span className="text-muted-foreground">Not linked</span>}
                    </TableCell>
                  )}
                  <TableCell className="text-right tabular-nums">{sessions.length}</TableCell>
                  <TableCell className="text-right">
                    <RowMenu
                      label={`More for ${f.name}`}
                      items={
                        actions.canUpdate
                          ? [
                              { label: "Edit", onClick: () => setPending({ kind: "edit", form: f }) },
                              f.archived_at === null
                                ? { label: "Archive", onClick: archive(true) }
                                : { label: "Bring back", onClick: archive(false) },
                            ]
                          : []
                      }
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      <RegistrationFormDialog
        open={pending !== null}
        onOpenChange={(open) => !open && close()}
        form={pending?.kind === "edit" ? pending.form : null}
        data={data}
        clubspot={actions.clubspot}
        onSave={(input) => (pending?.kind === "edit" ? actions.onUpdate(pending.form, input) : actions.onCreate(input))}
      />
    </section>
  );
}
