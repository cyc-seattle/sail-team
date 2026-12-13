import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { financialPlanQuery, financialPlansQuery, type FinancialPlan } from "../src/directus/financial-plans.ts";
import { planInputsQuery, type PlanInputs } from "../src/directus/plan-inputs.ts";
import { addRows, removeRows } from "../src/directus/plan-edits.ts";
import { handlers } from "../src/mocks/handlers.ts";
import { ids } from "../src/mocks/plans.ts";
import type { ListedPlan, PlanLine } from "../src/model/financial-plans.ts";
import {
  bonusStatementOf,
  bonusStepsOf,
  hasBonus,
  netStatementOf,
  type BonusLevel,
  type SplitSection,
} from "../src/model/bonus-base.ts";
import {
  changeInNetAssetsOf,
  nonProgramOf,
  activityOf,
  changeInNetAssetsOfActivity,
  netOperatingIncomeOf,
  mtdcRows,
  netOf,
  operationsSplit,
  programRows,
  withResults,
  overviewRows,
  planWarnings,
  operating,
  stepsOf,
  storageOf,
  totalOf,
  yearOf,
  type Steps,
} from "../src/model/reports.ts";

vi.stubGlobal("window", { location: { hostname: "example.org" } });
const server = setupServer(...handlers("https://directus.example.org"));
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());

const run = <T>(options: { queryFn?: unknown }) => (options.queryFn as () => Promise<T>)();
const plan = (id: string) => run<FinancialPlan | null>(financialPlanQuery(id)).then((p) => p!);
const inputs = async (id: string) => {
  const { set, plans } = await plan(id);
  return run<PlanInputs>(planInputsQuery(set, plans));
};

describe("reading Financial Plans from Directus", () => {
  it("lists every Financial Plan with its totals and warnings, once they're calculated", async () => {
    const plans = await run<ListedPlan[]>(financialPlansQuery);
    expect(plans.map((p) => [p.name, p.status, p.parent?.name ?? null])).toEqual([
      ["Budget", "frozen", null],
      ["Two coaches", "draft", "Budget"],
      ["Three coaches", "draft", "Budget"],
      ["First pass", "frozen", null],
    ]);
    const [budget, two, three, first] = plans;
    expect([budget!.archived, first!.archived]).toEqual([false, true]);
    // A draft can be active from a later date. Which is in force depends on today, which tests of inForce pin.
    expect([budget, two, three].map((p) => p!.in_force?.from ?? null)).toEqual(["2026-07-01", "2027-09-01", null]);
    // The net change in cash, after capital purchases.
    const { results } = await plan(ids.budget);
    const t = results!.totals;
    expect(t.capital_purchases_cents).toBeGreaterThan(0);
    expect(budget).toMatchObject({
      revenue_cents: t.revenue_cents,
      expense_cents: t.expenses_cents,
      cash_cents: t.net_change_in_cash_cents,
    });
    expect(budget!.warnings).toBeGreaterThan(0);
    expect(two!.note).toBe("A fourth instructor on every **summer morning**.");
    expect([budget!.frozen_by, two!.frozen_by]).toEqual(["Morgan Keel", null]);
    // Every plan with results shows the release that calculated them, draft or frozen.
    expect([budget!.platform, two!.platform, three!.platform]).toEqual(["1.38.1", "1.38.1", null]);
    expect(three).toMatchObject({ revenue_cents: null, expense_cents: null, cash_cents: null, warnings: 0 });
  });

  it("lists them without who froze them when Directus won't say", async () => {
    server.use(
      http.get("https://directus.example.org/users", () => HttpResponse.json({ errors: [] }, { status: 403 })),
    );
    try {
      const plans = await run<ListedPlan[]>(financialPlansQuery);
      expect(plans.map((p) => p.frozen_by)).toEqual([null, null, null, null]);
      expect(plans[0]!.frozen_at).toBe("2027-03-10T18:00:00Z");
    } finally {
      server.resetHandlers();
    }
  });

  it("reads a plan's results, each row with the plan it's charged in", async () => {
    const { set, plans, results } = await plan(ids.budget);
    expect(set).toMatchObject({
      name: "Budget",
      status: "frozen",
      effective_from: "2026-07-01",
      note: "Reviewed with the board",
    });
    expect(results?.calculated_at).toBe("2027-03-10T18:00:00Z");
    const summer = results!.lines.filter((l) => l.plan === ids.summerBudget);
    expect(summer.find((l) => l.revenue)).toMatchObject({
      account_number: "4140",
      account_name: "Summer tuition",
      source: "program_service_revenue",
    });
    expect(results!.lines.find((l) => l.key.startsWith("pool:"))?.pool?.name).toBe("Management and general");
    expect(plans.map((m) => m.kind).sort()).toEqual(["operations", "program_area", "program_area"]);
  });

  it("reads each warning with its plan and date", async () => {
    const { results } = await plan(ids.budget);
    expect(results?.warnings).toContainEqual(
      expect.objectContaining({ code: "closed_date", plan: ids.summerBudget, date: "2027-07-05" }),
    );
    expect(results?.warnings).toContainEqual(
      expect.objectContaining({ code: "short_of_staff", plan: ids.doublehandedBudget }),
    );
  });

  it("has no results for a draft platform hasn't worked out yet", async () => {
    expect((await plan(ids.threeCoaches)).results).toBeNull();
  });

  it("finds no Financial Plan that isn't there", async () => {
    expect(await run(financialPlanQuery("00000000-0000-4000-8000-000000000000"))).toBeNull();
  });
});

describe("reading a Financial Plan's inputs from Directus", () => {
  it("reads each plan's notes, by its report", async () => {
    const { notes } = await inputs(ids.budget);
    expect(notes[ids.summer]).toContainEqual(expect.stringContaining("share the dock"));
    expect(notes["rates"]).toContainEqual(expect.stringContaining("No more than 4 RIBs"));
    expect(notes[ids.doublehanded]).toBeNull();
  });

  it("reads each program area's offerings, with their days", async () => {
    const { offerings } = await inputs(ids.budget);
    expect(offerings[ids.summer]?.find((o) => o.key === `${ids.summerBudget}:Guppies Week 2`)).toMatchObject({
      program: "Guppies",
      session: "Week 2",
      fee_cents: 39_500,
      estimated: 9,
      capacity: 10,
      days: 5,
    });
    expect(offerings[ids.doublehanded]?.map((o) => [o.session, o.term])).toEqual([
      ["Spring", "Spring"],
      ["Fall", "Fall"],
    ]);
  });

  it("reads each program's settings, with its staff level's name from the Operations Plan", async () => {
    const { programs } = await inputs(ids.budget);
    expect(programs[ids.summer]).toContainEqual(
      expect.objectContaining({
        name: "Guppies",
        staff_level: "Instructor",
        sailors_per_coach: 10,
        sailboats_per_powerboat: 3,
      }),
    );
    expect(programs[ids.summer]).toContainEqual(
      expect.objectContaining({ name: "420 Camp", staff_level: "Coach", sailors_per_coach: 8 }),
    );
  });

  it("reads the Operations Plan's rates, with each bonus on the position it pays, and each boat class's rates", async () => {
    const { operations, products } = await inputs(ids.budget);
    expect(operations?.rates.map((r) => [r.name, r.amount_cents])).toEqual([
      ["Lodging, a night", 15_000],
      ["Mileage, a mile", 70],
    ]);
    expect(operations?.payrollTaxes.map((t) => [t.name, t.wage_share ?? t.hourly_cents])).toEqual([
      ["Social Security", 0.062],
      ["Medicare", 0.0145],
      ["WA unemployment", 0.0027],
      ["L&I", 45.235],
    ]);
    expect(operations?.bonuses).toEqual([
      {
        key: `${ids.opsBudget}:Program Director bonus`,
        role_name: "Program Director",
        programs: [
          { key: `${ids.opsBudget}:bonus Guppies`, program: "Guppies", bonus_rate: 0.05, shared_cost_rate: 0.15 },
          { key: `${ids.opsBudget}:bonus J-Pod`, program: "J-Pod", bonus_rate: 0.1, shared_cost_rate: 0.2 },
          { key: `${ids.opsBudget}:bonus Opti Camp`, program: "Opti Camp", bonus_rate: 0.05, shared_cost_rate: 0.15 },
        ],
        account: { number: "5030", name: "Salaries" },
        position: "Program Director",
        term: null,
      },
    ]);
    expect(operations?.boatRates.find((b) => b.boat_class === "Sailqube")).toEqual({
      key: expect.any(String),
      boat_class: "Sailqube",
      boat_class_id: expect.any(String),
      maintenance_per_boat_hour_cents: 200,
      fuel_per_hour_cents: 50,
    });
    // CSC's own first, then the rest by name, each with its cost a day by class.
    expect(operations?.boatProviders.map((p) => [p.name, p.owned_by_organization, p.rates])).toEqual([
      ["CSC", true, []],
      ["Participants", false, []],
      [
        "Sound Charters",
        false,
        [{ key: `${ids.opsBudget}:Sound Charters RIB`, boat_class: "RIB", per_day_cents: 10_000 }],
      ],
    ]);
    expect(products).toEqual([
      { key: `${ids.opsBudget}:Boat storage`, product: "Boat storage", product_id: expect.any(String) },
    ]);
  });

  it("reads the Operations Plan's other inputs, naming the accounts, pools and positions their rows point at", async () => {
    const { operations } = await inputs(ids.budget);
    expect(operations?.positions.find((p) => p.name === "Program Director")).toMatchObject({
      annual_salary_cents: 4_500_000,
      hourly_coaching_rate_cents: 3_000,
    });
    expect(operations?.charges[0]).toMatchObject({
      account: { number: "5310", name: "Card fees" },
      in_mtdc: true,
    });
    // Whether a cost counts in MTDC is its account's.
    expect(operations?.fixedCosts.find((c) => c.name === "Clubhouse rent")).toMatchObject({
      account: { number: "6310", name: "Clubhouse rent" },
      charged_to: "Management and general",
      in_mtdc: false,
    });
    expect(operations?.fixedCosts.find((c) => c.name === "Spring gala costs")).toMatchObject({
      charged_to: "Fundraising",
      revenue: false,
    });
    // Revenue is still allowed on the organization (cyc-seattle/platform#512).
    expect(operations?.fixedCosts.find((c) => c.name === "Spring gala gifts")).toMatchObject({
      charged_to: "Example Sailing Club",
      revenue: true,
    });
    expect(operations?.fixedCosts.find((c) => c.name === "Storage dock upkeep")?.charged_to).toBe("Boat storage 2027");
    expect(operations?.staffTime).toEqual([
      expect.objectContaining({ name: "Winter boat repairs", staff_level: "Instructor", hours: 120 }),
    ]);
    expect(operations?.salariedHours.map((h) => [h.position, h.booked_to, h.hours])).toEqual([
      ["Executive Director", "Management and general", 2_080],
      ["Program Director", "Guppies", 200],
      ["Program Director", "Management and general", 180],
      ["Program Director", "Program admin", 1_400],
    ]);
    expect(operations?.closedDays.map((d) => d.date)).toEqual(["2027-07-05"]);
  });

  it("reads each program area's blocks, with what each activity is given, and the names that say more than a date", async () => {
    const { schedule } = await inputs(ids.budget);
    const dock = schedule[ids.summer]!.find((b) => b.date === "2027-06-21" && b.name === "Morning dock");
    expect(dock?.activities.map((a) => [a.offering_id, a.kind, a.parts])).toEqual([
      [null, "setup", ["3 Instructors"]],
      [null, "practice", ["2 powerboats"]],
      [`${ids.summerBudget}:Guppies Week 1`, "practice", ["2 Instructors", "6 Sailqubes"]],
      [`${ids.summerBudget}:Sea Otters Week 1`, "practice", ["1 Instructor"]],
      [null, "clean_up", ["3 Instructors"]],
    ]);
    // The camps' boats are on the water from 9:30 to 11:30.
    expect(dock?.activities.map((a) => [a.on_water_start_time, a.on_water_end_time])).toEqual([
      [null, null],
      ["09:30:00", "11:30:00"],
      ["09:30:00", "11:30:00"],
      ["09:30:00", "11:30:00"],
      [null, null],
    ]);
    // "J-Pod 2027-03-02" only repeats the program and the date.
    expect(schedule[ids.doublehanded]?.[0]).toMatchObject({ name: null });
    expect(schedule[ids.doublehanded]?.[0]?.activities[0]?.parts).toEqual([
      "2 Coaches",
      "2 powerboats",
      "3 420s",
      "3 420s from Participants",
    ]);
  });

  it("reads each activity's costs with its staff and boats, and each offering's cost of goods and note", async () => {
    const { schedule, offerings } = await inputs(ids.budget);
    const parts = (schedule[ids.doublehanded] ?? []).flatMap((b) => b.activities.map((a) => a.parts));
    expect(parts).toContainEqual(["Hotel $600 (4 nights × $150)", "Regatta entry $170"]);
    const opti = offerings[ids.summer]?.find((o) => o.key === `${ids.summerBudget}:Opti Camp Week 1`);
    expect(opti).toMatchObject({ cogs_rate: 0.04, note: "Lunch is included." });
  });

  it("reads each program area's own fixed costs and staff time, by its report", async () => {
    const { fixedCosts, staffTime } = await inputs(ids.budget);
    expect(fixedCosts[ids.summer]).toEqual([
      expect.objectContaining({ name: "Tent rental", charged_to: "Summer", in_mtdc: false }),
    ]);
    expect(staffTime[ids.summer]?.map((l) => [l.name, l.charged_to])).toEqual([["Camp setup", "Summer"]]);
    expect(fixedCosts[ids.doublehanded]).toBeUndefined();
  });
});

describe("a Financial Plan's reports", () => {
  it("has Overview rows of everything but contributions, fundraising and capital", async () => {
    const { plans, results } = await plan(ids.budget);
    const { offerings } = await inputs(ids.budget);
    const rows = overviewRows(plans, results!.lines, offerings);
    const total = totalOf(rows);
    const year = yearOf(results!.lines);
    // Cost of goods sold is a direct cost on the Overview, and nets out of other revenue in the Year.
    expect(total.revenue_cents - total.direct_cents - total.indirect_cents).toBe(
      changeInNetAssetsOf(year) - year.contributions_cents + year.fundraising_cents,
    );
    expect(rows.find((r) => r.report === "non-program")?.offerings).toBe(0);
  });

  it("adds the Year up to the engine's totals, by source and by function", async () => {
    const { results } = await plan(ids.budget);
    const year = yearOf(results!.lines);
    const t = results!.totals;
    expect(year.program_service_cents + year.contributions_cents + year.other_cents).toBe(t.revenue_cents);
    expect(year.unclassified_cents).toBe(0);
    expect(year.program_cents + year.management_cents + year.fundraising_cents).toBe(t.expenses_cents);
    expect(year.capital_purchases_cents).toBe(t.capital_purchases_cents);
    expect(year.contributions_cents).toBe(2_000_000);
    expect(year.program_service_cents).toBeGreaterThan(0);
    expect(year.other_cents).toBeGreaterThan(0);
  });

  it("puts a program area's revenue, direct costs and indirect costs under their accounts, adding up to its lines", async () => {
    const { results } = await plan(ids.budget);
    const lines = results!.lines.filter((l) => l.plan === ids.summerBudget);
    const statement = netStatementOf(operating(lines), null);
    const all = (section: SplitSection) => section.excluded + section.included;
    const steps = stepsOf(lines);
    expect(all(statement.revenue)).toBe(steps.revenue_cents);
    expect(all(statement.direct)).toBe(steps.direct_cents);
    expect(all(statement.indirect)).toBe(steps.indirect_cents);
    expect(statement.bottom.cents).toBe(netOf(steps));
    const names = statement.indirect.groups.flatMap((g) => g.accounts.map((a) => a.name));
    expect(names).toContain("Insurance");
  });

  it("splits the net's direct costs by whether their account counts in MTDC", async () => {
    const { results } = await plan(ids.budget);
    const lines = operating(results!.lines.filter((l) => l.plan === ids.summerBudget));
    const statement = netStatementOf(lines, null);
    const outside = lines.filter((l) => !l.revenue && !l.key.startsWith("pool:") && l.in_mtdc === false);
    expect(outside.length).toBeGreaterThan(0);
    expect(statement.direct.excluded).toBe(outside.reduce((t, l) => t + l.amount_cents, 0));
    expect(statement.revenue.excluded).toBe(0);
    expect(statement.indirect.excluded).toBe(0);
  });

  it("narrows to one offering, where an account made of one line opens to its explanation", async () => {
    const { results } = await plan(ids.budget);
    const { offerings } = await inputs(ids.budget);
    const lines = results!.lines.filter((l) => l.plan === ids.summerBudget);
    const [first] = offerings[ids.summer] ?? [];
    const own = netStatementOf(
      operating(lines).filter((l) => l.cost_center_id === first!.key),
      null,
    );
    const all = netStatementOf(operating(lines), null);
    expect(own.revenue.included).toBeLessThan(all.revenue.included);
    const accounts = own.direct.groups.flatMap((g) => g.accounts);
    expect(accounts.some((a) => a.includedHow && /^\$[\d,]+\.\d\d = /.test(a.includedHow))).toBe(true);
  });

  it("adds each offering's bonus base up to its program's and its term's, as platform stored them", async () => {
    const { results } = await plan(ids.budget);
    const { offerings } = await inputs(ids.budget);
    const own = offerings[ids.summer] ?? [];
    const lines = operating(results!.lines.filter((l) => l.plan === ids.summerBudget));
    const steps = bonusStepsOf(own, lines, results!);
    expect([...steps.values()].some((s) => s === null)).toBe(true);
    for (const p of results!.bonus_programs) {
      const listed = own.filter((o) => o.product_id === p.product_id);
      if (listed.length === 0) continue;
      const add = (f: (s: Steps) => number) => listed.reduce((t, o) => t + f(steps.get(o.key)!), 0);
      expect(
        add((s) => s.revenue_cents),
        "revenue",
      ).toBe(p.revenue_cents);
      expect(
        add((s) => s.direct_cents),
        "direct costs",
      ).toBe(p.direct_cents);
      expect(
        add((s) => s.indirect_cents),
        "shared costs",
      ).toBe(p.shared_cents);
      expect(add(netOf)).toBe(p.base_cents);
    }
  });

  it("reads the year's indirect costs, the programs' MTDC and the indirect cost rate platform stored", async () => {
    const { results } = await plan(ids.budget);
    const indirect = results!.indirect!;
    const shares = results!.lines.filter((l) => l.key.startsWith("pool:"));
    expect(indirect.indirect_cents).toBe(shares.reduce((t, l) => t + l.amount_cents, 0));
    expect(indirect.indirect_cost_rate).toBeCloseTo(indirect.indirect_cents / indirect.program_mtdc_cents, 4);
  });

  it("gives each program its MTDC, its share of every program's, and the indirect costs it takes", async () => {
    const { results } = await plan(ids.budget);
    const { offerings } = await inputs(ids.budget);
    const every = Object.values(offerings).flatMap((own) => withResults(own, results!.pnl));
    const rows = mtdcRows(every, results!.lines, results!.indirect!.program_mtdc_cents);
    expect(rows.reduce((t, r) => t + r.mtdc_cents, 0)).toBe(results!.indirect!.program_mtdc_cents);
    expect(rows.reduce((t, r) => t + (r.share ?? 0), 0)).toBeCloseTo(1, 6);
    expect(rows.reduce((t, r) => t + r.indirect_cents, 0)).toBe(results!.indirect!.indirect_cents);
  });

  it("gives the programs every indirect cost platform allocated", async () => {
    const { plans, results } = await plan(ids.budget);
    const { offerings } = await inputs(ids.budget);
    const rows = overviewRows(plans, results!.lines, offerings);
    const programs = rows.flatMap((r) => programRows(r, offerings[r.report] ?? [], results!.lines));
    expect(programs.reduce((t, p) => t + p.indirect_cents, 0)).toBe(results!.indirect!.indirect_cents);
  });

  it("adds the programs, other revenue, what's not charged to a program, and gifts up to the change in net assets", async () => {
    const { plans, results } = await plan(ids.budget);
    const { offerings } = await inputs(ids.budget);
    const rows = overviewRows(plans, results!.lines, offerings);
    const operations = plans.find((p) => p.kind === "operations")!;
    const split = operationsSplit(results!.lines.filter((l) => l.plan === operations.id));
    const year = yearOf(results!.lines);
    const programs = netOf(totalOf(rows.filter((r) => r.report !== "non-program")));
    const operating = programs + netOf(split.other) + netOf(split.organization);
    expect(operating + year.contributions_cents - year.fundraising_cents).toBe(changeInNetAssetsOf(year));
  });

  it("adds every account up to the year, with the operating net as its net operating income", async () => {
    const { plans, results } = await plan(ids.budget);
    const { offerings } = await inputs(ids.budget);
    const year = yearOf(results!.lines);
    const activity = activityOf(results!.lines);
    expect(changeInNetAssetsOfActivity(activity)).toBe(changeInNetAssetsOf(year));
    expect(activity.capital_purchases_cents).toBe(year.capital_purchases_cents);
    const rows = overviewRows(plans, results!.lines, offerings);
    const operations = plans.find((p) => p.kind === "operations")!;
    const split = operationsSplit(results!.lines.filter((l) => l.plan === operations.id));
    const programs = netOf(totalOf(rows.filter((r) => r.report !== "non-program")));
    expect(netOperatingIncomeOf(activity)).toBe(programs + netOf(split.other) + netOf(split.organization));
  });

  it("names each warning's report", async () => {
    const { plans, results } = await plan(ids.budget);
    const areas = new Set(planWarnings(results!.warnings, plans).map((w) => w.area));
    expect(areas).toContain(ids.summer);
    expect(areas).toContain(ids.doublehanded);
  });
});

describe("the Storage tab", () => {
  it("shows each program area's storage, then what every product pays as indirect costs", async () => {
    const { plans, results } = await plan(ids.budget);
    const costs = storageOf(results!.lines, plans);
    expect(costs.map((c) => [c.kind, c.payer, c.name])).toEqual([
      ["area", "Doublehanded", "Storage (dinghy float and dry storage, by area)"],
      ["area", "Summer", "Storage (dinghy float and dry storage, by area)"],
      ["indirect", "Management and general", "Self storage facility"],
    ]);
    expect(costs.filter((c) => c.kind === "area").map((c) => c.cents)).toEqual([700_000, 980_000]);
  });
});

describe("the indirect costs", () => {
  const line = (
    key: string,
    name: string,
    amount_cents: number,
    plan: string,
    pool: PlanLine["pool"] = { id: "mg", name: "Management and general" },
  ): PlanLine => ({
    key,
    name,
    account_number: "6110",
    account_name: "Insurance",
    cost_center_id: null,
    cost_center_type: "org",
    amount_cents,
    revenue: false,
    capital: false,
    function: "management",
    source: null,
    pool,
    cogs: false,
    explanation: null,
    plan,
  });

  it("adds what no program takes, and in older results what the rates under-recovered, to management and general", () => {
    const { management } = nonProgramOf(
      [
        line("pool:mg:insurance", "Insurance", 700, "summer"),
        line("unallocated:mg:insurance", "Insurance", 300, "ops"),
        line("unrecovered:mg:insurance", "Insurance", -100, "ops"),
      ],
      (plan) => plan === "ops",
    );
    expect(management.map((a) => [a.number, a.name, a.cents])).toEqual([["6110", "Insurance", 900]]);
  });
});

describe("salaried hours added and removed on a draft's Inputs", () => {
  it("offers the programs, program areas and pools, and adds and removes a row", async () => {
    const before = (await inputs(ids.twoCoaches)).operations!;
    expect(new Set(before.bookingTargets.map((t) => t.kind))).toEqual(new Set(["product", "program_area", "pool"]));
    const admin = before.bookingTargets.find((t) => t.kind === "pool" && t.name === "Program admin")!;
    const director = before.positions.find((p) => p.name === "Executive Director")!;
    await addRows("plan_salaried_bookings", [
      { plan_id: ids.opsTwo, position_id: director.key, pool_id: admin.id, hours: 100 },
    ]);
    const added = (await inputs(ids.twoCoaches)).operations!.salariedHours.find(
      (h) => h.position === "Executive Director" && h.booked_to === "Program admin",
    );
    expect(added).toMatchObject({ hours: 100, target: { kind: "pool", id: admin.id } });
    await removeRows("plan_salaried_bookings", [added!.key]);
    expect((await inputs(ids.twoCoaches)).operations!.salariedHours).toEqual(before.salariedHours);
  });
});

describe("every row of Revenue and expenses explained from its values (cyc-seattle/platform#554)", () => {
  type Account = { number: string | null; name: string };
  const of = (lines: PlanLine[], account: Account) =>
    lines.filter((l) => l.account_number === account.number && l.account_name === account.name && l.amount_cents !== 0);
  /**
   * Why a row with these lines has no explanation: it's an entered amount (a fixed cost, a capital purchase, an amount
   * for a date, a salary), or every share of one, or it has no single unit: shares of several wholes with no quantity.
   */
  const exempt = (lines: PlanLine[]) => {
    const values = lines.map((l) => l.values!);
    const wholes = new Set(values.map((v) => v.whole?.id));
    return (
      values.every((v) => v.calculated_as === "entered") ||
      (values.every((v) => v.calculated_as === "share") &&
        wholes.size === 1 &&
        values[0]!.whole!.steps.length === 0 &&
        lines.reduce((t, l) => t + l.amount_cents, 0) === values[0]!.whole!.cents) ||
      (values.every((v) => v.calculated_as === "share" && v.quantity === null) && wholes.size > 1)
    );
  };
  type Section = ReturnType<typeof activityOf>["operating"];
  /** Each account's and parent's amount that isn't a heading, a subtotal or a row with sublines, and opens to nothing. */
  const unexplained = (lines: PlanLine[]) => (section: Section) =>
    section.groups.flatMap((g) => [
      ...(g.own !== undefined && g.own !== 0 && !g.ownSublines && !g.ownExplanation && !exempt(of(lines, g.parent!))
        ? [`${g.parent?.name} (own)`]
        : []),
      ...g.accounts
        .filter((a) => a.cents !== 0 && !a.sublines && !a.explanation && !exempt(of(lines, a)))
        .map((a) => a.name),
    ]);
  /**
   * Each account in a split section whose included amount opens to nothing, unless it's exempt. What a bonus base
   * counts of an indirect cost is a share of its offering's shared costs, so across offerings it's shares of several.
   */
  const splitUnexplained = (lines: PlanLine[], bonus: boolean) => (section: SplitSection, i: number) =>
    section.groups.flatMap((g) =>
      [...(g.own ? [g.own] : []), ...g.accounts]
        .filter((a) => !a.sublines && a.included !== 0 && !a.includedHow)
        .filter((a) => {
          // Revenue, direct costs, then indirect costs, which are a pool's lines.
          const own = of(lines, a).filter((l) => !l.revenue === i > 0 && l.key.startsWith("pool:") === (i === 2));
          const offerings = new Set(own.map((l) => l.cost_center_id));
          return !exempt(own) && !(bonus && i === 2 && offerings.size > 1);
        })
        .map((a) => a.name),
    );

  it("at the area, each program and each offering, in the net and the bonus base", async () => {
    const { results } = await plan(ids.budget);
    const { offerings } = await inputs(ids.budget);
    const own = offerings[ids.summer] ?? [];
    const lines = results!.lines.filter((l) => l.plan === ids.summerBudget);
    expect(lines.every((l) => l.values)).toBe(true);
    const levels: [string, typeof own, BonusLevel][] = [
      ["area", own, { kind: "area" }],
      ...[...new Set(own.map((o) => o.program))].map((program): [string, typeof own, BonusLevel] => [
        program,
        own.filter((o) => o.program === program),
        { kind: "program", program },
      ]),
      ...own.map((o): [string, typeof own, BonusLevel] => [o.key, [o], { kind: "offering", offering: o }]),
    ];
    let bonusViews = 0;
    for (const [name, listed, level] of levels) {
      const keys = new Set(listed.map((o) => o.key));
      const shown = lines.filter((l) => keys.has(l.cost_center_id ?? ""));
      const statement = netStatementOf(operating(shown), null);
      const sections = [statement.revenue, statement.direct, statement.indirect];
      expect(sections.flatMap(splitUnexplained(shown, false)), `${name}, net`).toEqual([]);
      if (!hasBonus(listed, results!)) continue;
      const bonus = bonusStatementOf(operating(lines), listed, level, results!)!;
      bonusViews += 1;
      const bonusMissing = [bonus.revenue, bonus.direct, bonus.indirect].flatMap(splitUnexplained(shown, true));
      expect(bonusMissing, `${name}, bonus base`).toEqual([]);
      expect(bonus.bottom.how, `${name}, bonus`).toBeTruthy();
      if (level.kind !== "area") expect(bonus.indirect.rate?.how, `${name}, shared costs`).toBeTruthy();
    }
    expect(bonusViews).toBeGreaterThan(0);
  });

  it("in the whole plan's Statement of activity", async () => {
    const { results } = await plan(ids.budget);
    const activity = activityOf(results!.lines);
    const sections = [activity.operating, activity.variable, activity.administrative, activity.outside];
    expect(sections.flatMap(unexplained(results!.lines))).toEqual([]);
  });

  it("but not a row with sublines, which only adds them up, nor an entered amount", async () => {
    const { results } = await plan(ids.budget);
    const activity = activityOf(results!.lines);
    const accounts = [activity.operating, activity.variable, activity.administrative, activity.outside].flatMap((s) =>
      s.groups.flatMap((g) => g.accounts),
    );
    expect(accounts.some((a) => a.sublines)).toBe(true);
    expect(accounts.filter((a) => a.sublines && a.explanation)).toEqual([]);
    const entered = accounts.filter((a) => {
      const own = of(results!.lines, a);
      return own.length > 0 && own.every((l) => l.values?.calculated_as === "entered");
    });
    expect(entered.length).toBeGreaterThan(0);
    expect(entered.filter((a) => !a.sublines && a.explanation).map((a) => a.name)).toEqual([]);
  });

  it("with every rate as a percent of an amount, and a share's percent on its own step", async () => {
    const { results } = await plan(ids.budget);
    const lines = results!.lines.filter((l) => l.plan === ids.summerBudget);
    const steps = netStatementOf(operating(lines), null)
      .direct.groups.flatMap((g) =>
        g.accounts.flatMap((a) => [a.includedHow, ...(a.sublines ?? []).map((l) => l.includedHow)]),
      )
      .flatMap((how) => how?.split("\n") ?? []);
    expect(steps.some((s) => / = [\d.]+% × \$/.test(s))).toBe(true);
    expect(steps.some((s) => /^[\d.]+% = /.test(s))).toBe(true);
    expect(steps.filter((s) => /\$[\d,.]+[^×\n]* × [\d.]+%/.test(s))).toEqual([]);
    // Never multiplied and divided by hours in one step.
    expect(steps.filter((s) => /hours.*÷.*hours/.test(s) && s.includes(" × "))).toEqual([]);
  });
});
