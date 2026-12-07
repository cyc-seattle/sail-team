import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent } from "storybook/test";
import { doublehandedStatement, fundraising, summerStatement } from "./fixtures";
import { StatementTable } from "./statement-table";

const meta = {
  component: StatementTable,
  args: {
    label: "Revenue and expenses",
    sections: [
      { title: "Revenue", accounts: doublehandedStatement.revenue },
      { title: "Direct costs", accounts: doublehandedStatement.direct, leaves: "Gross margin" },
      { title: "Indirect costs", accounts: doublehandedStatement.indirect, leaves: "Net" },
    ],
  },
} satisfies Meta<typeof StatementTable>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Revenue, less direct costs, is the gross; less indirect costs, the net. */
export const ProgramArea: Story = {};

/** An account opens to the lines it adds up, each with how it was calculated. */
export const LinesOfAnAccount: Story = {
  args: {
    sections: [
      { title: "Revenue", accounts: summerStatement.revenue },
      { title: "Direct costs", accounts: summerStatement.direct, leaves: "Gross margin" },
      { title: "Indirect costs", accounts: summerStatement.indirect, leaves: "Net" },
    ],
  },
  play: async ({ canvas }) => {
    const wages = canvas.getByRole("button", { name: "Coach wages" });
    await userEvent.click(wages);
    await expect(wages).toHaveAttribute("aria-expanded", "true");
    await expect(canvas.getAllByText("Coach wages")[1]!).toBeVisible();
    // Its amount opens to how it's calculated.
    await userEvent.click(canvas.getByRole("button", { name: /^\$69,800/ }));
    await expect(await screen.findByRole("dialog", { name: "How Coach wages is calculated" })).toHaveTextContent(
      "$69,800.00 = 2,792 Instructor hours × $25.00",
    );
  },
};

export const RevenueAndCosts: Story = {
  args: {
    label: "Fundraising",
    sections: [
      { title: "Revenue", accounts: fundraising.revenue },
      { title: "Costs", accounts: fundraising.costs, leaves: "Net" },
    ],
  },
};

/** An account whose one line only repeats it, give or take case, punctuation and a plural, doesn't open. */
export const LineNamedAfterItsAccount: Story = {
  args: {
    label: "Fundraising",
    sections: [
      {
        title: "Revenue",
        accounts: [
          {
            number: "5350",
            name: "Donations by Individual - unrestricted",
            cents: 3_000_000,
            lines: [
              {
                name: "Donations by individuals, unrestricted",
                explanation: "Donations by individuals, unrestricted",
                cents: 3_000_000,
              },
            ],
          },
          {
            number: "4530",
            name: "Event tickets and auction",
            cents: 1_800_000,
            lines: [{ name: "Spring gala", explanation: null, cents: 1_800_000 }],
          },
        ],
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Donations by Individual - unrestricted" })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Event tickets and auction" }));
    await expect(canvas.getByText("Spring gala")).toBeVisible();
  },
};
