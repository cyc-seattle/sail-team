import type { AccountAmount, LineAmount } from "@/model/reports";
import type { AccountLine, AccountTableRow } from "../account-table";
import { Figure } from "../figure";
import { Money } from "../money";

// A budget line's explanation is only its own name again.
const explained = (line: LineAmount) => line.explanation !== null && line.explanation !== line.name;

// Budget lines are often named after their account, give or take case, punctuation and a plural.
const loosely = (name: string) =>
  name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => word.replace(/s$/, ""))
    .join(" ");

/** An account's one line when it's only the account again, by name. */
const onlyItself = (account: AccountAmount, lines: LineAmount[]) =>
  lines.length === 1 && loosely(lines[0]!.name) === loosely(account.name) ? lines[0]! : null;

const amount = (cents: number) => [<Money key="amount" cents={cents} whole />];

/** A line's amount, which opens to how it's calculated. */
const explainedAmount = (cents: number, how: string | null, label: string) => [
  <Figure key="amount" how={how} label={label}>
    <Money cents={cents} whole />
  </Figure>,
];

/** A line on offerings opens to each program's part, and each of those to its offerings', each explained. */
const programRows = (line: LineAmount): AccountLine[] =>
  (line.programs ?? []).map((p) => ({
    key: p.name,
    name: p.name,
    values: amount(p.cents),
    lines: p.offerings.map((o) => ({
      key: o.key,
      name: o.name,
      values: explainedAmount(o.cents, o.explanation, `${line.name} for ${p.name} · ${o.name}`),
    })),
  }));

const lineRow = (line: LineAmount): AccountLine =>
  line.programs
    ? { key: line.name, name: line.name, values: amount(line.cents), lines: programRows(line) }
    : {
        key: `${line.name} ${line.explanation}`,
        name: line.name,
        values: explainedAmount(line.cents, explained(line) ? line.explanation : null, line.name),
      };

/**
 * An account as an Account Table row, which opens to its lines. A line on offerings opens to each program's part, then
 * each offering's, whose amount opens to how it's calculated; any other line's amount opens to its own (cyc-seattle/
 * platform#475). An account's one line that only repeats it is left out, and the account opens to what the line would.
 */
export function accountRow(account: AccountAmount): AccountTableRow {
  const lines = account.lines ?? [];
  const only = onlyItself(account, lines);
  return {
    key: `${account.number} ${account.name}`,
    number: account.number,
    name: account.name,
    values: amount(account.cents),
    lines: !only ? lines.map(lineRow) : only.programs ? programRows(only) : explained(only) ? [lineRow(only)] : [],
  };
}
