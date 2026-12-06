import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor } from "storybook/test";
import { EditableNotes } from "./editable-notes";
import { summerNotes } from "./fixtures";

/** The notes, kept in the story as a plan keeps them. */
function Kept({ notes: first }: { notes: string[] | null }) {
  const [notes, setNotes] = useState(first);
  return <EditableNotes notes={notes} label="Summer notes" onSave={async (next) => setNotes(next)} />;
}

const meta = { component: Kept, args: { notes: summerNotes } } satisfies Meta<typeof Kept>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Notes: Story = {};

export const NoNotes: Story = { args: { notes: null } };

/** Adding a note saves it as soon as it's written. */
export const AddNote: Story = {
  args: { notes: null },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add a note" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "New note" }), "Two RIBs on windy days{Enter}");
    await expect(canvas.getByRole("list", { name: "Summer notes" })).toHaveTextContent("Two RIBs on windy days");
    await expect(canvas.getByRole("status")).toHaveTextContent("Saved");
  },
};

/** Changing a note in place, and Escape putting one back. */
export const ChangeNote: Story = {
  args: { notes: ["Sail in pairs"] },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sail in pairs" }));
    const note = canvas.getByRole("textbox", { name: "Note 1" });
    await userEvent.clear(note);
    await userEvent.type(note, "Sail in threes{Enter}");
    await expect(canvas.getByRole("listitem")).toHaveTextContent("Sail in threes");
    await userEvent.click(canvas.getByRole("button", { name: "Sail in threes" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Note 1" }), " and fours{Escape}");
    await expect(canvas.getByRole("listitem")).toHaveTextContent(/^Sail in threes$/);
  },
};

/** Deleting a note saves at once, and Undo puts it back. */
export const DeleteNote: Story = {
  args: { notes: ["Sail in pairs", "Two RIBs"] },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete note 1" }));
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(1));
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(2));
    await expect(canvas.getAllByRole("listitem")[0]).toHaveTextContent("Sail in pairs");
  },
};
