import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { doublehandedBonus, doublehandedLines, doublehandedOfferings } from "./fixtures";
import { BonusOfferingsTable } from "./bonus-offerings-table";

const meta = {
  component: BonusOfferingsTable,
  args: { offerings: doublehandedOfferings, lines: doublehandedLines, bonus: doublehandedBonus, year: 2027 },
} satisfies Meta<typeof BonusOfferingsTable>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Each term, its programs from revenue to bonus base, and each offering's revenue and share of the bonus. */
export const Doublehanded: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Offerings" });
    const jpod = within(table)
      .getAllByRole("row")
      .find((r) => r.textContent?.startsWith("J-Pod"));
    await expect(jpod?.querySelectorAll("td")).toHaveLength(7);
  },
};
