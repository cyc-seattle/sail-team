import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { ApplyBar } from "./apply-bar";

const meta = {
  component: ApplyBar,
  args: { count: 2, errors: 0, status: { kind: "idle" }, onApply: fn(), onDiscard: fn() },
} satisfies Meta<typeof ApplyBar>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Changes waiting for Apply. */
export const Changes: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("region", { name: "Changes" })).toHaveTextContent("2 changes to apply.");
    canvas.getByRole("button", { name: "Apply" }).click();
    await expect(args.onApply).toHaveBeenCalled();
  },
};

/** A wrong value keeps Apply waiting until it's fixed. */
export const WrongValue: Story = {
  args: { count: 1, errors: 1 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Apply" })).toBeDisabled();
  },
};

export const Applying: Story = { args: { status: { kind: "applying" } } };

/** Applied, while platform calculates the numbers again. */
export const Recalculating: Story = { args: { count: 0, status: { kind: "recalculating" } } };

export const Stuck: Story = { args: { count: 0, status: { kind: "stuck" } } };

/** A refused change stays, with why. */
export const Refused: Story = {
  args: { count: 1, status: { kind: "failed", reason: "You don't have permission to access this." } },
};

/** With nothing to apply and nothing being calculated, there's no bar. */
export const Nothing: Story = {
  args: { count: 0 },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("region", { name: "Changes" })).toBeNull();
  },
};
