import { useRef, useState, type KeyboardEvent } from "react";
import { DatePicker } from "@/components/date-picker";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** How a cell is changed. Money is in cents, a day `YYYY-MM-DD`. */
export type Editor =
  | { type: "text"; maxLength?: number }
  | { type: "money" }
  | { type: "number" }
  | { type: "date" }
  | { type: "select"; options: { value: string; label: string }[]; required?: boolean };

/** Where focus goes once a cell's change is held: to a neighbour, back to the cell, or nowhere, after a blur. */
export type Move = "down" | "up" | "right" | "left" | "stay" | null;

export interface EditorProps<V> {
  value: V;
  label: string;
  commit: (value: V, move: Move) => void;
  cancel: () => void;
}

/** Enter holds the change and moves down, Tab and Shift+Tab hold it and move along, Escape cancels. */
function keys<V>(e: KeyboardEvent, get: () => V, { commit, cancel }: Pick<EditorProps<V>, "commit" | "cancel">) {
  if (e.key === "Enter") {
    commit(get(), e.shiftKey ? "up" : "down");
  } else if (e.key === "Tab") {
    commit(get(), e.shiftKey ? "left" : "right");
  } else if (e.key === "Escape") {
    cancel();
  } else {
    return;
  }
  e.preventDefault();
  e.stopPropagation();
}

export function TextEditor({
  value,
  label,
  maxLength,
  ...p
}: EditorProps<string | null> & { maxLength?: number | undefined }) {
  const [v, setV] = useState(value ?? "");
  const get = () => v.trim() || null;
  const input = (
    <Input
      autoFocus
      aria-label={label}
      maxLength={maxLength}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => keys(e, get, p)}
      onBlur={() => p.commit(get(), null)}
      className="h-8 min-w-32 bg-card"
    />
  );
  if (maxLength === undefined) {
    return input;
  }
  return (
    <span className="grid gap-0.5">
      {input}
      <span className="text-xs font-normal text-muted-foreground">{maxLength - v.length} characters left</span>
    </span>
  );
}

/**
 * Dollars in, cents out, blank for none. Anything that isn't a number keeps the value it had; a minus sign is kept, so
 * the column's check can say it's wrong.
 */
export function MoneyEditor({ value, label, ...p }: EditorProps<number | null>) {
  const [v, setV] = useState(value === null ? "" : String(value / 100));
  const get = () => {
    const cleaned = v.replace(/[$,\s]/g, "");
    if (cleaned === "") {
      return null;
    }
    const n = Number(cleaned);
    return Number.isNaN(n) ? value : Math.round(n * 100);
  };
  return (
    <InputGroup className="h-8 min-w-28 bg-card">
      <InputGroupAddon>
        <InputGroupText>$</InputGroupText>
      </InputGroupAddon>
      <InputGroupInput
        autoFocus
        aria-label={label}
        inputMode="decimal"
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => keys(e, get, p)}
        onBlur={() => p.commit(get(), null)}
        className="text-right tabular-nums"
      />
    </InputGroup>
  );
}

/** A number, blank for none. What isn't a number is kept as typed, so the column's check can say it's wrong. */
export function NumberEditor({ value, label, ...p }: EditorProps<number | string | null>) {
  const [v, setV] = useState(value === null ? "" : String(value));
  const get = () => {
    const cleaned = v.replace(/[,\s]/g, "");
    if (cleaned === "") {
      return null;
    }
    const n = Number(cleaned);
    return Number.isNaN(n) ? v.trim() : n;
  };
  return (
    <Input
      autoFocus
      aria-label={label}
      inputMode="decimal"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => keys(e, get, p)}
      onBlur={() => p.commit(get(), null)}
      className="h-8 min-w-20 bg-card text-right tabular-nums"
    />
  );
}

/** Opens its calendar at once. Choosing a day holds it; closing without one cancels. */
export function DateEditor({ value, label, commit, cancel }: EditorProps<string | null>) {
  const chosen = useRef(false);
  return (
    <DatePicker
      value={value}
      label={label}
      defaultOpen
      onChange={(day) => {
        chosen.current = true;
        commit(day, "stay");
      }}
      onClose={() => !chosen.current && cancel()}
      className="h-8 bg-card"
    />
  );
}

const NONE = "__none";

/** Opens its list at once. Choosing holds it; closing without a choice cancels. */
export function SelectEditor({
  value,
  label,
  options,
  required = false,
  commit,
  cancel,
}: EditorProps<string | null> & { options: { value: string; label: string }[]; required?: boolean }) {
  const items = required ? options : [{ value: NONE, label: "None" }, ...options];
  return (
    <Select
      defaultOpen
      items={items}
      value={value ?? (required ? null : NONE)}
      onValueChange={(v) => commit(v === NONE || v === null ? null : String(v), "stay")}
      onOpenChange={(open) => !open && cancel()}
    >
      <SelectTrigger size="sm" aria-label={label} className="h-8 w-full min-w-32 bg-card" autoFocus>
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
