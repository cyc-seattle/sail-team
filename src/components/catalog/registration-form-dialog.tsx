import { useState, type FormEvent } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { refusalOf } from "@/directus/financial-plans";
import { formatDays } from "@/model/dates";
import { freeCamps, type FormInput, type RegistrationForm, type SessionsData } from "@/model/sessions";
import { Hint, NONE, Pick, Problem } from "./pick";

/**
 * A dialog that adds a registration form, or changes one: its name, the day it opens, and the Clubspot camp it is.
 * Closes on save; stays open, saying why, when Directus refuses.
 */
export function RegistrationFormDialog({
  open,
  onOpenChange,
  form,
  data,
  clubspot,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The form to change, or none to add one. */
  form: RegistrationForm | null;
  data: SessionsData;
  /** Whether the person reads Clubspot's camps, to link one. */
  clubspot: boolean;
  onSave: (input: FormInput) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open && (
          <FormFields form={form} data={data} clubspot={clubspot} onSave={onSave} onDone={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FormFields({
  form,
  data,
  clubspot,
  onSave,
  onDone,
}: {
  form: RegistrationForm | null;
  data: SessionsData;
  clubspot: boolean;
  onSave: (input: FormInput) => Promise<void>;
  onDone: () => void;
}) {
  const [name, setName] = useState(form?.name ?? "");
  const [opensOn, setOpensOn] = useState(form?.opens_on ?? "");
  const [campId, setCampId] = useState(form?.clubspot_camp_id ?? NONE);
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "failed"; reason: string }>({
    kind: "idle",
  });
  const campItems = [
    { value: NONE, label: "Not linked" },
    ...freeCamps(data, form).map((c) => ({
      value: c.id,
      label: [c.name, formatDays(c.start_date, c.end_date)].filter(Boolean).join(", "),
    })),
  ];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState({ kind: "saving" });
    try {
      await onSave({
        name: name.trim(),
        opens_on: opensOn || null,
        // Someone who can't read Clubspot's camps leaves the link as it is.
        clubspot_camp_id: clubspot ? (campId === NONE ? null : campId) : (form?.clubspot_camp_id ?? null),
      });
      onDone();
    } catch (error) {
      setState({ kind: "failed", reason: refusalOf(error) });
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{form ? "Edit registration form" : "Add registration form"}</DialogTitle>
      </DialogHeader>
      <FormField label="Name" hint={<Hint>Its camp&apos;s name in Clubspot, such as 2027 Summer Sailing Camps.</Hint>}>
        {(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} required />}
      </FormField>
      <FormField label="Opens on" hint={<Hint>When families can sign up. The website shows it until then.</Hint>}>
        {(id) => <Input id={id} type="date" value={opensOn} onChange={(e) => setOpensOn(e.target.value)} />}
      </FormField>
      {clubspot && (
        <FormField label="Clubspot camp" hint={<Hint>Link it once the camp is made in Clubspot.</Hint>}>
          {(id) => <Pick id={id} items={campItems} value={campId} onChange={(v) => setCampId(v || NONE)} />}
        </FormField>
      )}
      {state.kind === "failed" && <Problem>{state.reason}</Problem>}
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={state.kind === "saving" || !name.trim()}>
          {state.kind === "saving" ? "Working…" : form ? "Save" : "Add registration form"}
        </Button>
      </DialogFooter>
    </form>
  );
}
