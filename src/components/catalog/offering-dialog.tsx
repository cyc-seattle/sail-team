import { useId, useState, type FormEvent } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
} from "@/components/ui/combobox";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { refusalOf } from "@/directus/financial-plans";
import type { CatalogOffering, CatalogProduct } from "@/model/catalog";
import { dollarsText, parseDollars } from "@/model/inventory";
import {
  campOf,
  hasEnded,
  sessionLabel,
  sessionsByForm,
  type CatalogSession,
  type OfferingInput,
  type SessionsData,
} from "@/model/sessions";
import { Hint, NONE, Pick, Problem } from "./pick";

/**
 * A dialog that adds an offering, or changes one: its program, the session it's sold in, its price and capacity, and
 * the Clubspot class it is. Closes on save; stays open, saying why, when Directus refuses.
 */
export function OfferingDialog({
  open,
  onOpenChange,
  offering,
  sessionId,
  products,
  data,
  today,
  clubspot,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The offering to change, or none to add one. */
  offering: CatalogOffering | null;
  /** The session a new offering starts in, such as from its session's page. */
  sessionId?: string | undefined;
  products: CatalogProduct[];
  data: SessionsData;
  /** Today, `YYYY-MM-DD`, to leave out sessions that have ended. */
  today: string;
  /** Whether the person reads Clubspot's classes, to link one. */
  clubspot: boolean;
  onSave: (input: OfferingInput) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        {open && (
          <OfferingForm
            offering={offering}
            sessionId={offering?.session_id ?? sessionId ?? null}
            products={products}
            data={data}
            today={today}
            clubspot={clubspot}
            onSave={onSave}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function OfferingForm({
  offering,
  sessionId,
  products,
  data,
  today,
  clubspot,
  onSave,
  onDone,
}: {
  offering: CatalogOffering | null;
  sessionId: string | null;
  products: CatalogProduct[];
  data: SessionsData;
  today: string;
  clubspot: boolean;
  onSave: (input: OfferingInput) => Promise<void>;
  onDone: () => void;
}) {
  const [productId, setProductId] = useState(offering?.product_id ?? "");
  const [session, setSession] = useState(data.sessions.find((s) => s.id === sessionId) ?? null);
  const [price, setPrice] = useState(dollarsText(offering?.price_cents ?? null));
  const [capacity, setCapacity] = useState(offering?.capacity?.toString() ?? "");
  const [classId, setClassId] = useState(offering?.clubspot_class_id ?? NONE);
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "failed"; reason: string }>({
    kind: "idle",
  });
  const cents = parseDollars(price);
  const badPrice = Number.isNaN(cents);
  const badCapacity = capacity.trim() !== "" && !/^\d+$/.test(capacity.trim());
  const programs = products
    .flatMap((p) => p.programs.map((program) => ({ value: p.id, label: program.name })))
    .sort((a, b) => a.label.localeCompare(b.label));
  const camp = campOf(
    data.forms.find((f) => f.id === session?.registration_form_id),
    data.camps,
  );
  const classItems = [
    { value: NONE, label: "Not linked" },
    ...data.classes
      .filter((c) => c.camp_id === camp?.id)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => ({ value: c.id, label: c.name })),
  ];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState({ kind: "saving" });
    try {
      await onSave({
        product_id: productId,
        session_id: session!.id,
        price_cents: cents,
        capacity: capacity.trim() === "" ? null : Number(capacity),
        // Someone who can't read Clubspot's classes leaves the link as it is.
        clubspot_class_id: clubspot ? (classId === NONE ? null : classId) : (offering?.clubspot_class_id ?? null),
      });
      onDone();
    } catch (error) {
      setState({ kind: "failed", reason: refusalOf(error) });
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{offering ? "Edit offering" : "Add offering"}</DialogTitle>
      </DialogHeader>
      <FormField label="Program">
        {(id) => (
          <Pick id={id} items={programs} value={productId} onChange={setProductId} placeholder="Choose a program" />
        )}
      </FormField>
      <SessionField
        data={data}
        today={today}
        value={session}
        onChange={(picked) => {
          setSession(picked);
          // A Clubspot class is in its session's camp, so another camp's won't do.
          setClassId(NONE);
        }}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Price" hint={badPrice && <Problem>Enter dollars, such as 675 or 675.50.</Problem>}>
          {(id) => (
            <Input
              id={id}
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              aria-invalid={badPrice || undefined}
            />
          )}
        </FormField>
        <FormField label="Capacity" hint={badCapacity && <Problem>Enter a whole number of sailors.</Problem>}>
          {(id) => (
            <Input
              id={id}
              inputMode="numeric"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              aria-invalid={badCapacity || undefined}
            />
          )}
        </FormField>
      </div>
      {clubspot && (
        <FormField
          label="Clubspot class"
          hint={
            !camp && (
              <Hint>
                {session
                  ? "Link its session's registration form to a Clubspot camp first."
                  : "Choose its session first."}
              </Hint>
            )
          }
        >
          {(id) => (
            <Pick id={id} items={classItems} value={classId} onChange={(v) => setClassId(v || NONE)} disabled={!camp} />
          )}
        </FormField>
      )}
      {state.kind === "failed" && <Problem>{state.reason}</Problem>}
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={state.kind === "saving" || !productId || !session || badPrice || badCapacity}>
          {state.kind === "saving" ? "Working…" : offering ? "Save" : "Add offering"}
        </Button>
      </DialogFooter>
    </form>
  );
}

interface SessionGroup {
  value: string;
  items: CatalogSession[];
}

/** Finds a session by name, under its registration form. Ended and archived ones are left out, but the one picked. */
function SessionField({
  data,
  today,
  value,
  onChange,
}: {
  data: SessionsData;
  today: string;
  value: CatalogSession | null;
  onChange: (session: CatalogSession | null) => void;
}) {
  const id = useId();
  const open = (s: CatalogSession) => s.id === value?.id || (s.archived_at === null && !hasEnded(s, today));
  const groups: SessionGroup[] = sessionsByForm({ forms: data.forms, sessions: data.sessions.filter(open) }, today, {
    past: true,
    archived: true,
  }).map((g) => ({ value: g.form?.name ?? "No registration form", items: g.sessions }));
  return (
    <div className="grid gap-2">
      <Label id={`${id}-label`} htmlFor={id}>
        Session
      </Label>
      <Combobox
        items={groups}
        value={value}
        onValueChange={(session: CatalogSession | null) => onChange(session)}
        itemToStringLabel={(session: CatalogSession) => sessionLabel(session)}
        isItemEqualToValue={(a: CatalogSession, b: CatalogSession) => a.id === b.id}
      >
        <ComboboxInput
          id={id}
          placeholder="Search sessions"
          triggerLabel="Show sessions"
          // Named by reference too, since Base UI hides the label from screen readers while the list is open.
          aria-labelledby={`${id}-label`}
          aria-required
        />
        <ComboboxContent>
          <ComboboxEmpty>No session matches.</ComboboxEmpty>
          <ComboboxList aria-label="Sessions">
            {(group: SessionGroup) => (
              <ComboboxGroup key={group.value} items={group.items}>
                <ComboboxLabel>{group.value}</ComboboxLabel>
                <ComboboxCollection>
                  {(session: CatalogSession) => (
                    <ComboboxItem key={session.id} value={session}>
                      {sessionLabel(session)}
                    </ComboboxItem>
                  )}
                </ComboboxCollection>
              </ComboboxGroup>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
