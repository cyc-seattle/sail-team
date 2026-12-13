import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { withRouter } from "../../../../.storybook/with-router";
import { CheckpointsSection } from "./checkpoints-section";

const meta = {
  component: CheckpointsSection,
  decorators: [withRouter("/plans/financial/two-coaches", ["/plans/financial/$setId"])],
  args: {
    checkpoints: [
      {
        id: "april",
        note: "Before **Summer** staffing changes",
        saved_at: "2027-04-01T21:45:00Z",
        saved_by: "Morgan Keel",
        revenue_cents: 29_629_400,
        expense_cents: 29_037_800,
        cash_cents: -7_208_400,
      },
      {
        id: "march",
        note: "Before adding a fourth summer instructor",
        saved_at: "2027-03-18T17:20:00Z",
        saved_by: null,
        revenue_cents: 29_629_400,
        expense_cents: 28_412_000,
        cash_cents: 1_217_400,
      },
    ],
  },
} satisfies Meta<typeof CheckpointsSection>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Each checkpoint, newest first, opens to its reports from the day it was saved. */
export const Checkpoints: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "April 1, 2027" })).toHaveAttribute("href", "/plans/financial/april");
    await expect(canvas.getByText("Morgan Keel")).toBeVisible();
  },
};

/** A draft with no checkpoints shows nothing. */
export const None: Story = {
  args: { checkpoints: [] },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("heading", { name: "Checkpoints" })).toBeNull();
  },
};
