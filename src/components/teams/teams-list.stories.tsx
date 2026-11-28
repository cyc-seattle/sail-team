import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { withRouter } from "../../../.storybook/with-router";
import { teams } from "./fixtures";
import { TeamsList } from "./teams-list";

const meta = {
  component: TeamsList,
  decorators: [withRouter("/teams", ["/teams/$teamId"])],
  args: { teams },
} satisfies Meta<typeof TeamsList>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Each top-level team, with its pods under it, each linking to its page. */
export const WithPods: Story = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("link", { name: "Doublehanded Race Team" })).toHaveAttribute(
      "href",
      "/teams/doublehanded",
    );
    const pods = canvas.getByRole("list", { name: "Doublehanded Race Team pods" });
    await expect(pods).toHaveTextContent("J-PodK-Pod");
    await expect(canvas.queryByRole("list", { name: "Opti Race Team pods" })).toBeNull();
  },
};

export const OnAPhone: Story = { globals: { viewport: { value: "phone" } } };

export const Empty: Story = {
  args: { teams: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No teams yet.")).toBeVisible();
  },
};
