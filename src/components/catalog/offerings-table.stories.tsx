import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import { withRouter } from "../../../.storybook/with-router";
import { catalog, clubspotData, offeringRegistrations, planned, sessionsData } from "./fixtures";
import { OfferingsTable } from "./offerings-table";

const meta = {
  component: OfferingsTable,
  decorators: [withRouter("/catalog/offerings", ["/clubspot/camps/$campId"])],
  globals: { viewport: { value: "laptop" } },
  args: {
    offerings: catalog.offerings,
    products: catalog.products,
    sessions: sessionsData.sessions,
    camps: sessionsData.camps,
    clubspot: clubspotData,
    registrations: offeringRegistrations,
    planned,
    year: 2027,
    onYear: fn(),
    groupBy: "camp",
    onGroupBy: fn(),
  },
} satisfies Meta<typeof OfferingsTable>;
export default meta;
type Story = StoryObj<typeof meta>;

const headers = (canvas: { getAllByRole: (role: string) => HTMLElement[] }) =>
  canvas.getAllByRole("columnheader").map((th) => th.textContent);

/** 2027's offerings under their camp, newest camp first, after those in no camp. The Camp column is the group. */
export const ByCamp: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("rowheader").map((th) => th.textContent)).toEqual([
      "No camp yet",
      "2027 Summer Sailing Camps",
      "2027 Race Teams",
    ]);
    await expect(headers(canvas)).toEqual([
      "Program",
      "Session",
      "Term",
      "Start",
      "End",
      "Price",
      "Registrations",
      "Warnings",
    ]);
  },
};

/** Grouped by program, the Program column is the group, and Camp comes back. */
export const ByProgram: Story = {
  args: { groupBy: "program" },
  play: async ({ canvas }) => {
    await expect(headers(canvas)).toEqual([
      "Session",
      "Term",
      "Start",
      "End",
      "Camp",
      "Price",
      "Registrations",
      "Warnings",
    ]);
    await expect(canvas.getByRole("rowheader", { name: "Guppies" })).toBeVisible();
  },
};

/** Another year shows only that year's offerings. */
export const LastYear: Story = {
  args: { year: 2026 },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("rowheader").map((th) => th.textContent)).toEqual(["2026 Summer Sailing Camps"]);
  },
};

/** Guppies Week 2's warning compares its price with the plan's and Clubspot's. */
export const PriceDiffers: Story = {
  play: async ({ canvas }) => {
    await userEvent.hover(canvas.getByRole("button", { name: "Warnings for Guppies, Week 2" }));
    const table = await screen.findByRole("table", { name: "Differences" });
    await expect(table).toHaveTextContent("Price");
    await expect(table).toHaveTextContent("Plan$695");
    await expect(table).toHaveTextContent("Catalog$395");
    await userEvent.unhover(canvas.getByRole("button", { name: "Warnings for Guppies, Week 2" }));
    await waitFor(() => expect(screen.queryByRole("table", { name: "Differences" })).toBeNull());
  },
};

/** The winter clinic isn't in the plan, nor in Clubspot yet. */
export const NotPlanned: Story = {
  play: async ({ canvas }) => {
    await userEvent.hover(canvas.getByRole("button", { name: "Warnings for Opti Camp, Jan 9th - 10th" }));
    await expect(await screen.findByText("Not in the active plan")).toBeInTheDocument();
    await expect(screen.getByText("Not linked to Clubspot")).toBeInTheDocument();
    await userEvent.unhover(canvas.getByRole("button", { name: "Warnings for Opti Camp, Jan 9th - 10th" }));
    await waitFor(() => expect(screen.queryByText("Not in the active plan")).toBeNull());
  },
};

/** Show only warnings leaves out what matches. */
export const OnlyWarnings: Story = {
  play: async ({ canvas }) => {
    const before = canvas.getAllByRole("row").length;
    await userEvent.click(canvas.getByRole("switch", { name: "Show only warnings" }));
    await expect(canvas.getAllByRole("row").length).toBeLessThan(before);
    // Every row left has a warning: its rows, less the header and the group rows.
    await expect(canvas.getAllByRole("button", { name: /^Warnings for/ })).toHaveLength(
      canvas.getAllByRole("row").length - 1 - canvas.getAllByRole("rowheader").length,
    );
  },
};

/** Someone who reads neither plans nor Clubspot gets no warnings, and no switch for them. */
export const NoComparisons: Story = {
  args: { planned: null, clubspot: null },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: /^Warnings for/ })).toBeNull();
    await expect(canvas.queryByRole("switch", { name: "Show only warnings" })).toBeNull();
  },
};

export const Empty: Story = { args: { offerings: [] } };
