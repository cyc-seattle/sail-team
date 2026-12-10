import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { withRouter } from "../../../../.storybook/with-router";
import {
  costedOfferings,
  lineItemsOf,
  operationsNotes,
  operationsSplit,
  overviewPrograms,
  overviewRows,
  rowWarnings,
  warnings,
  year,
} from "./fixtures";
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
    programs: overviewPrograms,
    operations: operationsSplit,
    offerings: costedOfferings,
    warnings,
    year,
    items: lineItemsOf,
  },
} satisfies Meta<typeof OverviewReport>;
export default meta;
type Story = StoryObj<typeof meta>;

const money = (text: string | null) => Number((text ?? "").replace(/[^\d-−]/g, "").replace("−", "-"));

/**
 * Cash comes first: the programs, other revenue and what's not charged to a program are the operating net; gifts less
 * what it costs to raise them make the change in net assets, and capital purchases the net change in cash.
 */
export const Cash: Story = {
  play: async ({ canvas }) => {
    const cash = canvas.getByRole("table", { name: "Cash" });
    const headings = canvas.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    await expect(headings.indexOf("Cash")).toBeLessThan(headings.indexOf("Programs"));
    const rows = [...cash.querySelectorAll("tbody tr")].map((r) => r.querySelector("td")?.textContent);
    await expect(rows).toEqual([
      "Programs",
      "Other revenue",
      "Not charged to a program",
      "Operating net",
      "Contributions and grants",
      "Fundraising costs",
      "Change in net assets",
      "Capital purchases",
    ]);
    const amount = (name: string) =>
      money(
        within(cash)
          .getByRole("row", { name: new RegExp(`^${name}`) })
          .querySelectorAll("td")[1]!.textContent,
      );
    // The steps add up to platform's change in net assets.
    await expect(amount("Operating net") + amount("Contributions and grants") + amount("Fundraising costs")).toBe(
      amount("Change in net assets"),
    );
    await expect(cash.querySelector("tfoot")).toHaveTextContent("Net change in cash");
    // Capital's warnings show on their rows in Capital purchases, marked on Cash's row, not in the list.
    await expect(canvas.queryByRole("table", { name: "Warnings" })).toBeNull();
    await expect(
      within(cash)
        .getByRole("row", { name: /^Capital purchases/ })
        .querySelector("button"),
    ).not.toBeNull();
    await expect(canvas.getByText("No gifts with donor restrictions are planned.")).toBeVisible();
  },
};

/**
 * Revenue by source and expenses by function, as Form 990 groups them, then every account split into the programs'
 * own, their indirect costs, and what's not charged to a program, adding up to the same totals.
 */
export const RevenueAndExpenses: Story = {
  play: async ({ canvas }) => {
    const revenue = canvas.getByRole("table", { name: "Revenue by source" });
    await expect(revenue.querySelector("tbody tr")).toHaveTextContent("Program service revenue");
    await expect(within(revenue).getByRole("link", { name: "Contributions and grants" })).toBeVisible();
    const expenses = canvas.getByRole("table", { name: "Expenses by function" });
    await expect(expenses.querySelector("tfoot")).toHaveTextContent("100%");
    const items = canvas.getByRole("table", { name: "Line items" });
    const total = (table: HTMLElement, name: string) =>
      within(table)
        .getByRole("row", { name: new RegExp(`^${name}`) })
        .querySelectorAll("td");
    const cells = total(items, "Total expenses");
    await expect(cells[4]!.textContent).toBe(total(expenses, "Total expenses")[1]!.textContent);
    await expect(total(items, "Total revenue")[4]!.textContent).toBe(total(revenue, "Total revenue")[1]!.textContent);
    await expect(within(items).getByRole("row", { name: /^7351 Storage/ })).toBeVisible();
  },
};

/**
 * Each program under its area, from revenue to net, with a bar under each figure showing its size, and what
 * Doublehanded charges to the area itself. Then other revenue and what's not charged to a program, to the operating
 * net.
 */
export const Programs: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Programs" });
    await expect(within(table).getByRole("columnheader", { name: "Gross margin" })).toBeVisible();
    await expect(within(table).getByRole("link", { name: "Summer" })).toBeVisible();
    await expect(within(table).getByRole("row", { name: /^Guppies/ })).toBeVisible();
    // What Doublehanded spends outside its programs, under it.
    await expect(within(table).getByRole("row", { name: /^Outside its programs/ })).toBeVisible();
    const foot = [...table.querySelectorAll("tfoot tr")].map((r) => r.querySelector("td")?.textContent);
    await expect(foot).toEqual(["All programs", "Other revenue", "Not charged to a program", "Operating net"]);
  },
};

/**
 * Sorting by Net ranks every program, highest first, each with its area's name, with only their total under them;
 * pressing it again turns it around.
 */
export const ProgramsByNet: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Programs" });
    await userEvent.click(within(table).getByRole("button", { name: "Net" }));
    await expect(within(table).getByRole("columnheader", { name: "Net" })).toHaveAttribute("aria-sort", "descending");
    await expect(within(table).queryByRole("link", { name: "Summer" })).toBeNull();
    const nets = [...table.querySelectorAll("tbody tr")].map((r) => money(r.querySelectorAll("td")[5]!.textContent));
    await expect(nets).toEqual([...nets].sort((a, b) => b - a));
    // Only programs: an area's own costs aren't a program, and the total is the only other row.
    await expect(within(table).queryByRole("row", { name: /^Outside its programs/ })).toBeNull();
    const foot = [...table.querySelectorAll("tfoot tr")].map((r) => r.querySelector("td")?.textContent);
    await expect(foot).toEqual(["All programs"]);
    await userEvent.click(within(table).getByRole("button", { name: "Net" }));
    const after = [...table.querySelectorAll("tbody tr")].map((r) => money(r.querySelectorAll("td")[5]!.textContent));
    await expect(after).toEqual([...after].sort((a, b) => a - b));
  },
};

/**
 * Enrollment, in participants, then each program's fee beside what a participant costs and what's left, and the same an
 * hour.
 */
export const EnrollmentAndFees: Story = {
  play: async ({ canvas }) => {
    const enrollment = canvas.getByRole("table", { name: "Enrollment" });
    await expect(within(enrollment).getByRole("columnheader", { name: "Participants" })).toBeVisible();
    await expect(within(enrollment).getByRole("columnheader", { name: "Participant-days" })).toBeVisible();
    const fees = canvas.getByRole("table", { name: "Fees and costs" });
    await expect(enrollment.compareDocumentPosition(fees) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await expect(within(fees).getByRole("columnheader", { name: "Per participant" })).toHaveAttribute("colspan", "3");
    await expect(within(fees).getByRole("columnheader", { name: "Per hour" })).toHaveAttribute("colspan", "3");
    await expect(within(fees).getAllByRole("columnheader", { name: "Net" })).toHaveLength(2);
    await expect(fees).not.toHaveTextContent("Week 1");
    await expect(fees.querySelector("tfoot")).toHaveTextContent("All programs");
  },
};

/** A warning about a salaried position links to Salaried staff on Assumptions, where it's fixed. */
export const PositionWarning: Story = {
  args: { warnings: [...warnings, ...rowWarnings.filter((w) => w.subject === "pd")], positions: ["pd"] },
  play: async ({ canvas }) => {
    const list = canvas.getByRole("table", { name: "Warnings" });
    await expect(within(list).getAllByRole("link", { name: "Salaried staff" })[0]).toHaveAttribute(
      "href",
      "/plans/financial/budget/rates#salaried-staff",
    );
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
