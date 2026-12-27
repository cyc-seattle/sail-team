import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

export interface BarLinePoint {
  /** Its name along the bottom, such as Feb 1. */
  name: string;
  bar: number;
  line: number;
}

const axis = { tickLine: false, axisLine: false, allowDecimals: false, tickCount: 5 } as const;
const count = (value: number) => value.toLocaleString("en-US");
const middle = { textAnchor: "middle" } as const;

/**
 * Two measures over time in one chart: columns read on the left axis, and a line on the right. Hovering a point, or
 * moving to it with the arrow keys, gives both numbers. A screen reader gets them as a table.
 */
export function BarLineChart({
  label,
  bar,
  line,
  points,
  pointLabel = (name) => name,
}: {
  /** What the chart shows, such as Visitors by week, for a screen reader. */
  label: string;
  /** What the columns count. */
  bar: string;
  /** What the line counts. */
  line: string;
  points: BarLinePoint[];
  /** A point's name in full, over its numbers. */
  pointLabel?: (name: string) => string;
}) {
  return (
    <figure aria-label={label}>
      <ChartContainer
        config={{ bar: { label: bar, color: "var(--chart-1)" }, line: { label: line, color: "var(--chart-6)" } }}
        className="aspect-auto h-80 w-full"
      >
        <ComposedChart data={points} margin={{ top: 8, left: 8, right: 8 }}>
          <CartesianGrid vertical={false} yAxisId="bar" />
          <XAxis dataKey="name" tickLine={false} axisLine={false} minTickGap={16} />
          <YAxis
            {...axis}
            yAxisId="bar"
            tickFormatter={count}
            label={{ value: bar, angle: -90, position: "insideLeft", style: middle }}
          />
          <YAxis
            {...axis}
            yAxisId="line"
            orientation="right"
            tickFormatter={count}
            label={{ value: line, angle: 90, position: "insideRight", style: middle }}
          />
          <ChartTooltip
            content={<ChartTooltipContent className="min-w-40" labelFormatter={(name) => pointLabel(String(name))} />}
          />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar
            yAxisId="bar"
            dataKey="bar"
            fill="var(--color-bar)"
            radius={[4, 4, 0, 0]}
            maxBarSize={48}
            isAnimationActive={false}
          />
          <Line
            yAxisId="line"
            dataKey="line"
            stroke="var(--color-line)"
            strokeWidth={2}
            dot={points.length <= 12 && { r: 4, fill: "var(--color-line)" }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ChartContainer>
      {/* The div hides it: Firefox still shows a hidden table's caption, and the figure names it. */}
      <div className="sr-only">
        <table aria-label={label}>
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">{bar}</th>
              <th scope="col">{line}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.name}>
                <th scope="row">{pointLabel(p.name)}</th>
                <td>{count(p.bar)}</td>
                <td>{count(p.line)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
