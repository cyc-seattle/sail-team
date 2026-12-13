import { Fragment, type ReactNode } from "react";
import { TableCell, TableRow } from "@/components/ui/table";
import type { ActivitySection } from "@/model/reports";
import { cn } from "@/lib/utils";
import { Figure } from "../figure";
import { Money } from "../money";
import { SubtotalRow } from "../report-table";

/** The name column stays put while the numbers scroll sideways on a phone. */
export const pinned = "sticky left-0 z-10 bg-background";

/** An amount, which opens to how platform calculated it when one line makes it. */
function Amount({
  cents,
  colored = false,
  how,
  label = "",
}: {
  cents: number;
  colored?: boolean;
  how?: string | null | undefined;
  label?: string;
}) {
  return (
    <TableCell className="text-right">
      <Figure how={how} label={label}>
        <Money cents={cents} colored={colored} whole />
      </Figure>
    </TableCell>
  );
}

const accountName = (a: { number: string | null; name: string }) => (
  <>
    {a.number && <span className="text-muted-foreground tabular-nums">{a.number}</span>} {a.name}
  </>
);

/** One row of a statement: a name and its amount. */
export function StatementRow({
  name,
  cents,
  indent = 0,
  colored = false,
  how,
  label,
}: {
  name: ReactNode;
  cents: number;
  indent?: number;
  colored?: boolean;
  how?: string | null | undefined;
  label?: string;
}) {
  return (
    <TableRow>
      <TableCell className={cn(pinned, "whitespace-normal", ["", "pl-6", "pl-10"][indent])}>{name}</TableCell>
      <Amount cents={cents} colored={colored} how={how} {...(label !== undefined && { label })} />
    </TableRow>
  );
}

/** A subtotal row: a section's total, plain, or a result, such as the net operating income, tinted by its sign. */
export function StatementResult({
  name,
  cents,
  total = false,
  result = true,
}: {
  name: ReactNode;
  cents: number;
  total?: boolean;
  result?: boolean;
}) {
  return (
    <SubtotalRow total={total}>
      <TableCell className={pinned}>{name}</TableCell>
      <Amount cents={cents} colored={result} />
    </SubtotalRow>
  );
}

/** A section's heading, each account under its parent, and its total. */
export function SectionRows({
  title,
  section,
  total = `Total ${title.toLowerCase()}`,
  lead,
}: {
  title: string;
  section: ActivitySection;
  total?: string;
  /** A row under the heading, before the accounts, such as the MTDC share indirect costs are by. */
  lead?: ReactNode;
}) {
  return (
    <>
      <TableRow highlight={false}>
        <TableCell colSpan={2} className={cn(pinned, "pt-5 font-semibold")}>
          {title}
        </TableCell>
      </TableRow>
      {lead}
      {section.groups.map((g) => (
        <Fragment
          key={g.parent ? `${g.parent.number} ${g.parent.name}` : `${g.accounts[0]?.number} ${g.accounts[0]?.name}`}
        >
          {g.parent &&
            (g.own === undefined ? (
              <TableRow highlight={false}>
                <TableCell colSpan={2} className={cn(pinned, "pl-6 text-muted-foreground")}>
                  {accountName(g.parent)}
                </TableCell>
              </TableRow>
            ) : (
              <StatementRow
                name={accountName(g.parent)}
                cents={g.own}
                indent={1}
                how={g.ownExplanation}
                label={g.parent.name}
              />
            ))}
          {g.accounts.map((a) => (
            <StatementRow
              key={`${a.number} ${a.name}`}
              name={accountName(a)}
              cents={a.cents}
              indent={g.parent ? 2 : 1}
              how={a.explanation}
              label={a.name}
            />
          ))}
        </Fragment>
      ))}
      <StatementResult name={total} cents={section.cents} result={false} />
    </>
  );
}
