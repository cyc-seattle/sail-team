import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ColumnGroups, SubtotalRow, TintedCell } from "./report-table";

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

/** Net tinted green or red, stronger the bigger it is, beside revenue and its share in a column of its own. */
export const Tints: Story = {
  render: () => {
    const rows = [
      { name: "Youth Beginner", revenue: 94_969, net: 18_537 },
      { name: "Teen Sailing", revenue: 57_455, net: -4_233 },
      { name: "J Pod", revenue: 21_115, net: -7_378 },
    ];
    const total = rows.reduce((t, r) => t + r.revenue, 0);
    const most = {
      positive: Math.max(0, ...rows.map((r) => r.net)),
      negative: Math.max(0, ...rows.map((r) => -r.net)),
    };
    const dollars = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US")}`;
    return (
      <Table aria-label="Programs">
        <TableHeader>
          <TableRow>
            <TableHead>Program</TableHead>
            <TableHead className="text-right">Revenue</TableHead>
            <TableHead className="text-right">Share</TableHead>
            <TableHead className="text-right">Net</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.name}>
              <TableCell>{r.name}</TableCell>
              <TableCell className="text-right tabular-nums">{dollars(r.revenue)}</TableCell>
              <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                {Math.round((r.revenue / total) * 100)}%
              </TableCell>
              <TintedCell cents={r.net} most={most} className="tabular-nums">
                {dollars(r.net)}
              </TintedCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("row", { name: /^Youth Beginner/ })).toHaveTextContent("55%");
  },
};
