import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor, within } from "storybook/test";
import type { FinancialPlanSummary } from "@/model/financial-plans";
import { FinancialPlanActions } from "./financial-plan-actions";

// A made-up 2027 Financial Plan and a draft started from it.
const budget: FinancialPlanSummary = {
  id: "budget",
  organization_id: "org",
  fiscal_year: 2027,
  name: "Budget",
  note: "Reviewed with the board",
  status: "frozen",
  effective_from: "2026-07-01",
  frozen_at: "2027-03-10T18:00:00Z",
  frozen_by: null,
  parent: null,
  archived_at: null,
  user_created: null,
  date_created: "2027-02-01T18:00:00Z",
};
const twoCoaches: FinancialPlanSummary = {
  ...budget,
  id: "two",
  name: "Two coaches",
  note: null,
  status: "draft",
  effective_from: null,
  frozen_at: null,
  parent: { id: "budget", name: "Budget" },
};
const checkpoint: FinancialPlanSummary = {
  ...twoCoaches,
  id: "checkpoint",
  note: "Before Summer staffing changes",
  status: "checkpoint",
  parent: { id: "two", name: "Two coaches" },
  date_created: "2027-04-01T21:45:00Z",
};

const meta = {
  component: FinancialPlanActions,
  args: {
    set: twoCoaches,
    canEdit: true,
    canCreate: true,
    canAdmin: true,
    onEdit: fn(async () => {}),
    onStart: fn(async () => {}),
    onCheckpoint: fn(async () => {}),
    onFreeze: fn(async () => {}),
    onActivate: fn(async () => {}),
  },
  render: (args) => (
    <div className="flex flex-wrap gap-2">
      <FinancialPlanActions {...args} />
    </div>
  ),
} satisfies Meta<typeof FinancialPlanActions>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A draft can be frozen, after a warning that it then never changes. */
export const Draft: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Freeze" }));
    const dialog = within(await within(canvasElement.ownerDocument.body).findByRole("dialog"));
    await waitFor(() => expect(dialog.getByText(/never change/)).toBeVisible());
    await userEvent.click(dialog.getByRole("button", { name: "Freeze" }));
    await waitFor(() => expect(args.onFreeze).toHaveBeenCalled());
  },
};

/** A draft can be made active from a date, today unless it's changed, and stays a draft. */
export const MakeADraftActive: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Make active" }));
    const dialog = within(await within(canvasElement.ownerDocument.body).findByRole("dialog"));
    const date = dialog.getByLabelText("Active from");
    await userEvent.clear(date);
    await userEvent.type(date, "2027-09-01");
    await userEvent.click(dialog.getByRole("button", { name: "Make active" }));
    await waitFor(() => expect(args.onActivate).toHaveBeenCalledWith("2027-09-01"));
  },
};

/** A frozen plan that's active can't be frozen again, but its date can change. */
export const Frozen: Story = {
  args: { set: budget },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Change active date" })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Freeze" })).toBeNull();
  },
};

/** Duplicating a plan starts a draft copy of it. */
export const Duplicate: Story = {
  args: { set: budget },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Duplicate" }));
    const dialog = within(await within(canvasElement.ownerDocument.body).findByRole("dialog"));
    await expect(dialog.getByLabelText("Name")).toHaveValue("Budget copy");
    await userEvent.click(dialog.getByRole("button", { name: "Duplicate" }));
    await waitFor(() => expect(args.onStart).toHaveBeenCalledWith({ name: "Budget copy", note: null }));
  },
};

/** A frozen plan's name and note can change, though its numbers can't. */
export const RenameFrozen: Story = {
  args: { set: budget },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit" }));
    const dialog = within(await within(canvasElement.ownerDocument.body).findByRole("dialog"));
    const name = dialog.getByLabelText("Name");
    await userEvent.clear(name);
    await userEvent.type(name, "Adopted budget");
    await userEvent.click(dialog.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(args.onEdit).toHaveBeenCalledWith({ name: "Adopted budget", note: "Reviewed with the board" }),
    );
  },
};

/** A Plan Writer can rename a plan and duplicate it, but freezing it and making it active are a Plan Admin's. */
export const ProgramDirector: Story = {
  args: { canAdmin: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Duplicate" })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Freeze" })).toBeNull();
    await expect(canvas.queryByRole("button", { name: "Make active" })).toBeNull();
  },
};

/** Someone who can only read plans gets no buttons. */
export const ReadOnly: Story = {
  args: { set: budget, canEdit: false, canCreate: false, canAdmin: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryAllByRole("button")).toHaveLength(0);
  },
};

/** Anyone who can edit a draft saves a checkpoint of it, with a note saying what it's before. */
export const SaveCheckpoint: Story = {
  args: { canAdmin: false },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save checkpoint" }));
    const dialog = within(await within(canvasElement.ownerDocument.body).findByRole("dialog"));
    await expect(dialog.getByRole("button", { name: "Save checkpoint" })).toBeDisabled();
    await userEvent.type(dialog.getByLabelText("Note"), "Before Summer staffing changes");
    await userEvent.click(dialog.getByRole("button", { name: "Save checkpoint" }));
    await waitFor(() => expect(args.onCheckpoint).toHaveBeenCalledWith("Before Summer staffing changes"));
  },
};

/** A checkpoint never changes: its one button starts a new draft from it, named for its draft and the day. */
export const Checkpoint: Story = {
  args: { set: checkpoint },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await expect(canvas.getAllByRole("button")).toHaveLength(1);
    await userEvent.click(canvas.getByRole("button", { name: "Start a draft from this" }));
    const dialog = within(await within(canvasElement.ownerDocument.body).findByRole("dialog"));
    await expect(dialog.getByLabelText("Name")).toHaveValue("Two coaches from April 1, 2027 checkpoint");
    await userEvent.click(dialog.getByRole("button", { name: "Start draft" }));
    await waitFor(() =>
      expect(args.onStart).toHaveBeenCalledWith({ name: "Two coaches from April 1, 2027 checkpoint", note: null }),
    );
  },
};

/** A frozen plan has no checkpoints: its numbers never change. */
export const NoCheckpointOfFrozen: Story = {
  args: { set: budget },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Save checkpoint" })).toBeNull();
  },
};
