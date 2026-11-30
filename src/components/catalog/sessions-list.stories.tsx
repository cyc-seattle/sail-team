import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import { withRouter } from "../../../.storybook/with-router";
import { catalog, sessionsData, today } from "./fixtures";
import type { SessionActions } from "./menus";
import { SessionsList } from "./sessions-list";

const writer = (fields: Partial<SessionActions> = {}): SessionActions => ({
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

const reader = writer({ canCreate: false, canUpdate: false, canDelete: false });

const meta = {
  component: SessionsList,
  decorators: [withRouter("/catalog/sessions", ["/catalog/sessions/$sessionId"])],
  args: { data: sessionsData, offerings: catalog.offerings, products: catalog.products, today, actions: writer() },
} satisfies Meta<typeof SessionsList>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Sessions under their form, newest first, then those on none. Last summer's and the archived Week 11 are left out. */
export const ByForm: Story = {
  globals: { viewport: { value: "laptop" } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("rowheader").map((th) => th.textContent)).toEqual([
      "2027 Winter Clinics 1",
      "2027 Summer Sailing Camps 3",
      "2027 Race Teams 2",
      "No registration form 1",
    ]);
    await expect(canvas.queryByRole("link", { name: "Week 11" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: "Week 1" })).toHaveAttribute(
      "href",
      "/catalog/sessions/session%3AWeek%201",
    );
  },
};

/** Show past and Show archived add last summer's sessions and the archived one, which can be brought back. */
export const PastAndArchived: Story = {
  globals: { viewport: { value: "laptop" } },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("switch", { name: "Show past" }));
    await userEvent.click(canvas.getByRole("switch", { name: "Show archived" }));
    await expect(canvas.getByRole("rowheader", { name: "2026 Summer Sailing Camps 1" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "More for Week 11" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Bring back" }));
    await expect(args.actions.onArchive).toHaveBeenCalledWith(expect.objectContaining({ name: "Week 11" }), false);
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  },
};

/** A session with offerings can't be deleted; one with none can. */
export const DeleteOnlyWhenEmpty: Story = {
  globals: { viewport: { value: "laptop" } },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More for Week 1" }));
    await screen.findByRole("menuitem", { name: "Edit" });
    await expect(screen.queryByRole("menuitem", { name: "Delete" })).toBeNull();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await userEvent.click(canvas.getByRole("button", { name: "More for Nov 26th - 28th" }));
    await expect(await screen.findByRole("menuitem", { name: "Delete" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  },
};

/** Adding a session on a form linked to Clubspot offers that camp's sessions no other session has. */
export const AddASession: Story = {
  globals: { viewport: { value: "laptop" } },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add session" }));
    await screen.findByRole("dialog", { name: "Add session" });
    await expect(screen.getByRole("combobox", { name: "Clubspot session" })).toBeDisabled();
    await userEvent.type(screen.getByRole("textbox", { name: "Name" }), "Week 3");
    await userEvent.type(screen.getByLabelText("Starts on"), "2027-07-05");
    await userEvent.type(screen.getByLabelText("Ends on"), "2027-07-09");
    await userEvent.click(screen.getByRole("combobox", { name: "Registration form" }));
    await userEvent.click(await screen.findByRole("option", { name: "2027 Summer Sailing Camps" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Clubspot session" }));
    await expect(screen.queryByRole("option", { name: /^Week 1,/ })).toBeNull();
    await userEvent.click(await screen.findByRole("option", { name: "Week 3, Jul 5, 2027 to Jul 9, 2027" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Add session" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), { timeout: 3000 });
    await expect(args.actions.onCreate).toHaveBeenCalledWith({
      name: "Week 3",
      starts_on: "2027-07-05",
      ends_on: "2027-07-09",
      registration_form_id: "form-summer-2027",
      clubspot_session_id: "cs-2027-w3",
    });
  },
};

/** A session can't end before it starts. */
export const EndsBeforeItStarts: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More for Week 1" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const ends = await screen.findByLabelText("Ends on");
    await userEvent.clear(ends);
    await userEvent.type(ends, "2027-06-20");
    await expect(await screen.findByText("It can't end before it starts.")).toBeVisible();
    await expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  },
};

/** Someone who reads the catalog sees the sessions with no buttons or menus. */
export const ReadOnly: Story = {
  args: { actions: reader },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Add session" })).toBeNull();
    await expect(canvas.queryByRole("button", { name: /^More for/ })).toBeNull();
  },
};

/** On a phone, each session is a card under its form. */
export const OnAPhone: Story = {
  globals: { viewport: { value: "phone" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("article", { name: "Week 1" })).toHaveTextContent("Jun 21, 2027 to Jun 25, 2027");
  },
};

export const Empty: Story = { args: { data: { ...sessionsData, sessions: [] } } };
