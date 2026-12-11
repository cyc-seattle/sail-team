import { useId, useState } from "react";
import { DatePicker } from "@/components/date-picker";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { heldKey, parseNumber, type FieldRef, type Held, type HeldValue } from "@/model/held-edits";
import { formatDay } from "@/model/dates";
import { formatCents, formatExactCents } from "@/model/money";
import { usePlanEditing } from "./plan-editing";

/** How a number is typed and shown. `exactDollars` keeps fractions of a cent, as L&I's hourly rate has. */
export type NumberKind = "count" | "decimal" | "dollars" | "exactDollars" | "percent";

const shown = (kind: NumberKind, v: HeldValue): string => {
  if (v === null || v === undefined) return "";
  if (typeof v !== "number") return String(v);
  switch (kind) {
    case "dollars":
      // Cents only when there are some, as a mileage rate has.
      return formatCents(v, v % 100 === 0).replace("$", "");
    case "exactDollars":
      return formatExactCents(v).replace("$", "");
    case "percent":
      // To a payroll tax's six places of a share.
      return (v * 100).toLocaleString("en-US", { maximumFractionDigits: 4 });
    default:
      return v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
};

/** A value as people read it, for "Was …". */
const readable = (kind: NumberKind, v: HeldValue) =>
  v === null
    ? "none"
    : kind === "dollars" || kind === "exactDollars"
      ? `$${shown(kind, v)}`
      : kind === "percent"
        ? `${shown(kind, v)}%`
        : shown(kind, v);

/** `n` rounded to `places` decimal places. */
const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;

/** The typed text as a stored value: cents for dollars, a share for a percentage, each to the places platform keeps. */
function stored(
  kind: NumberKind,
  text: string,
  optional: boolean,
  places: number,
): { value: HeldValue; error?: string } {
  const parsed = parseNumber(text, { optional, whole: kind === "count" });
  if (parsed.error) return { value: text, error: parsed.error };
  if (parsed.value === null) return { value: null };
  if (kind === "dollars") return { value: Math.round(parsed.value * 100) };
  if (kind === "exactDollars") return { value: round(parsed.value * 100, 4) };
  if (kind === "percent") {
    return parsed.value > 100
      ? { value: text, error: "Can't be over 100%" }
      : { value: round(parsed.value / 100, places) };
  }
  return { value: parsed.value };
}

/** A held change's look: tinted, with what it was on hover, or outlined with what's wrong. */
function heldLook(held: Held | undefined, kind: NumberKind | null) {
  return {
    className: cn(held && "bg-changed! dark:bg-changed!"),
    title: held && !held.error ? `Was ${kind ? readable(kind, held.was) : String(held.was ?? "none")}` : undefined,
  };
}

function Problem({ id, held }: { id: string; held: Held | undefined }) {
  return held?.error ? (
    <span id={id} className="block text-xs font-medium whitespace-normal text-destructive">
      {held.error}
    </span>
  ) : null;
}

/**
 * A number held until Apply when it's changed: typed, then kept on Enter or leaving the field. Escape puts back what
 * was there.
 */
export function HeldNumber({
  refTo,
  was,
  kind,
  label,
  optional = false,
  places = 4,
  className,
}: {
  refTo: FieldRef;
  was: number | null;
  kind: NumberKind;
  label: string;
  /** Whether it may be left blank, for none. */
  optional?: boolean;
  /** The decimal places of a share platform keeps, such as 6 for a payroll tax's. */
  places?: number;
  className?: string;
}) {
  const editing = usePlanEditing()!;
  const held = editing.edits[heldKey(refTo)];
  const value = held ? held.value : was;
  const [text, setText] = useState<string | null>(null);
  const problemId = useId();
  const commit = () => {
    if (text === null) return;
    const next = stored(kind, text, optional, places);
    editing.hold(refTo, held?.was ?? was, next.value, next.error);
    setText(null);
  };
  const look = heldLook(held, kind);
  const unit = kind === "dollars" || kind === "exactDollars" ? "$" : null;
  return (
    <span className={cn("inline-grid justify-items-end", className)}>
      <span className="relative inline-flex items-center">
        {unit && <span className="pointer-events-none absolute left-2 text-muted-foreground">{unit}</span>}
        <Input
          aria-label={label}
          inputMode="decimal"
          value={text ?? shown(kind, value)}
          onFocus={(e) => {
            setText(shown(kind, value));
            e.currentTarget.select();
          }}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur();
            } else if (e.key === "Escape") {
              setText(null);
              e.currentTarget.blur();
            }
          }}
          aria-invalid={held?.error ? true : undefined}
          aria-describedby={held?.error ? problemId : undefined}
          title={look.title}
          className={cn(
            "h-7 w-24 text-right tabular-nums",
            unit && "pl-5",
            kind === "percent" && "pr-6",
            look.className,
          )}
        />
        {kind === "percent" && <span className="pointer-events-none absolute right-2 text-muted-foreground">%</span>}
      </span>
      <Problem id={problemId} held={held} />
    </span>
  );
}

/**
 * Text held until Apply when it's changed, such as a rate's unit: typed, then kept on Enter or leaving the field.
 * Escape puts back what was there. It can't be left blank.
 */
export function HeldText({ refTo, was, label }: { refTo: FieldRef; was: string; label: string }) {
  const editing = usePlanEditing()!;
  const held = editing.edits[heldKey(refTo)];
  const value = (held ? held.value : was) as string;
  const [text, setText] = useState<string | null>(null);
  const problemId = useId();
  const commit = () => {
    if (text === null) return;
    const next = text.trim();
    editing.hold(refTo, held?.was ?? was, next === "" ? text : next, next === "" ? "Can't be blank" : undefined);
    setText(null);
  };
  const look = heldLook(held, null);
  return (
    <span className="inline-grid">
      <Input
        aria-label={label}
        value={text ?? value}
        onFocus={(e) => {
          setText(value);
          e.currentTarget.select();
        }}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.currentTarget.blur();
          } else if (e.key === "Escape") {
            setText(null);
            e.currentTarget.blur();
          }
        }}
        aria-invalid={held?.error ? true : undefined}
        aria-describedby={held?.error ? problemId : undefined}
        title={look.title}
        className={cn("h-7 w-40", look.className)}
      />
      <Problem id={problemId} held={held} />
    </span>
  );
}

/** A set of choices held until Apply, such as the kinds of product a charge applies to. None chosen is stored as none. */
export function HeldChoices({
  refTo,
  was,
  options,
  label,
  describe,
}: {
  refTo: FieldRef;
  was: string[] | null;
  options: { id: string; name: string }[];
  label: string;
  /** The chosen ones in words, such as "programs and charters". */
  describe: (ids: string[] | null) => string;
}) {
  const editing = usePlanEditing()!;
  const held = editing.edits[heldKey(refTo)];
  const value = (held ? held.value : was) as string[] | null;
  return (
    <Select
      multiple
      items={options.map((o) => ({ value: o.id, label: o.name }))}
      value={value ?? []}
      onValueChange={(v) => {
        const chosen = v as string[];
        editing.hold(refTo, held?.was ?? was, chosen.length > 0 ? chosen : null);
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={label}
        title={held ? `Was ${describe(held.was as string[] | null)}` : undefined}
        className={cn("min-w-48", held && "bg-changed! dark:bg-changed!")}
      >
        <SelectValue>{() => describe(value)}</SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        {options.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            {o.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * A choice held until Apply that may change more than one field, such as what salaried hours are charged to, from
 * options in groups. It's tinted when any of `held` is, with what it was on hover, and says what's wrong under it.
 */
export function HeldPicker({
  value,
  groups,
  held,
  was,
  label,
  placeholder,
  onPick,
}: {
  value: string | null;
  groups: { label?: string; options: { value: string; label: string }[] }[];
  /** The held changes it shows. */
  held: (Held | undefined)[];
  /** What it was, in words, for its hover. */
  was: string;
  label: string;
  placeholder: string;
  onPick: (value: string) => void;
}) {
  const problemId = useId();
  const changes = held.filter((h): h is Held => !!h);
  const wrong = changes.find((h) => h.error);
  const items = groups.flatMap((g) => g.options);
  return (
    <span className="inline-grid">
      <Select items={items} value={value} onValueChange={(v) => v !== null && onPick(String(v))}>
        <SelectTrigger
          size="sm"
          aria-label={label}
          aria-invalid={wrong ? true : undefined}
          aria-describedby={wrong ? problemId : undefined}
          title={changes.length > 0 && !wrong ? `Was ${was}` : undefined}
          className={cn("min-w-48", changes.length > 0 && "bg-changed! dark:bg-changed!")}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} align="start">
          {groups.map((g, i) => (
            <SelectGroup key={g.label ?? i}>
              {g.label && <SelectLabel>{g.label}</SelectLabel>}
              {g.options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
      <Problem id={problemId} held={wrong} />
    </span>
  );
}

const NONE = "__none";

/** A choice held until Apply, such as a program's staff level. */
export function HeldSelect({
  refTo,
  was,
  options,
  label,
}: {
  refTo: FieldRef;
  was: string | null;
  options: { id: string; name: string }[];
  label: string;
}) {
  const editing = usePlanEditing()!;
  const held = editing.edits[heldKey(refTo)];
  const value = (held ? held.value : was) as string | null;
  const items = [{ value: NONE, label: "None" }, ...options.map((o) => ({ value: o.id, label: o.name }))];
  const nameOf = (id: HeldValue) => options.find((o) => o.id === id)?.name ?? "none";
  return (
    <Select
      items={items}
      value={value ?? NONE}
      onValueChange={(v) => editing.hold(refTo, held?.was ?? was, v === NONE || v === null ? null : String(v))}
    >
      <SelectTrigger
        size="sm"
        aria-label={label}
        title={held ? `Was ${nameOf(held.was)}` : undefined}
        className={cn("min-w-40", held && "bg-changed! dark:bg-changed!")}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        {items.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** A day held until Apply, such as a closed day's date, chosen from a calendar. It can't be cleared. */
export function HeldDate({ refTo, was, label }: { refTo: FieldRef; was: string; label: string }) {
  const editing = usePlanEditing()!;
  const held = editing.edits[heldKey(refTo)];
  const value = (held ? held.value : was) as string;
  return (
    <span className="inline-grid" title={held ? `Was ${formatDay(String(held.was))}` : undefined}>
      <DatePicker
        value={value}
        required
        // Its name holds the day it shows, as a name must hold a control's visible text.
        label={`${label}, ${formatDay(value)}`}
        onChange={(day) => day && editing.hold(refTo, held?.was ?? was, day)}
        className={cn("h-7 w-40", held && "bg-changed! dark:bg-changed!")}
      />
    </span>
  );
}
