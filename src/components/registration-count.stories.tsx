import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { RegistrationCount } from "./registration-count";

const meta = {
  component: RegistrationCount,
  args: { registrations: { confirmed: 9, waitlist: 0 }, capacity: 16 },
} satisfies Meta<typeof RegistrationCount>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Places left: how many have signed up of how many places, over a bar. */
export const PlacesLeft: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("9 / 16");
  },
};

/** Full, with some waiting: the bar turns the warning color, and the waitlist shows beside it. */
export const FullWithAWaitlist: Story = {
  args: { registrations: { confirmed: 12, waitlist: 3 }, capacity: 12 },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("12 / 12 · 3 waitlist");
  },
};

/** With no capacity, only how many are confirmed, and no bar. */
export const NoCapacity: Story = {
  args: { registrations: { confirmed: 5, waitlist: 0 }, capacity: null },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("5 confirmed");
  },
};

export const NoneYet: Story = { args: { registrations: { confirmed: 0, waitlist: 0 } } };
