import { cn } from "@/lib/utils";
import { registrationState, type Registrations } from "@/model/sessions";

/**
 * How full something is: confirmed, plus any waitlist, of its places, such as "12 + 3 / 16", over a thin bar. The two
 * states someone must act on stand out: more confirmed than places, in red, and a waitlist while places are left, in
 * the warning color. With no capacity, it says how many are confirmed and draws no bar.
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
  const state = registrationState(registrations, capacity);
  const label =
    capacity === null
      ? `${confirmed} confirmed`
      : `${confirmed} confirmed${waitlist > 0 ? `, ${waitlist} waitlisted` : ""}, of ${capacity} places${
          state === "over" ? ", over capacity" : state === "waiting" ? ", waitlist with places left" : ""
        }`;
  return (
    <span
      className={cn(
        "inline-grid w-20 gap-1 text-sm tabular-nums",
        state === "over" && "font-medium text-destructive",
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <span aria-hidden className="whitespace-nowrap">
        {capacity === null ? (
          `${confirmed} confirmed`
        ) : (
          <>
            {confirmed}
            {waitlist > 0 && (
              <span className={cn(state === "waiting" ? "font-medium text-warning" : "text-muted-foreground")}>
                {" "}
                + {waitlist}
              </span>
            )}{" "}
            / {capacity}
          </>
        )}
      </span>
      {capacity !== null && (
        <span aria-hidden className="h-1 overflow-hidden rounded-full bg-muted">
          <span
            className={cn(
              "block h-full rounded-full",
              state === "over" ? "bg-destructive" : state === "waiting" ? "bg-warning" : "bg-primary",
            )}
            style={{ width: `${capacity === 0 ? 100 : Math.min(100, (confirmed / capacity) * 100)}%` }}
          />
        </span>
      )}
    </span>
  );
}
