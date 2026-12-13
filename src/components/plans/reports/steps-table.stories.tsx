import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import type { ReportOffering, Steps } from "@/model/reports";
import { summerOfferings } from "./fixtures";
import { StepsTable, type StepsRow } from "./steps-table";

const add = (steps: Steps[]): Steps => ({
  revenue_cents: steps.reduce((t, s) => t + s.revenue_cents, 0),
  direct_cents: steps.reduce((t, s) => t + s.direct_cents, 0),
  indirect_cents: steps.reduce((t, s) => t + s.indirect_cents, 0),
});

// Made-up money for each offering: its fees at target, and costs that grow with it.
const stepsOf = (o: ReportOffering): Steps => ({
  revenue_cents: o.fee_cents * o.estimated,
  direct_cents: o.fee_cents * 6 + 50_000,
  indirect_cents: o.fee_cents * 2,
});

const programs = [...new Set(summerOfferings.map((o) => o.program))].slice(0, 3);
const rows: StepsRow[] = programs.map((program) => {
  const own = summerOfferings.filter((o) => o.program === program);
  return {
    key: program,
    name: program,
    label: program,
    steps: add(own.map(stepsOf)),
    offerings: own,
    rows: own.map((o) => ({
      key: o.key,
      name: o.session,
      label: `${o.program} · ${o.session}`,
      context: o.program,
      steps: stepsOf(o),
      offerings: [o],
    })),
  };
});
const all = rows.flatMap((r) => r.offerings ?? []);
const total = add(rows.map((r) => r.steps!));

const meta = {
  component: StepsTable,
  args: {
    label: "Offerings",
    nameHead: "Offering",
    whole: "the program area",
    rows,
    footer: [{ key: "total", name: "Total", label: "Total", steps: total, offerings: all }],
    share: total,
    per: "overall",
  },
} satisfies Meta<typeof StepsTable>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Each program with its offerings under it, revenue and each cost with its share of the whole. */
export const ByName: Story = {};

/** Sorted by a figure, the offerings are one ranked list, each with its program beside it, tinted by size. */
export const Ranked: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table", { name: "Offerings" });
    await userEvent.click(within(table).getByRole("button", { name: "Gross margin" }));
    await expect(within(table).queryByRole("row", { name: new RegExp(`^${programs[0]} `) })).toBeNull();
    await expect([...table.querySelectorAll<HTMLElement>("tbody td")].some((c) => c.style.background)).toBe(true);
  },
};

/** Per participant, every row's money is its own in all over its own target. */
export const PerParticipant: Story = {
  args: { per: "participant" },
};

/** Per hour, every row's money is its own in all over its own hours. */
export const PerHour: Story = {
  args: { per: "hour" },
};
