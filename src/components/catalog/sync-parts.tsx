import {
  Archive,
  Ban,
  CircleSlash,
  Link2,
  Minus,
  Pencil,
  Plus,
  TriangleAlert,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

// What Sync from plan and Sync to Clubspot share, so the two steps read the same.

/** Each action's icon and color, so a row's action reads at a glance; its name is there for a screen reader. */
const ACTIONS: Record<string, { icon: LucideIcon; className: string }> = {
  Add: { icon: Plus, className: "text-success" },
  Link: { icon: Link2, className: "text-muted-foreground" },
  Change: { icon: Pencil, className: "text-info" },
  "Bring back": { icon: Undo2, className: "text-info" },
  Archive: { icon: Archive, className: "text-destructive" },
  Remove: { icon: Minus, className: "text-destructive" },
  "Can't sync": { icon: Ban, className: "text-warning" },
  Check: { icon: TriangleAlert, className: "text-warning" },
  Skipped: { icon: CircleSlash, className: "text-muted-foreground" },
};

export function ActionIcon({ action }: { action: string }) {
  const { icon: Icon, className } = ACTIONS[action] ?? ACTIONS["Check"]!;
  return (
    <>
      {/* Its name on hover, for anyone who hasn't learned the icons yet. */}
      <span aria-hidden title={action}>
        <Icon className={cn("mx-1 inline size-4 shrink-0 align-[-3px]", className)} />
      </span>
      <span className="sr-only">{action}: </span>
    </>
  );
}

/** A group's name, with a box that ticks every row under it that can be applied. */
export function GroupHeading<T extends { id: string }>({
  level,
  label,
  rows,
  ticked,
  onTick,
  isTickable,
}: {
  level: "area" | "camp" | "offering";
  label: string;
  rows: T[];
  ticked: Set<string>;
  onTick: (rows: T[], on: boolean) => void;
  isTickable: (row: T) => boolean;
}) {
  const own = rows.filter(isTickable);
  const count = own.filter((r) => ticked.has(r.id)).length;
  // An offering sits right under its program area.
  const Heading = level === "area" ? "h3" : "h4";
  const text = { area: "text-base font-semibold", camp: "text-sm font-semibold", offering: "text-sm font-medium" }[
    level
  ];
  return (
    <label className="flex items-center gap-2">
      <Checkbox
        aria-label={`All of ${label}`}
        checked={own.length > 0 && count === own.length}
        indeterminate={count > 0 && count < own.length}
        disabled={own.length === 0}
        onCheckedChange={(on) => onTick(own, on)}
      />
      <Heading className={text}>{label}</Heading>
    </label>
  );
}
