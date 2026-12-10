import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, within } from "storybook/test";

import {
  activity,
  year,
  costedOfferings,
  operationsSplit,
  overviewPrograms,
  capital,
  doublehandedOfferings,
  doublehandedPrograms,
  doublehandedNotes,
  doublehandedTotal,
  doublehandedStatement,
  fundraising,
  operationsNotes,
  overviewRows,
  nonProgram,
  reportAssumptions,
  reports,
  form990Areas,
  storageCosts,
  summerOfferings,
  summerPrograms,
  summerNotes,
  summerFixedCosts,
  summerStaffTime,
  summerTotal,
  summerStatement,
  warnings,
  rowWarnings,
  closedDays,
  doublehandedSchedule,
  summerSchedule,
} from "./fixtures";
import { OperationsReport } from "./operations-report";
import { FundraisingCapitalReport } from "./fundraising-capital-report";
import { OverviewReport } from "./overview-report";
import { ProgramAreaReport } from "./program-area-report";
import { RatesReport } from "./rates-report";
import { ReportPage } from "./report-page";
import { withRouter } from "../../../../.storybook/with-router";

// The plan's warnings, with those about one row each, which show on the rows they name.
const everyWarning = [...warnings, ...rowWarnings];

const meta = {
  component: ReportPage,
  decorators: [
    withRouter("/plans/financial/budget", ["/plans/financial/$setId", "/plans/financial/$setId/$planId", "/plans"]),
  ],
  parameters: { layout: "fullscreen" },
  args: {
    setId: "budget",
    name: "Budget",
    status: "frozen",
    inForce: { when: "now", from: "2026-07-01", to: null },
    release: "22.2.0",
    reports,
    current: "overview",
    warnings,
    children: null,
  },
} satisfies Meta<typeof ReportPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {
  args: {
    children: (
      <OverviewReport
        setId="budget"
        note="Reviewed with the board. From the [2027 workbook](https://example.com/workbook)."
        notes={operationsNotes}
        rows={overviewRows}
        programs={overviewPrograms}
        operations={operationsSplit}
        offerings={costedOfferings}
        warnings={warnings}
        activity={activity}
        form990={{ year, areas: form990Areas }}
      />
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Budget" })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "Statement of activity" })).toBeVisible();
  },
};

export const Summer: Story = {
  args: {
    current: "summer",
    children: (
      <ProgramAreaReport
        area="Summer"
        notes={summerNotes}
        warnings={everyWarning}
        statement={summerStatement}
        total={summerTotal}
        programs={summerPrograms}
        offerings={summerOfferings}
        areaKey="summer"
        schedule={summerSchedule}
        closedDays={closedDays}
        fixedCosts={summerFixedCosts}
        staffTime={summerStaffTime}
      />
    ),
  },
};

/** A program area's assumptions open from the top of its report. */
export const SummerAssumptionsOpen: Story = {
  args: { ...Summer.args },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText("Assumptions", { selector: "h2" }));
    await expect(canvas.getByRole("list", { name: "Guppies notes" })).toBeVisible();
    await expect(canvas.getByRole("table", { name: "Fixed costs" })).toHaveTextContent("Tent rental");
    await expect(canvas.getByRole("row", { name: /Camp setup/ })).toHaveTextContent("40");
  },
};

export const Doublehanded: Story = {
  args: {
    current: "doublehanded",
    children: (
      <ProgramAreaReport
        area="Doublehanded"
        notes={doublehandedNotes}
        warnings={everyWarning}
        statement={doublehandedStatement}
        total={doublehandedTotal}
        programs={doublehandedPrograms}
        offerings={doublehandedOfferings}
        areaKey="doublehanded"
        schedule={doublehandedSchedule}
        closedDays={closedDays}
        fixedCosts={[]}
        staffTime={[]}
      />
    ),
  },
};

export const OtherRevenue: Story = {
  args: {
    current: "non-program",
    warnings: everyWarning,
    children: <OperationsReport year={nonProgram} />,
  },
};

export const Assumptions: Story = {
  args: {
    current: "rates",
    warnings: everyWarning,
    children: <RatesReport assumptions={reportAssumptions} storage={storageCosts} warnings={everyWarning} />,
  },
};

/** The count beside its name links to the Overview's warnings, where each area's count links to its own. */
export const WarningsCounted: Story = {
  args: { ...Overview.args },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "1 error, 11 warnings" })).toHaveAttribute(
      "href",
      "/plans/financial/budget#warnings",
    );
    await expect(canvas.getByRole("link", { name: "1 error, 9 warnings" })).toHaveAttribute(
      "href",
      "/plans/financial/budget/summer#warnings",
    );
    // The Overview's one warning is about capital, so it's marked on Cash's Capital purchases row, not listed.
    await expect(canvas.queryByRole("table", { name: "Warnings" })).toBeNull();
    await expect(canvas.getByRole("button", { name: "1 warning" })).toBeVisible();
  },
};

/** A day with warnings lists them under its date. */
export const SummerDayWithWarnings: Story = {
  args: { ...Summer.args },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Week of Jul 12/ }));
    await expect(canvas.getByText(/need 4 powerboats/, { selector: "li span" })).toBeVisible();
  },
};

export const Draft: Story = {
  args: { ...Overview.args, name: "Two more coaches", status: "draft", release: null },
};

/** An offering's revenue, expenses and break even each open to how they're calculated, one step a line. */
export const OfferingExplained: Story = {
  args: { ...Doublehanded.args },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Calculated by release 22.2.0")).toBeVisible();
    const budget = canvas.getByRole("table", { name: "Budget" });
    const [revenue] = within(budget).getAllByRole("button", { name: /how it's calculated/ });
    await userEvent.click(revenue!);
    await expect(await screen.findByRole("dialog", { name: /^How J-Pod · Spring revenue/ })).toHaveTextContent(
      "fee × 12 target enrollment",
    );
  },
};

/** A line on offerings opens to each program's part, then each offering's, whose amount opens to how it's calculated. */
export const StatementLineExplained: Story = {
  args: { ...Doublehanded.args },
  play: async ({ canvas }) => {
    const statement = canvas.getByRole("table", { name: "Revenue and expenses" });
    await userEvent.click(within(statement).getByRole("button", { name: "Coach wages" }));
    await userEvent.click(within(statement).getByRole("button", { name: "J-Pod" }));
    // A program's part is a plain sum.
    await expect(within(statement).queryByRole("button", { name: /^\$13,000/ })).toBeNull();
    await userEvent.click(within(statement).getByRole("button", { name: /^\$7,000/ }));
    await expect(
      await screen.findByRole("dialog", { name: "How Coach wages for J-Pod · Spring is calculated" }),
    ).toHaveTextContent("$7,000.00 = 280 Senior Instructor hours × $25.00");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(within(statement).getByRole("button", { name: "Management and general" }));
    const insurance = within(statement).getByRole("row", { name: /^Insurance/ });
    await userEvent.click(within(insurance).getByRole("button"));
    await expect(await screen.findByRole("dialog", { name: "How Insurance is calculated" })).toHaveTextContent(
      "$6,000.00 = $24,000.00 indirect costs × $45,000.00 Insurance ÷ $180,000.00 indirect costs",
    );
  },
};

/** The year as Form 990 groups it, on a tab of its own after the Overview. */
export const FundraisingAndCapital: Story = {
  args: {
    current: "fundraising",
    warnings: everyWarning,
    children: <FundraisingCapitalReport fundraising={fundraising} capital={capital} warnings={everyWarning} />,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Fundraising and capital", current: "page" })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "Capital purchases" })).toBeVisible();
  },
};
