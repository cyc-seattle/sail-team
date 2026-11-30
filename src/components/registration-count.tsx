import { cn } from "@/lib/utils";
import { registrationBar, registrationState, type Registrations } from "@/model/sessions";

/**
 * How full something is: confirmed, plus any waitlist, of its places, such as "12 + 3 / 16", over a bar of one width
 * everywhere. The bar shows confirmed, any confirmed over capacity in red, and the waitlist after them: in the warning
 * color while places are left, since someone should offer them, and in the info color once it's full. With no capacity
 * it shows a dash for it, over an empty bar.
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
  const bar = registrationBar(registrations, capacity);
  const label = [
    `${confirmed} confirmed`,
    waitlist > 0 && `${waitlist} waitlisted`,
    capacity === null ? "no capacity set" : `of ${capacity} places`,
    state === "over" && "over capacity",
    state === "waiting" && "waitlist with places left",
  ]
    .filter(Boolean)
    .join(", ");
  const segment = (share: number, color: string) =>
    share > 0 && <span className={cn("h-full", color)} style={{ width: `${share * 100}%` }} />;
  return (
    <span className={cn("inline-grid w-20 gap-1 text-sm tabular-nums", className)}>
      <span className="sr-only">{label}</span>
      <span aria-hidden className="whitespace-nowrap">
        <span className={cn(state === "over" && "font-medium text-destructive")}>{confirmed}</span>
        {waitlist > 0 && (
          <span className={cn(state === "waiting" ? "font-medium text-warning" : "text-info")}> + {waitlist}</span>
        )}{" "}
        / {capacity ?? "–"}
      </span>
      <span aria-hidden className="flex h-1 w-20 overflow-hidden rounded-full bg-muted">
        {segment(bar.within, "bg-primary")}
        {segment(bar.over, "bg-destructive")}
        {segment(bar.waiting, state === "waiting" ? "bg-warning" : "bg-info")}
      </span>
    </span>
  );
}
