import type { MouseEvent } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDays } from "@/model/dates";
import type { NumberedOffering } from "@/model/reports";

/**
 * An offering's own name, such as Week 3, under its program's, showing its program and dates on hover, or on a tap on a
 * phone. Given `link`, the name is a link, still showing its dates on hover.
 */
export function OfferingName({
  offering,
  link,
}: {
  offering: NumberedOffering;
  link?: { href: string; onClick: (event: MouseEvent) => void } | undefined;
}) {
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={100}
        // A link still, though the trigger would make it a button.
        {...(link && { render: <a {...link} />, nativeButton: false, role: "link" })}
        className={
          link
            ? "text-link underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            : "cursor-default underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        }
      >
        <span className="sr-only">{offering.program} </span>
        {offering.own}
      </PopoverTrigger>
      <PopoverContent side="top" className="w-auto" aria-label={`${offering.label} dates`}>
        <p className="font-medium">{offering.label}</p>
        <p className="tabular-nums">{formatDays(offering.starts_on, offering.ends_on)}</p>
      </PopoverContent>
    </Popover>
  );
}
