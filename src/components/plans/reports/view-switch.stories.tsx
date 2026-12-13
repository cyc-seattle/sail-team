import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn } from "storybook/test";
import { ViewSwitch, type ReportView } from "./view-switch";

const meta = { component: ViewSwitch, args: { view: "net", onChange: fn() } } satisfies Meta<typeof ViewSwitch>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Net or a bonus base, one chosen at a time. */
export const Net: Story = {
  render: function Render(args) {
    const [view, setView] = useState<ReportView>(args.view);
    return <ViewSwitch view={view} onChange={(next) => (setView(next), args.onChange(next))} />;
  },
  play: async ({ args, canvas, userEvent }) => {
    const bonus = canvas.getByRole("button", { name: "Bonus base" });
    await userEvent.click(bonus);
    await expect(bonus).toHaveAttribute("aria-pressed", "true");
    await expect(args.onChange).toHaveBeenCalledWith("bonus");
  },
};
