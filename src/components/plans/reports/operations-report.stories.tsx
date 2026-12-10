import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { nonProgram } from "./fixtures";
import { OperationsReport } from "./operations-report";

const meta = {
  component: OperationsReport,
  args: { year: nonProgram },
} satisfies Meta<typeof OperationsReport>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Each Form 990 group the Overview's Revenue and expenses links here, by account. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const headings = canvas.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    await expect(headings).toEqual(["Other revenue", "Program services", "Management and general"]);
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
