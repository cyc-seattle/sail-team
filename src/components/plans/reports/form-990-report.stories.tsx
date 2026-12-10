import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { withRouter } from "../../../../.storybook/with-router";
import { form990Areas, year } from "./fixtures";
import { Form990 } from "./form-990-report";

const meta = {
  component: Form990,
  decorators: [withRouter("/plans/financial/budget", ["/plans/financial/$setId/$planId"])],
  args: { setId: "budget", year, areas: form990Areas },
} satisfies Meta<typeof Form990>;
export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Revenue by source beside expenses by function, each with its share of its total, their lines in the same order, the
 * order of the reports that hold them, each linked there.
 */
export const Default: Story = {
  play: async ({ canvas }) => {
    const revenue = canvas.getByRole("table", { name: "Revenue by source" });
    const expenses = canvas.getByRole("table", { name: "Expenses by function" });
    const names = (table: HTMLElement) =>
      within(table)
        .getAllByRole("row")
        .slice(1, -1)
        .map((r) => r.querySelector("td")!.textContent);
    await expect(names(revenue)).toEqual([
      "Program service revenue",
      ...form990Areas.map((a) => (a.key === "non-program" ? "Not in a program area" : a.name)),
      "Other revenue",
      "Contributions and grants",
    ]);
    await expect(names(expenses).slice(1, -2)).toEqual(names(revenue).slice(1, -2));
    await expect(revenue.querySelector("tfoot")).toHaveTextContent("100%");
    await expect(within(expenses).getByRole("link", { name: "Management and general" })).toHaveAttribute(
      "href",
      "/plans/financial/budget/non-program#management-and-general",
    );
    await expect(within(revenue).getByRole("link", { name: "Contributions and grants" })).toHaveAttribute(
      "href",
      "/plans/financial/budget/fundraising#fundraising",
    );
  },
};
