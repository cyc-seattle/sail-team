import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import { withRouter } from "../../../.storybook/with-router";
import { catalog, sessionsData, today } from "./fixtures";
import type { OfferingActions, SessionActions } from "./menus";
import { SessionView } from "./session-view";

const actions = (fields: Partial<SessionActions> = {}): SessionActions => ({
  canCreate: true,
  canUpdate: true,
  canDelete: true,
  clubspot: true,
  onCreate: fn(async () => {}),
  onUpdate: fn(async () => {}),
  onArchive: fn(async () => {}),
  onDelete: fn(async () => {}),
  ...fields,
});

const offeringActions = (fields: Partial<OfferingActions> = {}): OfferingActions => ({
  canCreate: true,
  canUpdate: true,
  clubspot: true,
  onCreate: fn(async () => {}),
  onUpdate: fn(async () => {}),
  onArchive: fn(async () => {}),
  ...fields,
});

const week1 = sessionsData.sessions.find((s) => s.id === "session:Week 1")!;

const meta = {
  component: SessionView,
  decorators: [withRouter("/catalog/sessions/x", ["/catalog/sessions"])],
  parameters: { layout: "fullscreen" },
  args: {
    session: week1,
    data: sessionsData,
    offerings: catalog.offerings,
    products: catalog.products,
    today,
    actions: actions(),
    offeringActions: offeringActions(),
    onDeleted: fn(),
  },
} satisfies Meta<typeof SessionView>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Week 1's dates, form and Clubspot session, and the programs in it with their Clubspot classes. */
export const Week1: Story = {
  globals: { viewport: { value: "laptop" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Week 1");
    await expect(canvas.getByText("Week 1, Jun 21, 2027 to Jun 25, 2027")).toBeVisible();
    await expect(
      canvas
        .getAllByRole("row")
        .slice(1)
        .map((tr) => [...tr.querySelectorAll("td")].slice(0, 4).map((td) => td.textContent)),
    ).toEqual([
      ["Guppies", "$675", "12", "Guppies"],
      ["Opti Camp", "$650.50", "", "Opti Camp"],
    ]);
  },
};

/** Add offering starts in this session, and offers the classes in its form's Clubspot camp. */
export const AddAnOffering: Story = {
  globals: { viewport: { value: "laptop" } },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add offering" }));
    await screen.findByRole("dialog", { name: "Add offering" });
    await expect(screen.getByRole("combobox", { name: "Session" })).toHaveValue("Week 1, Jun 21, 2027 to Jun 25, 2027");
    await userEvent.click(screen.getByRole("combobox", { name: "Program" }));
    await userEvent.click(await screen.findByRole("option", { name: "Sea Otters" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await userEvent.type(screen.getByRole("textbox", { name: "Price" }), "395");
    await userEvent.type(screen.getByRole("textbox", { name: "Capacity" }), "8");
    await userEvent.click(screen.getByRole("combobox", { name: "Clubspot class" }));
    await userEvent.click(await screen.findByRole("option", { name: "Sea Otters" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Add offering" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), { timeout: 3000 });
    await expect(args.offeringActions.onCreate).toHaveBeenCalledWith({
      product_id: expect.any(String),
      session_id: "session:Week 1",
      price_cents: 39_500,
      capacity: 8,
      clubspot_class_id: "class-2027-Sea Otters",
    });
  },
};

/** A session on a form not yet in Clubspot can't link a Clubspot class, and says why. */
export const FormNotInClubspot: Story = {
  args: { session: sessionsData.sessions.find((s) => s.id === "session:Jan 9th - 10th")! },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More for Opti Camp" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    await screen.findByRole("dialog", { name: "Edit offering" });
    await expect(screen.getByRole("combobox", { name: "Clubspot class" })).toBeDisabled();
    await expect(
      screen.getByText("Link its session's registration form to a Clubspot camp first."),
    ).toBeInTheDocument();
  },
};

/** Someone who reads the catalog sees the session with no buttons or menus, and no Clubspot links without Clubspot. */
export const ReadOnly: Story = {
  args: {
    actions: actions({ canCreate: false, canUpdate: false, canDelete: false, clubspot: false }),
    offeringActions: offeringActions({ canCreate: false, canUpdate: false, clubspot: false }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: /^More for|Add offering/ })).toBeNull();
    await expect(canvas.queryByText("Clubspot session")).toBeNull();
  },
};

export const OnAPhone: Story = { globals: { viewport: { value: "phone" } } };
