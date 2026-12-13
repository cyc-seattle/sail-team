import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { bonusStatementOf, netStatementOf } from "@/model/bonus-base";
import { operating } from "@/model/reports";
import { doublehandedBonus, doublehandedLines, doublehandedOfferings } from "./fixtures";
import { SplitStatementTable } from "./split-statement";

const area = bonusStatementOf(
  operating(doublehandedLines),
  doublehandedOfferings,
  { kind: "area" },
  doublehandedBonus,
)!;

const meta = {
  component: SplitStatementTable,
  args: { statement: area, heads: ["Excluded", "Included"] },
} satisfies Meta<typeof SplitStatementTable>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A program area's bonus base: what it leaves out and counts of each account, ending on the bonus base. */
export const Bonus: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Revenue and expenses" });
    await expect(within(table).getByText("Shared costs")).toBeVisible();
    await expect(within(table).getByText(/shared cost rate × bonus direct costs/)).toBeVisible();
    await expect(within(table).getAllByRole("row").at(-1)).toHaveTextContent(/^Bonus base/);
  },
};

/** The net in the same rows: each direct cost outside MTDC in the first column, everything else in the second. */
export const Net: Story = {
  args: {
    statement: netStatementOf(operating(doublehandedLines), null),
    heads: ["Excluded", "MTDC"],
  },
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Revenue and expenses" });
    await expect(within(table).getByText("Indirect costs")).toBeVisible();
    await expect(within(table).getAllByRole("row").at(-1)).toHaveTextContent(/^Net/);
  },
};

const jpod = doublehandedOfferings.find((o) => o.key === "J-Pod-Spring")!;

/** One offering's bonus base, which opens to its share of the bonus. */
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
