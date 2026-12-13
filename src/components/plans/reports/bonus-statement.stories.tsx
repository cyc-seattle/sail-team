import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { bonusStatementOf } from "@/model/bonus-base";
import { operating } from "@/model/reports";
import { doublehandedBonus, doublehandedLines, doublehandedOfferings } from "./fixtures";
import { BonusStatementTable } from "./bonus-statement";

const area = bonusStatementOf(
  operating(doublehandedLines),
  doublehandedOfferings,
  { kind: "area" },
  doublehandedBonus,
)!;

const meta = { component: BonusStatementTable, args: { statement: area } } satisfies Meta<typeof BonusStatementTable>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A program area's bonus base: what it leaves out and counts of each account, then each term's bonus. */
export const Area: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Revenue and expenses" });
    await expect(within(table).getByText("Shared costs: 15% shared cost rate × bonus MTDC")).toBeVisible();
    await expect(within(table).getAllByText(/^Bonus in /).length).toBeGreaterThan(0);
  },
};

const jpod = doublehandedOfferings.find((o) => o.key === "J-Pod-Spring")!;

/** One offering's: its program's base in the term, the term's bonus, and its share. */
export const Offering: Story = {
  args: {
    statement: bonusStatementOf(
      operating(doublehandedLines),
      [jpod],
      { kind: "offering", offering: jpod },
      doublehandedBonus,
    )!,
  },
};
