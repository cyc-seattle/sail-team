import type { SyncOffering } from "@cyc-seattle/platform/planning";
import { describe, expect, it } from "vitest";
import {
  applyJobs,
  applyOrder,
  blockGroups,
  describeRow,
  scheduleText,
  sessionGroups,
  sessionsOutside,
  syncGroups,
  termGroups,
  ticked,
  type SyncNames,
  type SyncRow,
} from "../src/model/plan-sync";

// The plan-to-catalog sync's review (cyc-seattle/platform#395). Every figure is made up.

const offering = (id: string, fields: Partial<SyncOffering> = {}): SyncOffering => ({
  id,
  product_id: "guppies",
  session_id: null,
  name: "Week 1",
  clubspot_camp_id: "summer-camp",
  starts_on: "2027-06-21",
  ends_on: "2027-06-25",
  capacity: 12,
  price_cents: 39_500,
  archived_at: null,
  confirmed_count: 0,
  term_id: "summer",
  ...fields,
});

const names: SyncNames = {
  products: [
    { id: "guppies", name: "Guppies", program_area_id: "summer" },
    { id: "j-pod", name: "J-Pod", program_area_id: "doublehanded" },
    { id: "storage", name: "Boat storage", program_area_id: null },
  ],
  areas: [
    { id: "summer", name: "Summer" },
    { id: "doublehanded", name: "Doublehanded" },
  ],
  camps: [{ id: "summer-camp", name: "2027 Summer Sailing Camps" }],
  planSessions: [{ id: "plan-week-9", name: "Week 9", starts_on: "2027-08-16" }],
  planOfferings: [{ id: "p9", product_id: "guppies", plan_session_id: "plan-week-9" }],
  terms: [],
  sessions: [],
};

const empty = { fields: [], term: null, schedule: null, adds: [], changes: [], archives: [], skipped: [] };

describe("the sync's review", () => {
  const difference = {
    terms: [],
    sessions: [],
    makes: [],
    blocked: [],
    offerings: [
      {
        ...empty,
        offering: offering("week-2", { name: "Week 2", starts_on: "2027-06-28" }),
        plan_offering_id: "p2",
        fields: [{ field: "price_cents" as const, plan: 39_500, catalog: 37_500 }],
      },
      {
        ...empty,
        offering: offering("week-1"),
        plan_offering_id: "p1",
        skipped: [{ plan_activity_id: "a", date: "2027-06-21" }],
      },
      {
        ...empty,
        offering: offering("spring", { product_id: "j-pod", name: "Spring", clubspot_camp_id: null }),
        plan_offering_id: "p3",
        adds: [{ plan_activity_id: "b", date: "2027-03-02", start_time: "16:00:00", end_time: "19:00:00" }],
      },
    ],
    archives: [offering("week-10", { name: "Week 10", starts_on: "2027-08-23", confirmed_count: 4 })],
    blocks: [],
    blockWarnings: [],
  };

  it("groups by program area, then Clubspot camp, then offering by its first day", () => {
    const groups = syncGroups(difference, names);
    expect(
      groups.map((g) => [g.area?.name, g.camps.map((f) => [f.camp?.name ?? null, f.offerings.map((o) => o.label)])]),
    ).toEqual([
      ["Doublehanded", [[null, ["J-Pod Spring"]]]],
      ["Summer", [["2027 Summer Sailing Camps", ["Guppies Week 1", "Guppies Week 2", "Guppies Week 10"]]]],
    ]);
  });

  it("ticks every row to start with, but an archive of an offering with registrations, and a skipped activity", () => {
    const rows = syncGroups(difference, names).flatMap((g) =>
      g.camps.flatMap((f) => f.offerings.flatMap((o) => o.rows)),
    );
    expect([...ticked(rows)].sort()).toEqual(["spring:add:2027-03-02:16:00:00", "week-2:price_cents"]);
  });

  it("says what each row does in words", () => {
    const rows = syncGroups(difference, names).flatMap((g) =>
      g.camps.flatMap((f) => f.offerings.flatMap((o) => o.rows)),
    );
    expect(rows.map((r) => describeRow(r))).toEqual([
      { action: "Add", what: "Tue, Mar 2, 4 pm–7 pm" },
      { action: "Skipped", what: "Mon, Jun 21: no start or end time" },
      { action: "Change", what: "Price: $375 → $395" },
      {
        action: "Archive",
        what: "Offering not in the plan in force. 4 registered.",
      },
    ]);
  });
});

describe("the sync's new sessions and offerings", () => {
  const week9 = {
    key: "Week 9|2027-08-16|2027-08-20",
    plan_session_ids: ["plan-week-9", "doublehanded-week-9"],
    name: "Week 9",
    starts_on: "2027-08-16",
    ends_on: "2027-08-20",
  };
  const difference = {
    terms: [],
    sessions: [
      { kind: "make" as const, planned: week9 },
      {
        kind: "conflict" as const,
        session: {
          id: "week-1",
          name: "Week 1",
          starts_on: "2027-06-21",
          ends_on: "2027-06-25",
          clubspot_camp_id: null,
          archived_at: null,
        },
        planned: [
          {
            ...week9,
            plan_session_ids: ["plan-week-1"],
            name: "Week 1",
            starts_on: "2027-06-21",
            ends_on: "2027-06-25",
          },
          {
            ...week9,
            plan_session_ids: ["doublehanded-week-1"],
            name: "Week 1",
            starts_on: "2027-06-21",
            ends_on: "2027-06-24",
          },
        ],
      },
    ],
    makes: [
      {
        kind: "make" as const,
        plan_offering_id: "p9",
        product_id: "guppies",
        session: { make: week9.key },
        capacity: 12,
        price_cents: 39_500,
        term: { term_id: "summer" },
        schedule: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start_time: "09:00:00", end_time: "15:00:00" })),
        adds: [],
        skipped: [],
      },
    ],
    blocked: [],
    offerings: [],
    archives: [],
    blocks: [],
    blockWarnings: [],
  };

  it("lists each session to make or in dispute, and names a new offering by its planned session", () => {
    expect(sessionGroups(difference).map((g) => [g.label, g.rows.map((r) => describeRow(r).action)])).toEqual([
      ["Week 9, Mon, Aug 16 to Fri, Aug 20", ["Add"]],
      ["Week 1, Mon, Jun 21 to Fri, Jun 25", ["Can't sync"]],
    ]);
  });

  it("shows a new session in the offering it's for, and only a session with no offering on its own", () => {
    const groups = syncGroups(difference, names);
    expect(groups[0]!.camps[0]!.offerings.map((o) => [o.label, o.rows.map((r) => describeRow(r))])).toEqual([
      [
        "Guppies Week 9",
        [
          { action: "Add", what: "Session: Week 9, Aug 16–20" },
          { action: "Add", what: "Offering: 12 sailors · $395 · Mon–Fri 9 am–3 pm" },
        ],
      ],
    ]);
    expect(sessionsOutside(difference, groups, names).map((g) => g.label)).toEqual([
      "Week 1, Mon, Jun 21 to Fri, Jun 25",
    ]);
  });

  it("says what each session sells, by program area", () => {
    const withStorage = {
      ...names,
      planOfferings: [
        ...names.planOfferings,
        { id: "p-storage", product_id: "storage", plan_session_id: "doublehanded-week-9" },
        { id: "p-jpod", product_id: "j-pod", plan_session_id: "doublehanded-week-9" },
      ],
    };
    expect(sessionGroups(difference, withStorage)[0]!.what).toBe("Boat storage; Doublehanded: J-Pod; Summer: Guppies");
    expect(sessionGroups(difference, names)[0]!.what).toBe("Summer: Guppies");
  });

  it("ticks a make, but not a session in dispute", () => {
    expect([...ticked(sessionGroups(difference).flatMap((g) => g.rows))]).toEqual([`session:make:${week9.key}`]);
  });

  it("applies sessions first, so a new offering finds its new session", () => {
    const rows = [
      { kind: "make-offering", id: "o" },
      { kind: "make-session", id: "s" },
    ] as SyncRow[];
    expect(applyOrder(rows).map((r) => r.id)).toEqual(["s", "o"]);
  });
});

// Terms come first (cyc-seattle/platform#457).
describe("the sync's terms", () => {
  const fall = {
    id: "fall",
    year: 2027,
    name: "Fall",
    starts_on: "2027-09-01",
    ends_on: "2027-11-22",
    archived_at: null,
  };
  const planned = (plan_term_id: string, name: string | null) => ({
    plan_term_id,
    year: 2027,
    name,
    starts_on: "2027-09-01",
    ends_on: "2027-11-30",
  });
  const difference = {
    terms: [
      {
        kind: "make" as const,
        planned: { ...planned("plan-year", null), starts_on: "2027-01-01", ends_on: "2027-12-31" },
      },
      {
        kind: "link" as const,
        planned: planned("plan-fall", "Fall"),
        term: fall,
        fields: [{ field: "ends_on" as const, plan: "2027-11-30", catalog: "2027-11-22" }],
      },
    ],
    sessions: [],
    makes: [],
    blocked: [],
    offerings: [
      {
        ...empty,
        offering: offering("week-2", { term_id: "summer" }),
        plan_offering_id: "p2",
        term: { plan: { term_id: "fall" }, catalog: "summer" },
      },
    ],
    archives: [],
    blocks: [],
    blockWarnings: [],
  };
  const withTerms: SyncNames = {
    ...names,
    year: 2027,
    terms: [fall, { ...fall, id: "summer", name: "Summer" }],
    planTerms: [{ id: "plan-year", name: null }],
  };

  it("names each term with its year, and shows a link's date changes beside it", () => {
    const groups = termGroups(difference);
    expect(groups.map((g) => [g.label, g.rows.map((r) => describeRow(r))])).toEqual([
      ["2027, Fri, Jan 1 to Fri, Dec 31", [{ action: "Add", what: "Term" }]],
      [
        "2027 Fall, Wed, Sep 1 to Tue, Nov 30",
        [
          { action: "Link", what: "Term" },
          { action: "Change", what: "Last day: Mon, Nov 22 → Tue, Nov 30" },
        ],
      ],
    ]);
  });

  it("shows an offering whose term changes", () => {
    const [area] = syncGroups(difference, withTerms);
    const rows = area!.camps[0]!.offerings[0]!.rows;
    expect(rows.map((r) => describeRow(r))).toEqual([{ action: "Change", what: "Term: 2027 Summer → 2027 Fall" }]);
  });

  it("applies terms first, then sessions, so what's made in them finds them", () => {
    const rows = [
      ...syncGroups(difference, withTerms)[0]!.camps[0]!.offerings[0]!.rows,
      ...termGroups(difference)[1]!.rows,
    ];
    expect(applyOrder(rows).map((r) => r.kind)).toEqual(["link-term", "term-field", "offering-term"]);
  });
});

describe("the sync's activity blocks", () => {
  const tuesday = { id: "tuesday", date: "2027-06-22", name: "Tuesday", archived_at: null };
  const practice = (offering_id: string, date: string) => ({
    activity_id: `${offering_id}-${date}`,
    offering_id,
    date,
    start_time: "09:00:00",
  });
  const difference = {
    terms: [],
    sessions: [],
    makes: [],
    blocked: [],
    offerings: [],
    archives: [],
    blocks: [
      { kind: "archive" as const, block: { ...tuesday, id: "gone", date: "2027-06-25", name: null } },
      {
        kind: "change" as const,
        plan_block_id: "plan-tuesday",
        block: { ...tuesday, archived_at: "x" },
        name: "Guppies Tuesday",
        restore: true,
        joins: [practice("week-1", "2027-06-22")],
        leaves: [practice("week-2", "2027-06-23")],
      },
      {
        kind: "make" as const,
        plan_block_id: "plan-monday",
        date: "2027-06-21",
        name: "Guppies Monday",
        activities: [practice("week-1", "2027-06-21")],
      },
    ],
    blockWarnings: [
      {
        plan_block_id: "plan-monday",
        date: "2027-06-21",
        name: "Guppies Monday",
        activities: [{ plan_activity_id: "a", date: "2027-06-23" }],
      },
    ],
  };
  const withOfferings = { ...names, offerings: [offering("week-1"), offering("week-2", { name: "Week 2" })] };

  it("groups by block, by day, and says what each row does, naming each activity by its offering", () => {
    expect(blockGroups(difference).map((g) => [g.label, g.rows.map((r) => describeRow(r, withOfferings))])).toEqual([
      [
        "Guppies Monday, Mon, Jun 21",
        [
          { action: "Add", what: "Activity block: Guppies Week 1, 9 am" },
          { action: "Check", what: "The plan has activities in this activity block on another day: Wed, Jun 23." },
        ],
      ],
      [
        "Guppies Tuesday, Tue, Jun 22",
        [
          { action: "Bring back", what: "Activity block the plan in force still has" },
          { action: "Change", what: "Name: Tuesday → Guppies Tuesday" },
          { action: "Add", what: "Guppies Week 1, Tue, Jun 22, 9 am" },
          { action: "Remove", what: "Guppies Week 2, Wed, Jun 23, 9 am" },
        ],
      ],
      ["Fri, Jun 25", [{ action: "Archive", what: "Activity block not in the plan in force." }]],
    ]);
  });

  it("ticks every row but a warning", () => {
    const rows = blockGroups(difference).flatMap((g) => g.rows);
    expect(rows.filter((r) => !ticked(rows).has(r.id)).map((r) => r.kind)).toEqual(["block-warning"]);
  });

  it("applies blocks last, once the activities they hold are in the catalog", () => {
    const rows = [
      { kind: "make-block", id: "b" },
      { kind: "add-activity", id: "a" },
      { kind: "make-session", id: "s" },
    ] as SyncRow[];
    expect(applyOrder(rows).map((r) => r.id)).toEqual(["s", "a", "b"]);
  });

  it("applies an offering's new activities as one job, in stages that wait for the one before", () => {
    const rows = [
      { kind: "add-activity", id: "a1", offering_id: "o1" },
      { kind: "make-block", id: "b" },
      { kind: "add-activity", id: "a2", offering_id: "o1" },
      { kind: "add-activity", id: "c1", offering_id: "o2" },
      { kind: "field", id: "f", offering_id: "o1" },
      { kind: "make-session", id: "s" },
    ] as SyncRow[];
    expect(applyJobs(rows).map((jobs) => jobs.map((job) => job.map((r) => r.id)))).toEqual([
      [["s"]],
      [["a1", "a2"], ["c1"], ["f"]],
      [["b"]],
    ]);
  });
});

describe("a schedule in words", () => {
  it("puts days at the same times together, and three or more in a row as a range", () => {
    expect(
      scheduleText([
        { weekday: 2, start_time: "16:15:00", end_time: "19:30:00" },
        { weekday: 4, start_time: "16:15:00", end_time: "19:30:00" },
        { weekday: 6, start_time: "10:00:00", end_time: "14:00:00" },
      ]),
    ).toBe("Tue & Thu 4:15 pm–7:30 pm, Sat 10 am–2 pm");
    expect(
      scheduleText([1, 2, 3, 4, 5].map((weekday) => ({ weekday, start_time: "09:00:00", end_time: "15:00:00" }))),
    ).toBe("Mon–Fri 9 am–3 pm");
    expect(scheduleText([])).toBe("none");
  });
});
