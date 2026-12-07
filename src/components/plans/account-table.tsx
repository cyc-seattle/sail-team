import { ChevronRightIcon } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { PlanWarning } from "@/model/reports";
import { NoteInfo } from "./note-info";
import { WarningMark } from "./warning-mark";

/** A column after the account's name: a number, on the right, unless it's `text`. */
export interface AccountColumn {
  head: string;
  text?: boolean;
}

/** One of the lines an account adds up, which may open to the lines it adds up in turn. */
export interface AccountLine {
  key: string;
  name: string;
  values: ReactNode[];
  lines?: AccountLine[];
}

/** A line's name, further in at each level, with its chevron, when it opens, hanging to its left. */
const depths = ["pl-7", "pl-12", "pl-17"];

/** A chevron that opens or closes what's under a row, with the row's name. */
function Opener({ open, onToggle, children }: { open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="inline-flex min-h-tap items-center gap-1 text-left md:min-h-0"
    >
      <ChevronRightIcon aria-hidden className={cn("size-4 shrink-0 transition-transform", open && "rotate-90")} />
      {children}
    </button>
  );
}

function LineRows({ line, columns, depth }: { line: AccountLine; columns: AccountColumn[]; depth: number }) {
  const [open, setOpen] = useState(false);
  const lines = line.lines ?? [];
  return (
    <>
      <TableRow highlight={false} className="text-muted-foreground">
        <TableCell />
        <TableCell className={cn("whitespace-normal text-foreground", depths[Math.min(depth, depths.length - 1)])}>
          {lines.length > 0 ? (
            <span className="-ml-5 inline-flex">
              <Opener open={open} onToggle={() => setOpen(!open)}>
                {line.name}
              </Opener>
            </span>
          ) : (
            line.name
          )}
        </TableCell>
        <Values columns={columns} values={line.values} />
      </TableRow>
      {open && lines.map((l) => <LineRows key={l.key} line={l} columns={columns} depth={depth + 1} />)}
    </>
  );
}

/** One account's row: its number, its name, then a value for each column. */
export interface AccountTableRow {
  key: string;
  /** Its number in the chart of accounts. None for an indirect cost pool, such as Management and general. */
  number: string | null;
  name: string;
  note?: string | null;
  /** The engine's warnings about it, marked beside its name. */
  warnings?: PlanWarning[];
  values: ReactNode[];
  /** The lines it adds up, which it opens to. */
  lines?: AccountLine[];
}

/** A row after a group's accounts: its total, or what's left after it, such as Net. */
export interface AccountTableFooter {
  name: string;
  values: ReactNode[];
  /** A result, such as Net, stands out more than a total. */
  result?: boolean;
}

export interface AccountTableGroup {
  /** Its heading, such as Revenue or Management and general. */
  title?: string;
  rows: AccountTableRow[];
  footers?: AccountTableFooter[];
}

function Values({ columns, values }: { columns: AccountColumn[]; values: ReactNode[] }) {
  return columns.map((c, i) => (
    <TableCell key={c.head} className={cn("align-top", !c.text && "text-right tabular-nums")}>
      {values[i]}
    </TableCell>
  ));
}

function AccountRows({
  row,
  columns,
  indent,
}: {
  row: AccountTableRow;
  columns: AccountColumn[];
  /** Whether a name sits clear of the chevrons on rows that open. */
  indent: boolean;
}) {
  const [open, setOpen] = useState(false);
  const lines = row.lines ?? [];
  const opens = lines.length > 0;
  return (
    <>
      <TableRow>
        <TableCell className="align-top text-muted-foreground tabular-nums">{row.number}</TableCell>
        <TableCell className="whitespace-normal">
          {opens ? (
            <Opener open={open} onToggle={() => setOpen(!open)}>
              {row.name}
            </Opener>
          ) : (
            <span className={cn("flex items-center gap-1", indent && "pl-5")}>
              {row.name}
              <NoteInfo note={row.note} />
              <WarningMark warnings={row.warnings ?? []} />
            </span>
          )}
        </TableCell>
        <Values columns={columns} values={row.values} />
      </TableRow>
      {open && lines.map((line) => <LineRows key={line.key} line={line} columns={columns} depth={0} />)}
    </>
  );
}

/**
 * Amounts by account, the way every financial table shows them: the account's number, then its name with any note
 * behind an info icon, then its values. An account with lines opens to them. Groups, such as
 * Revenue and Direct costs, each have a heading and may end in a total.
 */
export function AccountTable({
  label,
  nameHead,
  columns,
  groups,
}: {
  label: string;
  /** The name column's heading, such as Cost. Read only by a screen reader when left out. */
  nameHead?: string;
  columns: AccountColumn[];
  groups: AccountTableGroup[];
}) {
  const width = columns.length + 2;
  const indent = groups.some((g) => g.rows.some((r) => (r.lines?.length ?? 0) > 0));
  return (
    <Table aria-label={label}>
      <TableHeader>
        <TableRow>
          <TableHead className="w-16">Account</TableHead>
          <TableHead>{nameHead ?? <span className="sr-only">Name</span>}</TableHead>
          {columns.map((c) => (
            <TableHead key={c.head} className={cn(!c.text && "text-right")}>
              {c.head}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((group, i) => (
          <Fragment key={group.title ?? i}>
            {group.title && (
              <TableRow highlight={false}>
                <TableCell colSpan={width} className={cn("font-medium", i > 0 && "pt-4")}>
                  {group.title}
                </TableCell>
              </TableRow>
            )}
            {group.rows.map((row) => (
              <AccountRows key={row.key} row={row} columns={columns} indent={indent} />
            ))}
            {group.footers?.map((f) => (
              <TableRow
                key={f.name}
                highlight={false}
                className={f.result ? "bg-muted/50 font-semibold" : "font-medium"}
              >
                <TableCell />
                <TableCell>{f.name}</TableCell>
                <Values columns={columns} values={f.values} />
              </TableRow>
            ))}
          </Fragment>
        ))}
      </TableBody>
    </Table>
  );
}
