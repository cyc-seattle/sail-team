import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import { sessionsData } from "./fixtures";
import { RegistrationFormsList, type FormActions } from "./registration-forms-list";

const writer = (fields: Partial<FormActions> = {}): FormActions => ({
  canCreate: true,
  canUpdate: true,
  clubspot: true,
  onCreate: fn(async () => {}),
  onUpdate: fn(async () => {}),
  onArchive: fn(async () => {}),
  ...fields,
});

const meta = {
  component: RegistrationFormsList,
  args: { data: sessionsData, actions: writer() },
} satisfies Meta<typeof RegistrationFormsList>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Forms newest first, each with the day it opens, its Clubspot camp, and how many sessions are on it. */
export const NewestFirst: Story = {
  globals: { viewport: { value: "laptop" } },
  play: async ({ canvas }) => {
    await expect(
      canvas
        .getAllByRole("row")
        .slice(1)
        .map((tr) => [...tr.querySelectorAll("td")].slice(0, 4).map((td) => td.textContent)),
    ).toEqual([
      ["2027 Winter Clinics", "Not set", "Not linked", "1"],
      ["2027 Summer Sailing Camps", "Jan 15, 2027", "2027 Summer Sailing Camps", "3"],
      ["2027 Race Teams", "Dec 1, 2026", "2027 Race Teams", "2"],
      ["2026 Summer Sailing Camps", "Jan 15, 2026", "2026 Summer Sailing Camps", "1"],
    ]);
  },
};

/** Linking a form to its camp offers only the camps no other form has. */
export const LinkACamp: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More for 2027 Winter Clinics" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    await screen.findByRole("dialog", { name: "Edit registration form" });
    await userEvent.click(screen.getByRole("combobox", { name: "Clubspot camp" }));
    await screen.findByRole("option", { name: "Not linked" });
    await expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Not linked",
      "2027 Adult Learn to Sail, Apr 1, 2027 to Sep 30, 2027",
    ]);
    await userEvent.click(screen.getByRole("option", { name: /^2027 Adult Learn to Sail/ }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await userEvent.type(screen.getByLabelText("Opens on"), "2027-01-02");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), { timeout: 3000 });
    await expect(args.actions.onUpdate).toHaveBeenCalledWith(expect.objectContaining({ id: "form-clinics-2027" }), {
      name: "2027 Winter Clinics",
      opens_on: "2027-01-02",
      clubspot_camp_id: "camp-adult-2027",
    });
  },
};

/** Someone who reads the catalog sees the forms with no buttons or menus. */
export const ReadOnly: Story = {
  args: { actions: writer({ canCreate: false, canUpdate: false }) },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: /Add registration form|^More for/ })).toBeNull();
  },
};

export const Empty: Story = { args: { data: { ...sessionsData, forms: [] } } };
