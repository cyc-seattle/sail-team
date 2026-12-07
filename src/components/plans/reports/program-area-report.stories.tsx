import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import {
  closedDays,
  doublehandedOfferings,
  doublehandedSchedule,
  summerSchedule,
  doublehandedPrograms,
  doublehandedNotes,
  doublehandedTotal,
  summerTotal,
  doublehandedStatement,
  summerOfferings,
  summerPrograms,
  summerNotes,
  doublehandedTrips,
  summerFixedCosts,
  summerStaffTime,
  summerStatement,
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
    statement: doublehandedStatement,
    total: doublehandedTotal,
    programs: doublehandedPrograms,
    offerings: doublehandedOfferings,
    trips: doublehandedTrips,
    fixedCosts: [],
    staffTime: [],
    year: 2027,
  },
} satisfies Meta<typeof ProgramAreaReport>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Offerings run term by term, in the order the terms start, whatever order they were planned in. */
export const Doublehanded: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Fees" });
    const names = [...table.querySelectorAll("tbody button")].map((b) => b.textContent).filter(Boolean);
    await expect(names.slice(0, 4)).toEqual(["J-Pod Spring", "K-Pod Spring", "L-Pod Spring", "J-Pod Summer"]);
    await expect(canvas.getByRole("list", { name: "J-Pod notes" })).not.toBeVisible();
  },
};

/** Capacity and Allocated capacity say what they mean on hover. */
export const EnrollmentHelp: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Enrollment" });
    await expect([...table.querySelectorAll("thead th")].map((h) => h.textContent)).toEqual([
      "Offering",
      "Break even",
      "Capacity",
      "Allocated capacity",
      "Target",
      "Sailor-days",
      "Sailor-hours",
    ]);
    await userEvent.hover(within(table).getByRole("button", { name: "What Allocated capacity means" }));
    const help = await within(document.body).findByText(
      "The most participants the boats allocated to its activity blocks can seat",
    );
    // The popover fades in.
    await waitFor(() => expect(help).toBeVisible());
  },
};

/** The program area's assumptions open from the top of the page. */
export const AssumptionsOpen: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText("Assumptions", { selector: "h2" }));
    await expect(canvas.getByRole("list", { name: "J-Pod notes" })).toBeVisible();
    // Each program's indirect cost rate, or none for a program without one.
    await expect(canvas.getByRole("region", { name: "J-Pod" })).toHaveTextContent("Indirect cost rate20%");
    await expect(canvas.getByRole("region", { name: "K-Pod" })).toHaveTextContent("Indirect cost rate—");
  },
};

export const Summer: Story = {
  args: {
    area: "Summer",
    notes: summerNotes,
    warnings: warnings.filter((w) => w.area === "summer"),
    statement: summerStatement,
    total: summerTotal,
    programs: summerPrograms,
    offerings: summerOfferings,
    areaKey: "summer",
    schedule: summerSchedule,
    trips: [],
    fixedCosts: summerFixedCosts,
    staffTime: summerStaffTime,
    year: 2027,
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

/** A trip names its program and offering, and what each coach's travel takes. */
export const DoublehandedTrips: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText("Trips", { selector: "h2" }));
    await expect(canvas.getByRole("row", { name: /Nationals/ })).toHaveTextContent("NationalsK-PodSummer5$450—");
  },
};

/** Rows of a table, as the cells' text. */
const rowsOf = (table: HTMLElement) =>
  [...table.querySelectorAll("tbody tr")].map((r) => [...r.querySelectorAll("td")].map((c) => c.textContent));

/**
 * Budget runs term by term, then program by program, each with its subtotal, then what's charged to the area itself,
 * then the total.
 */
export const Budget: Story = {
  play: async ({ canvas }) => {
    const rows = rowsOf(canvas.getByRole("table", { name: "Budget" }));
    await expect(rows.slice(0, 5).map((r) => r[0])).toEqual([
      "Spring",
      "J-Pod",
      "J-Pod Spring",
      "K-Pod",
      "K-Pod Spring",
    ]);
    // Summer's coaches cost more than its sailors pay.
    await expect(rows.find((r) => r[0] === "Summer")?.[3]).toMatch(/^−/);
    await expect(rows.at(-2)).toEqual(["Charged to the program area", "$0", "$7,000", "−$7,000"]);
    // The same as the statement above it.
    await expect(rows.at(-1)).toEqual(["Total", "$93,000", "$85,000", "$8,000"]);
  },
};

/** Enrollment adds up all but Break even; Fees only groups. */
export const Subtotals: Story = {
  play: async ({ canvas }) => {
    const enrollment = rowsOf(canvas.getByRole("table", { name: "Enrollment" }));
    await expect(enrollment[0]).toEqual(["Spring", "", "48", "48", "34", "748", "2,244"]);
    await expect(enrollment.at(-1)).toEqual(["Total", "", "128", "128", "86", "1,892", "5,676"]);
    const fees = rowsOf(canvas.getByRole("table", { name: "Fees" }));
    await expect(fees[0]).toEqual(["Spring", ""]);
  },
};

/** Offerings in the term that covers the whole year come first, under the year. */
export const WholeYear: Story = {
  args: Summer.args!,
  play: async ({ canvas }) => {
    const rows = rowsOf(canvas.getByRole("table", { name: "Fees" }));
    const terms = rows.filter((r) => r[0] === "Summer" || r[0] === "2027").map((r) => r[0]);
    await expect(terms).toEqual(["2027", "Summer"]);
  },
};

/** A Plan Writer's view of a draft: settings, fixed costs, staff time and offerings change in place until Apply. */
export const Editing: Story = {
  decorators: [withPlanEditing()],
  args: {
    ...Summer.args,
    programs: summerPrograms.map((p) => ({ ...p, id: p.name, staff_level_id: "instructor" })),
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText("Assumptions", { selector: "h2" }));
    const sailors = canvas.getByRole("textbox", { name: "Guppies sailors per coach" });
    await userEvent.clear(sailors);
    await userEvent.type(sailors, "8{Enter}");
    const sailboats = canvas.getByRole("textbox", { name: "Guppies sailboats per powerboat" });
    await userEvent.clear(sailboats);
    await userEvent.type(sailboats, "4{Enter}");
    await expect(canvas.getByRole("region", { name: "Changes" })).toHaveTextContent("2 changes to apply.");
    // A Plan Writer reads the indirect cost rate, which only a Plan Admin sets.
    await expect(canvas.queryByRole("textbox", { name: "Guppies indirect cost rate" })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Discard" }));
    await expect(sailors).toHaveValue("10");
    await expect(sailboats).toHaveValue("3");
  },
};

/** A Plan Admin changes a program's indirect cost rate, the Operations Plan's, where it has one. */
export const EditingRates: Story = {
  decorators: [withPlanEditing({ indirectCostRate: true })],
  args: {
    ...Summer.args,
    programs: summerPrograms.map((p) => ({
      ...p,
      id: p.name,
      indirect_cost_rate_id: p.indirect_cost_rate == null ? null : `${p.name} rate`,
    })),
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText("Assumptions", { selector: "h2" }));
    const rate = canvas.getByRole("textbox", { name: "Guppies indirect cost rate" });
    await userEvent.clear(rate);
    await userEvent.type(rate, "20{Enter}");
    await expect(canvas.getByRole("region", { name: "Changes" })).toHaveTextContent("1 change to apply.");
    // Race Camp has no rate in the Operations Plan to change.
    await expect(canvas.queryByRole("textbox", { name: "Race Camp indirect cost rate" })).toBeNull();
  },
};
