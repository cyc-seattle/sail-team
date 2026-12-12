import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { withRouter } from "../../../.storybook/with-router";
import { AssetList, type AssetActions } from "./asset-list";
import { areas, assets, classes, day } from "./fixtures";

const writer = (fields: Partial<AssetActions> = {}): AssetActions => ({
  canCreate: true,
  canUpdate: true,
  canDelete: true,
  onCreate: fn(async () => {}),
  onUpdate: fn(async () => {}),
  onDispose: fn(async () => {}),
  onDelete: fn(async () => {}),
  ...fields,
});

const meta = {
  component: AssetList,
  decorators: [withRouter("/inventory", ["/inventory"])],
  args: { assets, classes, areas, day, actions: writer() },
} satisfies Meta<typeof AssetList>;
export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Every asset CSC has, by boat class, then what has no class by kind, each group with its value, and the total. The
 * scrapped Opti is left out.
 */
export const ByClass: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("rowheader").map((th) => th.textContent)).toEqual([
      "420 10",
      "Keelboat 2",
      "Opti 20",
      "RIB 8",
      "Sailqube 12",
      "Motors 3",
      "Other 2",
    ]);
    await expect(canvas.queryByText("Opti 412")).not.toBeInTheDocument();
  },
};

/** Grouped by location instead: each storage area by name, then what has no location. */
export const ByLocation: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Group by" }));
    await userEvent.click(await screen.findByRole("option", { name: "Group by location" }));
    await expect(canvas.getAllByRole("rowheader").map((th) => th.textContent)).toEqual([
      "Docks 10",
      "Dry Storage 42",
      "Yard Arm 3",
      "No location 2",
    ]);
  },
};

/** Show disposed adds what CSC no longer has, with the day it went, and Bring back in its menu. */
export const ShowDisposed: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("switch", { name: "Show disposed" }));
    await expect(canvas.getByText("Oct 1, 2025")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "More for Opti 412" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Bring back" }));
    await expect(args.actions.onDispose).toHaveBeenCalledWith(
      expect.objectContaining({ identifier: "MCL00412" }),
      null,
    );
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  },
};

/** Finding by number narrows the list to the motor with that serial number. */
export const Find: Story = {
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole("searchbox", { name: "Find by name or number" }), "1100457");
    await expect(canvas.getAllByRole("rowheader").map((th) => th.textContent)).toEqual(["Motors 1"]);
  },
};

/** Adding a sailboat asks its class, and sends its boat details with it. */
export const AddASailboat: Story = {
  globals: { viewport: { value: "laptop" } },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add asset" }));
    await screen.findByRole("dialog", { name: "Add asset" });
    await expect(screen.getByRole("button", { name: "Add asset" })).toBeDisabled();
    await userEvent.click(screen.getByRole("combobox", { name: "Boat class" }));
    await userEvent.click(await screen.findByRole("option", { name: "Opti" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Sail number" }), "2001");
    await userEvent.type(screen.getByRole("textbox", { name: "Value" }), "3,600");
    await userEvent.click(screen.getByRole("button", { name: "Add asset" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), { timeout: 3000 });
    await expect(args.actions.onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "sailboat",
        value_cents: 360_000,
        model: null,
        boat: { boat_class_id: classes.find((c) => c.name === "Opti")!.id, sail_number: "2001" },
      }),
    );
  },
};

/** A boat's model shows its class until it has one of its own, which is saved as typed. */
export const ABoatsModel: Story = {
  globals: { viewport: { value: "laptop" } },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More for Coach 3" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const model = await screen.findByRole("textbox", { name: "Model" });
    await expect(model).toHaveValue("");
    await expect(model).toHaveAttribute("placeholder", "RIB");
    await userEvent.type(model, "Pro 5.5");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), { timeout: 3000 });
    await expect(args.actions.onUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Coach 3" }),
      expect.objectContaining({ model: "Pro 5.5", boat: expect.objectContaining({ sail_number: null }) }),
    );
  },
};

/** A value that isn't dollars says so, and can't be saved. */
export const BadValue: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More for Club van" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const value = await screen.findByRole("textbox", { name: "Value" });
    await userEvent.clear(value);
    await userEvent.type(value, "lots");
    await expect(screen.getByRole("alert")).toHaveTextContent("Enter dollars");
    await expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  },
};

/** Disposing of an asset asks the day it went. */
export const DisposeOf: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More for Coach 3" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Dispose of" }));
    await screen.findByRole("dialog", { name: "Dispose of Coach 3?" });
    await userEvent.click(screen.getByRole("button", { name: "Dispose of" }));
    await expect(args.actions.onDispose).toHaveBeenCalledWith(expect.objectContaining({ name: "Coach 3" }), day);
  },
};

/** Someone who only reads the inventory gets the same table, with no Add asset, no menus, no ticks, and nothing to change. */
export const ReadOnly: Story = {
  args: { actions: writer({ canCreate: false, canUpdate: false, canDelete: false }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("table", { name: "Assets" })).toBeVisible();
    await expect(canvas.queryByRole("grid")).not.toBeInTheDocument();
    await expect(canvas.queryByRole("checkbox")).not.toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: "Add asset" })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: /^More for/ })).not.toBeInTheDocument();
  },
};

/** A Catalog Writer changes a cell in place; it's held until Save, which saves the asset with what the table hides. */
export const EditInPlace: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("gridcell", { name: "1FTBR1C82LKA1" }));
    const serial = canvas.getByRole("textbox", { name: "Serial no. of Club van" });
    await userEvent.clear(serial);
    await userEvent.type(serial, "1FTBR1C82LKA2{Enter}");
    await expect(canvas.getByRole("status")).toHaveTextContent("1 unsaved change");
    await expect(args.actions.onUpdate).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(args.actions.onUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Club van" }),
      expect.objectContaining({
        identifier: "1FTBR1C82LKA2",
        make: "Ford",
        model: "Transit",
        registration_number: "CDX 4021",
        boat: null,
      }),
    );
  },
};

/** A value below zero is outlined, and Save waits until it's fixed. */
export const NegativeValue: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("gridcell", { name: "$21,500" }));
    const value = canvas.getByRole("textbox", { name: "Value of Club van" });
    await userEvent.clear(value);
    await userEvent.type(value, "-100{Enter}");
    await expect(canvas.getByText("Can't be negative")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Save" })).toBeDisabled();
  },
};

/** Ticked assets move to another storage area together, held until Save. */
export const MoveTo: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("checkbox", { name: "Tick all Motors" }));
    const bar = canvas.getByRole("toolbar", { name: "Ticked rows" });
    await expect(bar).toHaveTextContent("3 ticked");
    await userEvent.click(within(bar).getByRole("button", { name: "Move to…" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Docks" }));
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("3 unsaved changes"));
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  },
};

/** Changes to assets a filter hides are kept, and still counted. */
export const KeptWhileFiltered: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("gridcell", { name: "1FTBR1C82LKA1" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Serial no. of Club van" }), "0{Enter}");
    await userEvent.type(canvas.getByRole("searchbox", { name: "Find by name or number" }), "1100457");
    await expect(canvas.queryByText("Club van")).not.toBeInTheDocument();
    await expect(canvas.getByRole("status")).toHaveTextContent("1 unsaved change");
  },
};

/** Changing a day opens the Date Picker. */
export const PickADay: Story = {
  globals: { viewport: { value: "laptop" } },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("gridcell", { name: "Aug 3, 2020" }));
    await userEvent.click(await screen.findByRole("button", { name: /^August 10, 2020/ }));
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("1 unsaved change"));
  },
};

export const OnAPhone: Story = { globals: { viewport: { value: "phone" } } };

export const Empty: Story = { args: { assets: [] } };
