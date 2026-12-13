import { Fragment, useState, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { BonusAccount, BonusSection, BonusStatement as Statement } from "@/model/bonus-base";
import { cn } from "@/lib/utils";
import { Figure } from "../figure";
import { Money } from "../money";
import { SubtotalRow } from "../report-table";
import { pinned, SublinesName } from "./statement-rows";

const accountName = (a: { number: string | null; name: string }) => (
  <>
    {a.number && <span className="text-muted-foreground tabular-nums">{a.number}</span>} {a.name}
  </>
);

/** An amount that opens to how it's reached, or a dash for none. */
function Amount({
  cents,
  how,
  label,
  muted = false,
}: {
  cents: number;
  how: string | null;
  label: string;
  muted?: boolean;
}) {
  return (
    <TableCell className={cn("text-right", muted && "text-muted-foreground")}>
      {cents === 0 ? (
        <span className="text-muted-foreground">–</span>
      ) : (
        <Figure how={how} label={label}>
          <Money cents={cents} whole />
        </Figure>
      )}
    </TableCell>
  );
}

function AccountRow({ account, indent, name }: { account: BonusAccount; indent: number; name?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const sublines = account.sublines ?? [];
  return (
    <>
      <TableRow>
        <TableCell className={cn(pinned, "whitespace-normal", ["", "pl-6", "pl-10"][indent])}>
          <SublinesName
            name={name ?? accountName(account)}
            label={account.name}
            has={sublines.length > 0}
            open={open}
            onToggle={() => setOpen(!open)}
          />
        </TableCell>
        <Amount cents={account.excluded} how={account.excludedHow} label={`${account.name} left out`} muted />
        <Amount cents={account.included} how={account.includedHow} label={`${account.name} counted`} />
      </TableRow>
      {open &&
        sublines.map((l) => (
          <TableRow key={l.name}>
            <TableCell
              className={cn(pinned, "whitespace-normal text-muted-foreground", ["pl-6", "pl-10", "pl-16"][indent])}
            >
              {l.name}
            </TableCell>
            <Amount cents={l.excluded} how={l.excludedHow} label={`${l.name} left out`} muted />
            <Amount cents={l.included} how={l.includedHow} label={`${l.name} counted`} />
          </TableRow>
        ))}
    </>
  );
}

function Rows({ title, section, lead }: { title: string; section: BonusSection; lead?: ReactNode }) {
  return (
    <>
      <TableRow highlight={false}>
        <TableCell colSpan={3} className={cn(pinned, "pt-5 font-semibold")}>
          {title}
        </TableCell>
      </TableRow>
      {lead}
      {section.groups.map((g) => (
        <Fragment
          key={g.parent ? `${g.parent.number} ${g.parent.name}` : `${g.accounts[0]?.number} ${g.accounts[0]?.name}`}
        >
          {g.parent &&
            (g.own ? (
              <AccountRow account={g.own} indent={1} name={accountName(g.parent)} />
            ) : (
              <TableRow highlight={false}>
                <TableCell colSpan={3} className={cn(pinned, "pl-6 text-muted-foreground")}>
                  {accountName(g.parent)}
                </TableCell>
              </TableRow>
            ))}
          {g.accounts.map((a) => (
            <AccountRow key={`${a.number} ${a.name}`} account={a} indent={g.parent ? 2 : 1} />
          ))}
        </Fragment>
      ))}
      <SubtotalRow>
        <TableCell className={pinned}>Total {title.toLowerCase()}</TableCell>
        <TableCell className="text-right text-muted-foreground">
          <Money cents={section.excluded} whole />
        </TableCell>
        <TableCell className="text-right">
          <Money cents={section.included} whole />
        </TableCell>
      </SubtotalRow>
    </>
  );
}

/**
 * Revenue and expenses as a bonus base counts them: each account's amount the base leaves out, then what it counts,
 * so the counted column ends on the bonus base. Shared costs take the place of indirect costs, each indirect account
 * with its part of them. Below, the bonus base, its rate, and the bonus.
 */
export function BonusStatementTable({ statement }: { statement: Statement }) {
  const { shared } = statement;
  return (
    <Table aria-label="Revenue and expenses">
      <TableHeader>
        <TableRow>
          <TableHead className={cn(pinned, "w-full")}>Account</TableHead>
          <TableHead className="text-right">Excluded</TableHead>
          <TableHead className="text-right">Included</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <Rows title="Revenue" section={statement.revenue} />
        <Rows title="Direct costs" section={statement.direct} />
        <SubtotalRow>
          <TableCell className={pinned}>Gross margin</TableCell>
          <TableCell />
          <TableCell className="text-right">
            <Money cents={statement.gross} colored whole />
          </TableCell>
        </SubtotalRow>
        <Rows
          title="Shared costs"
          section={shared}
          lead={
            <TableRow className="text-muted-foreground">
              <TableCell className={cn(pinned, "pl-6 whitespace-normal")}>{shared.head.name}</TableCell>
              <TableCell />
              <Amount cents={shared.head.cents} how={shared.head.how} label="Shared costs" />
            </TableRow>
          }
        />
      </TableBody>
      <TableFooter className="bg-transparent">
        {statement.foot.map((row) => {
          const value =
            row.text !== undefined ? (
              <span className="tabular-nums">{row.text}</span>
            ) : (
              <Figure how={row.how} label={row.name}>
                <Money cents={row.cents ?? 0} colored={row.kind === "base"} whole />
              </Figure>
            );
          const cells = (
            <>
              <TableCell className={cn(pinned, !row.kind && "pl-6")}>{row.name}</TableCell>
              <TableCell />
              <TableCell className="text-right">{value}</TableCell>
            </>
          );
          return row.kind ? (
            <SubtotalRow key={row.name} total={row.kind === "total"}>
              {cells}
            </SubtotalRow>
          ) : (
            <TableRow key={row.name}>{cells}</TableRow>
          );
        })}
      </TableFooter>
    </Table>
  );
}
