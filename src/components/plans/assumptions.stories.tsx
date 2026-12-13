import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { withPlanEditing } from "../../../.storybook/with-plan-editing";
import { OperationsAssumptionsView } from "./assumptions";
import { reportAssumptions } from "./reports/fixtures";

const meta = {
  component: OperationsAssumptionsView,
  args: { assumptions: reportAssumptions },
} satisfies Meta<typeof OperationsAssumptionsView>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Every input under the part a treasurer looks for it in: Staff, Revenue, Resources, Other costs and Calendar. */
export const Operations: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Staff",
      "Revenue",
      "Resources",
      "Other costs",
      "Calendar",
    ]);
    await expect(
      within(canvas.getByRole("region", { name: "Staff" }))
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent),
    ).toEqual([
      "Staff levels",
      "Salaried staff",
      "Salaried hours",
      "Bonuses",
      "Payroll taxes",
      "Staff time outside programs",
    ]);
    // A salary is set, so it shows as it is, with no hourly figure worked out from it.
    const salaried = canvas.getByRole("table", { name: "Salaried staff" });
    await expect(within(salaried).getByRole("row", { name: /Executive Director/ })).toHaveTextContent(
      /^Executive Director\$90,000—$/,
    );
    await expect(canvas.getByRole("row", { name: /Card fees/ })).toHaveTextContent("programs and charters");
    await expect(canvas.getByRole("row", { name: /Volunteer Coach/ })).toHaveTextContent("Volunteer");
    // Fuel and upkeep for the year; how many boats CSC has is platform's asset list, not the plan's.
    const boatRates = canvas.getByRole("table", { name: "Boat rates" });
    await expect(within(boatRates).getByRole("row", { name: /RIB/ })).toHaveTextContent(/^RIB\$15\.00\$8\.00$/);
    // Another provider's boats cost what it charges a day, and a class it has no rate for is free.
    const providers = canvas.getByRole("table", { name: "Boat providers" });
    await expect(within(providers).getByRole("row", { name: /Sound Charters.*RIB/ })).toHaveTextContent(
      /^Sound ChartersRIB\$300$/,
    );
    await expect(within(providers).getByRole("row", { name: /Participants/ })).toHaveTextContent(
      /^ParticipantsEvery classFree$/,
    );
    await expect(within(providers).getByRole("checkbox", { name: "CSC's own", checked: true })).toBeInTheDocument();
  },
};

/** A cell of an editable table, by its table's name, a pattern its row's text matches, and its column. */
const cell = (table: string, row: RegExp, column: number) =>
  within(within(screen.getByRole("grid", { name: table })).getByRole("row", { name: row })).getAllByRole("gridcell")[
    column
  ]!;

/** Changes a cell: click it, type, then Enter. */
async function change(at: HTMLElement, box: string, value: string) {
  await userEvent.click(at);
  const input = screen.getByRole("textbox", { name: box });
  await userEvent.clear(input);
  await userEvent.type(input, `${value}{Enter}`);
}

/** What a cell's editor opens with, then leaves it as it was. */
async function opensWith(at: HTMLElement, box: string) {
  await userEvent.click(at);
  const input = screen.getByRole("textbox", { name: box });
  const value = (input as HTMLInputElement).value;
  await userEvent.keyboard("{Escape}");
  return value;
}

/** A Plan Admin changes a rate's name, unit and amount in a draft, held until Save. */
export const EditingRates: Story = {
  decorators: [
    withPlanEditing({ settings: false, fixedCosts: false, staffTime: false, offerings: false, rates: true }),
  ],
  play: async ({ canvas }) => {
    await change(cell("Rates", /Lodging/, 1), "Unit of Lodging, a night", "room nights");
    await expect(cell("Rates", /Lodging/, 1)).toHaveTextContent("room nights");
    await expect(await opensWith(cell("Rates", /Mileage/, 2), "Amount of Mileage, a mile")).toBe("0.7");
    await expect(canvas.getByText(/1 unsaved change/)).toBeVisible();
  },
};

/** Every bonus, under the position it pays and the one term it's for, if any, with each of its programs' bonus rate and shared cost rate. */
export const Bonuses: Story = {
  play: async ({ canvas }) => {
    const rows = within(canvas.getByRole("table", { name: "Bonuses" })).getAllByRole("row");
    await expect(rows.map((r) => r.textContent)).toEqual([
      "ProgramBonus rateShared cost rateActions",
      "5030Program Director 3",
      "Guppies10%15%",
      "J-Pod10%15%",
      "Opti Camp5%20%",
      "5030Summer Director · Summer 1",
      "Opti Camp8%20%",
    ]);
  },
};

/** A Plan Writer changes each program's bonus rate and shared cost rate in place, held until Save. */
export const EditingBonuses: Story = {
  decorators: [
    withPlanEditing({ settings: false, fixedCosts: false, staffTime: false, offerings: false, bonuses: true }),
  ],
  play: async ({ canvas }) => {
    const shared = cell("Bonuses", /Guppies/, 2);
    await expect(await opensWith(shared, "Shared cost rate of Program Director Guppies")).toBe("15");
    await change(shared, "Shared cost rate of Program Director Guppies", "18");
    await expect(cell("Bonuses", /Guppies/, 2)).toHaveTextContent("18%");
    await expect(canvas.getByText(/1 unsaved change/)).toBeVisible();
  },
};

/** A Plan Writer changes a salaried position's salary and hourly rate in place, held until Save. */
export const EditingSalaries: Story = {
  decorators: [
    withPlanEditing({ settings: false, fixedCosts: false, staffTime: false, offerings: false, positions: true }),
  ],
  play: async ({ canvas }) => {
    const salary = cell("Salaried staff", /Program Director/, 1);
    await expect(await opensWith(salary, "Salary of Program Director")).toBe("65000");
    await change(salary, "Salary of Program Director", "20000");
    await change(cell("Salaried staff", /Executive Director/, 2), "Hourly rate of Executive Director", "28.50");
    await expect(canvas.getByText(/2 unsaved changes/)).toBeVisible();
  },
};

/** Fixed costs under what they're charged to, and the other inputs with no rate of their own. */
export const CostsAndDays: Story = {
  play: async ({ canvas }) => {
    const costs = canvas.getByRole("table", { name: "Fixed costs" });
    // The audit's account is left out of MTDC; insurance's counts.
    await expect(within(within(costs).getByRole("row", { name: /Audit/ })).getByRole("checkbox")).not.toBeChecked();
    await expect(within(within(costs).getByRole("row", { name: /Insurance/ })).getByRole("checkbox")).toBeChecked();
    await expect(costs).toHaveTextContent("Program admin");
    await expect(costs).not.toHaveTextContent("Spring gala gifts");
    await expect(canvas.getByRole("table", { name: "Other revenue" })).toHaveTextContent("Spring gala gifts");
    await expect(canvas.getByRole("row", { name: /Winter boat repairs/ })).toHaveTextContent("120");
    await expect(canvas.getByRole("row", { name: /Labor Day/ })).toHaveTextContent("Sep 6, 2027");
    const hours = canvas.getByRole("table", { name: "Salaried hours" });
    await expect(within(hours).getByRole("row", { name: /J-Pod/ })).toHaveTextContent("120.5");
    await expect(within(hours).getByRole("row", { name: /Executive Director/ })).toHaveTextContent(
      "Management and general1,248",
    );
  },
};

/** A Plan Admin changes the Operations Plan's numbers, staff levels and dates in a draft, held until Save. */
export const EditingAsPlanAdmin: Story = {
  decorators: [
    withPlanEditing({
      settings: false,
      offerings: false,
      rates: true,
      bonuses: true,
      levelRates: true,
      salariedHours: true,
      payrollTaxes: true,
      charges: true,
      boatRates: true,
      providerRates: true,
      closedDays: true,
      positions: true,
    }),
  ],
  play: async ({ canvas }) => {
    await expect(await opensWith(cell("Staff levels", /^Coach/, 1), "Per hour of Coach")).toBe("32");
    // A provider's cost a day changes; who the providers are doesn't.
    await expect(
      await opensWith(cell("Boat providers", /Sound Charters.*RIB/, 3), "Per day of Sound Charters RIB"),
    ).toBe("300");
    await userEvent.click(cell("Boat providers", /Participants/, 3));
    await expect(screen.queryByRole("textbox")).toBeNull();
    await expect(
      await opensWith(cell("Payroll taxes", /WA unemployment/, 1), "Share of wages of WA unemployment"),
    ).toBe("0.27");
    await expect(await opensWith(cell("Payroll taxes", /L&I/, 2), "An hour worked of L&I")).toBe("0.45235");
    await expect(await opensWith(cell("Charges on revenue", /Card fees/, 2), "Rate of Card fees")).toBe("3");
    await expect(await opensWith(cell("Boat rates", /Opti/, 1), "Fuel per hour of Opti")).toBe("");
    await expect(await opensWith(cell("Other revenue", /Spring gala gifts/, 2), "Amount of Spring gala gifts")).toBe(
      "20000",
    );
    await expect(cell("Closed days", /Labor Day/, 0)).toHaveTextContent("Sep 6, 2027");
    // Names stay as they are; only Rates' name and unit change, since they read in a cost.
    await userEvent.click(cell("Payroll taxes", /Social Security/, 0));
    await expect(screen.queryByRole("textbox")).toBeNull();

    await change(cell("Payroll taxes", /Medicare/, 1), "Share of wages of Medicare", "1.5");
    await change(cell("Boat rates", /RIB/, 1), "Fuel per hour of RIB", "16");
    await expect(cell("Boat rates", /RIB/, 1)).toHaveClass(/bg-changed/);
    await expect(canvas.getByText(/2 unsaved changes/)).toBeVisible();
  },
};

/** Picks an option from a cell's list. */
const pick = async (at: HTMLElement, option: string) => {
  await userEvent.click(at);
  await userEvent.click(await screen.findByRole("option", { name: option }));
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
};

const salariedHoursEditing = withPlanEditing({
  settings: false,
  fixedCosts: false,
  staffTime: false,
  offerings: false,
  salariedHours: true,
  addSalariedHours: true,
  removeSalariedHours: true,
});

/**
 * A Plan Writer adds salaried hours: a position, what it's charged to, and its hours. Save waits until all three are
 * chosen, and the new row counts as one change.
 */
export const AddingSalariedHours: Story = {
  decorators: [salariedHoursEditing],
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add salaried hours" }));
    const table = canvas.getByRole("grid", { name: "Salaried hours" });
    await expect(canvas.getByText(/1 unsaved change/)).toBeVisible();
    await expect(within(table).getByText("Choose a position")).toBeVisible();
    await expect(within(table).getByText("Choose what it's charged to")).toBeVisible();
    await pick(cell("Salaried hours", /Choose a position/, 0), "Executive Director");
    await pick(cell("Salaried hours", /Choose what/, 1), "Program admin");
    await change(cell("Salaried hours", /Enter a number/, 2), "Hours of New salaried hours", "200");
    await expect(within(table).queryByText(/^Choose|^Enter/)).toBeNull();
    await expect(canvas.getByText(/1 unsaved change/)).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Save" })).toBeEnabled();
    // Dropped before Save, it's as if it was never added.
    await userEvent.click(within(table).getByRole("button", { name: "Remove New salaried hours" }));
    await expect(canvas.queryByText(/1 unsaved change/)).toBeNull();
  },
};

/**
 * A Plan Writer changes what salaried hours are charged to, from the programs, program areas and pools, and removes a
 * row, held until Save, struck through until then.
 */
export const ChangingAndRemovingSalariedHours: Story = {
  decorators: [salariedHoursEditing],
  play: async ({ canvas }) => {
    const table = canvas.getByRole("grid", { name: "Salaried hours" });
    const chargedTo = cell("Salaried hours", /Program Director.*J-Pod/, 1);
    await userEvent.click(chargedTo);
    await expect((await screen.findAllByRole("group")).map((g) => g.firstElementChild?.textContent)).toEqual([
      "Programs",
      "Program areas",
      "Pools",
    ]);
    await userEvent.click(screen.getByRole("option", { name: "Doublehanded" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(cell("Salaried hours", /Program Director.*Doublehanded/, 1)).toHaveClass(/bg-changed/);
    await expect(canvas.getByText(/2 unsaved changes/)).toBeVisible();
    await userEvent.click(
      within(table).getByRole("button", { name: "Remove Executive Director hours on Management and general" }),
    );
    const removed = within(table).getByRole("row", { name: /Executive Director/ });
    await expect(within(removed).getByText("Executive Director")).toHaveClass("line-through");
    await expect(canvas.getByText(/3 unsaved changes/)).toBeVisible();
    await userEvent.click(
      within(table).getByRole("button", { name: "Keep Executive Director hours on Management and general" }),
    );
    await expect(canvas.getByText(/2 unsaved changes/)).toBeVisible();
  },
};

/** A Plan Admin chooses the kinds of product a charge applies to; none chosen applies it to everything. */
export const EditingWhatAChargeAppliesTo: Story = {
  decorators: [withPlanEditing({ settings: false, offerings: false, charges: true })],
  play: async ({ canvas }) => {
    const kinds = cell("Charges on revenue", /Card fees/, 3);
    await expect(kinds).toHaveTextContent("programs and charters");
    await userEvent.click(kinds);
    await userEvent.click(await screen.findByRole("option", { name: "Merchandise" }));
    // Closing the list holds the choices; Escape would leave them as they were.
    await userEvent.click(canvas.getByRole("heading", { name: "Revenue" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(cell("Charges on revenue", /Card fees/, 3)).toHaveTextContent("programs, charters, and merchandise");
    await expect(canvas.getByText(/1 unsaved change/)).toBeVisible();
  },
};
