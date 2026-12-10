import type { ComponentProps, ReactNode } from "react";
import { TableCell, TableHead, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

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

const sharePercent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 });

/** A figure with its share of its column's total beside it, muted, in a column of its own width so the shares line up. */
export function WithShare({ share, children }: { share: number | null; children: ReactNode }) {
  return (
    <span className="inline-flex items-baseline justify-end gap-2">
      {children}
      <span className="w-9 text-right text-xs text-muted-foreground tabular-nums">
        {share === null ? "" : sharePercent.format(share)}
      </span>
    </span>
  );
}

/** How strong the biggest figure's tint is, as a share of the money color: light enough to keep the number readable. */
const STRONGEST = 24;

/**
 * A cell tinted green above zero and red below, stronger the bigger its figure is against `most`, the biggest in its
 * column either way, so a column of nets reads at a glance whether or not it's sorted.
 */
export function TintedCell({
  cents,
  most,
  className,
  children,
}: {
  cents: number;
  most: number;
  className?: string;
  children: ReactNode;
}) {
  const strength = most === 0 ? 0 : Math.round((Math.abs(cents) / most) * STRONGEST);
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
