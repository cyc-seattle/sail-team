import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

/** Whether a program area's money shows the net, or a bonus base in its place. */
export type ReportView = "net" | "bonus";

/**
 * Switches Offerings and Revenue and expenses between the net and a bonus base, both at once, where a program has a
 * bonus.
 */
export function ViewSwitch({ view, onChange }: { view: ReportView; onChange: (view: ReportView) => void }) {
  return (
    <ToggleGroup
      value={[view]}
      // Choosing the one already chosen leaves it chosen.
      onValueChange={(next: string[]) => next[0] && onChange(next[0] as ReportView)}
      variant="outline"
      size="sm"
      aria-label="Show the net or a bonus base"
    >
      <ToggleGroupItem value="net">Net</ToggleGroupItem>
      <ToggleGroupItem value="bonus">Bonus base</ToggleGroupItem>
    </ToggleGroup>
  );
}
