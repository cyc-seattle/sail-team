import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { withRouter } from "../../../../.storybook/with-router";
import {
  activity,
  costedOfferings,
  form990Areas,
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
    activity,
    form990: { year, areas: form990Areas },
  },
} satisfies Meta<typeof OverviewReport>;
export default meta;
type Story = StoryObj<typeof meta>;

const money = (text: string | null) => Number((text ?? "").replace(/[^\d-−]/g, "").replace("−", "-"));

/** Revenue and expenses, as Form 990 groups them, come first, linking to the reports that hold each line. */
export const RevenueAndExpensesFirst: Story = {
  play: async ({ canvas }) => {
    const headings = canvas.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    await expect(headings.indexOf("Revenue and expenses")).toBe(headings.indexOf("Statement of activity") - 1);
    const section = canvas.getByRole("region", { name: "Revenue and expenses" });
    await expect(within(section).getByRole("link", { name: "Management and general" })).toBeVisible();
  },
};

/**
 * The Statement of activity follows: operating revenue, variable costs and general and administrative to the net
 * operating income, which is the Programs table's, then outside support to the change in net assets, and capital
 * purchases to the net change in cash.
 */
export const StatementOfActivity: Story = {
  play: async ({ canvas }) => {
    const statement = canvas.getByRole("table", { name: "Statement of activity" });
    const headings = canvas.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    await expect(headings.indexOf("Statement of activity")).toBeLessThan(headings.indexOf("Programs"));
    const amount = (table: HTMLElement, name: string, cell: number) =>
      money(
        within(table)
          .getByRole("row", { name: new RegExp(`^${name}`) })
          .querySelectorAll("td")[cell]!.textContent,
      );
    for (const name of ["Total operating revenue", "Total variable costs", "Total general and administrative"]) {
      await expect(within(statement).getByRole("row", { name: new RegExp(`^${name}`) })).toBeVisible();
    }
    // "Gross margin" means revenue less direct costs, on Programs, so the statement has none.
    await expect(within(statement).queryByRole("row", { name: /^Gross margin/ })).toBeNull();
    await expect(within(statement).getByRole("row", { name: /^7220 Hourly wages/ })).toBeVisible();
    const programs = canvas.getByRole("table", { name: "Programs" });
    await expect(amount(statement, "Net operating income", 1)).toBe(amount(programs, "Net operating income", 8));
    await expect(statement.querySelector("tfoot")).toHaveTextContent("Net change in cash");
    // Capital's warnings show on their rows in Capital purchases, marked on the statement's row, not in the list.
    await expect(canvas.queryByRole("table", { name: "Warnings" })).toBeNull();
    await expect(
      within(statement)
        .getByRole("row", { name: /^Capital purchases/ })
        .querySelector("button"),
    ).not.toBeNull();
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
    await expect(foot).toEqual(["All programs", "Other revenue", "Not charged to a program", "Net operating income"]);
    // Every share in a column of its own, and no tint among subtotal rows.
    await expect(within(table).getByRole("columnheader", { name: "Revenue, share of all programs" })).toBeVisible();
    await expect([...table.querySelectorAll<HTMLElement>("td")].some((c) => c.style.background)).toBe(false);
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
    const nets = [...table.querySelectorAll("tbody tr")].map((r) => money(r.querySelectorAll("td")[8]!.textContent));
    await expect(nets).toEqual([...nets].sort((a, b) => b - a));
    // Only programs: an area's own costs aren't a program, and the total is the only other row.
    await expect(within(table).queryByRole("row", { name: /^Outside its programs/ })).toBeNull();
    const foot = [...table.querySelectorAll("tfoot tr")].map((r) => r.querySelector("td")?.textContent);
    await expect(foot).toEqual(["All programs"]);
    // Ranked, with no subtotal rows among them, gross margin and net are tinted by size.
    await expect([...table.querySelectorAll<HTMLElement>("tbody td")].some((c) => c.style.background)).toBe(true);
    await userEvent.click(within(table).getByRole("button", { name: "Net" }));
    const after = [...table.querySelectorAll("tbody tr")].map((r) => money(r.querySelectorAll("td")[8]!.textContent));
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
