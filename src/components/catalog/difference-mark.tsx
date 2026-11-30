import { SeverityIcon } from "@/components/plans/warning-mark";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { Difference } from "@/model/offering-checks";

/**
 * How a value differs from the plan or from Clubspot, behind a warning icon beside it: shown on hover, or on a tap.
 * Nothing when it doesn't differ.
 */
export function DifferenceMark({
  differences,
  label,
  className,
}: {
  differences: Difference[];
  /** What differs, for a screen reader, such as "Price differs". */
  label: string;
  className?: string;
}) {
  if (differences.length === 0) {
    return null;
  }
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={100}
        aria-label={label}
        className={cn(
          "inline-flex size-5 shrink-0 cursor-default items-center justify-center rounded-full align-middle outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          className,
        )}
      >
        <SeverityIcon severity="warning" />
      </PopoverTrigger>
      <PopoverContent side="top" className="w-auto max-w-xs font-normal whitespace-normal" aria-label={label}>
        <ul className="grid gap-1">
          {differences.map((d) => (
            <li key={`${d.source}|${d.message}`}>{d.message}</li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
