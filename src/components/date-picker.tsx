import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { formatDay } from "@/model/dates";

/** `YYYY-MM-DD` as a local midnight, which is what the calendar shows as that day. */
const fromDay = (day: string | null) => {
  if (!day) {
    return undefined;
  }
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y!, m! - 1, d);
};

const toDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/**
 * A day, chosen from a calendar that opens under a button showing it. Value is `YYYY-MM-DD`, or null for none; Clear
 * sets none when `required` isn't set.
 */
export function DatePicker({
  id,
  value,
  onChange,
  required = false,
  placeholder = "Choose a day",
  label,
  defaultOpen = false,
  onClose,
  className,
}: {
  /** For a `Label` to point at. */
  id?: string;
  value: string | null;
  onChange: (value: string | null) => void;
  required?: boolean;
  placeholder?: string;
  /** Its name for a screen reader, when there's no `Label`. */
  label?: string;
  /** Opens at once, as a table's cell editor does. */
  defaultOpen?: boolean;
  /** Called when the calendar closes, chosen or not. */
  onClose?: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const selected = fromDay(value);
  const change = (open: boolean) => {
    setOpen(open);
    if (!open) {
      onClose?.();
    }
  };
  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            variant="outline"
            aria-label={label}
            className={cn(
              "w-full justify-start font-normal tabular-nums",
              !value && "text-muted-foreground",
              className,
            )}
          />
        }
      >
        <CalendarIcon aria-hidden />
        {value ? formatDay(value) : placeholder}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start" aria-label="Choose a day">
        <Calendar
          mode="single"
          captionLayout="dropdown"
          {...(selected && { selected, defaultMonth: selected })}
          onSelect={(date: Date | undefined) => {
            // Choosing the chosen day again unpicks it, which a required day can't be.
            if (date || !required) {
              onChange(date ? toDay(date) : null);
            }
            change(false);
          }}
          autoFocus
        />
        {!required && value && (
          <div className="flex justify-end border-t p-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onChange(null);
                change(false);
              }}
            >
              Clear
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
