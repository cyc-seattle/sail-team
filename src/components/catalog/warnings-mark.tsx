import { SeverityIcon } from "@/components/plans/warning-mark";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { checkFieldLabels, differs, type Comparison, type Source } from "@/model/offering-checks";

const sources: { source: Source; label: string }[] = [
  { source: "plan", label: "Plan" },
  { source: "catalog", label: "Catalog" },
  { source: "clubspot", label: "Clubspot" },
];

/**
 * How an offering differs from its plan and from Clubspot, behind one warning icon: shown on hover, or on a tap. A
 * small table puts what the plan, the catalog and Clubspot each say side by side, the values that disagree with the
 * catalog's in the warning color, with anything else that differs under it. Nothing when nothing differs.
 */
export function WarningsMark({ comparison, label }: { comparison: Comparison; label: string }) {
  if (!differs(comparison)) {
    return null;
  }
  const rows = sources.filter(({ source }) => comparison.fields.some((f) => f.values[source] !== undefined));
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={100}
        aria-label={label}
        className="inline-flex size-5 shrink-0 cursor-default items-center justify-center rounded-full align-middle outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <SeverityIcon severity="warning" />
      </PopoverTrigger>
      <PopoverContent
        side="left"
        className="grid w-auto max-w-lg gap-2 font-normal whitespace-normal"
        aria-label={label}
      >
        {comparison.fields.length > 0 && (
          <Table aria-label="Differences">
            <TableHeader>
              <TableRow highlight={false}>
                <TableHead>
                  <span className="sr-only">Where</span>
                </TableHead>
                {comparison.fields.map((f) => (
                  <TableHead key={f.field}>{checkFieldLabels[f.field]}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ source, label: name }) => (
                <TableRow key={source} highlight={false}>
                  <TableHead scope="row">{name}</TableHead>
                  {comparison.fields.map((f) => {
                    const value = f.values[source];
                    const off = source !== "catalog" && value !== undefined && value !== f.values.catalog;
                    return (
                      <TableCell
                        key={f.field}
                        className={cn("whitespace-nowrap tabular-nums", off && "font-medium text-warning")}
                      >
                        {value ?? <span className="text-muted-foreground">–</span>}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {comparison.notes.length > 0 && (
          <ul className="grid gap-1 text-sm">
            {comparison.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
