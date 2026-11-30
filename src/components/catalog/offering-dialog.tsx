import { useState, type FormEvent } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { refusalOf } from "@/directus/financial-plans";
import type { CatalogOffering } from "@/model/catalog";
import { dollarsText, parseDollars } from "@/model/inventory";
import type { OfferingInput } from "@/model/sessions";
import { Problem } from "./pick";

type Prices = Pick<OfferingInput, "price_cents" | "capacity">;

/**
 * A dialog that offers a program in a session, or changes what it costs and how many it takes, or archives it. The
 * grid's cell gives its program and session. Closes on save; stays open, saying why, when Directus refuses.
 */
export function OfferingDialog({
  open,
  onOpenChange,
  title,
  offering,
  onSave,
  onArchive,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Its program and session, such as "Guppies, Week 1". */
  title: string;
  /** The offering to change, or none to add one. */
  offering: CatalogOffering | null;
  onSave: (input: Prices) => Promise<void>;
  /** Archives it, or brings it back; none for someone who can't. */
  onArchive?: ((archived: boolean) => Promise<void>) | undefined;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open && (
          <OfferingForm
            title={title}
            offering={offering}
            onSave={onSave}
            onArchive={onArchive}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function OfferingForm({
  title,
  offering,
  onSave,
  onArchive,
  onDone,
}: {
  title: string;
  offering: CatalogOffering | null;
  onSave: (input: Prices) => Promise<void>;
  onArchive?: ((archived: boolean) => Promise<void>) | undefined;
  onDone: () => void;
}) {
  const [price, setPrice] = useState(dollarsText(offering?.price_cents ?? null));
  const [capacity, setCapacity] = useState(offering?.capacity?.toString() ?? "");
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "failed"; reason: string }>({
    kind: "idle",
  });
  const cents = parseDollars(price);
  const badPrice = Number.isNaN(cents);
  const badCapacity = capacity.trim() !== "" && !/^\d+$/.test(capacity.trim());
  const archived = offering?.archived_at != null;

  const run = async (write: () => Promise<void>) => {
    setState({ kind: "saving" });
    try {
      await write();
      onDone();
    } catch (error) {
      setState({ kind: "failed", reason: refusalOf(error) });
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() => onSave({ price_cents: cents, capacity: capacity.trim() === "" ? null : Number(capacity) }));
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{offering ? title : `Offer ${title}`}</DialogTitle>
      </DialogHeader>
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
      {state.kind === "failed" && <Problem>{state.reason}</Problem>}
      <DialogFooter>
        {offering && onArchive && (
          <Button
            type="button"
            variant="outline"
            className="sm:mr-auto"
            disabled={state.kind === "saving"}
            onClick={() => void run(() => onArchive(!archived))}
          >
            {archived ? "Bring back" : "Archive"}
          </Button>
        )}
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={state.kind === "saving" || badPrice || badCapacity}>
          {state.kind === "saving" ? "Working…" : offering ? "Save" : "Offer"}
        </Button>
      </DialogFooter>
    </form>
  );
}
