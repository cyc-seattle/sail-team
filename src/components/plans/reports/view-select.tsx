import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** Whether a program area's money shows the net, or a bonus base in its place. */
export type ReportView = "net" | "bonus";

const views: { value: ReportView; name: string }[] = [
  { value: "net", name: "Net" },
  { value: "bonus", name: "Bonus" },
];

/**
 * Switches Offerings and Revenue and expenses between the net and a bonus base, both at once, where a program has a
 * bonus. Named for what each ends on.
 */
export function ViewSelect({ view, onChange }: { view: ReportView; onChange: (view: ReportView) => void }) {
  return (
    <Select
      items={views.map((v) => ({ value: v.value, label: v.name }))}
      value={view}
      onValueChange={(value) => value && onChange(value as ReportView)}
    >
      <SelectTrigger size="sm" aria-label="Show the net or the bonus">
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="end">
        {views.map((v) => (
          <SelectItem key={v.value} value={v.value}>
            {v.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
