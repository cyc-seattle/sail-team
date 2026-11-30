import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import { catalog, sessionsData } from "./fixtures";
import { OfferingsList } from "./offerings-list";

const meta = {
  component: OfferingsList,
  args: { offerings: catalog.offerings, products: catalog.products, today: "2026-11-21" },
} satisfies Meta<typeof OfferingsList>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Each program's offerings under it by the day they start, leaving out last summer's and a cancelled one. */
export const ByProgram: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas
        .getAllByRole("row")
        .map((tr) => [...tr.querySelectorAll("td")].map((td) => td.textContent))
        .filter((cells) => cells.length > 0)
        .slice(0, 3),
    ).toEqual([
      ["Week 1", "Jun 21, 2027 to Jun 25, 2027", "$675", "12"],
      ["Week 2", "Jun 28, 2027 to Jul 2, 2027", "$675", "12"],
      ["Week 10", "Aug 23, 2027 to Aug 27, 2027", "$675", "12"],
    ]);
  },
};

export const Empty: Story = { args: { offerings: [] } };

const edit = {
  data: sessionsData,
  actions: {
    canCreate: true,
    canUpdate: true,
    clubspot: true,
    onCreate: fn(async () => {}),
    onUpdate: fn(async () => {}),
    onArchive: fn(async () => {}),
  },
};

/** A Catalog Writer moves an offering to another session, found by name, which clears its Clubspot class. */
export const MoveToAnotherSession: Story = {
  args: { edit },
  globals: { viewport: { value: "laptop" } },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getAllByRole("button", { name: "More for Guppies Week 1" })[0]!);
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const session = await screen.findByRole("combobox", { name: "Session" });
    await userEvent.clear(session);
    await userEvent.type(session, "Week 10");
    await userEvent.click(await screen.findByRole("option", { name: "Week 10, Aug 23, 2027 to Aug 27, 2027" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(screen.getByRole("combobox", { name: "Clubspot class" })).toHaveTextContent("Not linked");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), { timeout: 3000 });
    await expect(edit.actions.onUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ session_id: "session:Week 1" }),
      expect.objectContaining({ session_id: "session:Week 10", clubspot_class_id: null, price_cents: 67_500 }),
    );
  },
};

/** The session search leaves out ended and archived sessions. */
export const OnlyOpenSessions: Story = {
  args: { edit },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add offering" }));
    await userEvent.click(await screen.findByRole("button", { name: "Show sessions" }));
    await screen.findByRole("option", { name: /^Week 1,/ });
    await expect(screen.queryByRole("option", { name: /^Week 11,/ })).toBeNull();
    await expect(screen.queryByRole("option", { name: /2026/ })).toBeNull();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  },
};
