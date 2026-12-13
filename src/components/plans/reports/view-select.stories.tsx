import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, waitFor } from "storybook/test";
import { ViewSelect, type ReportView } from "./view-select";

const meta = { component: ViewSelect, args: { view: "net", onChange: fn() } } satisfies Meta<typeof ViewSelect>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Net or Bonus, chosen from a dropdown like the report's other view controls. */
export const Net: Story = {
  render: function Render(args) {
    const [view, setView] = useState<ReportView>(args.view);
    return <ViewSelect view={view} onChange={(next) => (setView(next), args.onChange(next))} />;
  },
  play: async ({ args, canvas, userEvent }) => {
    const select = canvas.getByRole("combobox", { name: "Show the net or the bonus" });
    await expect(select).toHaveTextContent("Net");
    await userEvent.click(select);
    await userEvent.click(await screen.findByRole("option", { name: "Bonus" }));
    await expect(args.onChange).toHaveBeenCalledWith("bonus");
    // Closed, so nothing it leaves behind is read.
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(select).toHaveTextContent("Bonus");
  },
};
