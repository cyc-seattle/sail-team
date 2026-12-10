import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { capital, fundraising, indirectCosts, indirectTotals, mtdc, overviewRows, products } from "./fixtures";
import { OperationsReport } from "./operations-report";

const meta = {
  component: OperationsReport,
  args: {
    products,
    indirect: indirectCosts,
    fundraising,
    capital,
    totals: indirectTotals,
    mtdc: Object.entries(mtdc).map(([key, programs]) => ({
      key,
      name: overviewRows.find((r) => r.report === key)?.name ?? key,
      programs,
    })),
  },
} satisfies Meta<typeof OperationsReport>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Other revenue, what's sold outside the programs, with no title of its own, then indirect costs, fundraising, and capital. */
export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("table", { name: "Other revenue" })).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: "Other revenue" })).toBeNull();
    for (const name of ["Indirect costs", "Fundraising", "Capital purchases"]) {
      await expect(canvas.getByRole("heading", { name })).toBeVisible();
    }
  },
};

/**
 * After the indirect costs, the year's indirect costs, the programs' MTDC and the indirect cost rate, as platform stored
 * them, then each program's MTDC and its share. What each program takes is on the Overview.
 */
export const IndirectCostsByMtdc: Story = {
  play: async ({ canvas }) => {
    const section = canvas.getByRole("region", { name: "Indirect costs by MTDC" });
    await expect(section).toHaveTextContent(/Indirect cost rate\d+\.\d%/);
    const table = within(section).getByRole("table", { name: "Indirect costs by MTDC" });
    await expect(within(table).queryByRole("columnheader", { name: "Indirect costs" })).toBeNull();
    await expect(table.querySelector("tfoot")).toHaveTextContent("100.0%");
    await expect(within(table).getByRole("row", { name: /^Opti Green/ })).toBeVisible();
    const headings = canvas.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    await expect(headings.indexOf("Indirect costs by MTDC")).toBe(headings.indexOf("Indirect costs") + 1);
  },
};

/** Results calculated before platform stored the year's indirect costs show no section for them. */
export const IndirectCostsNotStored: Story = {
  args: { totals: null, mtdc: [] },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("region", { name: "Indirect costs by MTDC" })).toBeNull();
  },
};
