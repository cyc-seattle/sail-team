import { useRef, useState, type KeyboardEvent } from "react";
import { DatePicker } from "@/components/date-picker";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** One choice in a list, under its group's heading when it has one. */
export interface Option {
  value: string;
  label: string;
  group?: string;
}

/**
 * How a cell is changed. Money is in cents, to the cent, or to a fraction of one when `exact`, as L&I's hourly rate
 * is; a percent is a share, `0.062` for 6.2%; a day `YYYY-MM-DD`; choices a list of values, or null for none.
 */
export type Editor =
  | { type: "text"; maxLength?: number }
  | { type: "money"; exact?: boolean }
  | { type: "number" }
  | { type: "percent"; places?: number }
  | { type: "date" }
  | { type: "select"; options: Option[]; required?: boolean }
  | { type: "choices"; options: Option[] };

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
export function MoneyEditor({ value, label, exact = false, ...p }: EditorProps<number | null> & { exact?: boolean }) {
  const [v, setV] = useState(value === null ? "" : String(round(value / 100, 6)));
  const get = () => {
    const cleaned = v.replace(/[$,\s]/g, "");
    if (cleaned === "") {
      return null;
    }
    const n = Number(cleaned);
    return Number.isNaN(n) ? value : exact ? round(n * 100, 4) : Math.round(n * 100);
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

/** `n` rounded to `places` decimal places. */
const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;

/**
 * A percent in, a share out, to `places` decimal places of the share, blank for none. What isn't a number is kept as
 * typed, so the column's check can say it's wrong.
 */
export function PercentEditor({
  value,
  label,
  places = 4,
  ...p
}: EditorProps<number | string | null> & { places?: number | undefined }) {
  const [v, setV] = useState(value === null ? "" : typeof value === "number" ? String(round(value * 100, 4)) : value);
  const get = () => {
    const cleaned = v.replace(/[%,\s]/g, "");
    if (cleaned === "") {
      return null;
    }
    const n = Number(cleaned);
    return Number.isNaN(n) ? v.trim() : round(n / 100, places);
  };
  return (
    <InputGroup className="h-8 min-w-24 bg-card">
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
      <InputGroupAddon align="inline-end">
        <InputGroupText>%</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  );
}

/** Options under their groups' headings, in the order the groups first come. */
function Items({ options }: { options: Option[] }) {
  const groups = [...new Set(options.map((o) => o.group))];
  return groups.map((group) => {
    const items = options
      .filter((o) => o.group === group)
      .map((o) => (
        <SelectItem key={o.value} value={o.value}>
          {o.label}
        </SelectItem>
      ));
    return group === undefined ? (
      items
    ) : (
      <SelectGroup key={group}>
        <SelectLabel>{group}</SelectLabel>
        {items}
      </SelectGroup>
    );
  });
}

/** Opens its list at once. Ticking and unticking change the choices; closing holds them, and Escape cancels. */
export function ChoicesEditor({
  value,
  label,
  options,
  commit,
  cancel,
}: EditorProps<string[] | null> & { options: Option[] }) {
  const [chosen, setChosen] = useState<string[]>(value ?? []);
  return (
    <Select
      multiple
      defaultOpen
      items={options}
      value={chosen}
      onValueChange={(v) => setChosen(v as string[])}
      onOpenChange={(open, details) => {
        if (open) return;
        if (details.reason === "escape-key") cancel();
        else commit(chosen.length > 0 ? chosen : null, "stay");
      }}
    >
      <SelectTrigger size="sm" aria-label={label} className="h-8 w-full min-w-40 bg-card" autoFocus>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        <Items options={options} />
      </SelectContent>
    </Select>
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
}: EditorProps<string | null> & { options: Option[]; required?: boolean }) {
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
        <Items options={items} />
      </SelectContent>
    </Select>
  );
}
