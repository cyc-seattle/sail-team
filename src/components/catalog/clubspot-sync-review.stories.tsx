import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, waitFor } from "storybook/test";
import { clubspotSync } from "@/mocks/clubspot-sync";
import { ClubspotSyncReview } from "./clubspot-sync-review";

const meta = {
  component: ClubspotSyncReview,
  args: {
    input: clubspotSync,
    years: [2027, 2026],
    onYear: fn(),
    onApply: fn(async () => new Map<string, string>()),
  },
} satisfies Meta<typeof ClubspotSyncReview>;
export default meta;
type Story = StoryObj<typeof meta>;

/** What 2027 needs linked, by program area and offering, every link ticked. */
export const Ready: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Link 6" })).toBeEnabled();
    await expect(canvas.getByRole("region", { name: "Summer" })).toHaveTextContent(
      "Session: Week 1, Jun 21–25→ 2027 Summer Sailing Camps · Week 1",
    );
  },
};

/** Where two Clubspot sessions match, the one chosen is the one linked. */
export const ChooseASession: Story = {
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: /Clubspot session for Session: Session 1/ }));
    await userEvent.click(await screen.findByRole("option", { name: "2027 Adult Learn to Sail (Private) · April" }));
    await userEvent.click(canvas.getByRole("button", { name: "Link 6" }));
    await waitFor(() => expect(args.onApply).toHaveBeenCalled());
    await expect((args.onApply as ReturnType<typeof fn>).mock.calls[0]![0]).toContainEqual(
      expect.objectContaining({ session_id: "alts-1", clubspot_session_id: "cs-alts-p", camp_id: "alts-2027-private" }),
    );
  },
};

/** A link that couldn't be written says why. */
export const Failed: Story = {
  args: { onApply: fn(async () => new Map([["class:guppies-2", "You don't have permission to access this."]])) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Link 6" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Not linked: You don't have permission");
  },
};

/** Someone who can't change sessions sees why they can't link. */
export const MissingPolicy: Story = {
  args: { missing: ["Catalog Writer"] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("You need Catalog Writer to link.");
    await expect(canvas.getByRole("button", { name: "Link 6" })).toBeDisabled();
  },
};

export const AllLinked: Story = {
  args: { input: { ...clubspotSync, offerings: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Everything in 2027 is linked.")).toBeInTheDocument();
  },
};
