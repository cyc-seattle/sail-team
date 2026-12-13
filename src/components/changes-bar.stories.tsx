import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { ChangesBar } from "./changes-bar";

const meta = {
  component: ChangesBar,
  args: { count: 2, errors: 0, status: { kind: "idle" }, onSave: fn(), onDiscard: fn() },
} satisfies Meta<typeof ChangesBar>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Changes waiting for Save. */
export const Changes: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("2 unsaved changes");
    canvas.getByRole("button", { name: "Save" }).click();
    await expect(args.onSave).toHaveBeenCalled();
  },
};

/** A wrong value keeps Save waiting until it's fixed. */
export const WrongValue: Story = {
  args: { count: 1, errors: 1 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Save" })).toBeDisabled();
  },
};

export const Saving: Story = { args: { status: { kind: "saving" } } };

/** A plan's changes saved, while platform calculates the numbers again. */
export const Recalculating: Story = { args: { count: 0, status: { kind: "recalculating" } } };

export const Stuck: Story = { args: { count: 0, status: { kind: "stuck" } } };

/** A refused change stays, with why. */
export const Refused: Story = {
  args: { count: 1, status: { kind: "failed", reason: "You don't have permission to access this." } },
};

/** With nothing to save and nothing being calculated, there's no bar. */
export const Nothing: Story = {
  args: { count: 0 },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("region", { name: "Changes" })).toBeNull();
  },
};
