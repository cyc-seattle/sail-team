import type { AccountAmount, NonProgram } from "@/model/reports";
import { AccountTable } from "../account-table";
import { Money } from "../money";
import { accountRow } from "./account-row";
import { ReportSection } from "./report-page";

const add = (accounts: AccountAmount[]) => accounts.reduce((total, a) => total + a.cents, 0);
const amount = (cents: number) => [<Money key="amount" cents={cents} whole />];

/** One Form 990 group's accounts, each opening to its lines, and their total. */
function Accounts({ id, title, accounts }: { id: string; title: string; accounts: AccountAmount[] }) {
  return (
    <ReportSection id={id} title={title}>
      <AccountTable
        label={title}
        columns={[{ head: "Amount" }]}
        groups={[{ rows: accounts.map(accountRow), footers: [{ name: "Total", values: amount(add(accounts)) }] }]}
      />
    </ReportSection>
  );
}

/**
 * What no program area holds, as the Overview's Revenue and expenses groups it and in its order: the Operations
 * Plan's own program service revenue, other revenue, the Operations Plan's own program services, and management and
 * general. Each links back from its line there.
 */
export function OperationsReport({ year }: { year: NonProgram }) {
  return (
    <>
      {year.program_service.length > 0 && (
        <Accounts id="program-service-revenue" title="Program service revenue" accounts={year.program_service} />
      )}
      <Accounts id="other-revenue" title="Other revenue" accounts={year.other} />
      {year.program.length > 0 && <Accounts id="program-services" title="Program services" accounts={year.program} />}
      <Accounts id="management-and-general" title="Management and general" accounts={year.management} />
    </>
  );
}
