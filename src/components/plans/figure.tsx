import type { ReactNode } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/**
 * A figure that opens on hover, a click or a tap, as Warning Mark does, to how platform calculated it: its explanation
 * as stored, one step a line, the result first. Just the figure when it has none, as in results from before platform
 * explained them.
 */
export function Figure({
  how,
  label,
  children,
}: {
  how: string | null | undefined;
  /** What the figure is, such as "J-Pod · Spring revenue", which names its explanation. */
  label: string;
  children: ReactNode;
}) {
  if (!how) {
    return <>{children}</>;
  }
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        className="cursor-default rounded-sm tabular-nums underline decoration-muted-foreground/60 decoration-dotted underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {children}
        <span className="sr-only">, how it's calculated</span>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        className="w-max max-w-[min(48rem,calc(100vw-2rem))] whitespace-pre-line tabular-nums"
        aria-label={`How ${label} is calculated`}
      >
        {how}
      </PopoverContent>
    </Popover>
  );
}
