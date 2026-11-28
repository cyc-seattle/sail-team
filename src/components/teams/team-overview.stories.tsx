import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { withRouter } from "../../../.storybook/with-router";
import { crew, doublehanded, jPod, offerings, teams } from "./fixtures";
import { TeamOverview } from "./team-overview";
import { TeamPage } from "./team-page";

const meta = {
  component: TeamOverview,
  decorators: [withRouter("/teams/doublehanded", ["/teams", "/teams/$teamId", "/teams/$teamId/roster"])],
  args: { team: doublehanded, crew, offerings },
  render: (args) => (
    <TeamPage team={args.team} parent={args.team.parentId ? doublehanded : null} current="overview">
      <TeamOverview {...args} />
    </TeamPage>
  ),
} satisfies Meta<typeof TeamOverview>;
export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A team with pods: its Google Group to email, its pods, its coaches and Parent Coordinators, and its pods' offerings,
 * with its Roster a tab away.
 */
export const WithPods: Story = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Doublehanded Race Team" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "doublehanded@example.org" })).toHaveAttribute(
      "href",
      "mailto:doublehanded@example.org",
    );
    await expect(canvas.getByRole("link", { name: "J-Pod" })).toHaveAttribute("href", "/teams/j-pod");
    await expect(canvas.getByRole("table", { name: "Crew" })).toHaveTextContent("Head CoachRiley Kim");
    await expect(canvas.getByRole("table", { name: "Offerings" })).toHaveTextContent(
      "J-PodFallSep 8, 2026 to Dec 10, 2026SpringMar 1, 2027",
    );
    await expect(canvas.getByRole("link", { name: "Teams" })).toHaveAttribute("href", "/teams");
  },
};

/** A pod, which links back to its team. */
export const Pod: Story = {
  args: { team: jPod, crew: crew.slice(2), offerings: offerings.slice(0, 2) },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("link", { name: "Doublehanded Race Team" })).toHaveAttribute(
      "href",
      "/teams/doublehanded",
    );
    await expect(canvas.queryByRole("heading", { name: "Pods" })).toBeNull();
  },
};

export const OnAPhone: Story = { globals: { viewport: { value: "phone" } } };

/** A household on a team, who can't read an offering's own name, sees each program's by their dates. */
export const Unnamed: Story = {
  args: { offerings: offerings.map((o) => ({ ...o, name: null })) },
  play: async ({ canvas }) => {
    const table = await canvas.findByRole("table", { name: "Offerings" });
    await expect(table).toHaveTextContent("DatesJ-PodSep 8, 2026 to Dec 10, 2026Mar 1, 2027 to May 30, 2027K-Pod");
  },
};

/** A team with no Google Group, no one on Crew, and nothing coming up. */
export const Empty: Story = {
  args: { team: teams[2]!, crew: [], offerings: [] },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("No crew members yet.")).toBeVisible();
    await expect(canvas.getByText("No offerings coming up.")).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: "Google Group" })).toBeNull();
  },
};
