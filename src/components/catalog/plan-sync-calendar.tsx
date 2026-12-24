import { programColor } from "@cyc-seattle/platform/planning";
import type { CSSProperties, ReactNode } from "react";
import { SpanGrid, type SpanRow } from "@/components/plans/reports/span-grid";
import { addDays } from "@/model/crew";
import { dayOf, formatShortDay, lanes, monthOf, weekOf } from "@/model/schedule";
import {
  offeringChange,
  type OfferingChange,
  type SyncAreaGroup,
  type SyncNames,
  type SyncOfferingGroup,
} from "@/model/plan-sync";
import { cn } from "@/lib/utils";

const CHANGES: Record<OfferingChange, { name: string; mark: string; className: string }> = {
  add: {
    name: "New",
    mark: "+",
    className: "bg-(--program) text-(--program-foreground)",
  },
  link: {
    name: "Link",
    mark: "=",
    className: "border border-(--program) bg-[color-mix(in_oklab,var(--program)_12%,var(--background))]",
  },
  change: {
    name: "Changed",
    mark: "~",
    className: "border border-dashed border-(--program) bg-[color-mix(in_oklab,var(--program)_22%,var(--background))]",
  },
  archive: {
    name: "Archive",
    mark: "−",
    className: "border border-dashed border-destructive text-destructive line-through",
  },
  blocked: {
    name: "Can't sync",
    mark: "!",
    className:
      "border border-dashed border-muted-foreground text-muted-foreground bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--muted)_6px_8px)]",
  },
};

/** The Mondays from the first week to the last, with every week between. */
function weeksBetween(first: string, last: string): string[] {
  const weeks: string[] = [];
  for (let w = weekOf(first); w <= weekOf(last); w = addDays(w, 7)) weeks.push(w);
  return weeks;
}

/** An offering's own name after its program's, such as "Week 9" of "Guppies Week 9". */
const ownName = (label: string, program: string) =>
  label.startsWith(`${program} `) ? label.slice(program.length + 1) : label;

/**
 * The sync's offerings on the year's weeks, like the plan's calendar: a row for each program under its program area, a
 * span for each offering over its weeks, marked new, linked, changed, archived, or can't sync. Choosing a week shows
 * only that week's offerings below it.
 */
export function PlanSyncCalendar({
  groups,
  names,
  week,
  onWeek,
}: {
  groups: SyncAreaGroup[];
  names: SyncNames;
  week: string | null;
  onWeek: (week: string | null) => void;
}) {
  const dated = (o: SyncOfferingGroup) => o.starts_on !== null;
  const all = groups.flatMap((g) => g.camps.flatMap((c) => c.offerings)).filter(dated);
  if (all.length === 0) return null;
  const first = all.map((o) => o.starts_on!).sort()[0]!;
  const last = all
    .map((o) => o.ends_on ?? o.starts_on!)
    .sort()
    .at(-1)!;
  const weeks = weeksBetween(first, last);
  const at = (date: string) => weeks.indexOf(weekOf(date));

  const rows = groups.flatMap((g): SpanRow[] => {
    const offerings = g.camps.flatMap((c) => c.offerings).filter(dated);
    if (offerings.length === 0) return [];
    const programs = new Map<string, SyncOfferingGroup[]>();
    for (const o of offerings) programs.set(o.product_id ?? "", [...(programs.get(o.product_id ?? "") ?? []), o]);
    const areaName = g.area?.name ?? "No program area";
    return [
      { key: areaName, name: areaName, heading: true, spans: [] },
      ...[...programs]
        .map(([id, own]) => ({ id, own, name: names.products.find((p) => p.id === id)?.name ?? "No program" }))
        .sort((a, b) => a.name.localeCompare(b.name))
        .flatMap(({ id, own, name }) => {
          const style = { "--program": programColor({ id: id || name, color: null }) } as CSSProperties;
          const spans = own.map((o) => {
            const change = CHANGES[offeringChange(o.rows)];
            const [from, to] = [at(o.starts_on!), at(o.ends_on ?? o.starts_on!)];
            return {
              key: o.key,
              from,
              to,
              label: `${change.name}: ${o.label}`,
              style,
              className: cn("px-1 text-xs font-medium whitespace-nowrap", change.className),
              content: (
                <span className="truncate">
                  <span className="sr-only">
                    {change.name}: {o.label}
                  </span>
                  {/* A week is too narrow for "Week 9": its number says it. */}
                  <span aria-hidden>
                    {change.mark} {from === to ? ownName(o.label, name).replace(/^Week /, "") : ownName(o.label, name)}
                  </span>
                </span>
              ),
            };
          });
          return lanes(spans).map((lane, i): SpanRow => ({
            key: `${areaName} ${id} ${i}`,
            name: i === 0 ? <ProgramName style={style}>{name}</ProgramName> : null,
            spans: lane,
          }));
        }),
    ];
  });

  return (
    <div className="grid gap-2">
      <SpanGrid
        label="Changes by week"
        columnWidth="2.5rem"
        columns={weeks.map((w, i) => ({
          key: w,
          name: `Week of ${formatShortDay(w)}`,
          head: (
            <>
              <span className="block h-4 text-xs text-muted-foreground">
                {i === 0 || monthOf(w) !== monthOf(weeks[i - 1]!) ? monthOf(w) : null}
              </span>
              <span className="text-xs">{dayOf(w)}</span>
            </>
          ),
        }))}
        rows={rows}
        chosen={week}
        onChoose={(w) => onWeek(w === week ? null : w)}
      />
      <ul aria-label="Key" className="flex flex-wrap gap-3 text-xs">
        {(Object.keys(CHANGES) as OfferingChange[]).map((k) => (
          <li key={k} className="flex items-center gap-1">
            <span
              aria-hidden
              style={{ "--program": "var(--program-none)" } as CSSProperties}
              className={cn("inline-grid h-4 w-6 place-items-center rounded-sm", CHANGES[k].className)}
            >
              {CHANGES[k].mark}
            </span>
            {CHANGES[k].name}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProgramName({ style, children }: { style: CSSProperties; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2 truncate">
      <span aria-hidden style={style} className="inline-block size-2.5 shrink-0 rounded-[3px] bg-(--program)" />
      <span className="truncate">{children}</span>
    </span>
  );
}
