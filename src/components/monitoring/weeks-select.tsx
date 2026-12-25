import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { monitoringWeeks, type MonitoringWeeks } from "@/directus/monitoring";

const names: Record<MonitoringWeeks, string> = {
  4: "Last 4 weeks",
  8: "Last 8 weeks",
  26: "Last 6 months",
  52: "Last year",
};

/** How far back a Monitoring page looks. */
export function WeeksSelect({
  weeks,
  onChange,
}: {
  weeks: MonitoringWeeks;
  onChange: (weeks: MonitoringWeeks) => void;
}) {
  return (
    <Select
      items={monitoringWeeks.map((w) => ({ value: w, label: names[w] }))}
      value={weeks}
      onValueChange={(value) => value && onChange(value)}
    >
      <SelectTrigger size="sm" aria-label="Dates">
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="end">
        {monitoringWeeks.map((w) => (
          <SelectItem key={w} value={w}>
            {names[w]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
