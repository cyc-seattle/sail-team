import { useState, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { PlanWarning } from "@/model/reports";
import { datesOf, groupsOf, kindName, type WarningGroup } from "@/model/warnings";
import { Opener } from "../account-table";
import { SeverityIcon } from "../warning-mark";
import { ReportSection } from "./report-page";

const day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

/**
 * The engine's warnings as a table, one row for each kind, errors first, then the biggest: what it is, its dates, and
 * how many. A row of several opens to each one's date and the engine's detail. Given a way to show a day, or a link to
 * one, each date opens that day on the calendar, and given where a warning is fixed, its detail links there. Nothing when there are
 * none.
 */
export function WarningsSection({
  warnings,
  onDay,
  dayLink,
  linkOf,
}: {
  warnings: PlanWarning[];
  onDay?: ((date: string) => void) | undefined;
  /** A link to a day on another report's calendar, given the date and its text. */
  dayLink?: ((date: string, text: string) => ReactNode) | undefined;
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
            <GroupRows key={g.key} group={g} dated={dated} days={{ onDay, dayLink }} linkOf={linkOf} />
          ))}
        </TableBody>
      </Table>
    </ReportSection>
  );
}

function GroupRows({
  group,
  dated,
  days,
  linkOf,
}: {
  group: WarningGroup;
  dated: boolean;
  days: Days;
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
            <Opener open={open} onToggle={() => setOpen(!open)}>
              <span className="font-medium">{name}</span>
            </Opener>
          )}
        </TableCell>
        {dated && (
          <TableCell className="align-top whitespace-normal">
            {only?.date ? <DayLink date={only.date} {...days} /> : datesOf(group.warnings)}
          </TableCell>
        )}
        <TableCell className="text-right align-top tabular-nums">{group.warnings.length}</TableCell>
      </TableRow>
      {open &&
        group.warnings.map((w) => (
          <TableRow key={w.key} highlight={false} className="text-muted-foreground">
            <TableCell />
            <TableCell className="whitespace-normal text-foreground">
              <Detail message={w.message} link={linkOf?.(w)} />
            </TableCell>
            {dated && (
              <TableCell className="align-top whitespace-nowrap tabular-nums">
                {w.date && <DayLink date={w.date} {...days} />}
              </TableCell>
            )}
            <TableCell />
          </TableRow>
        ))}
    </>
  );
}

interface Days {
  onDay?: ((date: string) => void) | undefined;
  dayLink?: ((date: string, text: string) => ReactNode) | undefined;
}

/** A date, which opens that day on the calendar when there's one to open. */
function DayLink({ date, onDay, dayLink }: Days & { date: string }) {
  const text = day.format(new Date(`${date}T00:00:00Z`));
  if (dayLink) return dayLink(date, text);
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
