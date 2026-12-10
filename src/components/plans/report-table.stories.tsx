import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ColumnGroups, SubtotalRow } from "./report-table";

function Example() {
  const row = (name: string, a: string, b: string, c: string, d: string) => [name, a, b, c, d];
  const rows = [row("J-Pod", "$730", "$1,048", "$8.90", "$12.78"), row("K-Pod", "$718", "$916", "$8.30", "$10.57")];
  return (
    <Table aria-label="Fees and costs">
      <TableHeader>
        <ColumnGroups
          groups={[
            { name: "Per participant", span: 2 },
            { name: "Per hour", span: 2 },
          ]}
        />
        <TableRow>
          <TableHead>Program</TableHead>
          {["Fee", "Cost", "Fee", "Cost"].map((h, i) => (
            <TableHead key={i} className="text-right">
              {h}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        <SubtotalRow>
          <TableCell>Doublehanded</TableCell>
          {["$724", "$982", "$8.60", "$11.68"].map((v, i) => (
            <TableCell key={i} className="text-right tabular-nums">
              {v}
            </TableCell>
          ))}
        </SubtotalRow>
        {rows.map(([name, ...values]) => (
          <TableRow key={name}>
            <TableCell className="pl-6">{name}</TableCell>
            {values.map((v, i) => (
              <TableCell key={i} className="text-right tabular-nums">
                {v}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
      <TableFooter className="bg-transparent">
        <SubtotalRow total>
          <TableCell>All programs</TableCell>
          {["$724", "$982", "$8.60", "$11.68"].map((v, i) => (
            <TableCell key={i} className="text-right tabular-nums">
              {v}
            </TableCell>
          ))}
        </SubtotalRow>
      </TableFooter>
    </Table>
  );
}

const meta = { component: SubtotalRow, render: () => <Example /> } satisfies Meta<typeof SubtotalRow>;
export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Column groups name the columns under them, each over a rule as wide as its columns. A subtotal row is shaded, with a
 * rule above; the total, last, has a heavier rule.
 */
export const GroupsAndSubtotals: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("columnheader", { name: "Per participant" })).toHaveAttribute("colspan", "2");
    await expect(canvas.getByRole("row", { name: /^All programs/ })).toBeVisible();
  },
};
