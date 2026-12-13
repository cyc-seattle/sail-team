import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { ChangesBar, type ChangesStatus } from "@/components/changes-bar";
import { Money } from "@/components/plans/money";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/model/dates";
import { validateBy } from "./checks";
import { DataTable, type DataColumn, type RowChange } from "./data-table";
import { useDrafts } from "./use-drafts";

/** A made-up sail locker. */
interface Sail {
  id: string;
  boat: "Laser" | "420";
  name: string;
  loft: string | null;
  bought_on: string | null;
  cost_cents: number | null;
}

const lofts = [
  { value: "north", label: "North" },
  { value: "quantum", label: "Quantum" },
  { value: "ullman", label: "Ullman" },
];

const sails: Sail[] = [
  { id: "1", boat: "Laser", name: "Laser main 1", loft: "north", bought_on: "2024-03-02", cost_cents: 52_000 },
  { id: "2", boat: "Laser", name: "Laser main 2", loft: "north", bought_on: "2025-05-14", cost_cents: 54_000 },
  { id: "3", boat: "420", name: "420 jib 7", loft: "quantum", bought_on: "2023-04-09", cost_cents: 38_000 },
  { id: "4", boat: "420", name: "420 main 7", loft: null, bought_on: null, cost_cents: null },
];

const columns: DataColumn<Sail>[] = [
  { id: "name", header: "Name", pinned: true, className: "font-medium", editor: () => ({ type: "text" }) },
  {
    id: "loft",
    header: "Loft",
    render: (s) => lofts.find((l) => l.value === s.loft)?.label,
    editor: () => ({ type: "select", options: lofts }),
  },
  {
    id: "bought_on",
    header: "Bought",
    className: "tabular-nums",
    render: (s) => s.bought_on && formatDay(s.bought_on),
    editor: () => ({ type: "date" }),
  },
  {
    id: "cost_cents",
    header: "Cost",
    numeric: true,
    render: (s) => s.cost_cents !== null && <Money cents={s.cost_cents} whole />,
    editor: () => ({ type: "money" }),
    validate: (v) => (typeof v === "number" && v < 0 ? "Can't be negative" : null),
    total: (rows) => <Money cents={rows.reduce((n, s) => n + (s.cost_cents ?? 0), 0)} whole />,
  },
];

/**
 * A page with one Data Table, holding its changes for the Changes Bar, whose Save saves each changed row with
 * `onSaveRow`, as Inventory does.
 */
function SailLocker({
  rows,
  editable,
  onSaveRow,
}: {
  rows: Sail[];
  editable: boolean;
  onSaveRow: (change: RowChange<Sail>) => Promise<void>;
}) {
  const drafts = useDrafts(rows, validateBy(columns));
  const [status, setStatus] = useState<ChangesStatus>({ kind: "idle" });
  const save = async () => {
    setStatus({ kind: "saving" });
    for (const change of drafts.changes()) {
      try {
        await onSaveRow(change);
        drafts.drop(change.saved.id);
      } catch (error) {
        setStatus({ kind: "failed", reason: `${change.next.name}: ${(error as Error).message}` });
        return;
      }
    }
    setStatus({ kind: "idle" });
  };
  return (
    <div className="grid gap-4">
      <DataTable
        label="Sails"
        rows={rows}
        columns={columns}
        groupBy={(s) => s.boat}
        groupLabel={(boat) => `${boat} sails`}
        rowLabel={(s) => s.name}
        edits={editable ? drafts : undefined}
        empty={<p className="text-sm text-muted-foreground">No sails yet.</p>}
        bulkActions={(ids, set) => (
          <Button variant="outline" size="sm" onClick={() => ids.forEach((id) => set(id, "loft", "ullman"))}>
            Send to Ullman
          </Button>
        )}
      />
      <ChangesBar
        count={drafts.count}
        errors={drafts.errorCount}
        status={status}
        onSave={() => void save()}
        onDiscard={() => drafts.discard()}
      />
    </div>
  );
}

const meta = {
  component: SailLocker,
  args: { rows: sails, editable: true, onSaveRow: fn(async () => {}) },
} satisfies Meta<typeof SailLocker>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Someone who can't edit gets the same table, with no ticks and nothing to change. */
export const ReadOnly: Story = {
  args: { editable: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("table", { name: "Sails" })).toBeVisible();
    await expect(canvas.queryByRole("checkbox")).toBeNull();
    await expect(canvas.getAllByRole("rowheader").map((th) => th.textContent)).toEqual([
      "Laser sails 2",
      "420 sails 2",
    ]);
  },
};

/** A change is held, tinted, until the Changes Bar's Save, which saves each changed row. */
export const Editing: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("gridcell", { name: "Laser main 2" }));
    const name = canvas.getByRole("textbox", { name: "Name of Laser main 2" });
    await userEvent.clear(name);
    await userEvent.type(name, "Laser main 3{Enter}");
    await expect(canvas.getByRole("status")).toHaveTextContent("1 unsaved change");
    await expect(args.onSaveRow).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(args.onSaveRow).toHaveBeenCalledWith(
      expect.objectContaining({ next: expect.objectContaining({ id: "2", name: "Laser main 3" }), fields: ["name"] }),
    );
  },
};

/** Held, not yet saved: the Changes Bar at the foot, and the changed cell tinted. */
export const Unsaved: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("gridcell", { name: "$380" }));
    const cost = canvas.getByRole("textbox", { name: "Cost of 420 jib 7" });
    await userEvent.clear(cost);
    await userEvent.type(cost, "410{Enter}");
    await expect(canvas.getByRole("status")).toHaveTextContent("1 unsaved change");
  },
};

/** A value that fails its check is outlined with the reason, and Save waits until it's fixed. */
export const BadValue: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("gridcell", { name: "$380" }));
    const cost = canvas.getByRole("textbox", { name: "Cost of 420 jib 7" });
    await userEvent.clear(cost);
    await userEvent.type(cost, "-100{Enter}");
    await expect(canvas.getByText("Can't be negative")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Save" })).toBeDisabled();
  },
};

/** A refused save names the row and says why, and keeps its changes. */
export const Refused: Story = {
  args: {
    onSaveRow: fn(async () => {
      throw new Error("You can't change this sail.");
    }),
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("gridcell", { name: "Laser main 1" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Name of Laser main 1" }), " old{Enter}");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Laser main 1 old: You can't change this sail.");
    await expect(canvas.getByRole("status")).toHaveTextContent("1 unsaved change");
  },
};

/** Arrows move between cells, Enter opens one, and Escape leaves it as it was. Focus moves a frame later. */
export const Keyboard: Story = {
  play: async ({ canvas }) => {
    canvas.getByRole("gridcell", { name: "Laser main 1" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    const second = canvas.getByRole("gridcell", { name: "Laser main 2" });
    await waitFor(() => expect(second).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("x{Escape}");
    await waitFor(() => expect(canvas.getByRole("gridcell", { name: "Laser main 2" })).toHaveFocus());
    await expect(canvas.queryByRole("status")).toBeNull();
  },
};

/** A day cell opens the Date Picker. */
export const PickADay: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("gridcell", { name: "Mar 2, 2024" }));
    await userEvent.click(await screen.findByRole("button", { name: /^March 9, 2024/ }));
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("1 unsaved change"));
    await expect(canvas.getByRole("gridcell", { name: "Mar 9, 2024" })).toBeVisible();
  },
};

/** Ticked rows get the bulk actions, whose changes are held like any other. A table with none has no ticks. */
export const Ticking: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("checkbox", { name: "Tick all Laser sails" }));
    const bar = canvas.getByRole("toolbar", { name: "Ticked rows" });
    await expect(bar).toHaveTextContent("2 ticked");
    await userEvent.click(within(bar).getByRole("button", { name: "Send to Ullman" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("2 unsaved changes");
  },
};

/** A group closes to its heading, count, and total. */
export const Closed: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Laser sails/ }));
    await expect(canvas.queryByText("Laser main 1")).toBeNull();
  },
};

export const Empty: Story = { args: { rows: [] } };

export const OnAPhone: Story = { globals: { viewport: { value: "phone" } } };
