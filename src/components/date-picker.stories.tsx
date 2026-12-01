import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import { DatePicker } from "./date-picker";
import { Label } from "./ui/label";

/** Holds the day, so a story can change it. */
function Field(props: { value: string | null; onChange: (value: string | null) => void; required?: boolean }) {
  const [value, setValue] = useState(props.value);
  return (
    <div className="grid max-w-60 gap-2">
      <Label htmlFor="acquired">Acquired</Label>
      <DatePicker
        id="acquired"
        value={value}
        required={props.required ?? false}
        onChange={(day) => {
          setValue(day);
          props.onChange(day);
        }}
      />
    </div>
  );
}

const meta = {
  component: Field,
  args: { value: "2026-04-11", onChange: fn() },
} satisfies Meta<typeof Field>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A day chosen, shown the way the app writes a day. */
export const Chosen: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Acquired" })).toHaveTextContent("Apr 11, 2026");
  },
};

/** No day yet. */
export const Empty: Story = { args: { value: null } };

/** Opens on the chosen day's month; choosing another day closes it and sends that day. */
export const Open: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Acquired" }));
    const day = await screen.findByRole("button", { name: /^April 18, 2026/ });
    await userEvent.click(day);
    await expect(args.onChange).toHaveBeenCalledWith("2026-04-18");
    await waitFor(() => expect(canvas.getByRole("button", { name: "Acquired" })).toHaveTextContent("Apr 18, 2026"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  },
};

/** Clear sets no day, unless one is required. */
export const Clear: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Acquired" }));
    await userEvent.click(await screen.findByRole("button", { name: "Clear" }));
    await expect(args.onChange).toHaveBeenCalledWith(null);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  },
};

/** A required day has no Clear. */
export const Required: Story = {
  args: { required: true },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Acquired" }));
    await screen.findByRole("grid");
    await expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  },
};

export const OnAPhone: Story = {
  globals: { viewport: { value: "phone" } },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Acquired" }));
    await screen.findByRole("grid");
  },
};
