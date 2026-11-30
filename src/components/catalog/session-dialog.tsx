import { useState, type FormEvent } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { refusalOf } from "@/directus/financial-plans";
import {
  clubspotSessionLabel,
  freeClubspotSessions,
  sortCamps,
  type CatalogSession,
  type SessionInput,
  type SessionsData,
} from "@/model/sessions";
import { Hint, NONE, Pick, Problem } from "./pick";

/**
 * A dialog that adds a session, or changes one: its name, dates, camp, and the Clubspot session it is. Closes on
 * save; stays open, saying why, when Directus refuses.
 */
export function SessionDialog({
  open,
  onOpenChange,
  session,
  campId,
  data,
  clubspot,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The session to change, or none to add one. */
  session: CatalogSession | null;
  /** The camp a new session starts in, or none. */
  campId: string | null;
  data: SessionsData;
  /** Whether the person reads Clubspot's sessions, to link one. */
  clubspot: boolean;
  onSave: (input: SessionInput) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        {/* Remounted on each open, so it starts from the session as it is now. */}
        {open && (
          <SessionForm
            session={session}
            campId={campId}
            data={data}
            clubspot={clubspot}
            onSave={onSave}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SessionForm({
  session,
  campId: startCamp,
  data,
  clubspot,
  onSave,
  onDone,
}: {
  session: CatalogSession | null;
  campId: string | null;
  data: SessionsData;
  clubspot: boolean;
  onSave: (input: SessionInput) => Promise<void>;
  onDone: () => void;
}) {
  const [name, setName] = useState(session?.name ?? "");
  const [startsOn, setStartsOn] = useState(session?.starts_on ?? "");
  const [endsOn, setEndsOn] = useState(session?.ends_on ?? "");
  const [campId, setCampId] = useState(session?.clubspot_camp_id ?? startCamp ?? NONE);
  const [clubspotId, setClubspotId] = useState(session?.clubspot_session_id ?? NONE);
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "failed"; reason: string }>({
    kind: "idle",
  });
  const backwards = !!startsOn && !!endsOn && endsOn < startsOn;
  const camps = sortCamps(data.camps).filter((c) => !c.archived || c.id === campId);
  const campItems = [{ value: NONE, label: "No camp yet" }, ...camps.map((c) => ({ value: c.id, label: c.name }))];
  const clubspotItems = [
    { value: NONE, label: "Not linked" },
    ...(campId === NONE ? [] : freeClubspotSessions(data, campId, session)).map((c) => ({
      value: c.id,
      label: clubspotSessionLabel(c),
    })),
  ];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState({ kind: "saving" });
    try {
      await onSave({
        name: name.trim(),
        starts_on: startsOn,
        ends_on: endsOn,
        clubspot_camp_id: campId === NONE ? null : campId,
        clubspot_session_id: clubspotId === NONE ? null : clubspotId,
      });
      onDone();
    } catch (error) {
      setState({ kind: "failed", reason: refusalOf(error) });
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{session ? "Edit session" : "Add session"}</DialogTitle>
      </DialogHeader>
      <FormField
        label="Name"
        hint={<Hint>What families see, such as Week 8, Fall, or Jun 9th - 10th. No program or year.</Hint>}
      >
        {(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} required />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Starts on">
          {(id) => (
            <Input id={id} type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} required />
          )}
        </FormField>
        <FormField label="Ends on" hint={backwards && <Problem>It can&apos;t end before it starts.</Problem>}>
          {(id) => (
            <Input
              id={id}
              type="date"
              value={endsOn}
              onChange={(e) => setEndsOn(e.target.value)}
              aria-invalid={backwards || undefined}
              required
            />
          )}
        </FormField>
      </div>
      {clubspot && (
        <>
          <FormField label="Camp">
            {(id) => (
              <Pick
                id={id}
                items={campItems}
                value={campId}
                onChange={(v) => {
                  setCampId(v || NONE);
                  // A Clubspot session is in its camp, so another camp's won't do.
                  setClubspotId(NONE);
                }}
              />
            )}
          </FormField>
          <FormField label="Clubspot session" hint={campId === NONE && <Hint>Choose its camp first.</Hint>}>
            {(id) => (
              <Pick
                id={id}
                items={clubspotItems}
                value={clubspotId}
                onChange={(v) => setClubspotId(v || NONE)}
                disabled={campId === NONE}
              />
            )}
          </FormField>
        </>
      )}
      {state.kind === "failed" && <Problem>{state.reason}</Problem>}
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={state.kind === "saving" || !name.trim() || !startsOn || !endsOn || backwards}>
          {state.kind === "saving" ? "Working…" : session ? "Save" : "Add session"}
        </Button>
      </DialogFooter>
    </form>
  );
}
