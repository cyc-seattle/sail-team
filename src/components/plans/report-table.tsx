import type { ComponentProps, ReactNode } from "react";
import { TableCell, TableHead, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Per } from "@/model/reports";

const pers: { value: Per; name: string }[] = [
  { value: "overall", name: "Overall" },
  { value: "participant", name: "Per participant" },
  { value: "hour", name: "Per hour" },
];

/** Whether a table's money shows in all, or for each participant, or for each hour on the water. */
export function PerSelect({ per, onChange }: { per: Per; onChange: (per: Per) => void }) {
  return (
    <Select
      items={pers.map((p) => ({ value: p.value, label: p.name }))}
      value={per}
      onValueChange={(value) => value && onChange(value as Per)}
    >
      <SelectTrigger size="sm" aria-label="Show amounts">
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        {pers.map((p) => (
          <SelectItem key={p.value} value={p.value}>
            {p.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * A header row naming groups of columns, such as Per participant over Fee and Cost. Each name sits over a rule that
 * spans exactly its columns, since a centered word alone seems to belong to whichever right-aligned column is nearest.
 * `lead` is how many columns come before the first group, such as the name column.
 */
export function ColumnGroups({ lead = 1, groups }: { lead?: number; groups: { name: string; span: number }[] }) {
  return (
    <TableRow highlight={false} className="border-b-0">
      {/* Not a header: it names nothing, and an empty header is one a screen reader can't name. */}
      {lead > 0 && <td colSpan={lead} className="sticky left-0 z-10 bg-background" />}
      {groups.map((g) => (
        <TableHead key={g.name} colSpan={g.span} className="h-auto pt-2 pb-0">
          <span className="block border-b border-foreground/30 pb-1 text-center">{g.name}</span>
        </TableHead>
      ))}
    </TableRow>
  );
}

/**
 * A row that adds up the rows under or above it, such as a program area's or a term's: shaded, with a rule above, so it
 * stands apart from the rows it adds up. A total, the table's last word, gets a heavier rule.
 */
export function SubtotalRow({
  total = false,
  className,
  ...props
}: ComponentProps<typeof TableRow> & { total?: boolean }) {
  return (
    <TableRow
      highlight={false}
      className={cn(
        // Every cell, the pinned name too, which otherwise keeps the page's background.
        "font-semibold *:bg-muted!",
        total ? "border-t-2 border-t-foreground/40" : "border-t border-t-foreground/20",
        className,
      )}
      {...props}
    />
  );
}

/**
 * How strong a tint is, as a share of the money color: from a floor that the smallest figure still shows, to a ceiling
 * that keeps the number readable. Red's runs stronger, since the same share of it reads paler than green's.
 */
const TINT = { positive: { least: 8, most: 26 }, negative: { least: 12, most: 38 } };

/** The biggest figure above zero and the biggest below, in a column of tinted cells. */
export interface TintScale {
  positive: number;
  negative: number;
}

/**
 * A cell tinted green above zero and red below, stronger the bigger its figure is against the biggest of its sign in
 * its column, so the worst loss is as plain as the best gain, however different their sizes.
 */
export function TintedCell({
  cents,
  most,
  className,
  children,
}: {
  cents: number;
  most: TintScale;
  className?: string;
  children: ReactNode;
}) {
  const range = cents < 0 ? TINT.negative : TINT.positive;
  const biggest = cents < 0 ? most.negative : most.positive;
  const strength =
    biggest === 0 || cents === 0
      ? 0
      : Math.round(range.least + (Math.abs(cents) / biggest) * (range.most - range.least));
  const color = cents < 0 ? "--money-negative" : "--money-positive";
  return (
    <TableCell
      className={cn("text-right", className)}
      style={{ background: `color-mix(in oklab, var(${color}) ${strength}%, transparent)` }}
    >
      {children}
    </TableCell>
  );
}
