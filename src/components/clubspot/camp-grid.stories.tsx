import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { withRouter } from "../../../.storybook/with-router";
import { clubspotData } from "@/components/catalog/fixtures";
import { CampGrid } from "./camp-grid";

const meta = {
  component: CampGrid,
  decorators: [withRouter("/clubspot/camps/x", ["/clubspot"])],
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "laptop" } },
  args: { camp: clubspotData.camps.find((c) => c.id === "camp-summer-2027")!, data: clubspotData },
} satisfies Meta<typeof CampGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

const cell = (canvas: { getByRole: (role: string, o: object) => HTMLElement }, row: string, column: number) =>
  canvas.getByRole("row", { name: new RegExp(`^${row}`) }).querySelectorAll("td")[column]!;

/** A class's fee and sign-ups in each session; blank where the session doesn't offer it. */
export const Summer: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas
        .getAllByRole("columnheader")
        .slice(1, 4)
        .map((th) => th.textContent),
    ).toEqual(["Week 1", "Week 2", "Week 3"]);
    await expect(cell(canvas, "Guppies", 0)).toHaveTextContent("$395");
    await expect(cell(canvas, "Guppies", 0)).toHaveTextContent("12 + 3 / 12");
    await expect(cell(canvas, "420 Camp", 2)).toHaveTextContent("");
    await expect(canvas.getByRole("link", { name: /View entries/ })).toHaveAttribute(
      "href",
      "https://theclubspot.com/dashboard/camp/camp-summer-2027/entry-list/entries",
    );
  },
};

export const NothingYet: Story = {
  args: { camp: clubspotData.camps.find((c) => c.id === "camp-adult-2027")! },
};
