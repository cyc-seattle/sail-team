import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { refusalOf } from "@/directus/financial-plans";
import { formatDay } from "@/model/dates";

export interface MoveActiveDialogProps {
  /** The plan active from `date` now, and the one to make active in its place. */
  from: string;
  to: string;
  /** The day `from` is active from, `YYYY-MM-DD`. */
  date: string;
  open: boolean;
  /** Called with false when they keep `from` active, and once the date has moved. */
  onOpenChange: (open: boolean) => void;
  /** Rejects to keep the dialog open and say why platform refused it. */
  onMove: () => Promise<void>;
}

/** Offers a Plan Admin to make a new draft active in place of the one it recovers, from the same day. */
export function MoveActiveDialog({ from, to, date, open, onOpenChange, onMove }: MoveActiveDialogProps) {
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "failed"; reason: string }>({
    kind: "idle",
  });
  const move = async () => {
    setState({ kind: "saving" });
    try {
      await onMove();
      setState({ kind: "idle" });
      onOpenChange(false);
    } catch (error) {
      setState({ kind: "failed", reason: refusalOf(error) });
    }
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setState({ kind: "idle" });
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Make {to} active from {formatDay(date)}, in place of {from}?
          </DialogTitle>
        </DialogHeader>
        {state.kind === "failed" && (
          <p role="alert" className="text-sm text-destructive">
            {state.reason}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Keep {from} active
          </Button>
          <Button onClick={move} disabled={state.kind === "saving"}>
            {state.kind === "saving" ? "Working…" : "Make active"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
