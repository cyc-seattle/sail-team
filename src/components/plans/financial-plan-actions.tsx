import { useState, type FormEvent } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/model/dates";
import type { FinancialPlanSummary } from "@/model/financial-plans";
import { NOTE_LENGTH } from "@/model/notes";
import { ActiveDateDialog } from "./active-date-dialog";
import { PlanDetailsDialog, type PlanDetails } from "./plan-details-dialog";

export interface FinancialPlanActionsProps {
  set: FinancialPlanSummary;
  /**
   * Whether the person can rename it and change its note, start a draft from it, and, as a Plan Admin, freeze
   * it and make it active. Directus still checks each request.
   */
  canEdit: boolean;
  canCreate: boolean;
  canAdmin: boolean;
  onEdit: (details: PlanDetails) => Promise<void>;
  /** Starts a draft from it: a copy of a draft or frozen plan, or a new draft from a checkpoint. */
  onStart: (details: PlanDetails) => Promise<void>;
  /** Saves a checkpoint of a draft, with its note. */
  onCheckpoint: (note: string) => Promise<void>;
  onFreeze: () => Promise<void>;
  /** Makes it active from `date`, `YYYY-MM-DD`. */
  onActivate: (date: string) => Promise<void>;
}

/** The button that asks a Plan Admin for the day a plan is active from. */
function ActiveDateButton({ set, onActivate }: Pick<FinancialPlanActionsProps, "set" | "onActivate">) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} variant={set.effective_from ? "outline" : "default"}>
        {set.effective_from ? "Change active date" : "Make active"}
      </Button>
      <ActiveDateDialog
        name={set.name}
        year={set.fiscal_year}
        current={set.effective_from}
        open={open}
        onOpenChange={setOpen}
        onSubmit={onActivate}
      />
    </>
  );
}

/** A button that asks before it does something that can't be undone. */
function ConfirmButton({
  label,
  title,
  description,
  onConfirm,
}: {
  label: string;
  title: string;
  description: string;
  onConfirm: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "working" | "failed">("idle");
  const confirm = async () => {
    setState("working");
    try {
      await onConfirm();
      setOpen(false);
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>{label}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {state === "failed" && (
          <p role="alert" className="text-sm text-destructive">
            That didn't work. Try again.
          </p>
        )}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button onClick={confirm} disabled={state === "working"}>
            {state === "working" ? "Working…" : label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** A new draft's name, from the checkpoint it starts from: "Two coaches from April 1, 2027 checkpoint". */
const draftName = (checkpoint: FinancialPlanSummary) =>
  [checkpoint.parent?.name ?? checkpoint.name, "from", formatDate(checkpoint.date_created), "checkpoint"]
    .filter(Boolean)
    .join(" ");

/** The button that asks for a checkpoint's note, then saves it. */
function CheckpointButton({ name, onCheckpoint }: { name: string; onCheckpoint: (note: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  const onOpenChange = (next: boolean) => {
    if (next) {
      setNote("");
      setState("idle");
    }
    setOpen(next);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState("saving");
    try {
      await onCheckpoint(note.trim());
      setOpen(false);
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button variant="outline" />}>Save checkpoint</DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Save a checkpoint of {name}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="checkpoint-note">Note</Label>
            <Input
              id="checkpoint-note"
              value={note}
              maxLength={NOTE_LENGTH}
              onChange={(e) => setNote(e.target.value)}
              required
            />
          </div>
          {state === "failed" && (
            <p role="alert" className="text-sm text-destructive">
              That didn&apos;t work. Try again.
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button type="submit" disabled={state === "saving" || !note.trim()}>
              {state === "saving" ? "Working…" : "Save checkpoint"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * A Financial Plan's buttons: edit its name and note, duplicate it as a new draft, save a checkpoint of a draft, and,
 * for a Plan Admin, freeze it and make it active from a date. A checkpoint never changes, so it has only the button
 * that starts a draft from it.
 */
export function FinancialPlanActions({
  set,
  canEdit,
  canCreate,
  canAdmin,
  onEdit,
  onStart,
  onCheckpoint,
  onFreeze,
  onActivate,
}: FinancialPlanActionsProps) {
  if (set.status === "checkpoint") {
    return (
      canCreate && (
        <PlanDetailsDialog
          trigger="Start a draft from this"
          title="Start a draft from this checkpoint"
          initial={{ name: draftName(set), note: null }}
          submitLabel="Start draft"
          onSubmit={onStart}
        />
      )
    );
  }
  return (
    <>
      {canEdit && (
        <PlanDetailsDialog
          trigger="Edit"
          title={`Edit ${set.name}`}
          initial={set}
          submitLabel="Save"
          onSubmit={onEdit}
        />
      )}
      {canCreate && (
        <PlanDetailsDialog
          trigger="Duplicate"
          title={`Duplicate ${set.name}`}
          description={`The copy is a draft, for ${set.fiscal_year}. ${set.name} doesn't change.`}
          initial={{ name: `${set.name} copy`, note: null }}
          submitLabel="Duplicate"
          onSubmit={onStart}
        />
      )}
      {canEdit && set.status === "draft" && <CheckpointButton name={set.name} onCheckpoint={onCheckpoint} />}
      {canAdmin && <ActiveDateButton set={set} onActivate={onActivate} />}
      {canAdmin && set.status === "draft" && (
        <ConfirmButton
          label="Freeze"
          title={`Freeze ${set.name}?`}
          description="Once it's frozen, its plans and numbers never change. Its name, note, and the date it's active from still can."
          onConfirm={onFreeze}
        />
      )}
    </>
  );
}
