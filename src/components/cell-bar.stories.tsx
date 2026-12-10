import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { barScale } from "@/model/bar-scale";
import { CellBar } from "./cell-bar";

const rows = [
  { name: "Youth Beginner", revenue: 94969, net: 18369 },
  { name: "Guppies Sailing", revenue: 84928, net: 14451 },
  { name: "Teen Sailing", revenue: 57455, net: -4368 },
  { name: "J Pod", revenue: 21115, net: -8229 },
];
const dollars = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US")}`;

function BarTable() {
  const revenue = barScale(rows.map((r) => r.revenue));
  const net = barScale(rows.map((r) => r.net));
  return (
    <Table aria-label="Programs">
      <TableHeader>
        <TableRow>
          <TableHead>Program</TableHead>
          <TableHead className="text-right">Revenue</TableHead>
          <TableHead className="text-right">Net</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.name}>
            <TableCell>{r.name}</TableCell>
            <TableCell className="text-right tabular-nums">
              <CellBar value={r.revenue} scale={revenue}>
                {dollars(r.revenue)}
              </CellBar>
            </TableCell>
            <TableCell className="text-right tabular-nums">
              <CellBar value={r.net} scale={net} signed>
                {dollars(r.net)}
              </CellBar>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const meta = { component: CellBar, render: () => <BarTable /> } satisfies Meta<typeof CellBar>;
export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Revenue's bars are muted, all from the left. Net's are green above zero and red below, from the column's zero, so a
 * loss grows to the left of it.
 */
export const InATable: Story = {
  args: { value: 0, scale: { min: 0, max: 0 }, children: null },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("row", { name: /^J Pod/ })).toHaveTextContent("−$8,229");
  },
};
