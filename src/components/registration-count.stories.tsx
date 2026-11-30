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

/** Full, with a waitlist: nothing to do, so the waitlist shows in the info color. */
export const FullWithAWaitlist: Story = {
  args: { registrations: { confirmed: 12, waitlist: 3 }, capacity: 12 },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("12 + 3 / 12");
  },
};

/** More confirmed than places: red, to act on. */
export const OverCapacity: Story = {
  args: { registrations: { confirmed: 14, waitlist: 0 }, capacity: 12 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("14 confirmed, of 12 places, over capacity")).toBeInTheDocument();
  },
};

/** A waitlist while places are left: the warning color, to act on. */
export const WaitlistWithPlacesLeft: Story = {
  args: { registrations: { confirmed: 6, waitlist: 2 }, capacity: 8 },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText("6 confirmed, 2 waitlisted, of 8 places, waitlist with places left"),
    ).toBeInTheDocument();
  },
};

/** With no capacity, a dash for it, over an empty bar. */
export const NoCapacity: Story = {
  args: { registrations: { confirmed: 5, waitlist: 0 }, capacity: null },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("5 / –");
  },
};
