import { programColor } from "@cyc-seattle/platform/planning";
import { Fragment, type CSSProperties } from "react";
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
  partWithin,
  formatLength,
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
const hourName = (h: number) => (h === 0 ? "12 AM" : h === 12 ? "12 PM" : h > 12 ? `${h - 12} PM` : `${h} AM`);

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
 * across the free columns beside it, so a setup before the camps spans them all. A column of only activities with no
 * offering, such as the powerboats the camps share, is half as wide. Those that start together keep the order given.
 */
function columnsOf(list: DayActivity[]): Map<string, { left: number; width: number }> {
  const overlap = (x: DayActivity, y: DayActivity) => x.from < y.to && y.from < x.to;
  const column = new Map<string, number>();
  for (const a of [...list].sort((x, y) => x.from - y.from)) {
    let c = 0;
    while (list.some((b) => column.get(b.key) === c && overlap(a, b))) {
      c++;
    }
    column.set(a.key, c);
  }
  const columns = Math.max(1, ...[...column.values()].map((c) => c + 1));
  const spans = new Map(
    list.map((a) => {
      const c = column.get(a.key)!;
      let span = 1;
      while (c + span < columns && !list.some((b) => column.get(b.key) === c + span && overlap(a, b))) {
        span++;
      }
      return [a.key, { column: c, span }];
    }),
  );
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

        <div className="relative overflow-hidden rounded-lg border bg-card" style={{ height: hours.length * HOUR }}>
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
                    return (
                      <ActivityBox
                        key={a.key}
                        activity={a}
                        offering={a.offering_id === null ? undefined : offerings.get(a.offering_id)}
                        program={a.offering_id === null ? null : programOf(a.offering_id)}
                        // A block of one is drawn as its activity, whose name is the block's.
                        warnings={framed ? [] : own}
                        style={{
                          ...colorOf(p.block.key, a.offering_id),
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
 * One activity on the day: its program, then its session (or for one with no offering its kind, or Shared), its times
 * on a line of their own, its participants, and its staff and boats, one to a line. An offering's is a pale wash of its
 * program's color with a bar of it; setup, clean up and travel are hatched; Shared is grey. One too short to show more
 * than its name and times shows just those. Every one opens on hover to all of it, for what doesn't fit.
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
  const own = distinct(warnings);
  const worst = worstOf(own);
  // It opens on hover already, so its mark is just an icon, and its list is in what opens.
  const mark = worst && (
    <>
      <SeverityIcon severity={worst} className="size-3" />
      <span className="sr-only">, {warningCount(own)}</span>
    </>
  );
  const around = AROUND.has(a.kind);
  const name = program ?? (around ? kindLabel(a.kind) : "Shared");
  const times = timeSpan(a.start_time, a.end_time);
  const length = a.to - a.from;
  const short = length < SHORT;
  const shared = program === null && !around;
  const className = cn(
    "absolute overflow-hidden rounded-sm px-1 py-0.5 text-left leading-snug",
    around
      ? "border border-dashed border-(--program)/60 bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--program)_14%,var(--background))_0_6px,color-mix(in_oklab,var(--program)_28%,var(--background))_6px_8px)] text-foreground"
      : shared
        ? "border border-(--program)/60 bg-[color-mix(in_oklab,var(--program)_18%,var(--background))] text-foreground"
        : "border-l-4 border-(--program) bg-[color-mix(in_oklab,var(--program)_8%,var(--background))] text-foreground",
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
  const parts = (className?: string) =>
    a.parts.length > 0 && (
      <ul aria-label="Staff and boats" className={className}>
        {a.parts.map((part) => (
          <li key={part} className="truncate">
            <Part part={part} activity={a} />
          </li>
        ))}
      </ul>
    );
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={100}
        nativeButton={false}
        render={<div />}
        className={cn(
          className,
          "cursor-default outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          short && "flex items-center py-0 leading-none",
        )}
        style={style}
      >
        {short ? (
          <span className="flex min-w-0 items-center gap-1">
            <span className="truncate">
              {label} {times}
            </span>
            {mark}
          </span>
        ) : (
          <>
            <span className={cn("flex min-w-0 items-center gap-1", !around && "text-sm")}>
              <span className="truncate">{label}</span>
              {mark}
            </span>
            {what && <span className="block truncate text-muted-foreground">{what}</span>}
            {/* Muted only on a program's pale wash: Shared's grey is too dark for it. */}
            <span className={cn("block truncate", program !== null && !around && "text-muted-foreground")}>
              {times}
            </span>
            {participants && <span className="block truncate">{participants}</span>}
            {parts(
              cn(
                "mt-1",
                !around && "border-t border-(--program)/30 pt-1",
                program !== null && !around && "text-muted-foreground",
              ),
            )}
          </>
        )}
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        className="w-auto max-w-xs text-xs"
        aria-label={`${program !== null && around ? `${name} · ${kindLabel(a.kind)}` : name}${a.continued ? " · Continued" : ""}, ${times}`}
      >
        <p>{label}</p>
        {what && <p>{what}</p>}
        <p>{times}</p>
        {participants && <p>{participants}</p>}
        {a.parts.length > 0 ? parts("mt-1") : <p className="text-muted-foreground">No staff or boats</p>}
        {own.length > 0 && <WarningList warnings={own} className="mt-2 border-t pt-2" />}
      </PopoverContent>
    </Popover>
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

/**
 * One of an activity's staff or boats, with a clock when it's a position paid by the hour. One on the activity for less
 * than all of it has its own times under it, after a bar of the activity's time with its own part solid.
 */
function Part({ part, activity: a }: { part: string; activity: DayActivity }) {
  const own = a.times?.[part];
  return (
    <>
      {part}
      {a.hourly?.includes(part) && (
        <>
          {" "}
          <span title="Paid by the hour" className="inline-flex align-middle">
            <Clock aria-hidden className="size-3" />
            <span className="sr-only">, paid by the hour</span>
          </span>
        </>
      )}
      {own && a.start_time && a.end_time && (
        <OwnTimes activity={{ start_time: a.start_time, end_time: a.end_time }} own={own} />
      )}
    </>
  );
}

/** A part's own times, after a bar of its activity's time, dashed, with the part's own time solid inside it. */
function OwnTimes({
  activity,
  own,
}: {
  activity: { start_time: string; end_time: string };
  own: { start_time: string; end_time: string };
}) {
  const { before, after, length } = partWithin(activity, own);
  const missed = [
    before > 0 && `starts ${formatLength(before)} in`,
    after > 0 && `ends ${formatLength(after)} early`,
  ].filter(Boolean);
  return (
    <span className="block truncate pl-3">
      <svg aria-hidden viewBox="0 0 24 6" className="mr-1 inline h-2 w-8 align-middle">
        <rect
          x="0.5"
          y="0.5"
          width="23"
          height="5"
          rx="1.5"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeDasharray="1.5 1"
        />
        <rect
          x={(before / length) * 24}
          y="0"
          width={((length - before - after) / length) * 24}
          height="6"
          rx="1.5"
          fill="currentColor"
        />
      </svg>
      <span className="sr-only">, </span>
      {timeSpan(own.start_time, own.end_time)}
      {missed.length > 0 && <span className="sr-only">, {missed.join(", ")}</span>}
    </span>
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
