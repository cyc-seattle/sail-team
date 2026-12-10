import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { year } from "./fixtures";
import { Form990Report } from "./form-990-report";

const meta = { component: Form990Report, args: { year } } satisfies Meta<typeof Form990Report>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Revenue by source and expenses by function, each with its share of the total. */
export const Form990: Story = {
  play: async ({ canvas }) => {
    const revenue = canvas.getByRole("table", { name: "Revenue by source" });
    await expect(revenue.querySelector("tbody tr")).toHaveTextContent("Program service revenue");
    await expect(revenue.querySelector("tfoot")).toHaveTextContent("100%");
    await expect(canvas.getByRole("table", { name: "Expenses by function" })).toHaveTextContent(
      "Management and general",
    );
  },
};
