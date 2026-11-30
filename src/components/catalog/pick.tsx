import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** The value a pick takes for none. */
export const NONE = "none";

/** A select of `items` in a form, with the id its label points at. */
export function Pick({
  id,
  items,
  value,
  onChange,
  placeholder,
  disabled,
}: {
  id: string;
  items: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <Select items={items} value={value || null} onValueChange={(v) => onChange(String(v ?? ""))} disabled={disabled}>
      <SelectTrigger id={id} className="w-full" aria-required={placeholder ? true : undefined}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** A hint under a field. */
export function Hint({ children }: { children: string }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

/** Why a field won't do, under it. */
export function Problem({ children }: { children: string }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  );
}
