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

/** A Plan Admin changes a rate's name, unit and amount in a draft, held until Save. */
export const EditingRates: Story = {
  decorators: [
    withPlanEditing({ settings: false, fixedCosts: false, staffTime: false, offerings: false, rates: true }),
  ],
  play: async ({ canvas }) => {
    const unit = canvas.getByRole("textbox", { name: "Lodging, a night unit" });
    await expect(unit).toHaveValue("nights");
    await userEvent.clear(unit);
    await userEvent.type(unit, "room nights{Enter}");
    await expect(unit).toHaveValue("room nights");
    await expect(canvas.getByRole("textbox", { name: "Mileage, a mile amount" })).toHaveValue("0.70");
    await expect(canvas.getByText(/1 unsaved change/)).toBeVisible();
  },
};

/** Every bonus, under the position it pays and the one term it's for, if any, with each of its programs' bonus rate and shared cost rate. */
export const Bonuses: Story = {
  play: async ({ canvas }) => {
    const rows = within(canvas.getByRole("table", { name: "Bonuses" })).getAllByRole("row");
    await expect(rows.map((r) => r.textContent)).toEqual([
      "PositionProgramBonus rateShared cost rate",
      "5030Program Director",
      "Guppies10%15%",
      "J-Pod10%15%",
      "Opti Camp5%20%",
      "5030Summer Director · Summer",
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
    const shared = canvas.getByRole("textbox", { name: "Guppies shared cost rate" });
    await expect(shared).toHaveValue("15");
    await userEvent.clear(shared);
    await userEvent.type(shared, "18{Enter}");
    await expect(canvas.getByText(/1 unsaved change/)).toBeVisible();
  },
};

/**
 * A Plan Writer changes a salaried position's salary and hourly rate in place, held until Save. */
export const EditingSalaries: Story = {
  decorators: [
    withPlanEditing({ settings: false, fixedCosts: false, staffTime: false, offerings: false, positions: true }),
  ],
  play: async ({ canvas }) => {
    const salary = canvas.getByRole("textbox", { name: "Program Director salary" });
    await expect(salary).toHaveValue("65,000");
    await userEvent.clear(salary);
    await userEvent.type(salary, "20000{Enter}");
    const hourly = canvas.getByRole("textbox", { name: "Executive Director hourly rate" });
    await expect(hourly).toHaveValue("");
    await userEvent.type(hourly, "28.50{Enter}");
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
    await expect(canvas.getByRole("textbox", { name: "Coach per hour" })).toHaveValue("32");
    // A provider's cost a day changes; who the providers are doesn't.
    await expect(canvas.getByRole("textbox", { name: "Sound Charters RIB per day" })).toHaveValue("300");
    await expect(canvas.queryByRole("textbox", { name: /Participants/ })).toBeNull();
    await expect(canvas.getByRole("textbox", { name: "WA unemployment share of wages" })).toHaveValue("0.27");
    await expect(canvas.getByRole("textbox", { name: "L&I an hour worked" })).toHaveValue("0.45235");
    await expect(canvas.getByRole("textbox", { name: "Card fees rate" })).toHaveValue("3");
    await expect(canvas.getByRole("textbox", { name: "Opti fuel per hour" })).toHaveValue("");
    await expect(canvas.getByRole("textbox", { name: "Spring gala gifts amount" })).toHaveValue("20,000");
    await expect(canvas.getByRole("button", { name: /^Labor Day date/ })).toHaveTextContent("Sep 6, 2027");
    // Names stay as they are; only Rates' name and unit change, since they read in a cost.
    await expect(canvas.queryByRole("textbox", { name: /Social Security name/ })).toBeNull();

    const tax = canvas.getByRole("textbox", { name: "Medicare share of wages" });
    await userEvent.clear(tax);
    await userEvent.type(tax, "1.5{Enter}");
    const fuel = canvas.getByRole("textbox", { name: "RIB fuel per hour" });
    await userEvent.clear(fuel);
    await userEvent.type(fuel, "16{Enter}");
    await expect(fuel).toHaveAttribute("title", "Was $15");
    await expect(canvas.getByText(/2 unsaved changes/)).toBeVisible();
  },
};

const pick = async (combobox: HTMLElement, option: string) => {
  await userEvent.click(combobox);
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
    const table = canvas.getByRole("table", { name: "Salaried hours" });
    await userEvent.click(canvas.getByRole("button", { name: "Add salaried hours" }));
    await expect(canvas.getByText(/1 unsaved change/)).toBeVisible();
    await expect(within(table).getByText("Choose a position")).toBeVisible();
    await expect(within(table).getByText("Choose what it's charged to")).toBeVisible();
    await pick(within(table).getByRole("combobox", { name: "New salaried hours: position" }), "Executive Director");
    await pick(within(table).getByRole("combobox", { name: "New salaried hours: charged to" }), "Program admin");
    await userEvent.type(within(table).getByRole("textbox", { name: "New salaried hours: hours" }), "200{Enter}");
    await expect(within(table).queryByText(/^Choose/)).toBeNull();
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
    const table = canvas.getByRole("table", { name: "Salaried hours" });
    const chargedTo = within(table).getByRole("combobox", {
      name: "Program Director hours on J-Pod: charged to",
    });
    await expect(chargedTo).toHaveTextContent("J-Pod");
    await userEvent.click(chargedTo);
    await expect((await screen.findAllByRole("group")).map((g) => g.firstElementChild?.textContent)).toEqual([
      "Programs",
      "Program areas",
      "Pools",
    ]);
    await userEvent.click(screen.getByRole("option", { name: "Doublehanded" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(chargedTo).toHaveAttribute("title", "Was J-Pod");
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
    const kinds = canvas.getByRole("combobox", { name: "Card fees applies to" });
    await expect(kinds).toHaveTextContent("programs and charters");
    await userEvent.click(kinds);
    await userEvent.click(await screen.findByRole("option", { name: "Merchandise" }));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(kinds).toHaveTextContent("programs, charters, and merchandise");
    await expect(kinds).toHaveAttribute("title", "Was programs and charters");
    await expect(canvas.getByText(/1 unsaved change/)).toBeVisible();
  },
};
