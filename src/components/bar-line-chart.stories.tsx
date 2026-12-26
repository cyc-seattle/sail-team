import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor } from "storybook/test";
import { BarLineChart } from "./bar-line-chart";

const meta = {
  component: BarLineChart,
  args: {
    label: "Visitors by week",
    bar: "Visitors",
    line: "Page views",
    points: [
      { name: "Jan 25", bar: 342, line: 1094 },
      { name: "Feb 1", bar: 518, line: 1730 },
      { name: "Feb 8", bar: 431, line: 1377 },
      { name: "Feb 15", bar: 389, line: 1204 },
    ],
    pointLabel: (name) => `Week of ${name}`,
  },
} satisfies Meta<typeof BarLineChart>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Hovering a week shows both of its numbers. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const plot = await waitFor(() => {
      const found = canvasElement.querySelector(".recharts-surface");
      if (!found) throw new Error("The chart hasn't drawn yet.");
      return found;
    });
    const { left, top, width } = plot.getBoundingClientRect();
    await userEvent.pointer({ target: plot, coords: { clientX: left + width * 0.42, clientY: top + 80 } });
    await waitFor(() =>
      expect(canvasElement.querySelector(".recharts-tooltip-wrapper")).toHaveTextContent(
        "Week of Feb 1Visitors518Page views1,730",
      ),
    );
  },
};

/** A site no one has visited yet. */
export const Nothing: Story = {
  args: { points: ["Jan 25", "Feb 1", "Feb 8"].map((name) => ({ name, bar: 0, line: 0 })) },
};
