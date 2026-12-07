import type { AccountAmount, LineAmount } from "@/model/reports";
import type { AccountTableRow } from "../account-table";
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

/** Whether an account's one line is only the account again: the same name, calculated no other way. */
const onlyItself = (account: AccountAmount, lines: LineAmount[]) =>
  lines.length === 1 && !explained(lines[0]!) && loosely(lines[0]!.name) === loosely(account.name);

/**
 * An account as an Account Table row, which opens to its lines: each line's name and its amount, which opens to how
 * it's calculated. It doesn't open when its one line would only repeat it.
 */
export function accountRow(account: AccountAmount): AccountTableRow {
  const lines = account.lines ?? [];
  return {
    key: `${account.number} ${account.name}`,
    number: account.number,
    name: account.name,
    values: [<Money key="amount" cents={account.cents} whole />],
    lines: onlyItself(account, lines)
      ? []
      : lines.map((line) => ({
          key: `${line.name} ${line.explanation}`,
          name: line.name,
          values: [
            <Figure key="amount" how={explained(line) ? line.explanation : null} label={line.name}>
              <Money cents={line.cents} whole />
            </Figure>,
          ],
        })),
  };
}
