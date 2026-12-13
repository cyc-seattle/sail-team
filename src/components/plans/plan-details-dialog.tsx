import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FormField } from "@/components/form-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NOTE_LENGTH } from "@/model/notes";

export interface PlanDetails {
  name: string;
  note: string | null;
}

/** The longest note platform keeps. */

export interface PlanDetailsDialogProps {
  /** What the button that opens it says. */
  trigger: ReactNode;
  title: string;
  /** A line under the title, when the dialog needs to say what will happen. */
  description?: string;
  initial: PlanDetails;
  submitLabel: string;
  /** Rejects to keep the dialog open and show that it failed. */
  onSubmit: (details: PlanDetails) => Promise<void>;
}

/** A dialog that asks for a Financial Plan's name and note, to change them or to start a new draft with them. */
export function PlanDetailsDialog({
  trigger,
  title,
  description,
  initial,
  submitLabel,
  onSubmit,
}: PlanDetailsDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(initial.name);
  const [note, setNote] = useState(initial.note ?? "");
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");

  const onOpenChange = (next: boolean) => {
    if (next) {
      setName(initial.name);
      setNote(initial.note ?? "");
      setState("idle");
    }
    setOpen(next);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState("saving");
    try {
      await onSubmit({ name: name.trim(), note: note.trim() || null });
      setOpen(false);
      setState("idle");
    } catch {
      setState("failed");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button variant="outline" />}>{trigger}</DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="plan-name">Name</Label>
            <Input id="plan-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <FormField
            label="Note"
            hint={<p className="text-xs text-muted-foreground">{NOTE_LENGTH - note.length} characters left</p>}
          >
            {(id) => <Input id={id} value={note} maxLength={NOTE_LENGTH} onChange={(e) => setNote(e.target.value)} />}
          </FormField>
          {state === "failed" && (
            <p role="alert" className="text-sm text-destructive">
              That didn't work. Try again.
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button type="submit" disabled={state === "saving" || !name.trim()}>
              {state === "saving" ? "Working…" : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
