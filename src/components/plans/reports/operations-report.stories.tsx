import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { indirectTotals, mtdcCosts, nonProgram } from "./fixtures";
import { OperationsReport } from "./operations-report";

const meta = {
  component: OperationsReport,
  args: { year: nonProgram, mtdc: { costs: mtdcCosts, totals: indirectTotals } },
} satisfies Meta<typeof OperationsReport>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Each Form 990 group the Overview's Revenue and expenses links here, by account. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const headings = canvas.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    await expect(headings).toEqual([
      "Other revenue",
      "Program services",
      "Management and general",
      "Indirect cost rate",
    ]);
  },
};

/** An account opens to its lines, such as each pool's line every offering takes a share of. */
export const AccountLines: Story = {
  play: async ({ canvas, userEvent }) => {
    const table = canvas.getByRole("table", { name: "Management and general" });
    await userEvent.click(within(table).getByRole("button", { name: "Occupancy" }));
    await expect(within(table).getByRole("row", { name: /Dinghy floats/ })).toBeVisible();
  },
};

/** With nothing of the Operations Plan's own in program services, that section doesn't show. */
export const NoProgramServices: Story = {
  args: { year: { ...nonProgram, program: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("heading", { name: "Program services" })).toBeNull();
  },
};

/** The programs' direct costs, less storage, which isn't in MTDC, are their MTDC, which the indirect costs divide by. */
export const IndirectCostRate: Story = {
  play: async ({ canvas }) => {
    const rows = [...canvas.getByRole("table", { name: "MTDC" }).querySelectorAll("tr")].map((r) => r.textContent);
    await expect(rows[1]).toBe("7351 Storage, not in MTDC−$2,500");
    await expect(canvas.getByText(/^Indirect cost rate =/)).toHaveTextContent(
      /indirect costs ÷ \$[\d,]+ MTDC = \d+\.\d%$/,
    );
  },
};
