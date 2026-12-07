import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { capital, fundraising, indirectCosts, products } from "./fixtures";
import { OperationsReport } from "./operations-report";

const meta = {
  component: OperationsReport,
  args: { products, indirect: indirectCosts, fundraising, capital },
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
