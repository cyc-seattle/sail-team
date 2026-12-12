import { describe, expect, it } from "vitest";
import {
  blockName,
  blocksOn,
  counted,
  formatLength,
  lanes,
  partWithin,
  runsOf,
  weekDays,
  scheduleOf,
  weeksOf,
  type ScheduleBlock,
} from "../src/model/schedule.ts";

const activity = (key: string, offering: string, start: string, end = "12:00:00", parts: string[] = []) => ({
  key,
  offering_id: offering,
  kind: "practice" as const,
  start_time: start,
  end_time: end,
  parts,
});
const block = (date: string, parts: string[], ...activities: ReturnType<typeof activity>[]): ScheduleBlock => ({
  key: `b ${date} ${activities.map((a) => a.offering_id).join()}`,
  date,
  name: "Morning dock",
  activities: activities.map((a, i) => (i === 0 ? { ...a, parts } : a)),
});
const shared = ["3 Instructors", "2 RIBs", "6 Sailqubes"];
const week1 = ["2027-06-21", "2027-06-22", "2027-06-23"].map((d) =>
  block(d, shared, activity(`g ${d}`, "Guppies 1", "09:00:00"), activity(`o ${d}`, "Sea Otters 1", "09:00:00")),
);
const week2 = [
  block("2027-06-28", ["2 Instructors", "2 RIBs", "6 Sailqubes"], activity("g2a", "Guppies 2", "09:00:00")),
  block("2027-06-29", ["2 Instructors", "2 RIBs", "6 Sailqubes"], activity("g2b", "Guppies 2", "09:00:00")),
  block("2027-06-30", [], activity("g2c", "Guppies 2", "09:00:00")),
];

describe("counted", () => {
  it("says how many, as one or as many", () => {
    expect(counted(1, "RIBs")).toBe("1 RIB");
    expect(counted(2, "RIBs")).toBe("2 RIBs");
    expect(counted(3, "Coach")).toBe("3 Coaches");
    expect(counted(14, "Opti")).toBe("14 Optis");
  });
});

describe("blockName", () => {
  it("is none when it only repeats its date and names already on the page", () => {
    const known = ["Doublehanded", "J-Pod", "J-Pod Spring"];
    expect(blockName("J-Pod 2027-03-02", "2027-03-02", known)).toBeNull();
    expect(blockName("Morning dock 2027-03-02", "2027-03-02", known)).toBe("Morning dock");
    expect(blockName("J-Pod and K-Pod together", "2027-03-02", known)).toBe("J-Pod and K-Pod together");
  });
});

describe("scheduleOf", () => {
  it("lists each block by date, each activity with what it's given, and an activity in no block on its own", () => {
    const row = (key: string, start: string, block_id: string | null, offering_id: string | null = "o") => ({
      id: key,
      offering_id,
      block_id,
      date: "2027-03-02",
      kind: "practice" as const,
      start_time: start,
      end_time: "18:00:00",
    });
    const schedule = scheduleOf(
      [{ id: "b", date: "2027-03-02", name: "Tuesday practice" }],
      [row("late", "17:00:00", null), row("a", "16:00:00", "b"), row("lost", "16:00:00", null, null)],
      {
        staff: [
          { activity_id: "a", staff_level: null, position: "Head Coach", count: 1, pay: "hourly" },
          { activity_id: "a", staff_level: "Coach", position: null, count: 2, pay: null },
        ],
        boats: [
          { activity_id: "a", boat_class: "420", max_capacity: 2, count: 3, provider: null },
          { activity_id: "a", boat_class: "420", max_capacity: 2, count: 3, provider: "Participants" },
          { activity_id: "a", boat_class: "RIB", max_capacity: 0, count: 1, provider: null },
          { activity_id: "a", boat_class: "RIB", max_capacity: 0, count: 1, provider: "Regatta host" },
        ],
        costs: [
          { activity_id: "a", name: "Van rental", amount_cents: 40_000, at: null },
          { activity_id: "a", name: "Food", amount_cents: 45_050, at: null },
          {
            activity_id: "a",
            name: "Hotel",
            amount_cents: 90_000,
            at: { quantity: 6, unit: "nights", rate_cents: 15_000 },
          },
        ],
      },
    );
    // An activity with no offering and no block has no one to show it for.
    expect(schedule.map((b) => [b.name, b.activities.map((a) => [a.key, a.parts])])).toEqual([
      [
        "Tuesday practice",
        [
          [
            "a",
            [
              "1 Head Coach",
              "2 Coaches",
              "1 powerboat",
              "3 420s",
              "1 powerboat from Regatta host",
              "3 420s from Participants",
              "Food $450.50",
              "Hotel $900 (6 nights × $150)",
              "Van rental $400",
            ],
          ],
        ],
      ],
      [null, [["late", []]]],
    ]);
    // A position paid by the hour is marked, not worded.
    expect(schedule[0]?.activities[0]?.hourly).toEqual(["1 Head Coach"]);
    expect(schedule[0]?.activities[0]?.times).toBeUndefined();
  });

  it("gives the times of the staff and boats on an activity for less than all of it", () => {
    const row = { id: "a", offering_id: "o", block_id: "x", date: "2027-03-02", kind: "practice" as const };
    const at = { start_time: "16:30:00", end_time: "19:30:00" };
    const [block] = scheduleOf([{ id: "x", date: "2027-03-02", name: null }], [{ ...row, ...at }], {
      staff: [
        // Leaves an hour early; an empty start is the activity's.
        { activity_id: "a", staff_level: "Coach", position: null, count: 1, pay: null, end_time: "18:30:00" },
        // Its own times, but the activity's, written without seconds.
        { activity_id: "a", staff_level: "Instructor", position: null, count: 2, pay: null, start_time: "16:30" },
      ],
      boats: [
        {
          activity_id: "a",
          boat_class: "RIB",
          max_capacity: 0,
          count: 2,
          provider: null,
          start_time: "17:00:00",
          end_time: "19:00:00",
        },
        { activity_id: "a", boat_class: "FJ", max_capacity: 2, count: 6, provider: null },
      ],
      costs: [],
    });
    expect(block?.activities[0]?.times).toEqual({
      "1 Coach": { start_time: "16:30:00", end_time: "18:30:00" },
      "2 powerboats": { start_time: "17:00:00", end_time: "19:00:00" },
    });
  });
});

describe("partWithin", () => {
  const practice = { start_time: "16:30:00", end_time: "19:30:00" };

  it("is the minutes a part misses at the start and the end, of the activity's", () => {
    expect(partWithin(practice, { start_time: "17:00:00", end_time: "19:00:00" })).toEqual({
      before: 30,
      after: 30,
      length: 180,
    });
    expect(partWithin(practice, { start_time: "16:30:00", end_time: "18:30:00" })).toEqual({
      before: 0,
      after: 60,
      length: 180,
    });
  });

  it("counts times outside the activity as its start or end", () => {
    expect(partWithin(practice, { start_time: "16:00:00", end_time: "20:00:00" })).toEqual({
      before: 0,
      after: 0,
      length: 180,
    });
    // One that ends before it starts covers none of it.
    expect(partWithin(practice, { start_time: "18:00:00", end_time: "17:00:00" })).toEqual({
      before: 90,
      after: 90,
      length: 180,
    });
  });

  it("works past midnight", () => {
    const overnight = { start_time: "22:00:00", end_time: "02:00:00" };
    expect(partWithin(overnight, { start_time: "23:00:00", end_time: "01:00:00" })).toEqual({
      before: 60,
      after: 60,
      length: 240,
    });
  });
});

describe("formatLength", () => {
  it("says minutes as people do", () => {
    expect(formatLength(30)).toBe("30 minutes");
    expect(formatLength(60)).toBe("1 hour");
    expect(formatLength(121)).toBe("2 hours 1 minute");
  });
});

describe("scheduleOf's parts", () => {
  it("lists an activity's parts the same way whatever order they come in", () => {
    const row = { id: "a", offering_id: "o", date: "2027-07-05", kind: "practice" as const };
    const at = { start_time: null, end_time: null };
    const boats = [
      { activity_id: "a", boat_class: "Qube", max_capacity: 1, count: 1, provider: null },
      { activity_id: "a", boat_class: "Harpoon", max_capacity: 6, count: 2, provider: null },
    ];
    const partsOf = (order: typeof boats) =>
      scheduleOf([{ id: "x", date: "2027-07-05", name: null }], [{ ...row, ...at, block_id: "x" }], {
        staff: [],
        boats: order,
        costs: [],
      })[0]?.activities[0]?.parts;
    expect(partsOf(boats)).toEqual(partsOf([...boats].reverse()));
  });

  it("lists other providers' boats after the club's own, with who provides them", () => {
    const row = { id: "a", offering_id: "o", date: "2027-07-05", kind: "practice" as const };
    const at = { start_time: null, end_time: null };
    const [block] = scheduleOf([{ id: "x", date: "2027-07-05", name: null }], [{ ...row, ...at, block_id: "x" }], {
      staff: [{ activity_id: "a", staff_level: "Coach", position: null, count: 2, pay: null }],
      boats: [
        { activity_id: "a", boat_class: "Opti", max_capacity: 1, count: 6, provider: null },
        { activity_id: "a", boat_class: "RIB", max_capacity: 0, count: 2, provider: null },
        { activity_id: "a", boat_class: "RIB", max_capacity: 0, count: 1, provider: "Sail Co" },
        { activity_id: "a", boat_class: "420", max_capacity: 2, count: 2, provider: "Sail Co" },
      ],
      costs: [],
    });
    expect(block?.activities[0]?.parts).toEqual([
      "2 Coaches",
      "2 powerboats",
      "6 Optis",
      "1 powerboat from Sail Co",
      "2 420s from Sail Co",
    ]);
  });
});

describe("weeks and days", () => {
  it("lists every week from the first block's to the last's, each Monday to Sunday", () => {
    expect(weeksOf([...week1, ...week2])).toEqual(["2027-06-21", "2027-06-28"]);
    expect(weekDays("2027-06-28")).toEqual([
      "2027-06-28",
      "2027-06-29",
      "2027-06-30",
      "2027-07-01",
      "2027-07-02",
      "2027-07-03",
      "2027-07-04",
    ]);
  });

  it("joins consecutive weeks into runs", () => {
    expect(runsOf([5, 1, 2, 3, 2])).toEqual([
      [1, 3],
      [5, 5],
    ]);
  });

  it("puts overlapping spans in rows of their own", () => {
    const spans = [
      { key: "spring", from: 0, to: 4 },
      { key: "clinic", from: 2, to: 2 },
      { key: "fall", from: 6, to: 9 },
    ];
    expect(lanes(spans).map((l) => l.map((s) => s.key))).toEqual([["spring", "fall"], ["clinic"]]);
  });
});

describe("blocksOn", () => {
  const overnight = block("2027-07-21", [], activity("night", "Teen Adventure 1", "16:30:00", "09:00:00"));
  const day = (date: string) =>
    blocksOn([overnight, ...week2], date).flatMap((b) =>
      b.activities.map((a) => ({ key: a.key, from: a.from, to: a.to, continued: a.continued })),
    );

  it("runs an activity past midnight to the end of its day, then from the top of the next", () => {
    expect(day("2027-07-21")).toEqual([{ key: "night", from: 16 * 60 + 30, to: 24 * 60, continued: false }]);
    expect(day("2027-07-22")).toEqual([{ key: "night", from: 0, to: 9 * 60, continued: true }]);
    expect(day("2027-07-23")).toEqual([]);
  });

  it("keeps an activity within its day as it is", () => {
    expect(day("2027-06-28")).toEqual([{ key: "g2a", from: 9 * 60, to: 12 * 60, continued: false }]);
    expect(day("2027-06-29")).toEqual([{ key: "g2b", from: 9 * 60, to: 12 * 60, continued: false }]);
  });
});
