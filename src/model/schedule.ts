// A program area's schedule: its blocks, and its weeks and days.
import type { PlanActivity } from "@cyc-seattle/platform/planning";
import { formatCents } from "./money.ts";

/** One activity on a program area's schedule. */
export interface ScheduledActivity {
  key: string;
  /** None for an activity its block's offerings share, such as their setup. */
  offering_id: string | null;
  kind: PlanActivity["kind"];
  start_time: string | null;
  end_time: string | null;
  /** Its staff, then its boats: the club's own, then other providers', each as people say it, such as "3 Instructors". */
  parts: string[];
  /** Which of its parts are paid by the hour, such as a salaried position coaching at an hourly rate. */
  hourly?: string[];
  /** The times of those of its parts on it for only some of its time, such as RIBs out for less than a practice. */
  times?: Record<string, { start_time: string; end_time: string }>;
}

/**
 * A block on a date: activities whose offerings share the costs of the ones with no offering. An activity in no block
 * has one of its own, with no name.
 */
export interface ScheduleBlock {
  key: string;
  date: string;
  name: string | null;
  activities: ScheduledActivity[];
}

type BlockRow = { id: string; date: string; name: string | null };
type ActivityRow = Pick<PlanActivity, "id" | "offering_id" | "block_id" | "date" | "kind" | "start_time" | "end_time">;

/** When a staff or boat row is on its activity; an empty time is the activity's start or end. */
interface RowTimes {
  start_time?: string | null;
  end_time?: string | null;
}

/** What each activity is given, with the names of the levels, positions and boat classes it uses. */
export interface BlockParts {
  staff: ({
    activity_id: string;
    staff_level: string | null;
    position: string | null;
    count: number;
    pay: string | null;
  } & RowTimes)[];
  boats: ({
    activity_id: string;
    boat_class: string;
    /** Its class's sailor seats: 0 is a powerboat. */
    max_capacity: number;
    count: number;
    /** Who provides them, such as a regatta host, or none for the club's own boats. */
    provider: string | null;
  } & RowTimes)[];
  /** Its other costs, such as food or a van: a quantity at one of the year's rates, or the whole amount entered. */
  costs: {
    activity_id: string;
    name: string;
    amount_cents: number;
    at: { quantity: number; unit: string; rate_cents: number } | null;
  }[];
}

/** What each kind of activity is called. */
const KINDS: Record<PlanActivity["kind"], string> = {
  practice: "Practice",
  regatta: "Regatta",
  clinic: "Clinic",
  travel: "Travel",
  setup: "Setup",
  clean_up: "Clean up",
};

/** A kind of activity in words: "Clean up". */
export const kindLabel = (kind: PlanActivity["kind"]) => KINDS[kind] ?? kind;

const amount = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
/** Cents as dollars, without cents when they're whole: "$900", "$0.70". */
const dollars = (cents: number) => formatCents(cents, cents % 100 === 0);

/** A name as many: "Opti" → "Optis", "Coach" → "Coaches"; one already plural stays. */
const plural = (name: string) => (/s$/.test(name) ? name : /(ch|sh|x)$/.test(name) ? `${name}es` : `${name}s`);
/** A name as one: "Optis" → "Opti". */
const singular = (name: string) => name.replace(/([^s])s$/, "$1");

/** A count of something, as people say it: "1 Opti", "3 Instructors". */
export const counted = (n: number, name: string) => `${amount(n)} ${n === 1 ? singular(name) : plural(name)}`;

/**
 * A block's name without its date, or none when the rest only repeats names already on the page: "Morning dock
 * 2027-06-21" is "Morning dock", and "J-Pod 2027-03-02" is none. `known` is those names: the program area's, its
 * programs' and its offerings'.
 */
export function blockName(name: string, date: string, known: string[]): string | null {
  const own = name.split(date).join("").replace(/\s+/g, " ").trim();
  let rest = own;
  for (const k of [...known].sort((a, b) => b.length - a.length)) {
    rest = rest.split(k).join("");
  }
  return /[\p{L}\p{N}]/u.test(rest) ? own : null;
}

/** A program area's activities by date and start time, each in its block, with the offerings they belong to. */
export function scheduleOf(blocks: BlockRow[], activities: ActivityRow[], parts: BlockParts): ScheduleBlock[] {
  const byStart = (a: ScheduledActivity, b: ScheduledActivity) =>
    (a.start_time ?? "").localeCompare(b.start_time ?? "") || (a.offering_id ?? "").localeCompare(b.offering_id ?? "");
  // A plan's powerboats are interchangeable, and not every one is of the class it names, such as RIB.
  const boatName = (b: BlockParts["boats"][number]) => (b.max_capacity === 0 ? "powerboat" : b.boat_class);
  const staffName = (s: BlockParts["staff"][number]) =>
    s.position ? counted(s.count, s.position) : counted(s.count, s.staff_level ?? "staff");
  const boatsName = (b: BlockParts["boats"][number]) =>
    b.provider === null ? counted(b.count, boatName(b)) : `${counted(b.count, boatName(b))} from ${b.provider}`;
  // Each kind sorted, so blocks with the same parts list them alike, whatever order Directus returns them in.
  const partsOf = (id: string) => [
    ...parts.staff
      .filter((s) => s.activity_id === id)
      .map(staffName)
      .sort(),
    ...parts.boats
      .filter((b) => b.activity_id === id && b.provider === null)
      .map(boatsName)
      .sort(),
    ...parts.boats
      .filter((b) => b.activity_id === id && b.provider !== null && b.count > 0)
      .map(boatsName)
      .sort(),
    ...parts.costs
      .filter((c) => c.activity_id === id)
      .map(
        (c) =>
          `${c.name} ${dollars(c.amount_cents)}${c.at ? ` (${amount(c.at.quantity)} ${c.at.unit} × ${dollars(c.at.rate_cents)})` : ""}`,
      )
      .sort(),
  ];
  // Only the rows whose times differ from their activity's, by part.
  const timesOf = (a: ActivityRow): Pick<ScheduledActivity, "times"> => {
    if (!a.start_time || !a.end_time) {
      return {};
    }
    const times: NonNullable<ScheduledActivity["times"]> = {};
    const own = (name: string, row: RowTimes) => {
      const start_time = row.start_time ?? a.start_time!;
      const end_time = row.end_time ?? a.end_time!;
      if (minutesOf(start_time) !== minutesOf(a.start_time!) || minutesOf(end_time) !== minutesOf(a.end_time!)) {
        times[name] = { start_time, end_time };
      }
    };
    parts.staff.filter((s) => s.activity_id === a.id).forEach((s) => own(staffName(s), s));
    parts.boats.filter((b) => b.activity_id === a.id && b.count > 0).forEach((b) => own(boatsName(b), b));
    return Object.keys(times).length > 0 ? { times } : {};
  };
  const scheduled = (a: ActivityRow): ScheduledActivity => ({
    key: a.id,
    offering_id: a.offering_id,
    kind: a.kind,
    start_time: a.start_time,
    end_time: a.end_time,
    parts: partsOf(a.id),
    hourly: parts.staff
      .filter((s) => s.activity_id === a.id && s.position && s.pay === "hourly")
      .map((s) => counted(s.count, s.position!)),
    ...timesOf(a),
  });
  const shared: ScheduleBlock[] = blocks.map((b) => {
    const own = activities
      .filter((a) => a.block_id === b.id)
      .map(scheduled)
      .sort(byStart);
    return { key: b.id, date: b.date, name: b.name, activities: own };
  });
  const blockIds = new Set(blocks.map((b) => b.id));
  // An activity with no offering belongs to its block, so with none it has no one to show it for.
  const alone: ScheduleBlock[] = activities
    .filter((a) => (!a.block_id || !blockIds.has(a.block_id)) && a.offering_id !== null)
    .map((a) => ({ key: a.id, date: a.date, name: null, activities: [scheduled(a)] }));
  const first = (b: ScheduleBlock) => b.activities[0]?.start_time ?? "";
  return [...shared, ...alone]
    .filter((b) => b.activities.length > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || first(a).localeCompare(first(b)) || a.key.localeCompare(b.key));
}

const day = (date: string) => new Date(`${date}T00:00:00Z`);
const isoOf = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (date: string, n: number) => isoOf(new Date(day(date).getTime() + n * 86_400_000));

/** The Monday of a date's week, as `YYYY-MM-DD`. */
export const weekOf = (date: string) => addDays(date, -((day(date).getUTCDay() + 6) % 7));

const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
const time = (t: string) => clock.format(new Date(`1970-01-01T${t.slice(0, 5)}:00Z`));
/** An activity's part of one day, in minutes from that day's midnight. */
export interface DayActivity extends ScheduledActivity {
  from: number;
  to: number;
  /** It began the day before and runs past midnight. */
  continued: boolean;
}

/** A block's part of one day. */
export interface DayBlock extends Omit<ScheduleBlock, "activities"> {
  activities: DayActivity[];
}

const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const overnight = (a: Pick<ScheduledActivity, "start_time" | "end_time">) =>
  a.start_time !== null && a.end_time !== null && minutesOf(a.end_time) < minutesOf(a.start_time);

/**
 * A day's blocks. An activity that ends before it starts, such as an overnight from 4:30 PM to 9:00 AM, runs past
 * midnight: it fills the rest of its day, and goes on from the top of the next, under the same key. One with no times
 * is 9:00 AM to noon.
 */
export function blocksOn(blocks: ScheduleBlock[], date: string): DayBlock[] {
  const before = addDays(date, -1);
  const carried = blocks
    .filter((b) => b.date === before)
    .flatMap((b): DayBlock[] => {
      const over = b.activities.filter(overnight);
      return over.length === 0
        ? []
        : [
            {
              ...b,
              date,
              activities: over.map((a) => ({
                ...a,
                from: 0,
                to: minutesOf(a.end_time!),
                continued: true,
              })),
            },
          ];
    });
  const own = blocks
    .filter((b) => b.date === date)
    .map((b) => ({
      ...b,
      activities: b.activities.map((a) => ({
        ...a,
        from: a.start_time ? minutesOf(a.start_time) : 9 * 60,
        to: overnight(a) ? 24 * 60 : a.end_time ? minutesOf(a.end_time) : 12 * 60,
        continued: false,
      })),
    }));
  return [...carried, ...own];
}

/** A span of time of day: "9:00 AM–12:00 PM", or none when either end is missing. */
export const timeSpan = (start: string | null, end: string | null) =>
  start && end ? `${time(start)}–${time(end)}` : null;

/**
 * How much of its activity a part with its own times misses, in minutes: at the start, at the end, and of the activity
 * in all. Past midnight too. Times outside the activity's count as its start or end, as the engine counts them.
 */
export function partWithin(
  activity: { start_time: string; end_time: string },
  own: { start_time: string; end_time: string },
): { before: number; after: number; length: number } {
  const start = minutesOf(activity.start_time);
  const end = minutesOf(activity.end_time) + (overnight(activity) ? 24 * 60 : 0);
  // In an activity past midnight, a time before its start is the next morning.
  const at = (t: string) =>
    Math.min(Math.max(minutesOf(t) + (end > 24 * 60 && minutesOf(t) < start ? 24 * 60 : 0), start), end);
  const from = at(own.start_time);
  const to = Math.max(at(own.end_time), from);
  return { before: from - start, after: end - to, length: end - start };
}

/** Minutes as people say them: "30 minutes", "1 hour", "1 hour 15 minutes". */
export function formatLength(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const unit = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  return [h > 0 && unit(h, "hour"), (m > 0 || h === 0) && unit(m, "minute")].filter(Boolean).join(" ");
}

const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
/** A day without its year: "Jul 12". */
export const formatShortDay = (date: string) => shortDay.format(day(date));

/** The Mondays from the first block's week to the last's, with every week between. */
export function weeksOf(blocks: ScheduleBlock[]): string[] {
  if (blocks.length === 0) {
    return [];
  }
  const weeks: string[] = [];
  for (let w = weekOf(blocks[0]!.date); w <= weekOf(blocks.at(-1)!.date); w = addDays(w, 7)) {
    weeks.push(w);
  }
  return weeks;
}

/** A day's parts, for a column's two-line heading: "Jul" or "Tue" over "13". */
export const monthOf = (date: string) => day(date).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
export const weekdayOf = (date: string) => day(date).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
export const dayOf = (date: string) => String(day(date).getUTCDate());

/** A day in full, for its details: "Tuesday, July 13". */
export const longDay = (date: string) =>
  day(date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

/** A week's seven days, Monday to Sunday. */
export const weekDays = (week: string) => Array.from({ length: 7 }, (_, i) => addDays(week, i));

/** Positions as runs of consecutive ones, each its first and last: [1, 2, 3, 5] → [[1, 3], [5, 5]]. */
export function runsOf(positions: number[]): [number, number][] {
  const runs: [number, number][] = [];
  for (const p of [...new Set(positions)].sort((a, b) => a - b)) {
    const last = runs.at(-1);
    if (last && p === last[1] + 1) {
      last[1] = p;
    } else {
      runs.push([p, p]);
    }
  }
  return runs;
}

/** Spans in as few rows as fit, each row's in order, none overlapping. */
export function lanes<T extends { from: number; to: number }>(spans: T[]): T[][] {
  const out: T[][] = [];
  for (const span of [...spans].sort((a, b) => a.from - b.from)) {
    const lane = out.find((l) => l.at(-1)!.to < span.from);
    if (lane) {
      lane.push(span);
    } else {
      out.push([span]);
    }
  }
  return out;
}
