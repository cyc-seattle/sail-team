import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor } from "storybook/test";
import { withRouter } from "../../../.storybook/with-router";
import { clubspotData } from "@/components/catalog/fixtures";
import { CampsList } from "./camps-list";

const meta = {
  component: CampsList,
  decorators: [withRouter("/clubspot", ["/clubspot/camps/$campId"])],
  globals: { viewport: { value: "laptop" } },
  args: { data: clubspotData },
} satisfies Meta<typeof CampsList>;
export default meta;
type Story = StoryObj<typeof meta>;

const statuses = (canvas: { getAllByRole: (role: string) => HTMLElement[] }) =>
  canvas
    .getAllByRole("row")
    .slice(1)
    .map((tr) => [tr.querySelector("a")?.textContent, tr.querySelectorAll("td")[4]?.textContent]);

/** Each camp, newest first, with whether it takes registrations. Archived camps are left out. */
export const ByStatus: Story = {
  play: async ({ canvas }) => {
    await expect(statuses(canvas)).toEqual([
      ["2027 Summer Sailing Camps", "Open"],
      ["2027 Adult Learn to Sail", "Scheduled"],
      ["2027 Race Teams", "Open"],
      ["2026 Summer Sailing Camps", "Closed"],
    ]);
  },
};

/** Show archived adds the camps Clubspot has archived. */
export const ShowArchived: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("switch", { name: "Show archived" }));
    await expect(statuses(canvas)).toContainEqual(["2025 Summer Sailing Camps", "Archived"]);
  },
};

/** A camp's menu opens its entries and its registration form in Clubspot. */
export const Links: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More for 2027 Summer Sailing Camps" }));
    await expect(await screen.findByRole("menuitem", { name: "View entries" })).toHaveAttribute(
      "href",
      "https://theclubspot.com/dashboard/camp/camp-summer-2027/entry-list/entries",
    );
    await expect(screen.getByRole("menuitem", { name: "Open registration form" })).toHaveAttribute(
      "href",
      "https://theclubspot.com/register/camp/camp-summer-2027/class",
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  },
};

export const Empty: Story = { args: { data: { ...clubspotData, camps: [] } } };
