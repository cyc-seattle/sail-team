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
  doublehandedLines,
  fundraising,
  operationsNotes,
  overviewRows,
  nonProgram,
  mtdcCosts,
  indirectTotals,
  reportInputs,
  reports,
  form990Areas,
  storageCosts,
  summerOfferings,
  summerPrograms,
  summerNotes,
  summerFixedCosts,
  summerStaffTime,
  summerLines,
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
        lines={summerLines}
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

/** A program area's inputs open from the top of its report. */
export const SummerInputsOpen: Story = {
  args: { ...Summer.args },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText("Inputs", { selector: "h2" }));
    const programs = within(canvas.getByRole("table", { name: "Programs" }));
    await expect(programs.getByRole("row", { name: /Guppies/ })).toHaveTextContent("add a Junior Instructor");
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
        lines={doublehandedLines}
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
    children: <OperationsReport year={nonProgram} mtdc={{ costs: mtdcCosts, totals: indirectTotals }} />,
  },
};

export const Inputs: Story = {
  args: {
    current: "rates",
    warnings: everyWarning,
    children: <RatesReport inputs={reportInputs} storage={storageCosts} warnings={everyWarning} />,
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
    // Summer's own; the one about the organization's Sailqubes is every area's, so the Overview lists it.
    await expect(canvas.getByRole("link", { name: "1 error, 8 warnings" })).toHaveAttribute(
      "href",
      "/plans/financial/budget/summer#warnings",
    );
    const listed = canvas.getByRole("table", { name: "Warnings" });
    await expect(listed).toHaveTextContent("More boats than there are");
    // Each date opens that day on the Calendar.
    await expect(within(listed).getAllByRole("link", { name: "Mon, Jul 12" })[0]).toHaveAttribute(
      "href",
      "/plans/financial/budget/calendar?day=2027-07-12",
    );
    // The one about capital is marked on Cash's Capital purchases row, not listed.
    await expect(listed).not.toHaveTextContent("Capital");
    await expect(
      within(canvas.getByRole("table", { name: "Statement of activity" })).getByRole("button", { name: "1 warning" }),
    ).toBeVisible();
  },
};

/** A day with warnings marks its block's on the block, and the organization's beside its date. */
export const SummerDayWithWarnings: Story = {
  args: { ...Summer.args },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Week of Jul 12/ }));
    const heading = canvas.getByRole("heading", { name: /July 12/ });
    // The organization's Sailqubes, and the day's charter with no rate, which is on no one block.
    await expect(within(heading.parentElement!).getByRole("button", { name: "2 warnings" })).toBeVisible();
    await expect(
      within(canvas.getByRole("group", { name: "Summer Camp" })).getByRole("button", { name: "1 error" }),
    ).toBeVisible();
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
    const offerings = canvas.getByRole("table", { name: "Offerings" });
    const row = within(offerings)
      .getAllByRole("row")
      .find((r) => within(r).queryByRole("link", { name: "J-Pod Spring" }))!;
    const [revenue] = within(row).getAllByRole("button", { name: /^\$.*how it's calculated/ });
    await userEvent.click(revenue!);
    await expect(await screen.findByRole("dialog", { name: /^How J-Pod · Spring revenue/ })).toHaveTextContent(
      /^\$[\d,.]+ = 12 enrollments at \$[\d,.]+ an enrollment/,
    );
  },
};

/** Shown for one offering, an account made of one line opens to how it's calculated, from its values. */
export const StatementLineExplained: Story = {
  args: { ...Doublehanded.args },
  play: async ({ canvas }) => {
    const offerings = canvas.getByRole("table", { name: "Offerings" });
    await userEvent.click(within(offerings).getByRole("link", { name: "J-Pod Spring" }));
    const statement = canvas.getByRole("table", { name: "Revenue and expenses" });
    const wages = within(statement).getByRole("row", { name: /7220 Hourly wages/ });
    await userEvent.click(within(wages).getByRole("button"));
    await expect(await screen.findByRole("dialog", { name: "How Hourly wages is calculated" })).toHaveTextContent(
      /hours at \$25\.00 an hour$/,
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
