import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor } from "storybook/test";
import { storyStaffLevels, withPlanEditing } from "../../../.storybook/with-plan-editing";
import { HeldCheck, HeldNumber, HeldSelect } from "./held-field";

/** One of each kind of field, as a program's settings and a fixed cost use them. */
function Fields() {
  const row = (field: string) => ({ table: "plan_programs" as const, id: "guppies", field });
  return (
    <div className="grid w-fit grid-cols-[auto_auto] items-center gap-x-4 gap-y-2 text-sm">
      <span>Staff level</span>
      <HeldSelect refTo={row("staff_level_id")} was="instructor" options={storyStaffLevels} label="Staff level" />
      <span>Sailors per coach</span>
      <HeldNumber refTo={row("sailors_per_coach")} was={6} kind="decimal" optional label="Sailors per coach" />
      <span>Indirect cost rate</span>
      <HeldNumber refTo={row("indirect_cost_rate")} was={0.3737} kind="percent" label="Indirect cost rate" />
      <span>Fee</span>
      <HeldNumber
        refTo={{ table: "plan_offerings", id: "week-1", field: "price_cents" }}
        was={67_500}
        kind="dollars"
        label="Fee"
      />
      <span>In MTDC</span>
      <HeldCheck refTo={{ table: "plan_budget_lines", id: "gear", field: "in_mtdc" }} was label="In MTDC" />
    </div>
  );
}

const meta = { component: Fields, decorators: [withPlanEditing()] } satisfies Meta<typeof Fields>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Saved: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Fee" })).toHaveValue("675");
    await expect(canvas.getByRole("textbox", { name: "Indirect cost rate" })).toHaveValue("37.37");
  },
};

/** A change is tinted, with what it was on hover, and counted in the bar until it's changed back. */
export const Changed: Story = {
  play: async ({ canvas }) => {
    const sailors = canvas.getByRole("textbox", { name: "Sailors per coach" });
    await userEvent.clear(sailors);
    await userEvent.type(sailors, "5{Enter}");
    await expect(sailors).toHaveAttribute("title", "Was 6");
    await expect(canvas.getByRole("region", { name: "Changes" })).toHaveTextContent("1 change to apply.");
    await userEvent.clear(sailors);
    await userEvent.type(sailors, "6{Enter}");
    await waitFor(() => expect(canvas.queryByRole("region", { name: "Changes" })).toBeNull());
  },
};

/** A wrong value is outlined with what's wrong, and keeps Apply waiting. */
export const WrongValue: Story = {
  play: async ({ canvas }) => {
    const fee = canvas.getByRole("textbox", { name: "Fee" });
    await userEvent.clear(fee);
    await userEvent.type(fee, "-5{Enter}");
    await expect(fee).toHaveAccessibleDescription("Can't be below zero");
    await expect(canvas.getByRole("button", { name: "Apply" })).toBeDisabled();
  },
};
