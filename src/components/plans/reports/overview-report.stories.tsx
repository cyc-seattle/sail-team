import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { withRouter } from "../../../../.storybook/with-router";
import { areaOfferings, indirectTotals, mtdc, operationsNotes, overviewRows, warnings, year } from "./fixtures";
import { OverviewReport } from "./overview-report";

const meta = {
  component: OverviewReport,
  decorators: [
    withRouter("/plans/financial/budget", ["/plans/financial/$setId", "/plans/financial/$setId/$planId", "/plans"]),
  ],
  args: {
    setId: "budget",
    note: "Reviewed with the board. From the [2027 workbook](https://example.com/workbook).",
    notes: operationsNotes,
    rows: overviewRows,
    offerings: areaOfferings,
    warnings,
    year,
    indirect: indirectTotals,
    mtdc,
  },
} satisfies Meta<typeof OverviewReport>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Opens with the largest revenue first. Other revenue has its own section, out of the program areas' table. */
export const ByRevenue: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Revenue and expenses" });
    const rows = table.querySelectorAll("tbody tr");
    await expect(rows[0]).toHaveTextContent("Summer");
    await expect(table).not.toHaveTextContent("Other revenue");
    await expect(within(table).getByRole("columnheader", { name: "Gross margin" })).toBeVisible();
    await expect(table.querySelector("tfoot")).toHaveTextContent("All program areas");
    await expect(canvas.getByRole("table", { name: "Other revenue" })).toHaveTextContent("Indirect costs");
  },
};

/** When what's sold outside the programs pays no indirect costs, it has no Indirect costs column. */
export const OtherRevenueWithoutIndirectCosts: Story = {
  args: {
    rows: overviewRows.map((r) => (r.report === "non-program" ? { ...r, indirect_cents: 0 } : r)),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("table", { name: "Other revenue" })).not.toHaveTextContent("Indirect costs");
  },
};

/** Pressing Net sorts by it, largest first; pressing it again turns it around. */
export const ByNet: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Revenue and expenses" });
    const head = within(table).getByRole("columnheader", { name: "Net" });
    await userEvent.click(within(table).getByRole("button", { name: "Net" }));
    await expect(head).toHaveAttribute("aria-sort", "descending");
    await userEvent.click(within(table).getByRole("button", { name: "Net" }));
    await expect(head).toHaveAttribute("aria-sort", "ascending");
    await expect(table.querySelector("tbody tr")).toHaveTextContent("High Performance");
  },
};

/**
 * The year: revenue by source and expenses by function, each with its program line first, then the change in net
 * assets less capital purchases, as the net change in cash.
 */
export const Year: Story = {
  play: async ({ canvas }) => {
    const revenue = canvas.getByRole("table", { name: "Revenue by source" });
    await expect(revenue.querySelector("tbody tr")).toHaveTextContent("Program service revenue");
    await expect(within(revenue).getByRole("link", { name: "Contributions and grants" })).toBeVisible();
    await expect(revenue.querySelector("tfoot")).toHaveTextContent("Total revenue");
    const expenses = canvas.getByRole("table", { name: "Expenses by function" });
    await expect(expenses.querySelector("tbody tr")).toHaveTextContent("Program services");
    await expect(expenses).toHaveTextContent("Management and general");
    await expect(expenses.querySelector("tfoot")).toHaveTextContent("100%");
    const cash = canvas.getByRole("table", { name: "Cash" });
    await expect(cash).toHaveTextContent("Change in net assets");
    await expect(within(cash).getByRole("link", { name: "Capital purchases" })).toBeVisible();
    await expect(cash.querySelector("tfoot")).toHaveTextContent("Net change in cash");
    await expect(canvas.getByText("No gifts with donor restrictions are planned.")).toBeVisible();
  },
};

/** Each program area's budget, its programs under it, and what's charged to the program area itself. */
export const Budget: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Budget" });
    await expect(within(table).getByRole("link", { name: "Summer" })).toBeVisible();
    await expect(table).toHaveTextContent("Guppies");
    await expect(table.querySelector("tfoot")).toHaveTextContent("All program areas");
  },
};

/** Enrollment, then fees, as a program area's report orders them, each by program. */
export const ByProgram: Story = {
  play: async ({ canvas }) => {
    const enrollment = canvas.getByRole("table", { name: "Enrollment" });
    const fees = canvas.getByRole("table", { name: "Fees" });
    await expect(enrollment.compareDocumentPosition(fees) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const table of [enrollment, fees]) {
      await expect(table).toHaveTextContent("Guppies");
      await expect(table).not.toHaveTextContent("Week 1");
    }
    await expect(fees.querySelector("tfoot")).toHaveTextContent("All programs");
  },
};

/** The plan's note, then the notes every program follows, closed at first. */
export const Notes: Story = {
  play: async ({ canvas }) => {
    const notes = canvas.getByText("Notes", { selector: "h2" });
    await expect(canvas.getByRole("link", { name: "2027 workbook" })).not.toBeVisible();
    await userEvent.click(notes);
    await expect(canvas.getByRole("link", { name: "2027 workbook" })).toBeVisible();
    await expect(canvas.getByRole("list", { name: "Notes" })).toBeVisible();
  },
};

/** A plan with no notes has no Notes. */
export const NoNotes: Story = {
  args: { note: null, notes: null },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText("Notes", { selector: "h2" })).toBeNull();
  },
};

/**
 * The year's indirect costs, the programs' MTDC and the indirect cost rate, as platform stored them, then each
 * program's MTDC, its share, and the indirect costs it takes, adding up to them.
 */
export const IndirectCostsByMtdc: Story = {
  play: async ({ canvas }) => {
    const section = canvas.getByRole("region", { name: "Indirect costs by MTDC" });
    await expect(section).toHaveTextContent(/Indirect cost rate\d+\.\d%/);
    const table = within(section).getByRole("table", { name: "Indirect costs by MTDC" });
    await expect(table.querySelector("tfoot")).toHaveTextContent("All programs");
    await expect(table.querySelector("tfoot")).toHaveTextContent("100.0%");
    await expect(within(table).getByRole("row", { name: /^Opti Green/ })).toBeVisible();
  },
};

/** Results calculated before platform stored the year's indirect costs show no section for them. */
export const IndirectCostsNotStored: Story = {
  args: { indirect: null, mtdc: {} },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("region", { name: "Indirect costs by MTDC" })).toBeNull();
  },
};
