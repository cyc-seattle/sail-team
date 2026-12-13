import { ChevronRightIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

/**
 * A titled part of a report that starts closed, opened from its title, for what's checked now and then. `defaultOpen`
 * starts it open, such as for someone who's there to change it.
 */
export function CollapsibleSection({
  title,
  icon,
  defaultOpen = false,
  children,
}: {
  title: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="group min-w-0">
      <summary className="flex min-h-tap cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon aria-hidden className="size-4 transition-transform group-open:rotate-90" />
        {icon}
        <h2 className="text-lg font-medium">{title}</h2>
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}
