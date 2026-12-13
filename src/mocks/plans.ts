// A made-up club's 2027 Financial Plans, for local work, stories, and tests. Never real club figures. Their results
// come from platform's own engine, run on these rows the way platform's hook runs it, so they always add up.
import { computePlan, type How, type PlanData } from "@cyc-seattle/platform/planning";

type Row = Record<string, unknown>;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const ids = {
  org: id(1),
  summer: id(11),
  doublehanded: id(12),
  // Budget, active: Summer's, Doublehanded's and the Operations Plan.
  budget: id(601),
  summerBudget: id(201),
  doublehandedBudget: id(202),
  opsBudget: id(203),
  // Two coaches and Three coaches, drafts started from Budget, with Summer and the Operations Plan.
  twoCoaches: id(602),
  summerTwo: id(211),
  opsTwo: id(212),
  threeCoaches: id(603),
  firstPass: id(604),
  twoCoachesMarch: id(605),
  twoCoachesApril: id(606),
  summerThree: id(221),
  opsThree: id(222),
  // Who froze Budget.
  saver: id(901),
};

/** The Form 990 lines the made-up accounts are reported on, as platform's `form_990_lines` holds them. */
const form990Lines = [
  ["VIII", "1", "Contributions, gifts, grants, and other similar amounts"],
  ["VIII", "1f", "All other contributions, gifts, grants", "1"],
  ["VIII", "2", "Program service revenue"],
  ["VIII", "2a", "Program service revenue", "2"],
  ["VIII", "6", "Rents"],
  ["VIII", "6a", "Gross rents", "6"],
  ["VIII", "10", "Sales of inventory"],
  ["VIII", "10b", "Cost of goods sold", "10"],
  ["IX", "7", "Other salaries and wages"],
  ["IX", "10", "Payroll taxes"],
  ["IX", "16", "Occupancy"],
  ["IX", "23", "Insurance"],
].map(([part, line, name, parent], i) => ({
  id: id(70 + i),
  part: part!,
  line: line!,
  name: name!,
  // A sub-line, such as 1f, links to its line.
  parent_id: parent ? id(70 + i - 1) : null,
}));
const lineId = (part: string, line: string) => form990Lines.find((l) => l.part === part && l.line === line)!.id;

const account = (
  n: number,
  number: string,
  name: string,
  type: string,
  fn: string | null,
  more: { form_990_line_id?: string; included_in_mtdc?: boolean; parent_id?: string } = {},
) => ({
  id: id(n),
  number,
  name,
  type,
  form_990_line_id: null as string | null,
  default_function: fn,
  parent_id: null as string | null,
  contra_account_id: null,
  retired: false,
  included_in_mtdc: true,
  ...more,
});
/** Revenue on Form 990 Part VIII `line`, which says its source. */
const part8 = (line: string) => ({ form_990_line_id: lineId("VIII", line) });
const accounts = {
  summer: account(21, "4140", "Summer tuition", "revenue", null, part8("2a")),
  doublehanded: account(22, "4130", "Doublehanded tuition", "revenue", null, part8("2a")),
  storage: account(23, "4300", "Boat storage", "revenue", null, part8("6a")),
  gifts: account(24, "4500", "Individual gifts", "revenue", null, part8("1f")),
  wages: account(25, "5010", "Coach wages", "expense", "program", { form_990_line_id: lineId("IX", "7") }),
  tax: account(26, "5020", "Payroll tax", "expense", "program", { form_990_line_id: lineId("IX", "10") }),
  salaries: account(27, "5030", "Salaries", "expense", "management", { form_990_line_id: lineId("IX", "7") }),
  powerboats: account(28, "5110", "Powerboats", "expense", "program"),
  boats: account(29, "5130", "Boat upkeep", "expense", "program"),
  cards: account(30, "5310", "Card fees", "expense", "program"),
  insurance: account(31, "6110", "Insurance", "expense", "management", { form_990_line_id: lineId("IX", "23") }),
  audit: account(121, "6120", "Audit", "expense", "management"),
  rent: account(32, "6310", "Clubhouse rent", "expense", "management", {
    included_in_mtdc: false,
    form_990_line_id: lineId("IX", "16"),
  }),
  events: account(33, "7010", "Event costs", "expense", "fundraising"),
  equipment: account(34, "1510", "Equipment", "asset", null),
  occupancy: account(35, "7350", "Occupancy/Rent", "expense", null),
  // The Storage sub-account the Storage tab reads (cyc-seattle/platform#251).
  storageCosts: account(36, "7351", "Storage", "expense", null, { parent_id: id(35), included_in_mtdc: false }),
  tents: account(122, "5140", "Tents and equipment rental", "expense", "program", { included_in_mtdc: false }),
  // Netted from merchandise sales (Form 990 Part VIII line 10b).
  cogs: account(123, "6220", "Cost of goods sold", "expense", null, part8("10b")),
};

const product = (n: number, name: string, kind: string, area: string | null, revenue: string | null = null) => ({
  id: id(n),
  name,
  kind,
  revenue_account_id: revenue,
  program_area_id: area,
});
const products = {
  guppies: product(41, "Guppies", "program", ids.summer),
  opti: product(42, "Opti Camp", "program", ids.summer),
  jpod: product(43, "J-Pod", "program", ids.doublehanded),
  storage: product(44, "Boat storage", "storage_lease", null, accounts.storage.id),
  otters: product(45, "Sea Otters", "program", ids.summer),
  sailqube: product(46, "Sailqube Camp", "program", ids.summer),
  c420: product(47, "420 Camp", "program", ids.summer),
  keelboat: product(48, "Keelboat Camp", "program", ids.summer),
  adventure: product(49, "Adventure Camp", "program", ids.summer),
};

const boatClass = (n: number, name: string, sailors: number, account: string | null = null) => ({
  id: id(n),
  name,
  max_capacity: sailors,
  footprint_sq_ft: null,
  account_id: account,
});
const boatClasses = {
  opti: boatClass(51, "Opti", 1),
  sailqube: boatClass(52, "Sailqube", 2),
  c420: boatClass(53, "420", 2),
  rib: boatClass(54, "RIB", 0, accounts.powerboats.id),
  keelboat: boatClass(55, "Keelboat", 4),
};

/** The staff levels, a role at a grade, which each Operations Plan sets a rate for. */
const staffRoles = [
  { id: id(91), name: "Instructor", sort: 1 },
  { id: id(92), name: "Coach", sort: 2 },
];
export const staffLevels = (
  [
    [94, "Junior Instructor", 0, "junior"],
    [95, "Instructor", 0, "standard"],
    [96, "Senior Instructor", 0, "senior"],
    [97, "Volunteer Coach", 1, "volunteer"],
    [98, "Coach", 1, "standard"],
    [99, "Head Coach", 1, "head"],
  ] as const
).map(([n, name, role, grade]) => ({ id: id(n), name, role_id: staffRoles[role]!.id, grade }));
/** A staff level's id, by its name. */
const levelId = (name: string) => staffLevels.find((l) => l.name === name)!.id;

/** The club's boats of each class, on the asset list, which the engine counts on each day. */
const fleet = (
  [
    [boatClasses.opti, 20, "sailboat"],
    [boatClasses.sailqube, 12, "sailboat"],
    [boatClasses.c420, 10, "sailboat"],
    [boatClasses.keelboat, 2, "sailboat"],
    [boatClasses.rib, 8, "powerboat"],
  ] as const
).flatMap(([boat, count, kind]) =>
  Array.from({ length: count }, (_, i) => ({ boat, kind, name: `${boat.name} ${i + 1}` })),
);
const assets = fleet.map((b, i) => ({
  id: id(7000 + i),
  kind: b.kind,
  name: b.name,
  acquired_on: null,
  disposed_on: null,
}));
const boats = fleet.map((b, i) => ({ id: id(8000 + i), asset_id: id(7000 + i), boat_class_id: b.boat.id }));

const catalog = {
  organization: { id: ids.org, name: "Example Sailing Club", fiscal_year_start_month: 1 },
  organization_cost_accounts: (
    [
      ["coach_wages", accounts.wages],
      ["salaries", accounts.salaries],
      ["payroll_tax", accounts.tax],
      ["powerboats", accounts.powerboats],
      ["boat_maintenance", accounts.boats],
      ["travel", accounts.wages],
      ["cogs", accounts.cogs],
    ] as const
  ).map(([cost_type, a], i) => ({ id: id(60 + i), organization_id: ids.org, cost_type, account_id: a.id })),
  products: Object.values(products),
  program_areas: [
    { id: ids.summer, name: "Summer", revenue_account_id: accounts.summer.id },
    { id: ids.doublehanded, name: "Doublehanded", revenue_account_id: accounts.doublehanded.id },
  ],
  accounts: Object.values(accounts),
  form_990_lines: form990Lines,
  qualifications: [],
  qualification_covers: [],
  boat_classes: Object.values(boatClasses),
  staff_roles: staffRoles,
  staff_levels: staffLevels,
  assets,
  boats,
};

/** A term's row name in the Operations Plan, such as "Term Summer", which its id comes from. */
const termRow = (name: string) => `Term ${name}`;
/** The row name of the term that covers the whole year, which has no name of its own. */
const YEAR_TERM = "whole year";

/**
 * Rows of a plan, each with an id of its own, made from its plan and its name, and its plan. A row names another by
 * its id, in the same Financial Plan: its own plan's, or its Operations Plan's.
 */
class Copy {
  rows: Record<string, Row[]> = {};
  constructor(
    readonly plan: string,
    readonly operations: string = plan,
  ) {}
  add(table: string, name: string, fields: Row): string {
    const row = { id: this.id(name), plan_id: this.plan, ...fields };
    (this.rows[table] ??= []).push(row);
    return row.id;
  }
  /** The id of this plan's row named `name`. */
  id(name: string): string {
    return `${this.plan}:${name}`;
  }
  /** The id of the Operations Plan's row named `name`. */
  op(name: string): string {
    return `${this.operations}:${name}`;
  }
}

const date = (start: string, days: number) => {
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const budgetLine = (
  c: Copy,
  name: string,
  a: { id: string },
  cents: number,
  type: string,
  center: string | null,
  more: Row = {},
) =>
  c.add("plan_budget_lines", name, {
    name,
    account_id: a.id,
    function: null,
    cost_center_type: type,
    cost_center_id: center,
    amount_cents: cents,
    fiscal_year: 2027,
    note: null,
    ...more,
  });

const laborLine = (
  c: Copy,
  name: string,
  level: string,
  hours: number,
  type: string,
  center: string | null,
  a: { id: string },
) =>
  c.add("plan_labor_lines", name, {
    name,
    cost_center_type: type,
    cost_center_id: center,
    staff_level_id: levelId(level),
    hours,
    account_id: a.id,
    function: null,
    note: null,
  });

/** The Operations Plan: the year's rates, the indirect costs, boat storage, fundraising, and a powerboat. */
function operations(plan: string): Copy {
  const c = new Copy(plan);
  c.add("plan_rates", "Lodging, a night", { name: "Lodging, a night", amount_cents: 15_000, unit: "nights" });
  c.add("plan_rates", "Mileage, a mile", { name: "Mileage, a mile", amount_cents: 70, unit: "miles" });
  const tax = (name: string, sort: number, fields: Row) =>
    c.add("plan_payroll_taxes", name, { name, wage_share: null, hourly_cents: null, sort, ...fields });
  tax("Social Security", 1, { wage_share: 0.062 });
  tax("Medicare", 2, { wage_share: 0.0145 });
  tax("WA unemployment", 3, { wage_share: 0.0027 });
  tax("L&I", 4, { hourly_cents: 45.235 });
  const level = (name: string, cents: number) =>
    c.add("plan_staff_levels", name, { staff_level_id: levelId(name), hourly_rate_cents: cents });
  level("Junior Instructor", 0);
  level("Instructor", 2_200);
  level("Coach", 3_200);
  const ga = c.add("plan_pools", "Management and general", {
    name: "Management and general",
    function: "management",
  });
  const admin = c.add("plan_pools", "Program admin", { name: "Program admin", function: "program" });
  const position = (name: string, salary: number, coaching: number | null = null) =>
    c.add("plan_salaried_positions", name, {
      name,
      annual_salary_cents: salary,
      hourly_coaching_rate_cents: coaching,
    });
  const booking = (position: string, to: string, hours: number, target: Row) =>
    c.add("plan_salaried_bookings", `${position} on ${to}`, {
      position_id: c.id(position),
      product_id: null,
      program_area_id: null,
      pool_id: null,
      hours,
      ...target,
    });
  position("Executive Director", 5_500_000);
  position("Program Director", 4_500_000, 3_000);
  booking("Executive Director", "Management and general", 2_080, { pool_id: ga });
  booking("Program Director", "Guppies", 200, { product_id: products.guppies.id });
  booking("Program Director", "Program admin", 1_400, { pool_id: admin });
  booking("Program Director", "Management and general", 180, { pool_id: ga });
  for (const [boat, upkeep, fuel] of [
    [boatClasses.opti, 150, 50],
    [boatClasses.sailqube, 200, 50],
    [boatClasses.keelboat, 900, 400],
    [boatClasses.c420, 300, 50],
    [boatClasses.rib, 800, 1_500],
  ] as const) {
    c.add("plan_boat_rates", boat.name, {
      boat_class_id: boat.id,
      maintenance_per_boat_hour_cents: upkeep,
      fuel_per_hour_cents: fuel,
    });
  }
  c.add("plan_boat_providers", "CSC", { name: "CSC", owned_by_organization: true });
  c.add("plan_boat_providers", "Participants", { name: "Participants", owned_by_organization: false });
  c.add("plan_boat_providers", "Sound Charters", { name: "Sound Charters", owned_by_organization: false });
  c.add("plan_boat_provider_rates", "Sound Charters RIB", {
    provider_id: c.id("Sound Charters"),
    boat_class_id: boatClasses.rib.id,
    per_day_cents: 10_000,
  });
  c.add("plan_revenue_charges", "Card fees", {
    name: "Card fees",
    rate: 0.03,
    product_kinds: ["program"],
    account_id: accounts.cards.id,
    note: "What the card processor charged *last year*.",
  });
  const bonus = c.add("plan_bonus_owners", "Program Director bonus", {
    role_name: "Program Director",
    account_id: accounts.salaries.id,
    position_id: c.id("Program Director"),
  });
  for (const [p, rate, shared] of [
    [products.guppies, 0.05, 0.15],
    [products.opti, 0.05, 0.15],
    [products.jpod, 0.1, 0.2],
  ] as const) {
    c.add("plan_bonus_owner_products", `bonus ${p.name}`, {
      bonus_owner_id: bonus,
      product_id: p.id,
      bonus_rate: rate,
      shared_cost_rate: shared,
    });
  }
  const line = (name: string, a: { id: string }, cents: number, type: string, center: string | null, more: Row = {}) =>
    budgetLine(c, name, a, cents, type, center, more);
  line("Insurance", accounts.insurance, 900_000, "pool", ga, { note: "Renews in March." });
  line("Audit", accounts.audit, 400_000, "pool", ga);
  line("Clubhouse rent", accounts.rent, 600_000, "pool", ga);
  // Each area's storage rent, charged to the area, and what's left for every program to share.
  const storage = "Storage (dinghy float and dry storage, by area)";
  line(`${storage}: Summer`, accounts.storageCosts, 980_000, "program_area", ids.summer, { name: storage });
  line(`${storage}: Doublehanded`, accounts.storageCosts, 700_000, "program_area", ids.doublehanded, {
    name: storage,
  });
  line("Self storage facility", accounts.storageCosts, 172_800, "pool", ga);
  line("Spring gala gifts", accounts.gifts, 2_000_000, "org", null);
  line("Spring gala costs", accounts.events, 300_000, "fundraising", null);
  const capital = (name: string, cents: number, sort: number, more: Row = {}) =>
    c.add("plan_capital_items", name, {
      name,
      amount_cents: cents,
      account_id: accounts.equipment.id,
      sort,
      note: null,
      link: null,
      ...more,
    });
  capital("Powerboat", 3_500_000, 1, {
    note: "Replaces the oldest RIB, which failed its survey.",
    link: "https://example.org/powerboat-quote",
  });
  capital("Six Optis", 2_100_000, 2);
  capital("Float repairs", 1_200_000, 3);
  capital("Sail locker", 500_000, 4);
  capital("Trailer", 500_000, 5);
  line("Storage dock upkeep", accounts.boats, 300_000, "offering", c.id("Boat storage"));
  laborLine(c, "Winter boat repairs", "Instructor", 120, "pool", c.id("Program admin"), accounts.boats);
  c.add("plan_closed_dates", "Fourth of July", { date: "2027-07-05", name: "Independence Day, observed" });
  // Each term's name leaves out the year, which is the Financial Plan's; the whole year's has none (cyc-seattle/platform#457).
  for (const [name, starts_on, ends_on] of [
    [null, "2027-01-01", "2027-12-31"],
    ["Spring", "2027-03-01", "2027-06-15"],
    ["Summer", "2027-06-16", "2027-08-31"],
    ["Fall", "2027-09-01", "2027-11-30"],
  ]) {
    c.add("plan_terms", termRow(name ?? YEAR_TERM), { name, starts_on, ends_on });
  }
  c.add("plan_offerings", "Boat storage", {
    offering_id: catalogOffering(products.storage.id, "Boat storage 2027"),
    term_id: c.op(termRow(YEAR_TERM)),
    starts_on: "2027-01-01",
    ends_on: "2027-12-31",
    capacity: 40,
    target_enrollment: 36,
    price_cents: 60_000,
    cogs_rate: null,
    note: null,
  });
  return c;
}

/** The catalog's offerings the plans plan, each named once: every Financial Plan of the year plans the same. */
export const catalogOfferings = new Map<string, { id: string; product_id: string; name: string }>();
const catalogOffering = (productId: string, name: string): string => {
  const id = `catalog:${name}`;
  catalogOfferings.set(id, { id, product_id: productId, name });
  return id;
};

const offering = (
  c: Copy,
  name: string,
  p: { id: string },
  term: string | null,
  starts_on: string,
  ends_on: string,
  fields: { capacity: number; target: number; price: number; cogs?: number; note?: string },
  session: string,
) =>
  c.add("plan_offerings", name, {
    offering_id: catalogOffering(p.id, name),
    product_id: p.id,
    plan_session_id: plannedSession(c, session, starts_on, ends_on),
    term_id: c.op(termRow(term ?? YEAR_TERM)),
    starts_on,
    ends_on,
    capacity: fields.capacity,
    target_enrollment: fields.target,
    price_cents: fields.price,
    cogs_rate: fields.cogs ?? null,
    note: fields.note ?? null,
  });

/** The plan's session named `name`, made once, which names the offerings in it. */
const plannedSession = (c: Copy, name: string, starts_on: string, ends_on: string) =>
  c.rows["plan_sessions"]?.some((r) => r["id"] === c.id(`session ${name}`))
    ? c.id(`session ${name}`)
    : c.add("plan_sessions", `session ${name}`, { name, starts_on, ends_on, session_id: null });

const activity = (
  c: Copy,
  name: string,
  offeringId: string | null,
  on: string,
  start: string,
  end: string,
  block: string | null,
  kind = "practice",
  // A practice is on the water for all of it unless given less, as platform fills drafts (cyc-seattle/platform#544).
  onWater: [start: string | null, end: string | null] = kind === "practice" ? [start, end] : [null, null],
) =>
  c.add("plan_activities", name, {
    offering_id: offeringId,
    date: on,
    start_time: start,
    end_time: end,
    on_water_start_time: onWater[0],
    on_water_end_time: onWater[1],
    kind,
    uses_boats: kind === "practice",
    block_id: block,
  });

/** What an activity is given: its staff at one level, if any, and its boats: the club's, and any sailors bring. */
function given(
  c: Copy,
  name: string,
  activityId: string,
  staff: [level: string, count: number] | null,
  boats: [boat: { id: string; name: string }, count: number, owned?: number][],
) {
  if (staff) {
    c.add("plan_activity_staff", `${name} staff`, {
      activity_id: activityId,
      staff_level_id: levelId(staff[0]),
      position_id: null,
      count: staff[1],
      pay: null,
    });
  }
  for (const [boat, count, owned] of boats) {
    c.add("plan_activity_boats", `${name} ${boat.name}`, {
      activity_id: activityId,
      boat_class_id: boat.id,
      provider_id: c.op("CSC"),
      count,
    });
    if (owned) {
      c.add("plan_activity_boats", `${name} ${boat.name} owned`, {
        activity_id: activityId,
        boat_class_id: boat.id,
        provider_id: c.op("Participants"),
        count: owned,
      });
    }
  }
}

/** A quarter of an hour after `time`. */
const quarterAfter = (time: string) => {
  const m = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) + 15;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00`;
};

/**
 * Summer: seven camps in four blocks each weekday for nine weeks. Week 3 starts on a closed day, week 2 has an
 * instructor too few on the dock, and week 4 takes more Sailqubes than the club has. `instructors` is how many the
 * morning dock gets.
 */
function summer(plan: string, operations: string, instructors: number): Copy {
  const c = new Copy(plan, operations);
  const settings = (
    p: { id: string; name: string },
    level: string,
    perCoach: number,
    perPowerboat: number | null,
    note: string | null,
  ) =>
    c.add("plan_programs", `${p.name} settings`, {
      product_id: p.id,
      staff_level_id: levelId(level),
      sailors_per_coach: perCoach,
      sailboats_per_powerboat: perPowerboat,
      note,
    });
  settings(
    products.guppies,
    "Instructor",
    10,
    3,
    "If there are more than 12 Guppies, add a **Junior Instructor**.; Guppies sail Sailqubes.",
  );
  settings(products.otters, "Instructor", 10, 3, null);
  settings(products.opti, "Instructor", 8, 6, "Never fewer than 2 instructors on the water.");
  settings(products.sailqube, "Instructor", 8, 6, null);
  settings(products.c420, "Coach", 8, 8, null);
  settings(products.keelboat, "Coach", 6, null, null);
  settings(products.adventure, "Instructor", 8, 3, null);
  budgetLine(c, "Tent rental", accounts.tents, 180_000, "program_area", ids.summer);
  laborLine(c, "Camp setup", "Instructor", 40, "program_area", ids.summer, accounts.wages);
  // Each camp: its product, the weeks it runs, its sailors, its fee, and its time of day.
  const camps = [
    { p: products.guppies, weeks: [1, 2, 3, 4, 5, 6, 7, 8, 9], max: 10, target: 9, price: 39_500, end: "12:00:00" },
    { p: products.otters, weeks: [1, 2, 3, 4, 5, 6, 7, 8, 9], max: 12, target: 10, price: 39_500, end: "12:00:00" },
    { p: products.opti, weeks: [1, 2, 3, 4, 5, 6, 7, 8, 9], max: 16, target: 14, price: 52_500, end: "15:00:00" },
    { p: products.sailqube, weeks: [1, 2, 3, 4, 5, 6, 7, 8], max: 12, target: 10, price: 52_500, end: "15:00:00" },
    { p: products.c420, weeks: [2, 3, 4, 5, 6, 7, 8], max: 12, target: 9, price: 61_000, end: "15:00:00" },
    { p: products.keelboat, weeks: [2, 4, 6, 8], max: 8, target: 6, price: 65_000, end: "15:00:00" },
    { p: products.adventure, weeks: [1, 3, 5, 7, 9], max: 16, target: 12, price: 48_000, end: "15:00:00" },
  ];
  // The camps that share each block, and what the block has.
  const blocks: {
    name: string;
    camps: string[];
    staff: [string, number];
    ribs: number;
    boats: (week: number) => [{ id: string; name: string }, number][];
  }[] = [
    {
      name: "Morning dock",
      camps: ["Guppies", "Sea Otters"],
      staff: ["Instructor", instructors],
      ribs: 2,
      boats: (week) => [[boatClasses.sailqube, week === 4 ? 9 : 6]],
    },
    {
      name: "Day camps",
      camps: ["Opti Camp", "Sailqube Camp"],
      staff: ["Instructor", 4],
      ribs: 2,
      boats: () => [
        [boatClasses.opti, 14],
        [boatClasses.sailqube, 5],
      ],
    },
    {
      name: "Big boats",
      camps: ["420 Camp", "Keelboat Camp"],
      staff: ["Coach", 2],
      ribs: 2,
      boats: () => [
        [boatClasses.c420, 6],
        [boatClasses.keelboat, 2],
      ],
    },
    { name: "Adventure", camps: ["Adventure Camp"], staff: ["Instructor", 2], ribs: 1, boats: () => [] },
  ];
  for (let week = 1; week <= 9; week++) {
    const monday = date("2027-06-21", 7 * (week - 1));
    const session = `Week ${week}`;
    const running = camps
      .filter((camp) => camp.weeks.includes(week))
      .map((camp) => ({
        ...camp,
        id: offering(
          c,
          `${camp.p.name} ${session}`,
          camp.p,
          "Summer",
          monday,
          date(monday, 4),
          {
            capacity: camp.max,
            target: week === 1 && camp.p === products.guppies ? 6 : camp.target,
            price: camp.price,
            ...(camp.p === products.opti && { cogs: 0.04 }),
            ...(camp.p === products.opti && week === 1 && { note: "Lunch is included." }),
          },
          session,
        ),
      }));
    for (let day = 0; day < 5; day++) {
      const on = date(monday, day);
      for (const shared of blocks) {
        const own = running.filter((camp) => shared.camps.includes(camp.p.name));
        if (own.length === 0) {
          continue;
        }
        const staff: [string, number] =
          shared.name === "Morning dock" && week === 2 ? [shared.staff[0], shared.staff[1] - 1] : shared.staff;
        // The block's camps set up and clean up together, and share its RIBs; each has its own staff and boats.
        const name = `${shared.name} ${on}`;
        const b = c.add("plan_activity_blocks", name, { date: on, name });
        const end = own
          .map((camp) => camp.end)
          .sort()
          .at(-1)!;
        given(
          c,
          `${name} setup`,
          activity(c, `${name} setup`, null, on, "08:30:00", "09:00:00", b, "setup"),
          staff,
          [],
        );
        // The morning's boats go out half an hour after it starts, and come in half an hour before it ends.
        const onWater: [string, string] | undefined =
          shared.name === "Morning dock" ? ["09:30:00", "11:30:00"] : undefined;
        const ribs: [{ id: string; name: string }, number][] = [[boatClasses.rib, shared.ribs]];
        if (own.length > 1) {
          given(
            c,
            `${name} shared`,
            activity(c, `${name} shared`, null, on, "09:00:00", end, b, "practice", onWater),
            null,
            ribs,
          );
        }
        const boats = shared.boats(week);
        own.forEach((camp, i) => {
          const count = Math.floor(staff[1] / own.length) + (i < staff[1] % own.length ? 1 : 0);
          given(
            c,
            `${camp.p.name} ${on}`,
            activity(c, `${camp.p.name} ${on}`, camp.id, on, "09:00:00", camp.end, b, "practice", onWater),
            [staff[0], count],
            [...(own.length === 1 ? ribs : []), ...boats.filter((_, j) => j % own.length === i)],
          );
        });
        given(
          c,
          `${name} clean up`,
          activity(c, `${name} clean up`, null, on, end, quarterAfter(end), b, "clean_up"),
          staff,
          [],
        );
      }
    }
  }
  return c;
}

/** Doublehanded: J-Pod's spring and fall terms, one practice a week. Its last fall practice has no block yet. */
function doublehanded(plan: string, operations: string): Copy {
  const c = new Copy(plan, operations);
  c.add("plan_programs", "J-Pod settings", {
    product_id: products.jpod.id,
    staff_level_id: levelId("Coach"),
    sailors_per_coach: 8,
    sailboats_per_powerboat: 8,
    note: "Most sailors bring their own 420s.",
  });
  for (const [session, first, weeks, target] of [
    ["Spring", "2027-03-02", 12, 12],
    ["Fall", "2027-09-07", 10, 10],
  ] as const) {
    const o = offering(
      c,
      `J-Pod ${session}`,
      products.jpod,
      session,
      first,
      date(first, 7 * (weeks - 1)),
      {
        capacity: 16,
        target,
        price: 145_000,
      },
      session,
    );
    for (let week = 0; week < weeks; week++) {
      const on = date(first, 7 * week);
      const last = session === "Fall" && week === weeks - 1;
      const b = last ? null : c.add("plan_activity_blocks", `J-Pod ${on}`, { date: on, name: `J-Pod ${on}` });
      const practice = activity(c, `J-Pod ${on}`, o, on, "16:00:00", "19:00:00", b);
      if (last) {
        c.add("plan_activity_costs", `J-Pod ${on} entry`, {
          activity_id: practice,
          name: "Regatta entry",
          amount_cents: 17_000,
        });
        // 2 coaches, 2 nights each, at the year's lodging rate.
        c.add("plan_activity_costs", `J-Pod ${on} hotel`, {
          activity_id: practice,
          name: "Hotel",
          rate_id: c.op("Lodging, a night"),
          quantity: 4,
          amount_cents: null,
        });
      }
      if (!last) {
        given(
          c,
          `J-Pod ${on}`,
          practice,
          ["Coach", 2],
          [
            [boatClasses.rib, 2],
            [boatClasses.c420, 3, 3],
          ],
        );
      }
    }
  }
  return c;
}

const copies = {
  [ids.summerBudget]: summer(ids.summerBudget, ids.opsBudget, 3),
  [ids.doublehandedBudget]: doublehanded(ids.doublehandedBudget, ids.opsBudget),
  [ids.opsBudget]: operations(ids.opsBudget),
  [ids.summerTwo]: summer(ids.summerTwo, ids.opsTwo, 4),
  [ids.opsTwo]: operations(ids.opsTwo),
  [ids.summerThree]: summer(ids.summerThree, ids.opsThree, 5),
  [ids.opsThree]: operations(ids.opsThree),
};

const notes: Record<string, string[] | null> = {
  [ids.summerBudget]: ["Guppies and Opti Camp share the dock in the morning.", "No sailing on Monday, July 5."],
  [ids.doublehandedBudget]: null,
  [ids.opsBudget]: ["No more than 4 RIBs on the water at once.", "Keep one RIB ashore for repairs on summer weekdays."],
};

const set = (setId: string, fields: Row) => ({
  id: setId,
  organization_id: ids.org,
  fiscal_year: 2027,
  frozen_at: null,
  frozen_by: null,
  note: null,
  parent_id: null,
  archived_at: null,
  effective_from: null,
  user_created: null,
  date_created: null,
  ...fields,
});
const budget = set(ids.budget, {
  name: "Budget",
  status: "frozen",
  effective_from: "2026-07-01",
  note: "Reviewed with the board",
  frozen_at: "2027-03-10T18:00:00Z",
  frozen_by: ids.saver,
});
const parent = { id: ids.budget, name: "Budget" };
const twoCoaches = set(ids.twoCoaches, {
  name: "Two coaches",
  status: "draft",
  effective_from: "2027-09-01",
  parent_id: parent,
  note: "A fourth instructor on every **summer morning**.",
});
const threeCoaches = set(ids.threeCoaches, { name: "Three coaches", status: "draft", parent_id: parent });
// Frozen before Budget, then archived. It holds no plans, so only Planning's list shows it.
const firstPass = set(ids.firstPass, {
  name: "First pass",
  status: "frozen",
  frozen_at: "2027-02-14T18:00:00Z",
  frozen_by: ids.saver,
  archived_at: "2027-03-10T18:05:00Z",
});

/** Each Financial Plan's plans: a program area's Program Plan, or its Operations Plan. */
const plans: { id: string; set: Row; kind: "program_area" | "operations"; program_area_id: string | null }[] = [
  { id: ids.summerBudget, set: budget, kind: "program_area", program_area_id: ids.summer },
  { id: ids.doublehandedBudget, set: budget, kind: "program_area", program_area_id: ids.doublehanded },
  { id: ids.opsBudget, set: budget, kind: "operations", program_area_id: null },
  { id: ids.summerTwo, set: twoCoaches, kind: "program_area", program_area_id: ids.summer },
  { id: ids.opsTwo, set: twoCoaches, kind: "operations", program_area_id: null },
  { id: ids.summerThree, set: threeCoaches, kind: "program_area", program_area_id: ids.summer },
  { id: ids.opsThree, set: threeCoaches, kind: "operations", program_area_id: null },
];

const rowTables = [
  "plan_programs",
  "plan_offerings",
  "plan_sessions",
  "plan_activities",
  "plan_activity_blocks",
  "plan_activity_staff",
  "plan_activity_boats",
  "plan_activity_costs",
  "plan_labor_lines",
  "plan_budget_lines",
  "plan_rates",
  "plan_payroll_taxes",
  "plan_revenue_charges",
  "plan_staff_levels",
  "plan_salaried_positions",
  "plan_salaried_bookings",
  "plan_boat_rates",
  "plan_boat_providers",
  "plan_boat_provider_rates",
  "plan_pools",
  "plan_bonus_owners",
  "plan_bonus_owner_products",
  "plan_closed_dates",
  "plan_capital_items",
  "plan_terms",
] as const;

const rowsOf = (planIds: string[], table: string) => planIds.flatMap((p) => copies[p]?.rows[table] ?? []);

/** A Financial Plan's results, as platform's hook works them out and writes them. */
/** The engine platform runs now. */
export const engine = "1.39.0+engine.0a1b2c3d4e5f";

/** A decimal, which Directus returns as a string. */
const decimal = (value: number | null | undefined) => (value == null ? null : String(value));

function results(setRow: Row, calculatedAt: string, platformVersion: string | null): Record<string, Row[]> {
  const own = plans.filter((p) => p.set === setRow);
  const planIds = own.map((p) => p.id);
  const data = {
    ...catalog,
    offerings: [...catalogOfferings.values()],
    fiscal_year: 2027,
    plans: own.map(({ id, kind, program_area_id }) => ({ id, kind, program_area_id })),
    ...Object.fromEntries(rowTables.map((table) => [table, rowsOf(planIds, table)])),
  } as unknown as PlanData;
  const out = computePlan(data);
  const operations = own.find((p) => p.kind === "operations")?.id;
  const areaPlan = (area: string | null | undefined) =>
    own.find((p) => p.kind === "program_area" && p.program_area_id === area)?.id ?? operations;
  const offerings = new Map((data.plan_offerings as unknown as Row[]).map((o) => [o["id"], o]));
  const terms = new Map(((data.plan_terms ?? []) as unknown as Row[]).map((t) => [t["id"], t]));
  const resultTerm = (id: string | null | undefined) => ({
    term_id: id ?? null,
    term_name: terms.get(id)?.["name"] ?? null,
    term_starts_on: terms.get(id)?.["starts_on"] ?? null,
  });
  const ownerOf = (type: string, subject: string | null) => {
    if (type === "offering") {
      return offerings.get(subject)?.["plan_id"] as string | undefined;
    }
    if (type === "product") {
      return areaPlan(catalog.products.find((p) => p.id === subject)?.program_area_id);
    }
    if (type === "program_area" || type === "program_area_term") {
      return areaPlan(subject);
    }
    return operations;
  };
  const accountOf = (accountId: string) => {
    const a = catalog.accounts.find((x) => x.id === accountId)!;
    return {
      id: a.id,
      type: a.type,
      number: a.number,
      name: a.name,
      form_990_line_id: a.form_990_line_id,
      included_in_mtdc: a.included_in_mtdc,
    };
  };
  const setId = setRow["id"];
  // A share's values, linked to its whole, as platform's hook stores them (cyc-seattle/platform#554).
  const shareFields = (how: How | null) => {
    const whole = how?.calculated_as === "share" ? how.whole : null;
    return {
      shared_cost_id: whole && "shared_cost_index" in whole ? `${setId}-shared-${whole.shared_cost_index}` : null,
      position_result_id: whole && "position_id" in whole ? `${setId}-position-${whole.position_id}` : null,
      bonus_program_id:
        whole && "bonus_program_index" in whole ? `${setId}-bonus-program-${whole.bonus_program_index}` : null,
      share_percent: decimal(whole ? how!.share_percent : null),
      share_basis: decimal(whole ? how!.share_basis : null),
      rounding_cents: how?.rounding_cents || null,
    };
  };
  const howFields = (how: How) => ({
    calculated_as: how.calculated_as,
    quantity: decimal(how.quantity),
    quantity_unit: how.quantity_unit,
    unit_rate_cents: decimal(how.unit_rate_cents),
    percent_rate: decimal(how.percent_rate),
    percent_of_cents: how.percent_of_cents,
    percent_of: how.percent_of,
    ...shareFields(how),
  });
  return {
    plan_results: [
      {
        financial_plan_id: setId,
        calculated_at: calculatedAt,
        platform_version: platformVersion,
        revenue_cents: out.organization.revenue_cents,
        expenses_cents: out.organization.expenses_cents,
        change_in_net_assets_cents: out.organization.change_in_net_assets_cents,
        capital_purchases_cents: out.organization.capital_purchases_cents,
        net_change_in_cash_cents: out.organization.net_change_in_cash_cents,
        indirect_cents: out.organization.indirect.indirect_cents,
        program_mtdc_cents: out.organization.indirect.program_mtdc_cents,
        // A decimal, which Directus returns as a string.
        indirect_cost_rate: out.organization.indirect.indirect_cost_rate?.toString() ?? null,
      },
    ],
    plan_result_shared_costs: out.shared_costs.map((c, i) => ({
      id: `${setId}-shared-${i}`,
      financial_plan_id: setId,
      plan_id: ownerOf(c.cost_center_type, c.cost_center_id) ?? null,
      name: c.name,
      amount_cents: c.amount_cents,
      split_by: c.split_by,
      split_total: String(c.split_total),
      ...howFields(c.how),
    })),
    plan_result_positions: out.positions.map((p) => ({
      id: `${setId}-position-${p.position_id}`,
      financial_plan_id: setId,
      position_id: p.position_id,
      name: p.name,
      salary_cents: p.salary_cents,
      salaried_coaching_hours: String(p.salaried_coaching_hours),
      booking_hours: String(p.booking_hours),
    })),
    plan_result_lines: out.lines.map((l, i) => ({
      id: `${setId}-line-${i}`,
      financial_plan_id: setId,
      plan_id: ownerOf(l.cost_center_type, l.cost_center_id) ?? null,
      line: l.line_key,
      line_name: l.line_name,
      line_kind: l.line_kind,
      cost_center_id: l.cost_center_id,
      cost_center_type: l.cost_center_type,
      amount_cents: l.amount_cents,
      function: l.function,
      explanation: l.explanation,
      account_id: accountOf(l.account_id),
      pool_id: l.pool_id,
      ...howFields(l.how),
    })),
    plan_result_pnl: out.pnl.map((p) => ({
      financial_plan_id: setId,
      plan_id: ownerOf(p.level, p.subject_id) ?? null,
      level: p.level,
      subject_id: p.subject_id,
      name: catalog.products.find((x) => x.id === p.subject_id)?.name ?? p.subject_id,
      revenue_cents: p.revenue_cents,
      expense_cents: p.expense_cents,
      mtdc_cents: p.mtdc_cents,
      enrollment: p.enrollment,
      days: p.days,
      sailor_days: p.sailor_days,
      allocated_capacity: p.allocated_capacity,
      breakeven_enrollment: p.breakeven_enrollment,
      revenue_explanation: p.revenue_explanation,
      expense_explanation: p.expense_explanation,
      breakeven_explanation: p.breakeven_explanation,
      indirect_share_percent: decimal(p.indirect_share_percent),
      breakeven_revenue_cents: p.breakeven_revenue_cents,
      breakeven_costs_cents: p.breakeven_costs_cents,
      short_revenue_cents: p.short_revenue_cents,
      short_costs_cents: p.short_costs_cents,
      activity_hours: String(p.activity_hours),
      ...resultTerm(p.term_id),
    })),
    plan_result_bonuses: out.bonuses.map((b, i) => ({
      id: `${setId}-bonus-${i}`,
      financial_plan_id: setId,
      plan_id: areaPlan(b.program_area_id),
      bonus_owner_id: b.bonus_owner_id,
      name: b.role_name,
      bonus_rate: b.bonus_rate,
      net_cents: b.net_cents,
      bonus_cents: b.bonus_cents,
      bonus_explanation: b.bonus_explanation,
      ...resultTerm(b.term_id),
    })),
    plan_result_bonus_programs: out.bonus_programs.map((p, i) => ({
      id: `${setId}-bonus-program-${i}`,
      financial_plan_id: setId,
      bonus_id: `${setId}-bonus-${p.bonus_index}`,
      product_id: p.product_id,
      revenue_cents: p.revenue_cents,
      direct_cents: p.direct_cents,
      // A decimal, which Directus returns as a string.
      shared_cost_rate: String(p.shared_cost_rate),
      shared_cents: p.shared_cents,
      base_cents: p.base_cents,
      bonus_cents: p.bonus_cents,
      shared_explanation: p.shared_explanation,
      bonus_explanation: p.bonus_explanation,
      share_percent: decimal(p.share_percent),
      rounding_cents: p.rounding_cents || null,
    })),
    plan_result_bonus_lines: out.bonus_lines.map((b) => ({
      financial_plan_id: setId,
      bonus_id: `${setId}-bonus-${b.bonus_index}`,
      line_id: b.line_index === null ? null : `${setId}-line-${b.line_index}`,
      offering_id: b.offering_id,
      counted_cents: b.counted_cents,
      counted_explanation: b.counted_explanation,
      left_out_explanation: b.left_out_explanation,
      left_out_reason: b.left_out_reason,
      ...shareFields(b.how),
    })),
    plan_result_capital: out.capital.map((item) => ({
      financial_plan_id: setId,
      rank: item.rank,
      item_id: item.item_id,
      name: item.name,
      amount_cents: item.amount_cents,
      running_cents: item.running_cents,
      funded: item.funded,
    })),
    plan_result_warnings: out.warnings.map((w) => ({
      financial_plan_id: setId,
      plan_id: w.plan_id ?? null,
      code: w.code,
      message: w.message,
      category: w.category,
      severity: ("severity" in w ? w.severity : null) as "warning" | "error" | null,
      subject_id: w.subject_id ?? null,
      date: w.date ?? null,
    })),
  };
}

// Budget's results, as platform calculated them when it was frozen, and Two coaches', after its latest change, before
// platform's engine changed. Three coaches' are still being calculated.
const worked = [
  results(budget, "2027-03-10T18:00:00Z", "1.38.1+engine.9f8e7d6c5b4a"),
  results(twoCoaches, "2027-04-02T23:05:00Z", "1.38.1+engine.9f8e7d6c5b4a"),
];
const resultTables = Object.fromEntries(
  [
    "plan_results",
    "plan_result_lines",
    "plan_result_pnl",
    "plan_result_warnings",
    "plan_result_capital",
    "plan_result_bonuses",
    "plan_result_bonus_programs",
    "plan_result_bonus_lines",
    "plan_result_shared_costs",
    "plan_result_positions",
  ].map((table) => [table, worked.flatMap((r) => r[table] ?? [])]),
);
resultTables["plan_results"]!.push({
  ...worked[0]!["plan_results"]![0]!,
  financial_plan_id: ids.firstPass,
  platform_version: "1.37.0+engine.9f8e7d6c5b4a",
});

const planIds = Object.keys(copies);
/** A row's staff level, expanded as the app asks for it. */
const staffLevel = (r: Row) => staffLevels.find((l) => l.id === r["staff_level_id"]) ?? null;
const named = (row: { id: string; name: string }) => ({ id: row.id, name: row.name });

/** Each table's rows, as Directus would return them, with relations expanded where the app asks for them. */
export const tables: Record<string, Row[]> = {
  directus_users: [{ id: ids.saver, first_name: "Morgan", last_name: "Keel" }],
  organizations: [catalog.organization],
  organization_cost_accounts: catalog.organization_cost_accounts,
  program_areas: catalog.program_areas,
  accounts: catalog.accounts,
  form_990_lines: catalog.form_990_lines,
  products: catalog.products,
  boat_classes: catalog.boat_classes,
  assets: catalog.assets,
  boats: catalog.boats,
  financial_plans: [budget, twoCoaches, threeCoaches, firstPass],
  // financial_plan_id and program_area_id are expanded when a request asks for their fields.
  plans: plans.map((p) => {
    const area = catalog.program_areas.find((a) => a.id === p.program_area_id);
    return {
      id: p.id,
      financial_plan_id: p.set,
      kind: p.kind,
      program_area_id: area ? named(area) : null,
      notes: notes[p.id] ?? null,
    };
  }),
  ...Object.fromEntries(rowTables.map((table) => [table, rowsOf(planIds, table)])),
  // Expanded as the app asks for them: the products, accounts, pools and positions rows name.
  plan_programs: rowsOf(planIds, "plan_programs").map((r) => ({
    ...r,
    product_id: named(catalog.products.find((p) => p.id === r["product_id"])!),
    staff_level_id: staffLevel(r),
  })),
  plan_staff_levels: rowsOf(planIds, "plan_staff_levels").map((r) => {
    const level = staffLevels.find((l) => l.id === r["staff_level_id"])!;
    return { ...r, staff_level_id: { ...level, role_id: staffRoles.find((x) => x.id === level.role_id)! } };
  }),
  plan_activity_staff: rowsOf(planIds, "plan_activity_staff").map((r) => ({ ...r, staff_level_id: staffLevel(r) })),
  // A program's own row, with the color a Catalog Writer gave Guppies; the rest take one from the palette.
  plan_offerings: rowsOf(planIds, "plan_offerings").map((r) => {
    const planned = catalogOfferings.get(r["offering_id"] as string)!;
    const product = catalog.products.find((p) => p.id === planned.product_id)!;
    const programs =
      product.kind === "program"
        ? [{ id: `program-${product.id}`, color: product.id === products.guppies.id ? "#0274c7" : null }]
        : [];
    const product_id = { ...named(product), programs };
    const session = rowsOf(planIds, "plan_sessions").find((x) => x["id"] === r["plan_session_id"]);
    return {
      ...r,
      offering_id: { id: planned.id, session_id: { name: planned.name }, product_id },
      ...(r["product_id"] !== undefined && { product_id }),
      plan_session_id: session
        ? { id: session["id"], name: session["name"], starts_on: session["starts_on"], ends_on: session["ends_on"] }
        : null,
    };
  }),
  plan_boat_rates: rowsOf(planIds, "plan_boat_rates").map((r) => ({
    ...r,
    boat_class_id: catalog.boat_classes.find((b) => b.id === r["boat_class_id"])!,
  })),
  plan_activity_boats: rowsOf(planIds, "plan_activity_boats").map((r) => ({
    ...r,
    boat_class_id: catalog.boat_classes.find((b) => b.id === r["boat_class_id"])!,
    provider_id: rowsOf(planIds, "plan_boat_providers").find((p) => p["id"] === r["provider_id"]) ?? null,
  })),
  plan_boat_provider_rates: rowsOf(planIds, "plan_boat_provider_rates").map((r) => ({
    ...r,
    boat_class_id: catalog.boat_classes.find((b) => b.id === r["boat_class_id"])!,
  })),
  plan_salaried_positions: rowsOf(planIds, "plan_salaried_positions"),
  ...Object.fromEntries(
    ["plan_revenue_charges", "plan_bonus_owners", "plan_budget_lines", "plan_labor_lines"].map((table) => [
      table,
      rowsOf(planIds, table).map((r) => ({
        ...r,
        account_id: catalog.accounts.find((a) => a.id === r["account_id"])!,
        ...(table === "plan_labor_lines" && { staff_level_id: staffLevel(r) }),
      })),
    ]),
  ),
  plan_bonus_owner_products: rowsOf(planIds, "plan_bonus_owner_products").map((r) => ({
    ...r,
    product_id: named(catalog.products.find((p) => p.id === r["product_id"])!),
  })),
  plan_salaried_bookings: rowsOf(planIds, "plan_salaried_bookings").map((r) => shownBooking(r)),
  ...resultTables,
};

/**
 * Changes to a draft's plan rows, as a Plan Writer applies them: kept, read back with their staff level expanded, and
 * the draft's numbers calculated again, as platform's hook does.
 */
export function applyPlanRows(table: string, changes: Row[], shownRows: Row[] = tables[table] ?? []): boolean {
  const sets = new Set<Row>();
  for (const change of changes) {
    // The engine's own row, unless the row is one only Sync from plan's made-up data has.
    const own = rowsOf(planIds, table).find((r) => r["id"] === change["id"]);
    const shown = shownRows.find((r) => r["id"] === change["id"]);
    const set = plans.find((p) => p.id === shown?.["plan_id"])?.set;
    if (!shown || set?.["status"] !== "draft") {
      return false;
    }
    Object.assign(own ?? {}, change);
    Object.assign(shown, change, "staff_level_id" in change && { staff_level_id: staffLevel(change) });
    sets.add(set);
  }
  recalculate(sets);
  return true;
}

/** A draft's set, from the plan a row belongs to, or none when it's frozen or unknown. */
const draftSetOf = (planId: unknown) => {
  const set = plans.find((p) => p.id === planId)?.set;
  return set?.["status"] === "draft" ? set : undefined;
};

/** A booking as the app reads it, with its position, program, area and pool expanded. */
function shownBooking(r: Row): Row {
  return {
    ...r,
    position_id: rowsOf(planIds, "plan_salaried_positions").find((p) => p["id"] === r["position_id"])!,
    product_id: catalog.products.find((p) => p.id === r["product_id"]) ?? null,
    program_area_id: catalog.program_areas.find((a) => a.id === r["program_area_id"]) ?? null,
    pool_id: rowsOf(planIds, "plan_pools").find((p) => p["id"] === r["pool_id"]) ?? null,
  };
}

/** New salaried hours in a draft's Operations Plan, as a Plan Writer adds them, and the numbers calculated again. */
export function addPlanRows(table: string, rows: Row[]): Row[] | null {
  if (table !== "plan_salaried_bookings") return null;
  const sets = new Set<Row>();
  const added: Row[] = [];
  for (const row of rows) {
    const set = draftSetOf(row["plan_id"]);
    const copy = copies[row["plan_id"] as string];
    if (!set || !copy) return null;
    const own = { id: crypto.randomUUID(), product_id: null, program_area_id: null, pool_id: null, ...row };
    (copy.rows[table] ??= []).push(own);
    tables[table]!.push(shownBooking(own));
    added.push(own);
    sets.add(set);
  }
  recalculate(sets);
  return added;
}

/** Salaried hours removed from a draft, and the numbers calculated again. */
export function removePlanRows(table: string, ids: string[]): boolean {
  if (table !== "plan_salaried_bookings") return false;
  const sets = new Set<Row>();
  for (const id of ids) {
    const own = rowsOf(planIds, table).find((r) => r["id"] === id);
    const set = draftSetOf(own?.["plan_id"]);
    if (!own || !set) return false;
    const copy = copies[own["plan_id"] as string]!;
    copy.rows[table] = copy.rows[table]!.filter((r) => r["id"] !== id);
    tables[table]!.splice(
      tables[table]!.findIndex((r) => r["id"] === id),
      1,
    );
    sets.add(set);
  }
  recalculate(sets);
  return true;
}

/** Each draft's numbers calculated again, as platform's hook does after a change. */
function recalculate(sets: Set<Row>) {
  for (const set of sets) {
    const worked = results(set, new Date().toISOString(), engine);
    for (const [table, rows] of Object.entries(worked)) {
      const all = tables[table]!;
      const kept = all.filter((r) => r["financial_plan_id"] !== set["id"]);
      all.splice(0, all.length, ...kept, ...rows);
    }
  }
}

/**
 * A new Financial Plan with its parent's plans and their rows copied in, as platform's hook copies them. A checkpoint
 * gets its draft's numbers too, as platform works them out once when it's saved.
 */
export function addFinancialPlan(fields: Row): Row {
  const parent = tables["financial_plans"]!.find((s) => s["id"] === fields["parent_id"]);
  const row: Row = {
    frozen_at: null,
    frozen_by: null,
    effective_from: null,
    archived_at: null,
    user_created: ids.saver,
    date_created: new Date().toISOString(),
    status: "draft",
    ...fields,
    parent_id: parent ? { id: parent["id"], name: parent["name"] } : null,
  };
  tables["financial_plans"]!.push(row);
  const copied = new Map<unknown, string>();
  const plans = tables["plans"]!;
  for (const plan of plans.filter((p) => (p["financial_plan_id"] as Row)["id"] === parent?.["id"])) {
    const copy = { ...plan, id: crypto.randomUUID(), financial_plan_id: row };
    copied.set(plan["id"], copy.id);
    plans.push(copy);
    for (const [table, rows] of Object.entries(tables)) {
      if (table.startsWith("plan_") && !table.startsWith("plan_result")) {
        for (const r of rows.filter((r) => r["plan_id"] === plan["id"])) {
          const id = crypto.randomUUID();
          copied.set(r["id"], id);
          rows.push({ ...r, id, plan_id: copy.id });
        }
      }
    }
  }
  if (row["status"] === "checkpoint") {
    for (const table of Object.keys(resultTables)) {
      const rows = tables[table]!;
      for (const r of rows.filter((r) => r["financial_plan_id"] === parent?.["id"])) {
        // Results name the copied plans and rows by their new ids.
        const ids = Object.entries(r).map(([field, value]) => [field, copied.get(value) ?? value]);
        rows.push({ ...Object.fromEntries(ids), financial_plan_id: row["id"] });
      }
    }
  }
  return row;
}

// Two coaches' checkpoints, saved before its bigger changes.
addFinancialPlan({
  id: ids.twoCoachesMarch,
  name: "Two coaches",
  status: "checkpoint",
  parent_id: ids.twoCoaches,
  note: "Before adding a fourth summer instructor",
  date_created: "2027-03-18T17:20:00Z",
});
addFinancialPlan({
  id: ids.twoCoachesApril,
  name: "Two coaches",
  status: "checkpoint",
  parent_id: ids.twoCoaches,
  note: "Before **Summer** staffing changes",
  date_created: "2027-04-01T21:45:00Z",
});
