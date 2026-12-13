import { Fragment, useState, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { SplitAccount, SplitSection, SplitStatement as Statement } from "@/model/bonus-base";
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
        <span className="text-muted-foreground">—</span>
      ) : (
        <Figure how={how} label={label}>
          <Money cents={cents} whole />
        </Figure>
      )}
    </TableCell>
  );
}

function AccountRow({ account, indent, name }: { account: SplitAccount; indent: number; name?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const sublines = account.sublines ?? [];
  return (
    <>
      <TableRow>
        <TableCell className={cn(pinned, "whitespace-normal", ["", "pl-6", "pl-10"][indent])}>
          <SublinesName
            name={name ?? accountName(account)}
            has={sublines.length > 0}
            open={open}
            onToggle={() => setOpen(!open)}
          />
        </TableCell>
        <Amount cents={account.excluded} how={account.excludedHow} label={`${account.name} excluded`} muted />
        <Amount cents={account.included} how={account.includedHow} label={account.name} />
      </TableRow>
      {open &&
        sublines.map((l) => (
          <TableRow key={l.name}>
            <TableCell
              className={cn(pinned, "whitespace-normal text-muted-foreground", ["pl-6", "pl-10", "pl-16"][indent])}
            >
              {l.name}
            </TableCell>
            <Amount cents={l.excluded} how={l.excludedHow} label={`${l.name} excluded`} muted />
            <Amount cents={l.included} how={l.includedHow} label={l.name} />
          </TableRow>
        ))}
    </>
  );
}

/** A subtotal, or a dash for none. */
function Total({ cents, muted = false }: { cents: number; muted?: boolean }) {
  return (
    <TableCell className={cn("text-right", muted && "text-muted-foreground")}>
      {cents === 0 ? <span className="text-muted-foreground">—</span> : <Money cents={cents} whole />}
    </TableCell>
  );
}

function Rows({ title, section, rate }: { title: string; section: SplitSection; rate?: ReactNode }) {
  return (
    <>
      <TableRow highlight={false}>
        <TableCell colSpan={3} className={cn(pinned, "pt-5 font-semibold")}>
          {title}
          {rate && <span className="font-normal text-muted-foreground"> · {rate}</span>}
        </TableCell>
      </TableRow>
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
        <Total cents={section.excluded} muted />
        <Total cents={section.included} />
      </SubtotalRow>
    </>
  );
}

/**
 * Revenue and expenses in two columns: in the net, each direct cost outside MTDC, then everything else; in a bonus
 * base, what the base leaves out, then what it counts, so the second column ends on the bonus base, with shared costs
 * in place of indirect costs and each indirect account's part of them. Both have the same rows and fixed columns, so
 * switching moves amounts between the columns and nothing else. Given `stickyHead`, its headings stay in view on a
 * laptop as it scrolls.
 */
export function SplitStatementTable({
  statement,
  heads,
  stickyHead = false,
}: {
  statement: Statement;
  heads: [string, string];
  stickyHead?: boolean;
}) {
  const { indirect, bottom } = statement;
  return (
    <Table aria-label="Revenue and expenses" stickyHead={stickyHead}>
      <TableHeader>
        <TableRow>
          <TableHead className={cn(pinned, "w-full")}>Account</TableHead>
          <TableHead className="w-28 text-right">{heads[0]}</TableHead>
          <TableHead className="w-28 text-right">{heads[1]}</TableHead>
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
          title={indirect.title}
          section={indirect}
          rate={
            indirect.rate && (
              <Figure how={indirect.rate.how} label={indirect.rate.name}>
                {indirect.rate.name}
              </Figure>
            )
          }
        />
      </TableBody>
      <TableFooter className="bg-transparent">
        <SubtotalRow total>
          <TableCell className={pinned}>{bottom.name}</TableCell>
          <TableCell />
          <TableCell className="text-right">
            <Figure how={bottom.how} label="the bonus">
              <Money cents={bottom.cents} colored whole />
            </Figure>
          </TableCell>
        </SubtotalRow>
      </TableFooter>
    </Table>
  );
}
