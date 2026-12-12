import { programColor } from "@cyc-seattle/platform/planning";
import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  AROUND,
  numberedOfferings,
  type NumberedOffering,
  type PlanWarning,
  type ReportOffering,
} from "@/model/reports";
import { daylightOn, formatMinutes, type Daylight } from "@/model/daylight";
import { distinct, placeOf, warningCount, worstOf } from "@/model/warnings";
import {
  blocksOn,
  dayOf,
  formatShortDay,
  kindLabel,
  lanes,
  longDay,
  monthOf,
  allOnWater,
  offWaterOf,
  onWaterOf,
  runsOf,
  timeSpan,
  weekDays,
  weekdayOf,
  weekOf,
  weeksOf,
  type DayActivity,
  type DayBlock,
  type ScheduleBlock,
} from "@/model/schedule";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Clock, Sunrise, Sunset } from "lucide-react";
import { SeverityIcon, WarningList, WarningMark } from "../warning-mark";
import { SpanGrid, type SpanRow } from "./span-grid";

/** A program area on the calendar: its report's key, its name, its blocks and its offerings. */
export interface CalendarArea {
  key: string;
  name: string;
  blocks: ScheduleBlock[];
  offerings: ReportOffering[];
}

export interface PlanCalendarProps {
  areas: CalendarArea[];
  /** The days CSC is closed. */
  closedDays: { date: string; name: string }[];
  /** The day shown, or the first with an activity. */
  day: string | null;
  onDayChange: (day: string) => void;
  /** The engine's warnings; those about a day show on it. */
  warnings?: PlanWarning[];
  /** The chosen day's heading: h2 on the Calendar, h3 in a program area's report, under its own section. */
  dayHeading?: "h2" | "h3";
}

const HOUR = 56;
// 24 is the midnight at the end of a day with an overnight.
const hourName = (h: number) => (h % 24 === 0 ? "12 AM" : h === 12 ? "12 PM" : h > 12 ? `${h - 12} PM` : `${h} AM`);

/** A block on the chosen day: its times, and its place across the day, as fractions of its width. */
interface Placed {
  block: DayBlock;
  start: number;
  end: number;
  left: number;
  width: number;
  /** It starts in the last or first minutes of another block, so it's drawn over that block, a little in. */
  over: boolean;
}

/** Blocks that overlap by this many minutes or fewer don't share the day's width. */
const BRIEF = 60;
/** How far in a block drawn over another starts, as a share of its column, so the one under it shows its name. */
const INDENT = 0.1;

/**
 * Each block's place across the day. Blocks that run at the same time sit side by side, but one that only touches
 * another for a few minutes, such as an evening that starts during the camps' clean up, keeps its column and is drawn
 * over it, a little in, so the camps aren't halved.
 */
function placeBlocks(blocks: DayBlock[]): Placed[] {
  const placed: (Placed & { column: number; indent: number })[] = [];
  const timed = blocks
    .map((block) => ({
      block,
      start: Math.min(...block.activities.map((a) => a.from)),
      end: Math.max(...block.activities.map((a) => a.to)),
    }))
    .sort((a, b) => a.start - b.start || a.block.key.localeCompare(b.block.key));
  for (const p of timed) {
    const overlap = (q: { start: number; end: number }) => Math.min(p.end, q.end) - Math.max(p.start, q.start);
    let column = 0;
    while (placed.some((q) => q.column === column && overlap(q) > BRIEF)) {
      column++;
    }
    const under = placed.filter((q) => q.column === column && overlap(q) > 0);
    // In from the one it's drawn over, so each one under it still shows its name.
    const indent = under.length === 0 ? 0 : Math.max(...under.map((q) => q.indent)) + INDENT;
    placed.push({ ...p, column, indent, over: under.length > 0, left: 0, width: 0 });
  }
  const columns = Math.max(1, ...placed.map((p) => p.column + 1));
  return placed.map((p) => ({ ...p, left: (p.column + p.indent) / columns, width: (1 - p.indent) / columns }));
}

/** Shorter than this, an activity's staff and boats don't fit in it, so they open from it instead. */
const SHORT = 45;
/** Room above a block for its name. */
const NAMED = 18;

/** The gap between two activities, across or down, so a block reads as one grid. */
const GAP = 2;
/** The least an activity is drawn tall, so a 15-minute setup or clean up still reads as its name and times. */
const LEAST = 20;

/**
 * Each of a block's activities' top and bottom, in pixels down the day. One too short for its name grows to LEAST: up
 * when it starts the block, as a setup does, so it never runs over what follows it, and down otherwise.
 */
function heightsOf(list: DayActivity[], top: (m: number) => number): Map<string, { y0: number; y1: number }> {
  const start = Math.min(...list.map((a) => a.from));
  return new Map(
    list.map((a) => {
      const y0 = top(a.from);
      const y1 = top(a.to);
      if (y1 - y0 - GAP >= LEAST) {
        return [a.key, { y0, y1 }];
      }
      return [a.key, a.from === start && list.length > 1 ? { y0: y1 - LEAST - GAP, y1 } : { y0, y1: y0 + LEAST + GAP }];
    }),
  );
}

/**
 * Each of a block's activities' place across it, as fractions of its width: side by side with those it overlaps, and
 * across the free columns beside it, so a setup before the camps spans them all. A team's own setup or clean up is in
 * its practice's column, as wide, right above or below it. A column of only activities with no offering, such as the
 * powerboats the camps share, is half as wide. Those that start together keep the order given.
 */
function columnsOf(list: DayActivity[]): Map<string, { left: number; width: number }> {
  const overlap = (x: DayActivity, y: DayActivity) => x.from < y.to && y.from < x.to;
  // A team's setup or clean up, with the practice it's before or after: the nearest of its offering's that day.
  const practiceOf = new Map(
    list.flatMap((a) => {
      if ((a.kind !== "setup" && a.kind !== "clean_up") || a.offering_id === null) {
        return [];
      }
      const gap = (p: DayActivity) => Math.abs(a.kind === "setup" ? p.from - a.to : a.from - p.to);
      const practice = list
        .filter((p) => p.offering_id === a.offering_id && !AROUND.has(p.kind))
        .sort((x, y) => gap(x) - gap(y))[0];
      return practice ? [[a.key, practice] as const] : [];
    }),
  );
  const column = new Map<string, number>();
  for (const a of [...list].filter((a) => !practiceOf.has(a.key)).sort((x, y) => x.from - y.from)) {
    let c = 0;
    while (list.some((b) => column.get(b.key) === c && overlap(a, b))) {
      c++;
    }
    column.set(a.key, c);
  }
  practiceOf.forEach((p, key) => column.set(key, column.get(p.key)!));
  const columns = Math.max(1, ...[...column.values()].map((c) => c + 1));
  const spansOf = new Map(
    list.map((a) => {
      const c = column.get(a.key)!;
      let span = 1;
      while (c + span < columns && !list.some((b) => column.get(b.key) === c + span && overlap(a, b))) {
        span++;
      }
      return [a.key, { column: c, span }];
    }),
  );
  const spans = new Map(list.map((a) => [a.key, spansOf.get(practiceOf.get(a.key)?.key ?? a.key)!]));
  const weights = Array.from({ length: columns }, (_, c) =>
    list.every((a) => spans.get(a.key)!.column !== c || spans.get(a.key)!.span > 1 || a.offering_id === null) ? 0.5 : 1,
  );
  const total = weights.reduce((x, y) => x + y, 0);
  const sum = (from: number, to: number) => weights.slice(from, to).reduce((x, y) => x + y, 0) / total;
  return new Map(
    list.map((a) => {
      const { column: c, span } = spans.get(a.key)!;
      return [a.key, { left: sum(0, c), width: sum(c, c + span) }];
    }),
  );
}

/**
 * Every program area's calendar together: each offering over its weeks, its programs in shades of its area's color, then
 * a chosen day's activities at their times, in their blocks, each with its staff and boats.
 */
export function PlanCalendar({
  areas,
  closedDays,
  day,
  onDayChange,
  warnings = [],
  dayHeading: DayHeading = "h3",
}: PlanCalendarProps) {
  const shown = [...areas].sort((a, b) => a.name.localeCompare(b.name));
  const all = shown.flatMap((a) => a.blocks).sort((a, b) => a.date.localeCompare(b.date));
  const weeks = weeksOf(all);
  const today = day ?? all[0]?.date ?? null;
  const dayWarnings = distinct(warnings.filter((w) => placeOf(w) === "day" && shown.some((a) => a.key === w.area)));
  const warningsOn = (d: string) => dayWarnings.filter((w) => w.date === d);

  // Each week's participants: every offering with an activity that week, at its target enrollment.
  const participants = (a: CalendarArea) =>
    weeks.map((w) =>
      a.offerings
        .filter((o) => a.blocks.some((b) => weekOf(b.date) === w && b.activities.some((x) => x.offering_id === o.key)))
        .reduce((total, o) => total + o.estimated, 0),
    );
  const counts = (key: string, perWeek: number[], strong = false): SpanRow["spans"] =>
    perWeek.flatMap((n, i) =>
      n === 0
        ? []
        : [
            {
              key: `${key} ${i}`,
              from: i,
              to: i,
              label: `${n} participants`,
              content: <span className="w-full text-center">{n}</span>,
              // Full ink: muted words over the chosen week's shading would lose their contrast.
              className: cn("text-xs tabular-nums", strong && "font-medium"),
            },
          ],
    );
  const byArea = new Map(shown.map((a) => [a.key, participants(a)]));

  const offerings = new Map<string, NumberedOffering>();
  const colors = new Map<string, CSSProperties>();
  const rows = shown.flatMap((a): SpanRow[] => {
    const groups = numberedOfferings(a.offerings);
    return [
      { key: a.key, name: a.name, heading: true, spans: counts(a.key, byArea.get(a.key)!) },
      ...groups.flatMap(({ program, offerings: own }) => {
        // Keyed by area too: two areas can run programs of the same name. A program the catalog doesn't know falls back to
        // its name, so it still keeps one color.
        const style = {
          "--program": programColor({ id: own[0]?.program_id ?? program, color: own[0]?.program_color ?? null }),
        } as CSSProperties;
        colors.set(`${a.key} ${program}`, style);
        own.forEach((o) => offerings.set(o.key, o));
        const spans = own.flatMap((o) =>
          runsOf(
            a.blocks
              .filter((b) => b.activities.some((x) => x.offering_id === o.key))
              .map((b) => weeks.indexOf(weekOf(b.date))),
          ).map(([from, to]) => ({
            key: `${o.key} ${from}`,
            from,
            to,
            label: o.label,
            style,
            className:
              "bg-(--program) px-1 text-xs font-medium whitespace-nowrap text-(--program-foreground) tabular-nums",
            content: (
              <span className="truncate">
                <span className="sr-only">{o.label}: </span>
                {to > from && <span aria-hidden>{o.own} · </span>}
                {o.estimated} of {o.capacity}
              </span>
            ),
          })),
        );
        return lanes(spans).map((lane, i) => ({
          key: `${a.key} ${program} ${i}`,
          name:
            i === 0 ? (
              <span className="flex items-center gap-2 truncate" title={program}>
                <span
                  aria-hidden
                  style={style}
                  className="inline-block size-2.5 shrink-0 rounded-[3px] bg-(--program)"
                />
                <span className="truncate">{program}</span>
              </span>
            ) : null,
          spans: lane,
        }));
      }),
    ];
  });
  // One area's own row already says it.
  if (shown.length > 1) {
    rows.unshift({
      key: "all-programs",
      name: "All programs",
      heading: true,
      spans: counts(
        "all-programs",
        weeks.map((_, i) => shown.reduce((total, a) => total + byArea.get(a.key)![i]!, 0)),
        true,
      ),
    });
  }
  const areaOf = new Map(shown.flatMap((a) => a.blocks.map((b) => [b.key, a.key])));
  // An activity with no offering has no program to take a color from.
  const colorOf = (blockKey: string, offeringKey: string | null) =>
    (offeringKey === null ? undefined : colors.get(`${areaOf.get(blockKey)} ${offerings.get(offeringKey)?.program}`)) ??
    ({ "--program": "var(--program-none)" } as CSSProperties);

  if (!today || weeks.length === 0) {
    return <p className="text-sm text-muted-foreground">No activities yet</p>;
  }

  const days = weekDays(weekOf(today));
  const closedOn = (d: string) => closedDays.find((c) => c.date === d);
  const placed = placeBlocks(blocksOn(all, today));
  // An hour more when a block's name, or a short setup drawn taller above it, would be cut off.
  const first = Math.max(
    0,
    Math.floor(Math.min(8 * 60, ...placed.map((p) => p.start - (p.block.activities.length > 1 ? 30 : 0))) / 60),
  );
  const last = Math.ceil(Math.max(20 * 60, ...placed.map((p) => p.end + 10)) / 60);
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const top = (m: number) => ((m - first * 60) / 60) * HOUR;
  const programOf = (key: string) => offerings.get(key)?.program ?? key;
  // Side by side in the year's order: by program, in the catalog's order, then by start. One with no offering comes
  // first, so the powerboats the camps share stay at their left.
  const rank = new Map([...offerings.keys()].map((k, i) => [k, i]));
  const rankOf = (a: DayActivity) => (a.offering_id === null ? -1 : (rank.get(a.offering_id) ?? rank.size));
  const ordered = (list: DayActivity[]) => [...list].sort((x, y) => x.from - y.from || rankOf(x) - rankOf(y));
  const choose = (d: string) => onDayChange(d);
  const closed = closedOn(today);
  const light = daylightOn(today);
  // Platform names a block's shortage by its block's id, or a lone activity's (cyc-seattle/platform#535).
  const ownOf = (block: DayBlock) =>
    warningsOn(today).filter((w) => w.subject === block.key || block.activities.some((a) => a.key === w.subject));
  // The rest are the day's, such as the organization's boats running short, so they're beside its date.
  const ofDay = warningsOn(today).filter((w) => !placed.some((p) => ownOf(p.block).includes(w)));
  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <SpanGrid
          label="Year"
          columnWidth="4rem"
          columns={weeks.map((w, i) => ({
            key: w,
            name: `Week of ${formatShortDay(w)}`,
            head: (
              <>
                {/* A line of its own in every week, so a month's first week lines up with the rest. */}
                <span className="block h-4 text-xs text-muted-foreground">
                  {i === 0 || monthOf(w) !== monthOf(weeks[i - 1]!) ? monthOf(w) : null}
                </span>
                <span className="text-xs">{dayOf(w)}</span>
                <WeekMark warnings={dayWarnings.filter((x) => x.date && weekOf(x.date) === w)} />
              </>
            ),
          }))}
          rows={rows}
          chosen={weekOf(today)}
          onChoose={(w) => choose(all.find((b) => weekOf(b.date) === w)?.date ?? w)}
        />
      </div>

      <section aria-labelledby="calendar-day" className="grid gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <div role="group" aria-label="Day" className="flex gap-1">
            {days.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={d === today}
                onClick={() => choose(d)}
                className="grid w-12 cursor-pointer content-start justify-items-center rounded-md py-1 text-sm outline-none hover:bg-foreground/5 focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:bg-foreground aria-pressed:text-background"
              >
                <span className="text-xs">{weekdayOf(d)}</span> <span className="font-medium">{dayOf(d)}</span>
                {closedOn(d) && <span className="text-[0.625rem] leading-none"> Closed</span>}
                <DayMark warnings={warningsOn(d)} />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <DayHeading id="calendar-day" className="font-medium">
              {longDay(today)}
              {closed && <span className="font-normal text-muted-foreground"> · Closed for {closed.name}</span>}
            </DayHeading>
            <WarningMark warnings={ofDay} side="bottom" />
          </div>
        </div>

        {/* Not clipped, so an activity grown to show all of it can reach past the day's edge. */}
        <div className="relative rounded-lg border bg-card" style={{ height: hours.length * HOUR }}>
          <DaylightStrip light={light} from={first * 60} to={last * 60} top={top} />
          {hours.map((h, i) => (
            <div key={h} className="absolute inset-x-0 border-t first:border-t-0" style={{ top: i * HOUR }}>
              <span className="absolute top-1 left-2 text-xs text-muted-foreground">{hourName(h)}</span>
            </div>
          ))}
          {placed.length === 0 && (
            <p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
              No activities this day
            </p>
          )}
          <div className="absolute inset-y-0 right-2 left-16">
            {placed.map((p) => {
              const activities = ordered(p.block.activities);
              const programs = [
                ...new Set(activities.flatMap((a) => (a.offering_id === null ? [] : [programOf(a.offering_id)]))),
              ];
              // A block of one activity is drawn as just that activity, without its own name.
              const framed = p.block.activities.length > 1;
              const title = p.block.name ?? programs.join(" and ");
              const own = ownOf(p.block);
              const at = columnsOf(activities);
              const ys = heightsOf(activities, top);
              const y0 = Math.min(...[...ys.values()].map((y) => y.y0));
              const y1 = Math.max(...[...ys.values()].map((y) => y.y1));
              const inset = framed ? 4 : 0;
              // The room inside the block's frame, which its activities share.
              const room = `(100% - ${2 * inset}px)`;
              return (
                <div
                  key={p.block.key}
                  role="group"
                  aria-label={framed ? title : undefined}
                  className={cn(
                    "absolute text-xs",
                    framed && "rounded-md border bg-background shadow-xs",
                    p.over && "rounded-md shadow-md ring-2 ring-card",
                  )}
                  style={{
                    top: y0 - inset,
                    height: y1 - y0 + 2 * inset,
                    left: `calc(${p.left * 100}% + 2px)`,
                    width: `calc(${p.width * 100}% - 4px)`,
                  }}
                >
                  {framed && (
                    <span
                      // Opaque, over any activity or block it overlaps, so it stays readable.
                      className="absolute left-0 z-20 flex items-center gap-1 rounded-sm bg-card px-1"
                      style={{ top: -NAMED, height: NAMED, maxWidth: "100%" }}
                    >
                      <span aria-hidden className="truncate font-medium">
                        {title}
                      </span>
                      <WarningMark warnings={own} side="bottom" className="size-4 [&_svg]:size-3" />
                    </span>
                  )}
                  {activities.map((a) => {
                    const { left, width } = at.get(a.key)!;
                    const y = ys.get(a.key)!;
                    // A setup or clean up is the block's, even when it's one team's, which the practice under it says.
                    const of = a.kind === "setup" || a.kind === "clean_up" ? null : a.offering_id;
                    return (
                      <ActivityBox
                        key={a.key}
                        activity={a}
                        offering={of === null ? undefined : offerings.get(of)}
                        program={of === null ? null : programOf(of)}
                        // A block of one is drawn as its activity, whose name is the block's.
                        warnings={framed ? [] : own}
                        style={{
                          ...colorOf(p.block.key, of),
                          top: y.y0 - y0 + inset,
                          // Only its own time, so a short setup never runs under the activities after it.
                          height: y.y1 - y.y0 - GAP,
                          left: `calc(${room} * ${left} + ${inset}px)`,
                          width: `calc(${room} * ${width} - ${GAP}px)`,
                        }}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * One activity on the day: its program, then its session (or for one with no offering its kind, or Shared), its times,
 * and under them its time on the water when that differs, its participants, and its staff and boats, one to a line. An
 * offering's is a pale wash of its program's color with a bar of it down its left, solid while its boats are on the
 * water and pale off it; setup, clean up and travel are hatched; Shared is grey. One too short to show more than its
 * name and times shows just those. Every one grows in place, on hover or focus, to show all of it.
 */
function ActivityBox({
  activity: a,
  offering,
  program,
  warnings = [],
  style,
}: {
  activity: DayActivity;
  offering: NumberedOffering | undefined;
  program: string | null;
  /** Its block's warnings, when it's drawn as its block: marked after its name, and listed when it opens. */
  warnings?: PlanWarning[];
  style: CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const opening = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hovered = useRef(false);
  const hover = (on: boolean) => {
    hovered.current = on;
    clearTimeout(opening.current);
    opening.current = setTimeout(() => setOpen(on), on ? 100 : 50);
  };
  const own = distinct(warnings);
  const worst = worstOf(own);
  // It grows on hover already, so its mark is just an icon, and its list is in what it grows to.
  const mark = worst && (
    <>
      <SeverityIcon severity={worst} className="size-3" />
      <span className="sr-only">, {warningCount(own)}</span>
    </>
  );
  const around = AROUND.has(a.kind);
  const name = program ?? (around ? kindLabel(a.kind) : "Shared");
  const times = timeSpan(a.start_time, a.end_time);
  const onWater = onWaterOf(a);
  const waterTimes = onWater && !allOnWater(a) ? timeSpan(onWater.start_time, onWater.end_time) : null;
  const short = a.to - a.from < SHORT;
  const shared = program === null && !around;
  const look = cn(
    "rounded-sm px-1 py-0.5 text-left leading-snug text-foreground",
    around
      ? "border border-dashed border-(--program)/60 bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--program)_14%,var(--background))_0_6px,color-mix(in_oklab,var(--program)_28%,var(--background))_6px_8px)]"
      : shared
        ? "border border-(--program)/60 bg-[color-mix(in_oklab,var(--program)_18%,var(--background))]"
        : "bg-[color-mix(in_oklab,var(--program)_8%,var(--background))] pl-2",
  );
  const label = (
    <>
      <span className={program !== null && !around ? "font-semibold" : "font-medium"}>{name}</span>
      {program !== null && around && <> · {kindLabel(a.kind)}</>}
      {a.continued && <> · Continued</>}
    </>
  );
  // What it is under its name: its session, and its kind when it isn't a practice.
  const what =
    offering && !around ? [offering.own, ...(a.kind !== "practice" ? [kindLabel(a.kind)] : [])].join(" · ") : null;
  const participants = offering && !around ? `${offering.estimated} of ${offering.capacity} participants` : null;
  const line = (all: boolean) => cn("block", !all && "truncate");
  /** Its whole self, or as much as fits in its time on the day. */
  const bar = program !== null && !around && <WaterBar off={offWaterOf(a)} />;
  const clock = (
    <span aria-hidden className="mr-1 inline-block w-3 text-center">
      ◷
    </span>
  );
  const content = (all: boolean) => (
    <>
      {bar}
      <span className={cn("flex min-w-0 items-center gap-1", !around && "text-sm")}>
        <span className={cn(!all && "truncate")}>{label}</span>
        {mark}
      </span>
      {what && <span className={line(all)}>{what}</span>}
      {times && (
        <span className={line(all)}>
          {clock}
          {times}
        </span>
      )}
      {waterTimes && (
        <span className={line(all)}>
          <span aria-hidden className="mr-1 inline-block w-3 text-center">
            ≋
          </span>
          <span className="sr-only">On the water </span>
          {waterTimes}
        </span>
      )}
      {participants && <span className={line(all)}>{participants}</span>}
      {a.parts.length > 0 ? (
        <ul aria-label="Staff and boats" className={cn("mt-1", !around && "border-t border-(--program)/30 pt-1")}>
          {a.parts.map((part) => (
            <li key={part} className={cn(!all && "truncate")}>
              <Part part={part} hourly={a.hourly} />
            </li>
          ))}
        </ul>
      ) : (
        all && <span className="mt-1 block">No staff or boats</span>
      )}
      {all && own.length > 0 && <WarningList warnings={own} className="mt-2 border-t pt-2" />}
    </>
  );
  const id = useId();
  const [focused, setFocused] = useState(false);
  // Escape closes it from anywhere, so one grown by the pointer alone can be put away.
  useEffect(() => {
    if (!open) {
      return;
    }
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open]);
  const ariaLabel = `${program !== null && around ? `${name} · ${kindLabel(a.kind)}` : name}${a.continued ? " · Continued" : ""}, ${times}`;
  return (
    <>
      <div
        role="button"
        tabIndex={0}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        className={cn(
          "absolute cursor-default overflow-hidden outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          look,
          short && "flex items-center py-0 leading-none",
        )}
        style={style}
        onMouseEnter={() => hover(true)}
        onMouseLeave={() => hover(false)}
        onClick={() => setOpen(true)}
        onFocus={(e) => {
          setFocused(e.currentTarget.matches(":focus-visible"));
          setOpen(true);
        }}
        // Not while the pointer's on it, so a click on what it grew to doesn't close it.
        onBlur={() => {
          setFocused(false);
          if (!hovered.current) {
            setOpen(false);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((was) => !was);
          }
        }}
      >
        {short ? (
          <span className="flex min-w-0 items-center gap-1">
            {bar}
            <span className="truncate">
              {label} {clock}
              {times}
            </span>
            {mark}
          </span>
        ) : (
          content(false)
        )}
      </div>
      {open && (
        <Grown
          id={id}
          label={ariaLabel}
          className={cn(
            "absolute z-40 shadow-lg ring-1 ring-foreground/10",
            look,
            "text-xs",
            // The ring the activity under it would show, which it covers.
            focused && "ring-[3px] ring-ring/50",
          )}
          style={{
            ...style,
            height: undefined,
            minHeight: style.height,
            width: undefined,
            minWidth: `max(${String(style.width)}, 16rem)`,
            maxWidth: "24rem",
          }}
          onHover={hover}
        >
          {content(true)}
        </Grown>
      )}
    </>
  );
}

/**
 * An activity grown in place over its neighbours to show all of it, moved up or left only as far as it must be to stay
 * on the screen.
 */
function Grown({
  id,
  label,
  className,
  style,
  onHover,
  children,
}: {
  id: string;
  label: string;
  className: string;
  style: CSSProperties;
  onHover: (on: boolean) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState({ x: 0, y: 0 });
  useLayoutEffect(() => {
    const r = ref.current!.getBoundingClientRect();
    setShift({
      x: Math.max(8 - r.left, Math.min(0, window.innerWidth - 8 - r.right)),
      y: Math.max(8 - r.top, Math.min(0, window.innerHeight - 8 - r.bottom)),
    });
  }, []);
  return (
    <div
      ref={ref}
      id={id}
      role="dialog"
      aria-label={label}
      className={className}
      style={{ ...style, transform: `translate(${shift.x}px, ${shift.y}px)` }}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
    >
      {children}
    </div>
  );
}

/** An offering's bar down the left of its activity: its program's color, pale before its boats go out and after they come in. */
function WaterBar({ off }: { off: { before: number; after: number } | null }) {
  return (
    <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-(--program)/30">
      <span
        className="absolute inset-x-0 bg-(--program)"
        style={{ top: `${(off?.before ?? 0) * 100}%`, bottom: `${(off?.after ?? 0) * 100}%` }}
      />
    </span>
  );
}

const LIGHT: [keyof Daylight, string][] = [
  ["nauticalDawn", "Nautical dawn"],
  ["dawn", "Civil dawn"],
  ["sunrise", "Sunrise"],
  ["sunset", "Sunset"],
  ["dusk", "Civil dusk"],
  ["nauticalDusk", "Nautical dusk"],
];

/**
 * The day's light beside its hours, where no block covers it: daylight from sunrise to sunset, fading to night at
 * nautical dawn and dusk, with a line across the day at sunrise and sunset. It opens to all six times.
 */
function DaylightStrip({
  light,
  from,
  to,
  top,
}: {
  light: Daylight;
  from: number;
  to: number;
  top: (m: number) => number;
}) {
  const at = (m: number) => `${((m - from) / (to - from)) * 100}%`;
  const civil = "color-mix(in oklab, var(--daylight), var(--night))";
  const background = `linear-gradient(to bottom, ${[
    `var(--night) ${at(light.nauticalDawn)}`,
    `${civil} ${at(light.dawn)}`,
    `var(--daylight) ${at(light.sunrise)}`,
    `var(--daylight) ${at(light.sunset)}`,
    `${civil} ${at(light.dusk)}`,
    `var(--night) ${at(light.nauticalDusk)}`,
  ].join(", ")})`;
  return (
    <>
      {(
        [
          [light.sunrise, Sunrise],
          [light.sunset, Sunset],
        ] as const
      ).map(
        ([m, Icon]) =>
          m > from &&
          m < to && (
            <Fragment key={m}>
              <div aria-hidden className="absolute right-0 left-12 border-t border-sun-line" style={{ top: top(m) }} />
              {/* Over the strip, so the line's end says which it is. */}
              <Icon
                aria-hidden
                className="pointer-events-none absolute left-[2.6rem] z-20 size-4 -translate-y-1/2 rounded-full bg-card p-0.5 text-muted-foreground"
                style={{ top: top(m) }}
              />
            </Fragment>
          ),
      )}
      <Popover>
        <PopoverTrigger
          openOnHover
          delay={100}
          aria-label="Daylight"
          // Over the hour lines, so the strip runs unbroken from top to bottom.
          className="group absolute inset-y-0 left-10 z-10 w-5 cursor-pointer outline-none"
        >
          <span
            className="absolute inset-y-0 right-0.5 w-2 group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50"
            style={{ background }}
          />
        </PopoverTrigger>
        <PopoverContent side="right" className="w-auto text-xs" aria-label="Daylight">
          <dl className="grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5">
            {LIGHT.map(([key, name]) => (
              <div key={key} className="contents">
                <dt className="text-muted-foreground">{name}</dt>
                <dd className="text-right tabular-nums">{formatMinutes(light[key])}</dd>
              </div>
            ))}
          </dl>
        </PopoverContent>
      </Popover>
    </>
  );
}

/** One of an activity's staff or boats, with a clock when it's a position paid by the hour. */
function Part({ part, hourly = [] }: { part: string; hourly?: string[] | undefined }) {
  if (!hourly.includes(part)) {
    return <>{part}</>;
  }
  return (
    <>
      {part}{" "}
      <span title="Paid by the hour" className="inline-flex align-middle">
        <Clock aria-hidden className="size-3" />
        <span className="sr-only">, paid by the hour</span>
      </span>
    </>
  );
}

/** A week's worst warning, under its day in the year's heading, or a blank of the same height. */
function WeekMark({ warnings }: { warnings: PlanWarning[] }) {
  const worst = worstOf(warnings);
  return (
    <span className="flex h-4 justify-center">
      {worst && (
        <>
          <span className="sr-only">, {warningCount(warnings)}</span>
          <SeverityIcon severity={worst} className="size-3" />
        </>
      )}
    </span>
  );
}

/** A day's worst warning, under its date. */
function DayMark({ warnings }: { warnings: PlanWarning[] }) {
  const worst = worstOf(warnings);
  if (!worst) {
    return null;
  }
  return (
    <>
      <span className="sr-only">, {warningCount(warnings)}</span>
      <SeverityIcon severity={worst} className="size-3" />
    </>
  );
}
