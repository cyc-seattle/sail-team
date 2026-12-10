import { describe, expect, it } from "vitest";
import {
  capitalList,
  defaultSort,
  netOf,
  nextSort,
  enrollment,
  lineAmounts,
  numberedOfferings,
  onWaterMinutes,
  reportOffering,
  fees,
  notesOf,
  yearOf,
  yearByReport,
  nonProgramOf,
  sortRows,
  activityOf,
  netOperatingIncomeOf,
  operationsSplit,
  programRows,
  type OverviewRow,
  type ReportOffering,
  withResults,
  byTermAndProgram,
  chargedToArea,
  explainedBy,
  pnlRows,
  areaTotal,
} from "../src/model/reports.ts";

const row = (name: string, revenue: number, offerings = 1): OverviewRow => ({
  report: name,
  name,
  revenue_cents: revenue,
  direct_cents: revenue / 2,
  indirect_cents: 0,
  offerings,
  sailors: 1,
  days: 1,
  sailor_days: 1,
});

describe("sortRows", () => {
  const rows = [row("Adventure", 100), row("Summer", 500), row("Doublehanded", 300)];

  it("opens by name, from A", () => {
    expect(sortRows(rows, defaultSort).map((r) => r.name)).toEqual(["Adventure", "Doublehanded", "Summer"]);
  });

  it("ranks by a figure, largest first", () => {
    expect(sortRows(rows, nextSort(defaultSort, "revenue_cents")).map((r) => r.name)).toEqual([
      "Summer",
      "Doublehanded",
      "Adventure",
    ]);
  });
});

describe("nextSort", () => {
  it("turns the same column around, and starts another from the largest", () => {
    expect(nextSort(defaultSort, "name")).toEqual({ key: "name", descending: true });
    expect(nextSort(defaultSort, "net_cents")).toEqual({ key: "net_cents", descending: true });
  });
});

describe("netOf", () => {
  it("takes direct and indirect costs from revenue", () => {
    expect(netOf({ revenue_cents: 100, direct_cents: 60, indirect_cents: 25 })).toBe(15);
  });
});

const offering = (program: string, session: string, starts_on: string): ReportOffering => ({
  key: `${program} ${session}`,
  program,
  session,
  starts_on,
  ends_on: starts_on,
  fee_cents: 0,
  estimated: 0,
  capacity: 0,
  days: 0,
  hours: 0,
  cogs_rate: null,
  note: null,
});

describe("numberedOfferings", () => {
  const inTerm = (program: string, session: string, starts_on: string, term_id: string, term: string | null) => ({
    ...offering(program, session, starts_on),
    key: `${program} ${session} ${starts_on}`,
    term_id,
    term,
  });

  it("labels each by program, then term, then session, as cyc-seattle/platform#457 names them, programs A to Z", () => {
    const groups = numberedOfferings([
      inTerm("K Pod", "Tuesdays & Wednesdays", "2026-09-08", "fall", "Fall"),
      inTerm("J Pod", "Mondays & Wednesdays", "2026-09-08", "fall", "Fall"),
      inTerm("J Pod", "Mondays & Wednesdays", "2026-03-09", "spring", "Spring"),
      inTerm("K Pod", "Tuesdays & Thursdays", "2026-09-08", "fall", "Fall"),
      inTerm("K Pod", "Tuesdays, Wednesdays or Thursdays", "2026-03-09", "spring", "Spring"),
      inTerm("Guppies Sailing", "Week 3", "2026-07-06", "summer", "Summer"),
      inTerm("Guppies Sailing", "Week 4", "2026-07-13", "summer", "Summer"),
      inTerm("Merchandise", "", "2026-01-01", "year", null),
    ]);
    expect(groups.map((g) => [g.program, g.offerings.map((o) => [o.own, o.label])])).toEqual([
      [
        "Guppies Sailing",
        [
          ["Week 3", "Guppies Sailing · Week 3"],
          ["Week 4", "Guppies Sailing · Week 4"],
        ],
      ],
      [
        "J Pod",
        [
          ["Spring", "J Pod · Spring"],
          ["Fall", "J Pod · Fall"],
        ],
      ],
      [
        "K Pod",
        [
          ["Spring", "K Pod · Spring"],
          ["Fall · Tuesdays & Thursdays", "K Pod · Fall · Tuesdays & Thursdays"],
          ["Fall · Tuesdays & Wednesdays", "K Pod · Fall · Tuesdays & Wednesdays"],
        ],
      ],
      ["Merchandise", [["Merchandise", "Merchandise"]]],
    ]);
  });

  it("puts programs in the catalog's sort order, then those with none A to Z, whenever they start", () => {
    const groups = numberedOfferings([
      { ...offering("Opti", "Week 1", "2027-06-21"), program_sort: 2 },
      { ...offering("Guppies", "Week 1", "2027-06-28"), program_sort: 1 },
      offering("Adult", "Week 1", "2027-05-01"),
    ]);
    expect(groups.map((g) => g.program)).toEqual(["Guppies", "Opti", "Adult"]);
  });

  it("adds the day they start to two that would share a label", () => {
    const groups = numberedOfferings([
      inTerm("Guppies", "Week 3", "2027-07-12", "summer", "Summer"),
      inTerm("Guppies", "Week 3", "2027-07-05", "summer", "Summer"),
    ]);
    expect(groups[0]?.offerings.map((o) => o.label)).toEqual(["Guppies · Week 3 · Jul 5", "Guppies · Week 3 · Jul 12"]);
  });
});

describe("fees", () => {
  const guppies = [
    { ...offering("Guppies", "Week 1", "2027-06-21"), fee_cents: 40_000, estimated: 5, days: 5, hours: 20 },
    { ...offering("Guppies", "Week 2", "2027-06-28"), fee_cents: 20_000, estimated: 5, days: 5, hours: 20 },
  ];

  it("averages each program's fees over its sailors, days and hours", () => {
    expect(fees(guppies)).toEqual([
      {
        name: "Guppies",
        per_offering_cents: 30_000,
        per_day_cents: 6_000,
        per_hour_cents: 1_500,
        cost_per_participant_cents: 0,
        cost_per_hour_cents: 0,
      },
    ]);
  });

  it("divides what the offerings cost, their indirect costs included, by their participants and their hours", () => {
    const costed = guppies.map((o) => ({ ...o, expense_cents: 150_000 }));
    expect(fees(costed)[0]).toMatchObject({ cost_per_participant_cents: 30_000, cost_per_hour_cents: 1_500 });
  });

  it("has no cost an hour for offerings with no hours on the water", () => {
    expect(fees(guppies.map((o) => ({ ...o, hours: 0 })))[0]!.cost_per_hour_cents).toBeNull();
  });

  it("lists programs A to Z", () => {
    const offerings = [
      { ...offering("Youth Intermediate", "Week 2", "2027-06-28") },
      { ...offering("Teen Sailing", "Week 1", "2027-06-21") },
      { ...offering("Youth Beginner", "Week 1", "2027-06-21") },
    ];
    expect(fees(offerings).map((f) => f.name)).toEqual(["Teen Sailing", "Youth Beginner", "Youth Intermediate"]);
  });
});

describe("yearOf", () => {
  const line = (fields: Partial<Parameters<typeof yearOf>[0][number]>) => ({
    key: "line",
    name: "Line",
    account_number: null,
    account_name: "Account",
    amount_cents: 100,
    revenue: false,
    capital: false,
    function: "program" as const,
    source: null,
    ...fields,
  });

  it("adds up revenue by source, net of cost of goods sold, expenses by function, and capital purchases", () => {
    expect(
      yearOf([
        line({ amount_cents: 500 }),
        line({ key: "pool:mg:insurance", amount_cents: 200, function: "management" }),
        line({ amount_cents: 70, function: "fundraising" }),
        line({ amount_cents: 1_000, revenue: true, function: null, source: "program_service_revenue" }),
        line({ amount_cents: 300, revenue: true, function: null, source: "contributions_and_grants" }),
        line({ amount_cents: 400, revenue: true, function: null, source: "other_revenue" }),
        // Cost of goods sold, on the organization's account for it, netted from other revenue.
        line({ amount_cents: 150, function: "program", cogs: true }),
        line({ amount_cents: 9_000, capital: true, function: null }),
      ]),
    ).toEqual({
      program_service_cents: 1_000,
      contributions_cents: 300,
      other_cents: 250,
      unclassified_cents: 0,
      program_cents: 500,
      management_cents: 200,
      fundraising_cents: 70,
      capital_purchases_cents: 9_000,
    });
  });

  it("keeps revenue on an account with no Form 990 line apart, as not classified", () => {
    const year = yearOf([line({ amount_cents: 1_000, revenue: true, function: null })]);
    expect([year.program_service_cents, year.other_cents, year.unclassified_cents]).toEqual([0, 0, 1_000]);
  });
});

describe("yearByReport and nonProgramOf", () => {
  const line = (fields: Record<string, unknown>) => ({
    key: "coach",
    name: "Coach wages",
    account_number: "7220",
    account_name: "Hourly wages",
    amount_cents: 100,
    revenue: false,
    capital: false,
    function: "program" as const,
    source: null,
    plan: "summer",
    ...fields,
  });
  const lines = [
    line({ amount_cents: 500 }),
    line({ amount_cents: 1_000, revenue: true, function: null, source: "program_service_revenue" }),
    line({
      key: "pool:mg:insurance",
      name: "Insurance",
      account_number: "7530",
      account_name: "Insurance",
      amount_cents: 200,
      function: "management",
    }),
    line({
      key: "pool:mg:insurance",
      name: "Insurance",
      account_number: "7530",
      account_name: "Insurance",
      amount_cents: 50,
      function: "management",
      plan: "doublehanded",
    }),
    line({ name: "Scholarships", account_number: "6120", account_name: "Scholarships", amount_cents: 90, plan: "ops" }),
    line({
      name: "Card fees collected",
      account_number: "4180",
      account_name: "Card fees",
      amount_cents: 10,
      revenue: true,
      function: null,
      source: "program_service_revenue",
      plan: "ops",
    }),
    line({
      name: "Merchandise",
      account_number: "4320",
      account_name: "Merchandise sales",
      amount_cents: 400,
      revenue: true,
      function: null,
      source: "other_revenue",
      plan: "ops",
    }),
    line({
      name: "Cost of goods sold",
      account_number: "6220",
      account_name: "Cost basis",
      amount_cents: 150,
      cogs: true,
      plan: "ops",
    }),
    line({
      name: "Rest of salary",
      account_number: "7210",
      account_name: "Salaried wages",
      amount_cents: 300,
      function: "management",
      plan: "ops",
    }),
    line({
      name: "Gift",
      account_number: "5350",
      account_name: "Donations",
      amount_cents: 700,
      revenue: true,
      function: null,
      source: "contributions_and_grants",
      plan: "ops",
    }),
    line({
      name: "RIB",
      account_number: "1500",
      account_name: "Equipment",
      amount_cents: 9_000,
      capital: true,
      function: null,
      plan: "ops",
    }),
  ];
  const keyOf = (plan: string | null) => (plan === "ops" ? "non-program" : plan!);

  it("splits program service revenue and program services by the report each line's plan belongs to", () => {
    const byReport = yearByReport(lines, keyOf);
    expect(Object.fromEntries(byReport)).toEqual({
      summer: { program_service_cents: 1_000, program_cents: 500 },
      "non-program": { program_service_cents: 10, program_cents: 90 },
    });
    const year = yearOf(lines);
    const all = [...byReport.values()];
    expect(all.reduce((t, a) => t + a.program_service_cents, 0)).toBe(year.program_service_cents);
    expect(all.reduce((t, a) => t + a.program_cents, 0)).toBe(year.program_cents);
  });

  it("gives Non-program each Form 990 group by account, adding up to the year's", () => {
    const own = nonProgramOf(lines, (plan) => plan === "ops");
    const total = (accounts: { cents: number }[]) => accounts.reduce((t, a) => t + a.cents, 0);
    const year = yearOf(lines);
    expect(total(own.other)).toBe(year.other_cents);
    expect(own.other.map((a) => [a.number, a.cents])).toEqual([
      ["4320", 400],
      ["6220", -150],
    ]);
    expect(total(own.management)).toBe(year.management_cents);
    expect(own.management.map((a) => [a.number, a.cents])).toEqual([
      ["7210", 300],
      ["7530", 250],
    ]);
    // Every offering's share of a pool's line is one line, by its name.
    expect(own.management[1]!.lines).toEqual([{ name: "Insurance", explanation: null, cents: 250 }]);
    expect(own.program.map((a) => [a.number, a.cents])).toEqual([["6120", 90]]);
    expect(own.program_service.map((a) => [a.number, a.cents])).toEqual([["4180", 10]]);
  });
});

describe("programRows", () => {
  const lines = [
    { key: "fee", center: "K-Pod Spring", cents: 500, revenue: true },
    { key: "coach", center: "K-Pod Spring", cents: 200 },
    { key: "pool:mg:rent", center: "K-Pod Spring", cents: 50 },
    { key: "coach", center: "J-Pod Spring", cents: 80 },
    { key: "coach", center: null, cents: 999 },
  ].map((l) => ({
    key: l.key,
    name: l.key,
    account_number: null,
    account_name: "Account",
    amount_cents: l.cents,
    revenue: l.revenue ?? false,
    capital: false,
    function: null,
    cost_center_id: l.center,
    cost_center_type: l.center ? ("offering" as const) : ("org" as const),
  }));

  it("adds up each program's own lines, A to Z, leaving out what's on no offering", () => {
    const offerings = [offering("K-Pod", "Spring", "2027-03-02"), offering("J-Pod", "Spring", "2027-03-01")];
    expect(programRows({ report: "dh", name: "Doublehanded" }, offerings, lines)).toEqual([
      {
        name: "J-Pod",
        area: "dh",
        area_name: "Doublehanded",
        product_id: null,
        revenue_cents: 0,
        direct_cents: 80,
        indirect_cents: 0,
      },
      {
        name: "K-Pod",
        area: "dh",
        area_name: "Doublehanded",
        product_id: null,
        revenue_cents: 500,
        direct_cents: 200,
        indirect_cents: 50,
      },
    ]);
  });

  it("splits the Operations Plan's lines into its sales and the organization's own", () => {
    expect(operationsSplit(lines)).toEqual({
      other: { revenue_cents: 500, direct_cents: 280, indirect_cents: 50 },
      organization: { revenue_cents: 0, direct_cents: 999, indirect_cents: 0 },
    });
  });
});

describe("activityOf", () => {
  const line = (fields: Partial<Parameters<typeof activityOf>[0][number]>) => ({
    key: "line",
    name: "Line",
    account_number: "7220",
    account_name: "Hourly wages",
    account_parent: { number: "7200", name: "Payroll" },
    amount_cents: 100,
    revenue: false,
    capital: false,
    function: "program" as const,
    ...fields,
  });

  const activity = activityOf([
    line({}),
    line({ key: "pool:mg:wages", amount_cents: 30 }),
    line({
      account_number: "4140",
      account_name: "Summer Camps",
      account_parent: null,
      revenue: true,
      function: null,
      amount_cents: 1_000,
    }),
    line({ account_number: "6132", account_name: "RIB maintenance", account_parent: null, amount_cents: 50 }),
    line({
      account_number: "6220",
      account_name: "Cost of goods",
      account_parent: null,
      cogs: true,
      function: null,
      amount_cents: 40,
    }),
    line({
      account_number: "5350",
      account_name: "Donations",
      account_parent: null,
      revenue: true,
      function: null,
      source: "contributions_and_grants",
      amount_cents: 500,
    }),
    line({
      account_number: "7510",
      account_name: "Fundraising expenses",
      account_parent: null,
      function: "fundraising",
      amount_cents: 70,
    }),
    line({
      account_number: "1500",
      account_name: "Equipment",
      account_parent: null,
      capital: true,
      function: null,
      amount_cents: 9_000,
    }),
  ]);

  it("puts the 6000s and cost of goods sold in variable costs, and every other cost in general and administrative", () => {
    expect(activity.variable.cents).toBe(90);
    expect(activity.administrative.groups).toEqual([
      { parent: { number: "7200", name: "Payroll" }, accounts: [{ number: "7220", name: "Hourly wages", cents: 130 }] },
    ]);
  });

  it("puts what's on a parent account itself on its heading, not in a group of its own as well", () => {
    const rent = activityOf([
      line({ account_number: "7350", account_name: "Occupancy/Rent", account_parent: null, amount_cents: 300 }),
      line({
        account_number: "7351",
        account_name: "Storage",
        account_parent: { number: "7350", name: "Occupancy/Rent" },
        amount_cents: 40,
      }),
    ]);
    expect(rent.administrative).toEqual({
      groups: [
        {
          parent: { number: "7350", name: "Occupancy/Rent" },
          own: 300,
          accounts: [{ number: "7351", name: "Storage", cents: 40 }],
        },
      ],
      cents: 340,
    });
  });

  it("nets fundraising from contributions as outside support, so net operating income leaves both out", () => {
    expect(activity.outside.cents).toBe(430);
    expect(netOperatingIncomeOf(activity)).toBe(1_000 - 90 - 130);
    expect(activity.capital_purchases_cents).toBe(9_000);
  });
});

describe("enrollment", () => {
  const offerings = [
    { ...offering("J-Pod", "Fall", "2027-09-07"), estimated: 10, capacity: 16, days: 20 },
    { ...offering("K-Pod", "Spring", "2027-03-02"), estimated: 12, capacity: 16, days: 20 },
    { ...offering("J-Pod", "Spring", "2027-03-01"), estimated: 8, capacity: 16, days: 20 },
  ];

  it("adds up each program, A to Z", () => {
    expect(enrollment(offerings)).toEqual([
      { name: "J-Pod", offerings: 2, sailors: 18, capacity: 32, sailor_days: 360 },
      { name: "K-Pod", offerings: 1, sailors: 12, capacity: 16, sailor_days: 240 },
    ]);
  });
});

describe("notesOf", () => {
  it("trims each note, dropping blank ones", () => {
    expect(notesOf(["Two coaches on the water.", "  ", "  Keep a RIB ashore.  "])).toEqual([
      "Two coaches on the water.",
      "Keep a RIB ashore.",
    ]);
    expect(notesOf(null)).toEqual([]);
  });
});

describe("onWaterMinutes", () => {
  const practice = { kind: "practice" as const, uses_boats: true, on_water_minutes: null };

  it("is the time set on the water, or the whole span, past midnight too", () => {
    expect(onWaterMinutes({ ...practice, start_time: "09:00:00", end_time: "12:00:00", on_water_minutes: 120 })).toBe(
      120,
    );
    expect(onWaterMinutes({ ...practice, start_time: "09:00:00", end_time: "12:30:00" })).toBe(210);
    expect(onWaterMinutes({ ...practice, start_time: "23:00:00", end_time: "01:00:00" })).toBe(120);
  });

  it("is none for one without boats, or one with no times", () => {
    expect(onWaterMinutes({ ...practice, uses_boats: false, start_time: "09:00:00", end_time: "12:00:00" })).toBe(0);
    expect(onWaterMinutes({ ...practice, start_time: null, end_time: null })).toBe(0);
  });
});

describe("reportOffering", () => {
  const offering = {
    id: "camp",
    name: "Camp, week 1",
    term_id: null,
    starts_on: "2027-07-05",
    ends_on: "2027-07-09",
    price_cents: 50_000,
    capacity: null,
    program: "Camp",
    estimated: 8,
    cogs_rate: null,
    note: null,
  };
  const day = (date: string, kind: "practice" | "travel" | "setup" | "clean_up" = "practice") => ({
    date,
    kind,
    uses_boats: kind === "practice",
    start_time: "09:00:00",
    end_time: "12:00:00",
    on_water_minutes: null,
  });

  it("names its session by its own name without its program's, and keeps its term", () => {
    expect(
      reportOffering({ ...offering, name: "Camp Week 3", term_id: "summer", term: "Summer 2027" }, []),
    ).toMatchObject({ session: "Week 3", term_id: "summer", term: "Summer 2027" });
    expect(reportOffering(offering, [])).toMatchObject({ session: "Camp, week 1", term_id: null, term: null });
  });

  it("counts the dates it has an activity other than travel, setup or clean up, and one sailor's hours on the water", () => {
    expect(
      reportOffering(offering, [
        day("2027-07-05"),
        day("2027-07-05"),
        day("2027-07-06"),
        day("2027-07-04", "travel"),
        day("2027-07-07", "setup"),
        day("2027-07-08", "clean_up"),
      ]),
    ).toMatchObject({ days: 2, hours: 9 });
  });

  it("names its session by its name when it has none, and takes its target enrollment as its capacity when it has none", () => {
    expect(reportOffering(offering, [])).toMatchObject({
      session: "Camp, week 1",
      capacity: 8,
      capacity_set: false,
      fee_cents: 50_000,
    });
  });
});

describe("withResults", () => {
  const offering = (key: string) => ({
    key,
    program: "Guppies",
    session: key,
    starts_on: "2027-07-05",
    ends_on: "2027-07-09",
    fee_cents: 0,
    estimated: 8,
    capacity: 10,
    days: 5,
    hours: 15,
    cogs_rate: null,
    note: null,
  });

  it("gives each offering its allocated capacity, breakeven and money from its own P&L row, and none without one", () => {
    const pnl = [
      {
        level: "offering" as const,
        subject_id: "w1",
        allocated_capacity: 12,
        breakeven_enrollment: 6,
        revenue_cents: 500,
        expense_cents: 300,
        term_id: "t",
        term_name: "Summer 2027",
      },
      {
        level: "product" as const,
        subject_id: "w2",
        allocated_capacity: 99,
        breakeven_enrollment: 99,
        revenue_cents: 99,
        expense_cents: 99,
        term_id: null,
        term_name: null,
      },
    ];
    expect(withResults([offering("w1"), offering("w2")], pnl)).toMatchObject([
      { key: "w1", allocated_capacity: 12, breakeven: 6, revenue_cents: 500, expense_cents: 300 },
      { key: "w2", allocated_capacity: null, breakeven: null, revenue_cents: 0, expense_cents: 0 },
    ]);
  });

  it("gives each offering its row's explanations as stored, and none in results from before platform explained them", () => {
    const pnl = [
      {
        level: "offering" as const,
        subject_id: "w1",
        allocated_capacity: null,
        breakeven_enrollment: 9,
        revenue_cents: 504_000,
        expense_cents: 300_000,
        revenue_explanation: "$5,040.00 = $420.00 fee × 12 target enrollment",
        expense_explanation:
          "$3,000.00 = $2,500.00 direct costs + $500.00 indirect costs\n$500.00 = 20% × $2,500.00 MTDC",
        breakeven_explanation: "9 enrollment: $3,780.00 in fees covers $3,000.00 in costs",
      },
      {
        level: "offering" as const,
        subject_id: "w2",
        allocated_capacity: null,
        breakeven_enrollment: null,
        revenue_cents: 0,
        expense_cents: 0,
      },
    ];
    expect(withResults([offering("w1"), offering("w2")], pnl)).toMatchObject([
      {
        revenue_explanation: "$5,040.00 = $420.00 fee × 12 target enrollment",
        expense_explanation:
          "$3,000.00 = $2,500.00 direct costs + $500.00 indirect costs\n$500.00 = 20% × $2,500.00 MTDC",
        breakeven_explanation: "9 enrollment: $3,780.00 in fees covers $3,000.00 in costs",
      },
      { revenue_explanation: null, expense_explanation: null, breakeven_explanation: null },
    ]);
  });
});

describe("explainedBy", () => {
  const row = {
    revenue_cents: 1_000,
    expense_cents: 800,
    revenue_explanation: "$10.00 = $5.00 Week 1 + $5.00 Week 2",
    expense_explanation: "$8.00 = $6.00 direct costs + $2.00 indirect costs",
  };

  it("keeps a row's explanation beside its own amount", () => {
    expect(explainedBy({ revenue_cents: 1_000, expense_cents: 800 }, row)).toEqual(row);
  });

  it("leaves out an explanation whose amount isn't the figure shown", () => {
    expect(explainedBy({ revenue_cents: 1_000, expense_cents: 700 }, row)).toEqual({
      revenue_cents: 1_000,
      expense_cents: 700,
      revenue_explanation: row.revenue_explanation,
      expense_explanation: null,
    });
    expect(explainedBy({ revenue_cents: 1_000, expense_cents: 800 }, undefined)).toMatchObject({
      revenue_explanation: null,
      expense_explanation: null,
    });
  });
});

describe("pnlRows", () => {
  it("finds each program's and program area's row, and an area's total with its explanations", () => {
    const pnl = [
      { level: "offering" as const, subject_id: "w1", revenue_cents: 1, expense_cents: 1 },
      {
        level: "product" as const,
        subject_id: "guppies",
        revenue_cents: 2,
        expense_cents: 2,
        revenue_explanation: "p",
      },
      {
        level: "program_area" as const,
        subject_id: "summer",
        revenue_cents: 3,
        expense_cents: 3,
        revenue_explanation: "a",
      },
    ];
    const rows = pnlRows(pnl);
    expect([...rows.keys()]).toEqual(["product:guppies", "program_area:summer"]);
    expect(areaTotal(pnl, "summer")).toEqual({
      revenue_cents: 3,
      expense_cents: 3,
      revenue_explanation: "a",
      expense_explanation: null,
    });
  });
});

describe("lineAmounts", () => {
  const line = (name: string, explanation: string | null, center: string, cents: number) => ({
    key: name,
    name,
    account_number: null,
    account_name: "Coach wages",
    cost_center_id: center,
    cost_center_type: "offering" as const,
    amount_cents: cents,
    revenue: false,
    capital: false,
    function: null,
    explanation,
  });

  it("adds up lines with the same name and explanation, largest first", () => {
    expect(
      lineAmounts([
        line("Coach wages", "hours × rate", "week-1", 100),
        line("Coach wages", "hours × rate", "week-2", 150),
        line("Coaching", "salary", "week-1", 400),
      ]),
    ).toEqual([
      { name: "Coaching", explanation: "salary", cents: 400 },
      { name: "Coach wages", explanation: "hours × rate", cents: 250 },
    ]);
  });
});

describe("lineAmounts on offerings", () => {
  const names = new Map([
    ["g1", { program: "Guppies Sailing", name: "Week 1" }],
    ["g2", { program: "Guppies Sailing", name: "Week 2" }],
    ["y1", { program: "Youth Beginner", name: "Week 1" }],
  ]);
  const line = (key: string, name: string, explanation: string, center: string, cents: number) => ({
    key,
    name,
    account_number: "5010",
    account_name: "Coach wages",
    cost_center_id: center,
    cost_center_type: "offering" as const,
    amount_cents: cents,
    revenue: false,
    capital: false,
    function: null,
    explanation,
  });

  it("opens a line on offerings to each program's part, then each offering's, even when two say the same", () => {
    const [wages] = lineAmounts(
      [
        line("coach_wages:g2", "Coach wages", "$280.00 = 14 Instructor hours × $20.00", "g2", 28_000),
        line("coach_wages:g1", "Coach wages", "$280.00 = 14 Instructor hours × $20.00", "g1", 28_000),
        line("coach_wages:y1", "Coach wages", "$500.00 = 25 Instructor hours × $20.00", "y1", 50_000),
      ],
      names,
    );
    expect(wages).toEqual({
      name: "Coach wages",
      explanation: null,
      cents: 106_000,
      programs: [
        {
          name: "Guppies Sailing",
          cents: 56_000,
          offerings: [
            { key: "g1 0", name: "Week 1", explanation: "$280.00 = 14 Instructor hours × $20.00", cents: 28_000 },
            { key: "g2 1", name: "Week 2", explanation: "$280.00 = 14 Instructor hours × $20.00", cents: 28_000 },
          ],
        },
        {
          name: "Youth Beginner",
          cents: 50_000,
          offerings: [
            { key: "y1 0", name: "Week 1", explanation: "$500.00 = 25 Instructor hours × $20.00", cents: 50_000 },
          ],
        },
      ],
    });
  });

  it("keeps a program cost one line, its shares adding up to the whole cost its explanation states", () => {
    const whole = "$1,560.00 = 60 hours × $26.00 Senior Instructor";
    expect(
      lineAmounts(
        [line("labor:prep", "Camp prep", whole, "g1", 78_000), line("labor:prep", "Camp prep", whole, "g2", 78_000)],
        names,
      ),
    ).toEqual([{ name: "Camp prep", explanation: whole, cents: 156_000 }]);
  });
});

describe("capitalList", () => {
  const line = (key: string, name: string, cents: number) => ({
    key,
    name,
    account_number: "1510",
    account_name: "Equipment",
    cost_center_id: null,
    cost_center_type: "org" as const,
    amount_cents: cents,
    revenue: false,
    capital: true,
    function: null,
    source: null,
    pool: null,
    cogs: false,
    explanation: null,
    plan: null,
  });
  const totals = {
    revenue_cents: 10_000,
    expenses_cents: 4_000,
    change_in_net_assets_cents: 6_000,
    capital_purchases_cents: 8_000,
    net_change_in_cash_cents: -2_000,
  };

  it("lists the ranked items, then capital entered as a budget line with no rank, and what the money covers", () => {
    const { items, available_cents } = capitalList(
      {
        totals,
        lines: [line("capital:boat", "Powerboat", 5_000), line("budget:trailer", "Trailer", 3_000)],
        capital: [
          { rank: 1, key: "boat", name: "Powerboat", amount_cents: 5_000, running_cents: 5_000, funded: true },
          { rank: 2, key: "trailer", name: "Trailer", amount_cents: 3_000, running_cents: 8_000, funded: false },
        ],
      },
      { boat: { note: "Replaces the oldest RIB", link: null } },
    );
    expect(available_cents).toBe(6_000);
    expect(items.map((i) => [i.rank, i.name, i.account_number, i.running_cents, i.funded, i.note])).toEqual([
      [1, "Powerboat", "1510", 5_000, true, "Replaces the oldest RIB"],
      [null, "Trailer", "1510", 8_000, false, null],
    ]);
  });

  it("lists results from before capital was ranked with no rank, in their order", () => {
    const { items } = capitalList(
      { totals, lines: [line("budget:boat", "Powerboat", 5_000), line("budget:sails", "Sails", 2_000)], capital: [] },
      {},
    );
    expect(items.map((i) => [i.rank, i.name, i.running_cents, i.funded])).toEqual([
      [null, "Powerboat", 5_000, true],
      [null, "Sails", 7_000, false],
    ]);
  });
});

describe("byTermAndProgram", () => {
  const at = (program: string, session: string, starts_on: string, term_id: string | null, term: string | null) => ({
    ...offering(program, session, starts_on),
    term_id,
    term,
  });

  it("groups by term, the whole year's first with any in no term, then by program, then by start date", () => {
    const groups = byTermAndProgram([
      at("K-Pod", "Fall", "2027-09-02", "fall", "Fall"),
      at("Race Camp", "Week 2", "2027-07-01", null, null),
      at("J-Pod", "Fall", "2027-09-01", "fall", "Fall"),
      at("J-Pod", "Spring", "2027-03-01", "spring", "Spring"),
      at("J-Pod", "Fall 2", "2027-10-01", "fall", "Fall"),
      at("Merchandise", "", "2027-01-01", "year", null),
    ]);
    expect(
      groups.map((g) => [g.key, g.term, g.programs.map((p) => [p.program, p.offerings.map((o) => o.session)])]),
    ).toEqual([
      [
        "year",
        null,
        [
          ["Merchandise", [""]],
          ["Race Camp", ["Week 2"]],
        ],
      ],
      ["spring", "Spring", [["J-Pod", ["Spring"]]]],
      [
        "fall",
        "Fall",
        [
          ["J-Pod", ["Fall", "Fall 2"]],
          ["K-Pod", ["Fall"]],
        ],
      ],
    ]);
  });
});

describe("chargedToArea", () => {
  const offerings = [
    { ...offering("J-Pod", "Spring", "2027-03-01"), revenue_cents: 100, expense_cents: 60 },
    { ...offering("K-Pod", "Spring", "2027-03-01"), revenue_cents: 80, expense_cents: 70 },
  ];

  it("is the area's total less its offerings', or nothing when they match", () => {
    expect(chargedToArea(offerings, { revenue_cents: 180, expense_cents: 170 })).toEqual({
      revenue_cents: 0,
      expense_cents: 40,
    });
    expect(chargedToArea(offerings, { revenue_cents: 180, expense_cents: 130 })).toBeNull();
    expect(chargedToArea(offerings, null)).toBeNull();
  });
});
