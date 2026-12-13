import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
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

/** Revenue and expenses, as Form 990 groups them, come before the Statement of activity, linking to the reports that hold each line. */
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
    // In the order of a program area's report: its programs, then its revenue and expenses.
    await expect(headings.indexOf("Programs")).toBeLessThan(headings.indexOf("Revenue and expenses"));
    await expect(headings.indexOf("Revenue and expenses")).toBeLessThan(headings.indexOf("Statement of activity"));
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
    await expect(canvas.queryByRole("table", { name: "Warnings" })).not.toHaveTextContent("Capital");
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
 * An area's name opens its report at its revenue and expenses, and a program's opens them set to that program, with its
 * offerings per participant when Programs is.
 */
export const ProgramsLinkToTheirStatement: Story = {
  args: { per: "participant" },
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Programs" });
    await expect(within(table).getByRole("link", { name: "Summer" })).toHaveAttribute(
      "href",
      "/plans/financial/budget/summer?per=participant#revenue-and-expenses",
    );
    await expect(within(table).getByRole("link", { name: "Guppies" })).toHaveAttribute(
      "href",
      "/plans/financial/budget/summer?for=program%3AGuppies&per=participant#revenue-and-expenses",
    );
  },
};

/** With every cost charged where it belongs, nothing is left off the programs, so that row isn't shown. */
export const NothingOffPrograms: Story = {
  args: {
    operations: {
      ...operationsSplit,
      organization: { revenue_cents: 0, direct_cents: 0, indirect_cents: 0 },
    },
  },
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Programs" });
    const foot = [...table.querySelectorAll("tfoot tr")].map((r) => r.querySelector("td")?.textContent);
    await expect(foot).toEqual(["All programs", "Other revenue", "Net operating income"]);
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

/** In all, just the money; per participant, each program's target and capacity first. */
export const Columns: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Programs" });
    const heads = () => [...table.querySelectorAll("thead th")].map((h) => h.textContent);
    await expect(heads().slice(0, 2)).toEqual(["Program", "Revenue"]);
    await expect(canvas.queryByRole("table", { name: "Enrollment" })).toBeNull();
    await expect(canvas.queryByRole("table", { name: "Fees and costs" })).toBeNull();
    await expect(heads()).not.toContain("MTDC");
    await userEvent.click(canvas.getByRole("combobox", { name: "Show amounts" }));
    await userEvent.click(await screen.findByRole("option", { name: "Per participant" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(heads().slice(0, 4)).toEqual(["Program", "Target", "Capacity", "Revenue"]);
  },
};

const allPrograms = (table: HTMLElement) =>
  [...table.querySelector("tfoot tr")!.querySelectorAll("td")].map((c) => c.textContent);

/**
 * Per participant divides each row's money by its own participants, with no shares, and stops at all programs: what
 * isn't a program has no participants.
 */
export const PerParticipant: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Programs" });
    const [, revenue] = allPrograms(table);
    await userEvent.click(canvas.getByRole("combobox", { name: "Show amounts" }));
    await userEvent.click(await screen.findByRole("option", { name: "Per participant" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    const [, target, , each] = allPrograms(table);
    await expect(Math.abs(money(each!) - money(revenue!) / money(target!))).toBeLessThan(1);
    await expect(within(table).queryByRole("columnheader", { name: "Revenue, share of all programs" })).toBeNull();
    const foot = [...table.querySelectorAll("tfoot tr")].map((r) => r.querySelector("td")?.textContent);
    await expect(foot).toEqual(["All programs"]);
  },
};

/** Per hour divides each row's money by its own activity hours, shown first, and stops at all programs. */
export const PerHour: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Programs" });
    const [, revenue] = allPrograms(table);
    await userEvent.click(canvas.getByRole("combobox", { name: "Show amounts" }));
    await userEvent.click(await screen.findByRole("option", { name: "Per hour" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect([...table.querySelectorAll("thead th")].slice(0, 3).map((h) => h.textContent)).toEqual([
      "Program",
      "Hours",
      "Revenue",
    ]);
    const [, hours, each] = allPrograms(table);
    await expect(Math.abs(money(each!) - money(revenue!) / Number(hours!.replace(/,/g, "")))).toBeLessThan(1);
    const foot = [...table.querySelectorAll("tfoot tr")].map((r) => r.querySelector("td")?.textContent);
    await expect(foot).toEqual(["All programs"]);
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
