import { ChevronRightIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { PlanWarning } from "@/model/reports";
import { datesOf, groupsOf, kindName, type WarningGroup } from "@/model/warnings";
import { cn } from "@/lib/utils";
import { SeverityIcon } from "../warning-mark";
import { ReportSection } from "./report-page";

const day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

/**
 * The engine's warnings as a table, one row for each kind, errors first, then the biggest: what it is, its dates, and
 * how many. A row of several opens to each one's date and the engine's detail. Given a way to show a day, each date
 * opens that day on the calendar, and given where a warning is fixed, its detail links there. Nothing when there are
 * none.
 */
export function WarningsSection({
  warnings,
  onDay,
  linkOf,
}: {
  warnings: PlanWarning[];
  onDay?: ((date: string) => void) | undefined;
  /** A link to where a warning is fixed, such as the position it's about on Assumptions, or null. */
  linkOf?: ((warning: PlanWarning) => ReactNode) | undefined;
}) {
  const groups = groupsOf(warnings);
  if (groups.length === 0) {
    return null;
  }
  const dated = groups.some((g) => g.warnings.some((w) => w.date));
  return (
    <ReportSection id="warnings" title="Warnings">
      <Table aria-label="Warnings">
        <TableHeader>
          <TableRow>
            <TableHead className="w-6">
              <span className="sr-only">Severity</span>
            </TableHead>
            <TableHead>Warning</TableHead>
            {dated && <TableHead>Dates</TableHead>}
            <TableHead className="text-right">Count</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.map((g) => (
            <GroupRows key={g.key} group={g} dated={dated} onDay={onDay} linkOf={linkOf} />
          ))}
        </TableBody>
      </Table>
    </ReportSection>
  );
}

function GroupRows({
  group,
  dated,
  onDay,
  linkOf,
}: {
  group: WarningGroup;
  dated: boolean;
  onDay?: ((date: string) => void) | undefined;
  linkOf?: ((warning: PlanWarning) => ReactNode) | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [only] = group.warnings.length === 1 ? group.warnings : [];
  const name = kindName(group.code);
  return (
    <>
      <TableRow>
        <TableCell className="align-top">
          <SeverityIcon severity={group.severity} />
          <span className="sr-only">{group.severity === "error" ? "Error" : "Warning"}</span>
        </TableCell>
        <TableCell className="align-top whitespace-normal">
          {only ? (
            <>
              <span className="font-medium">{name}</span>
              <span className="block">
                <Detail message={only.message} link={linkOf?.(only)} />
              </span>
            </>
          ) : (
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
              className="inline-flex min-h-tap items-center gap-1 text-left font-medium md:min-h-0"
            >
              <ChevronRightIcon
                aria-hidden
                className={cn("size-4 shrink-0 transition-transform", open && "rotate-90")}
              />
              {name}
            </button>
          )}
        </TableCell>
        {dated && (
          <TableCell className="align-top whitespace-normal">
            {only?.date ? <DayLink date={only.date} onDay={onDay} /> : datesOf(group.warnings)}
          </TableCell>
        )}
        <TableCell className="text-right align-top tabular-nums">{group.warnings.length}</TableCell>
      </TableRow>
      {open &&
        group.warnings.map((w) => (
          <TableRow key={w.key} highlight={false} className="text-muted-foreground">
            <TableCell />
            <TableCell colSpan={dated ? 3 : 2} className="whitespace-normal">
              <span className="flex gap-4">
                {w.date && (
                  <span className="w-24 shrink-0 tabular-nums">
                    <DayLink date={w.date} onDay={onDay} />
                  </span>
                )}
                <span className="text-foreground">
                  <Detail message={w.message} link={linkOf?.(w)} />
                </span>
              </span>
            </TableCell>
          </TableRow>
        ))}
    </>
  );
}

/** A date, which opens that day on the calendar when there's one to open. */
function DayLink({ date, onDay }: { date: string; onDay?: ((date: string) => void) | undefined }) {
  const text = day.format(new Date(`${date}T00:00:00Z`));
  return onDay ? (
    <button
      type="button"
      onClick={() => {
        onDay(date);
        document.getElementById("calendar")?.scrollIntoView();
      }}
      className="cursor-pointer text-link underline"
    >
      {text}
    </button>
  ) : (
    text
  );
}

/** The engine's detail, then where to fix it, when there's a place. */
function Detail({ message, link }: { message: string; link: ReactNode }) {
  return (
    <>
      {message}
      {link && <> See {link}.</>}
    </>
  );
}
