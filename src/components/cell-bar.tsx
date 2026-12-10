import type { ReactNode } from "react";
import type { BarScale } from "@/model/bar-scale";
import { cn } from "@/lib/utils";

/**
 * A number with a thin bar under it, showing its size against the others in its column. A signed bar is green above
 * zero and red below, from the column's zero; a neutral one is muted. The bar is only a picture: the number says it.
 */
export function CellBar({
  value,
  scale,
  signed = false,
  children,
}: {
  value: number;
  scale: BarScale;
  signed?: boolean;
  children: ReactNode;
}) {
  const span = scale.max - scale.min;
  const zero = span === 0 ? 0 : -scale.min / span;
  const size = span === 0 ? 0 : Math.abs(value) / span;
  const left = value < 0 ? zero - size : zero;
  return (
    <span className="inline-grid justify-items-end gap-0.5">
      {children}
      {/* The same width in every row, under the number, so the bars line up down the column. */}
      <span aria-hidden className="relative block h-1 w-24">
        <span
          className={cn(
            "absolute inset-y-0 rounded-full",
            !signed ? "bg-muted-foreground/35" : value < 0 ? "bg-money-negative/55" : "bg-money-positive/55",
          )}
          style={{ left: `${left * 100}%`, width: `${size * 100}%` }}
        />
      </span>
    </span>
  );
}
