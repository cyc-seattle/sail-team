import { PlusIcon, Trash2Icon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { InlineMarkdown } from "@/components/inline-markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { withNote } from "@/model/held-edits";
import { notesOf } from "@/model/reports";

type Status =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "failed"; reason: string }
  | { kind: "deleted"; note: string; at: number };

/**
 * A plan's or a program's notes, each changed in place and saved as soon as it's written. Enter or leaving a note
 * saves it, Escape puts it back, and a blank note is dropped. Deleting one saves at once, with Undo.
 */
export function EditableNotes({
  notes,
  label,
  onSave,
}: {
  notes: string[] | null;
  label: string;
  onSave: (notes: string[]) => Promise<void>;
}) {
  const saved = notesOf(notes);
  // What was last saved here, shown until the page reads it back.
  const [local, setLocal] = useState<string[] | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const list = local ?? saved;
  useEffect(() => {
    if (status.kind !== "saved") return;
    const timer = setTimeout(() => setStatus({ kind: "idle" }), 2_000);
    return () => clearTimeout(timer);
  }, [status]);

  const save = async (next: string[], after: Status = { kind: "saved" }) => {
    if (JSON.stringify(next) === JSON.stringify(list)) return;
    setLocal(next);
    setStatus({ kind: "saving" });
    try {
      // onSave reads the notes back before it's done.
      await onSave(next);
      setLocal(null);
      setStatus(after);
    } catch (e) {
      setLocal(null);
      setStatus({ kind: "failed", reason: e instanceof Error ? e.message : "It couldn't be saved." });
    }
  };

  return (
    <div className="grid gap-1">
      {list.length === 0 && editing === null ? (
        <p className="text-sm text-muted-foreground">No notes.</p>
      ) : (
        <ul aria-label={label} className="grid list-disc gap-1 pl-5 text-sm">
          {list.map((note, i) =>
            editing === i ? (
              <li key={`${i} editing`}>
                <NoteEditor
                  text={note}
                  label={`Note ${i + 1}`}
                  onDone={(text) => {
                    setEditing(null);
                    if (text !== null) void save(withNote(list, i, text));
                  }}
                />
              </li>
            ) : (
              <li key={`${i} ${note}`} className="group">
                <span className="inline-flex w-full items-start gap-1">
                  <button
                    type="button"
                    className="-mx-1 flex-1 cursor-text rounded-sm px-1 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                    onClick={() => setEditing(i)}
                  >
                    <InlineMarkdown text={note} />
                  </button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Delete note ${i + 1}`}
                    className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                    onClick={() => void save(withNote(list, i, ""), { kind: "deleted", note, at: i })}
                  >
                    <Trash2Icon />
                  </Button>
                </span>
              </li>
            ),
          )}
          {editing === list.length && (
            <li>
              <NoteEditor
                text=""
                label="New note"
                onDone={(text) => {
                  setEditing(null);
                  if (text !== null) void save(withNote(list, list.length, text));
                }}
              />
            </li>
          )}
        </ul>
      )}
      <div className="flex min-h-7 items-center gap-3 text-sm">
        <Button variant="ghost" size="sm" className="-ml-2" onClick={() => setEditing(list.length)}>
          <PlusIcon />
          Add a note
        </Button>
        <span role="status" className="text-muted-foreground">
          {status.kind === "saving" && "Saving…"}
          {status.kind === "saved" && "Saved"}
          {status.kind === "deleted" && (
            <>
              Note deleted.{" "}
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() => {
                  const next = [...list];
                  next.splice(status.at, 0, status.note);
                  void save(next);
                }}
              >
                Undo
              </Button>
            </>
          )}
        </span>
        {status.kind === "failed" && (
          <span role="alert" className="text-destructive">
            {status.reason}
          </span>
        )}
      </div>
    </div>
  );
}

/** One note being written. Gives back its text, or null to put it back. */
function NoteEditor({ text, label, onDone }: { text: string; label: string; onDone: (text: string | null) => void }) {
  const [value, setValue] = useState(text);
  // Enter and Escape finish it, and the blur as it goes mustn't finish it again.
  const finished = useRef(false);
  const finish = (result: string | null) => {
    if (finished.current) return;
    finished.current = true;
    onDone(result);
  };
  return (
    <Textarea
      autoFocus
      aria-label={label}
      rows={1}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onFocus={(e) => e.currentTarget.setSelectionRange(value.length, value.length)}
      onBlur={() => finish(value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          finish(value);
        } else if (e.key === "Escape") {
          e.preventDefault();
          finish(null);
        }
      }}
      className="min-h-0 py-1"
    />
  );
}
