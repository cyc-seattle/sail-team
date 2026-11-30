import { cn } from "@/lib/utils";
import type { Registrations } from "@/model/sessions";

/**
 * How full something is: "12 / 16" over a thin bar, with how many are waitlisted when any are. The bar turns the
 * warning color once it's full. With no capacity, it says how many are confirmed and draws no bar.
 */
export function RegistrationCount({
  registrations,
  capacity,
  className,
}: {
  registrations: Registrations;
  /** How many places there are, or none when it doesn't say. */
  capacity: number | null;
  className?: string;
}) {
  const { confirmed, waitlist } = registrations;
  const full = capacity !== null && confirmed >= capacity;
  return (
    <span className={cn("inline-grid min-w-16 gap-1 text-sm tabular-nums", className)}>
      <span className="whitespace-nowrap">
        {capacity === null ? `${confirmed} confirmed` : `${confirmed} / ${capacity}`}
        {waitlist > 0 && <span className="text-muted-foreground"> · {waitlist} waitlist</span>}
      </span>
      {capacity !== null && (
        <span aria-hidden className="h-1 overflow-hidden rounded-full bg-muted">
          <span
            className={cn("block h-full rounded-full", full ? "bg-warning" : "bg-primary")}
            style={{ width: `${capacity === 0 ? 100 : Math.min(100, (confirmed / capacity) * 100)}%` }}
          />
        </span>
      )}
    </span>
  );
}
