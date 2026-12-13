import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import {
  closedDays,
  doublehandedOfferings,
  doublehandedSchedule,
  summerSchedule,
  doublehandedPrograms,
  doublehandedNotes,
  doublehandedLines,
  doublehandedBonus,
  summerLines,
  summerOfferings,
  summerPrograms,
  summerNotes,
  summerFixedCosts,
  summerStaffTime,
  warnings,
} from "./fixtures";
import { withPlanEditing } from "../../../../.storybook/with-plan-editing";
import { withRouter } from "../../../../.storybook/with-router";
import { ProgramAreaReport } from "./program-area-report";

const meta = {
  component: ProgramAreaReport,
  decorators: [withRouter("/plans/financial/budget/doublehanded", ["/plans/financial/$setId/$planId"])],
  args: {
    areaKey: "doublehanded",
    schedule: doublehandedSchedule,
    closedDays,
    area: "Doublehanded",
    notes: doublehandedNotes,
    warnings: warnings.filter((w) => w.area === "doublehanded"),
    lines: doublehandedLines,
    programs: doublehandedPrograms,
    offerings: doublehandedOfferings,
    fixedCosts: [],
    staffTime: [],
    year: 2027,
  },
} satisfies Meta<typeof ProgramAreaReport>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Rows of a table, as the cells' text. */
const rowsOf = (table: HTMLElement) =>
  [...table.querySelectorAll("tbody tr, tfoot tr")].map((r) => [...r.querySelectorAll("td")].map((c) => c.textContent));

/** Offerings run term by term, in the order the terms start, whatever order they were planned in. */
export const Doublehanded: Story = {
  play: async ({ canvas }) => {
    const names = rowsOf(canvas.getByRole("table", { name: "Offerings" })).map((r) => r[0]);
    await expect(names.filter((n) => n?.includes("-Pod ")).slice(0, 4)).toEqual([
      "J-Pod Spring",
      "K-Pod Spring",
      "L-Pod Spring",
      "J-Pod Summer",
    ]);
    await expect(canvas.getByRole("list", { name: "Doublehanded notes" })).not.toBeVisible();
  },
};

const headsOf = (table: HTMLElement) => [...table.querySelectorAll("thead th")].map((h) => h.textContent);
const money = ["Revenue", "Direct costs", "Gross margin", "Indirect costs", "Net"];
const share = (of: string) => `%${of}, share of the program area`;
/** In all, revenue and each cost have their share beside them. */
const overall = [
  "Revenue",
  share("Revenue"),
  "Direct costs",
  share("Direct costs"),
  "Gross margin",
  "Indirect costs",
  share("Indirect costs"),
  "Net",
];

/** Choosing how the money shows, from the dropdown beside the heading. */
const show = async (as: string) => {
  await userEvent.click(screen.getByRole("combobox", { name: "Show amounts" }));
  await userEvent.click(await screen.findByRole("option", { name: as }));
  // Closed, so nothing it leaves behind is read.
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
};

/**
 * In all, just the money and its shares; per participant, each offering's target, capacity and break even first, and no
 * fee, which is in Inputs. Break even says what it means on hover.
 */
export const Columns: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Offerings" });
    await expect(headsOf(table)).toEqual(["Offering", ...overall]);
    await show("Per participant");
    await expect(headsOf(table)).toEqual(["Offering", "Target", "Capacity", "Break even", ...money]);
    await userEvent.hover(within(table).getByRole("button", { name: "What Break even means" }));
    const help = await within(document.body).findByText("The fewest enrollments at which its net is zero or more");
    // The popover fades in.
    await waitFor(() => expect(help).toBeVisible());
  },
};

/** The program area's inputs open from the top of the page, with each program's note in Programs. */
export const InputsOpen: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText("Inputs", { selector: "h2" }));
    await expect(canvas.getByRole("list", { name: "Doublehanded notes" })).toBeVisible();
    const jpod = within(canvas.getByRole("table", { name: "Programs" })).getByRole("row", { name: /J-Pod/ });
    await expect(jpod).toHaveTextContent("Travel regattas take two coaches.");
  },
};

export const Summer: Story = {
  args: {
    area: "Summer",
    notes: summerNotes,
    warnings: warnings.filter((w) => w.area === "summer"),
    lines: summerLines,
    programs: summerPrograms,
    offerings: summerOfferings,
    areaKey: "summer",
    schedule: summerSchedule,
    fixedCosts: summerFixedCosts,
    staffTime: summerStaffTime,
    year: 2027,
  },
};

/**
 * Its warnings leave out those about the organization's boats, such as more Sailqubes out than there are: every area's
 * blocks share them, so they're on the plan's Calendar.
 */
export const NoFleetWarnings: Story = {
  args: Summer.args!,
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Warnings" });
    await expect(table).toHaveTextContent("Too few powerboats");
    await expect(table).not.toHaveTextContent("More boats than there are");
  },
};

/** Its calendar shows only this area's offerings. */
export const Calendar: Story = {
  args: Summer.args!,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("group", { name: "Year" })).toHaveTextContent("Guppies");
    await expect(canvas.getByRole("group", { name: "Year" })).not.toHaveTextContent("J-Pod");
  },
};

/**
 * Offerings run term by term, then program by program, each with its subtotal, then what's outside its programs, then
 * the total.
 */
export const Offerings: Story = {
  play: async ({ canvas }) => {
    const rows = rowsOf(canvas.getByRole("table", { name: "Offerings" }));
    await expect(rows.slice(0, 5).map((r) => r[0])).toEqual([
      "Spring",
      "J-Pod",
      "J-Pod Spring",
      "K-Pod",
      "K-Pod Spring",
    ]);
    // Summer's coaches cost more than its sailors pay.
    await expect(rows.find((r) => r[0] === "Summer")?.at(-1)).toMatch(/^−/);
    await expect(rows.at(-2)).toEqual([
      "Outside its programs",
      "$0",
      "0%",
      "$7,000",
      "10%",
      "−$7,000",
      "$0",
      "0%",
      "−$7,000",
    ]);
    // The same as the revenue and expenses under it.
    await expect(rows.at(-1)).toEqual(["Total", "$93,000", "", "$69,400", "", "$23,600", "$15,600", "", "$8,000"]);
    const statement = rowsOf(canvas.getByRole("table", { name: "Revenue and expenses" }));
    await expect(statement.find((r) => r[0] === "Total revenue")?.[2]).toBe("$93,000");
  },
};

/**
 * Sorting by Net ranks every offering, highest first, each with its program and term beside it, gross margin and net
 * tinted by size; pressing it again turns it around.
 */
export const OfferingsByNet: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Offerings" });
    await userEvent.click(within(table).getByRole("button", { name: "Net" }));
    await expect(within(table).getByRole("columnheader", { name: "Net" })).toHaveAttribute("aria-sort", "descending");
    const rows = rowsOf(table);
    await expect(rows.some((r) => r[0] === "Spring" || r[0] === "Outside its programs")).toBe(false);
    await expect(rows[0]?.[0]).toMatch(/-Pod · /);
    const nets = [...table.querySelectorAll("tbody tr")].map((r) =>
      Number((r.querySelectorAll("td")[8]!.textContent ?? "").replace(/[^\d−]/g, "").replace("−", "-")),
    );
    await expect(nets).toEqual([...nets].sort((a, b) => b - a));
    await expect([...table.querySelectorAll<HTMLElement>("tbody td")].some((c) => c.style.background)).toBe(true);
  },
};

/** Per participant divides each row's money by its own target; target and capacity add up, break even doesn't. */
export const PerParticipant: Story = {
  args: { per: "participant" },
  play: async ({ canvas }) => {
    const rows = rowsOf(canvas.getByRole("table", { name: "Offerings" }));
    await expect(rows[0]?.slice(0, 4)).toEqual(["Spring", "34", "48", ""]);
    // $93,000 over a target of 86.
    await expect(rows.at(-1)?.slice(0, 5)).toEqual(["Total", "86", "128", "", "$1,081"]);
    // What's outside its programs, over every offering's target, $7,000 over 86, with no target of its own.
    await expect(rows.find((r) => r[0] === "Outside its programs")?.slice(0, 6)).toEqual([
      "Outside its programs",
      "",
      "",
      "",
      "$0",
      "$81",
    ]);
  },
};

/** Per hour divides each row's money by its own activity hours, which add up, and shows nothing else first. */
export const PerHour: Story = {
  args: { per: "hour" },
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Offerings" });
    await expect(headsOf(table)).toEqual(["Offering", "Hours", ...money]);
    const rows = rowsOf(table);
    await expect(rows[0]?.slice(0, 2)).toEqual(["Spring", "165"]);
    // $93,000 over 440 hours.
    await expect(rows.at(-1)?.slice(0, 3)).toEqual(["Total", "440", "$211"]);
    // What's outside its programs, over every offering's hours, $7,000 over 440, with no hours of its own.
    await expect(rows.find((r) => r[0] === "Outside its programs")?.slice(0, 4)).toEqual([
      "Outside its programs",
      "",
      "$0",
      "$16",
    ]);
  },
};

/** A program's or an offering's name shows its revenue and expenses alone, and the dropdown shows the whole area again. */
export const ShowsItsStatement: Story = {
  play: async ({ canvas }) => {
    const offerings = canvas.getByRole("table", { name: "Offerings" });
    const statement = canvas.getByRole("table", { name: "Revenue and expenses" });
    const revenue = () => rowsOf(statement).find((r) => r[0] === "Total revenue")?.[2];
    const all = revenue();
    // J-Pod in Spring, the first of its terms.
    await userEvent.click(within(offerings).getAllByRole("link", { name: "J-Pod" })[0]!);
    await expect(canvas.getByRole("combobox", { name: "Show revenue and expenses for" })).toHaveTextContent("J-Pod");
    // Every term's J-Pod, added up.
    const keys = new Set(doublehandedOfferings.filter((o) => o.program === "J-Pod").map((o) => o.key));
    const jPod = doublehandedLines
      .filter((l) => l.revenue && keys.has(l.cost_center_id ?? ""))
      .reduce((t, l) => t + l.amount_cents, 0);
    await expect(revenue()).toBe(`$${Math.round(jPod / 100).toLocaleString("en-US")}`);
    await userEvent.click(within(offerings).getByRole("link", { name: "J-Pod Spring" }));
    await expect(canvas.getByRole("combobox", { name: "Show revenue and expenses for" })).toHaveTextContent(
      "J-Pod · Spring",
    );
    await userEvent.click(canvas.getByRole("combobox", { name: "Show revenue and expenses for" }));
    await userEvent.click(await screen.findByRole("option", { name: "Doublehanded" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(revenue()).toBe(all);
  },
};

/** One offering's bonus opens to its share of its program's part, then its term's bonus at its rate of the bonus base. */
export const BonusExplained: Story = {
  args: { show: "offering:J-Pod-Spring" },
  play: async ({ canvas }) => {
    const statement = canvas.getByRole("table", { name: "Revenue and expenses" });
    const bonus = within(statement).getByRole("row", { name: /7230 Bonuses/ });
    await userEvent.click(within(bonus).getByRole("button"));
    await expect(await screen.findByRole("dialog", { name: "How Bonuses is calculated" })).toHaveTextContent(
      /= 90% × \$[\d,.]+ bonus base in Spring$/,
    );
  },
};

/** Offerings in the term that covers the whole year come first, under the year. */
export const WholeYear: Story = {
  args: Summer.args!,
  play: async ({ canvas }) => {
    const rows = rowsOf(canvas.getByRole("table", { name: "Offerings" }));
    const terms = rows.filter((r) => r[0] === "Summer" || r[0] === "2027").map((r) => r[0]);
    await expect(terms).toEqual(["2027", "Summer"]);
  },
};

/** Changes a cell of an editable table: click it, type, then Enter. */
const change = async (cell: HTMLElement, box: string, value: string) => {
  await userEvent.click(cell);
  const input = screen.getByRole("textbox", { name: box });
  await userEvent.clear(input);
  await userEvent.type(input, `${value}{Enter}`);
};

/**
 * A Plan Writer's view of a draft: Inputs, once opened, has its programs' settings, staff time, fixed costs and
 * offerings change in place, tinted, until Save.
 */
export const Editing: Story = {
  decorators: [withPlanEditing()],
  args: {
    ...Summer.args,
    programs: summerPrograms.map((p) => ({ ...p, id: p.name, staff_level_id: "instructor" })),
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText("Inputs", { selector: "h2" }));
    const programs = canvas.getByRole("grid", { name: "Programs" });
    const guppies = within(programs).getByRole("row", { name: /Guppies/ });
    await change(within(guppies).getAllByRole("gridcell")[2]!, "Sailors per coach of Guppies", "8");
    const offerings = canvas.getByRole("grid", { name: "Summer offerings" });
    const week1 = within(offerings).getAllByRole("row", { name: /Week 1/ })[0]!;
    await change(within(week1).getByRole("gridcell", { name: "$395" }), "Fee of Guppies Week 1", "425");
    await expect(canvas.getByRole("region", { name: "Changes" })).toHaveTextContent("2 unsaved changes");
    await expect(within(week1).getByRole("gridcell", { name: "$425" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Discard" }));
    await expect(within(week1).getByRole("gridcell", { name: "$395" })).toBeVisible();
    await expect(within(guppies).getAllByRole("gridcell")[2]).toHaveTextContent("10");
  },
};

/** A wrong value is outlined with what's wrong, and keeps Save waiting. */
export const WrongValue: Story = {
  ...Editing,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText("Inputs", { selector: "h2" }));
    const offerings = canvas.getByRole("grid", { name: "Summer offerings" });
    const week1 = within(offerings).getAllByRole("row", { name: /Week 1/ })[0]!;
    await change(within(week1).getAllByRole("gridcell")[5]!, "Target of Guppies Week 1", "6.5");
    await expect(within(week1).getByText("Enter a whole number")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Save" })).toBeDisabled();
  },
};

/** A program's offering, every account opening on hover to how platform calculated it, and the MTDC share. */
export const ExplainedOnHover: Story = {
  args: { show: "offering:J-Pod-Spring" },
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Revenue and expenses" });
    await userEvent.hover(within(table).getAllByRole("button", { name: /how it's calculated/ })[0]!);
    const how = await within(document.body).findByRole("dialog", { name: /How .+ is calculated/ });
    // The popover fades in.
    await waitFor(() => expect(how).toBeVisible());
  },
};

/**
 * Where a program has a bonus, Offerings and Revenue and expenses switch to its bonus base, in the same rows and
 * columns: shared costs in place of indirect costs, and the bonus base in place of net.
 */
export const BonusBase: Story = {
  args: { bonus: doublehandedBonus, view: "bonus" },
  play: async ({ canvas }) => {
    const bonus = (head: string) =>
      head.includes("Indirect costs")
        ? head.replace("Indirect costs", "Shared costs")
        : head === "Net"
          ? "Bonus base"
          : head;
    await expect(headsOf(canvas.getByRole("table", { name: "Offerings" }))).toEqual([
      "Offering",
      ...overall.map(bonus),
    ]);
    const statement = canvas.getByRole("table", { name: "Revenue and expenses" });
    await expect(headsOf(statement)).toEqual(["Account", "Excluded", "Included"]);
    await expect(within(statement).getAllByRole("row").at(-1)).toHaveTextContent(/^Bonus base/);
  },
};

/** The net beside it: each direct cost outside MTDC in its own column, so switching moves amounts between them. */
export const NetSplit: Story = {
  args: { bonus: doublehandedBonus, view: "net" },
  play: async ({ canvas }) => {
    const statement = canvas.getByRole("table", { name: "Revenue and expenses" });
    await expect(headsOf(statement)).toEqual(["Account", "Excluded", "MTDC"]);
    await expect(within(statement).getAllByRole("row").at(-1)).toHaveTextContent(/^Net/);
  },
};

/** Switching one section switches both, from a dropdown at each section's right. */
export const SwitchToBonus: Story = {
  args: { bonus: doublehandedBonus },
  play: async ({ canvas }) => {
    const [offerings] = canvas.getAllByRole("combobox", { name: "Show the net or the bonus" });
    await userEvent.click(offerings!);
    await userEvent.click(await screen.findByRole("option", { name: "Bonus" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    for (const select of canvas.getAllByRole("combobox", { name: "Show the net or the bonus" })) {
      await expect(select).toHaveTextContent("Bonus");
    }
    await expect(headsOf(canvas.getByRole("table", { name: "Offerings" }))).toContain("Bonus base");
  },
};

/** One offering's bonus base, ending on its own base, which opens to its share of the bonus. */
export const BonusBaseOffering: Story = {
  args: { bonus: doublehandedBonus, view: "bonus", show: "offering:J-Pod-Spring" },
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Revenue and expenses" });
    const base = within(table).getAllByRole("row").at(-1)!;
    await expect(base).toHaveTextContent(/^Bonus base/);
    await userEvent.hover(within(base).getByRole("button"));
    const how = await within(document.body).findByRole("dialog", { name: /How the bonus is calculated/ });
    await waitFor(() => expect(how).toBeVisible());
  },
};

/** An account made of more than one kind of line opens to them, one each, merged across offerings. */
export const Sublines: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Revenue and expenses" });
    const wages = within(table).getByRole("button", { name: "7220 Hourly wages" });
    await expect(wages).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(wages);
    await expect(wages).toHaveAttribute("aria-expanded", "true");
    await expect(within(table).getByText("Program director's time")).toBeVisible();
  },
};
