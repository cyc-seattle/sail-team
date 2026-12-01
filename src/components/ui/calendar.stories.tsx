import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Calendar } from "./calendar";

const meta = { component: Calendar } satisfies Meta<typeof Calendar>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A month, with a day chosen. The Date Picker (`date-picker.tsx`) opens it under a button. */
export const OneDay: Story = {
  args: { mode: "single", captionLayout: "dropdown", selected: new Date(2026, 5, 20), defaultMonth: new Date(2026, 5) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "June 20, 2026, chosen" })).toBeVisible();
  },
};
