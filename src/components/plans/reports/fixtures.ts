// Made-up numbers for the Planning report wireframes. Never real figures.
import type { Bonus, FixedCost, OperationsInputs, StaffTime } from "@/model/inputs";
import { formatCents } from "@/model/money";
import type { ScheduleBlock, ScheduledActivity } from "@/model/schedule";
import type {
  IndirectTotals,
  ListedPlan,
  PlanLine,
  ResultBonus,
  ResultBonusLine,
  ResultBonusProgram,
} from "@/model/financial-plans";
import type { BonusResults } from "@/model/bonus-base";
import type { Values, Whole } from "@/model/explain";
import type {
  StorageCost,
  AccountAmount,
  CapitalItem,
  LineAmount,
  Activity,
  ActivityAccount,
  ActivityGroup,
  ActivitySection,
  MtdcRow,
  MtdcCosts,
  NonProgram,
  OverviewRow,
  PlanWarning,
  ProgramRow,
  ProgramSettings,
  ReportOffering,
  Steps,
  YearTotals,
} from "@/model/reports";

const area = (
  report: string,
  name: string,
  revenue: number,
  direct: number,
  indirect: number,
  offerings: number,
  sailors: number,
  days: number,
): OverviewRow => ({
  report,
  name,
  revenue_cents: revenue,
  direct_cents: direct,
  indirect_cents: indirect,
  offerings,
  sailors,
  days,
  sailor_days: Math.round((sailors * days) / offerings),
});

export const overviewRows: OverviewRow[] = [
  area("lts", "Learn to Sail", 4_100_000, 2_300_000, 1_100_000, 8, 64, 48),
  area("singlehanded", "Singlehanded", 6_800_000, 4_900_000, 1_700_000, 6, 52, 120),
  area("summer", "Summer", 21_500_000, 12_200_000, 5_600_000, 21, 210, 105),
  area("adventure", "Adventure", 2_200_000, 1_500_000, 600_000, 4, 30, 40),
  area("doublehanded", "Doublehanded", 9_300_000, 6_100_000, 2_400_000, 6, 66, 132),
  area("hp", "High Performance", 3_600_000, 3_100_000, 900_000, 2, 12, 60),
  area("non-program", "Operations", 2_400_000, 900_000, 1_300_000, 0, 0, 0),
];

/** Every report a Financial Plan has, in the order the switcher lists them. */
export const reports = [
  { key: "overview", name: "Overview" },
  { key: "calendar", name: "Calendar" },
  { key: "rates", name: "Inputs" },
  ...overviewRows
    .filter((r) => r.offerings > 0)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((r) => ({ key: r.report, name: r.name })),
  { key: "non-program", name: "Non-program" },
  { key: "fundraising", name: "Fundraising and capital" },
];

const account = (number: string | null, name: string, cents: number, lines?: LineAmount[]): AccountAmount => ({
  number,
  name,
  cents,
  ...(lines && { lines }),
});

const line = (name: string, explanation: string | null, cents: number): LineAmount => ({ name, explanation, cents });

export const summerStatement = {
  revenue: [
    account("4140", "Summer camp tuition", 21_900_000, [
      line("Revenue", "52500¢ × 16 target enrollment", 5_040_000),
      line("Revenue", "39500¢ × 9 target enrollment", 2_488_500),
      line("Revenue", "61000¢ × 8 target enrollment", 1_464_000),
    ]),
    account("4900", "Scholarships", -400_000),
  ],
  direct: [
    account("5010", "Coach wages", 7_400_000, [
      line("Coach wages", "$69,800.00 = 2,792 Instructor hours × $25.00", 6_980_000),
      line("Program Director: coaching", "$4,200.00 = $70,000.00 salary × 124.8 hours ÷ 2,080 paid hours", 420_000),
    ]),
    account("5020", "Payroll tax", 740_000),
    account("5030", "Workers' comp", 310_000),
    account("5110", "Powerboat fuel", 690_000),
    account("5120", "Powerboat upkeep", 420_000),
    account("5130", "Boat upkeep", 960_000),
    account("5210", "Coach gear and uniforms", 280_000),
    account("5310", "Card fees", 650_000),
    account("5320", "B&O tax", 330_000),
    account("5410", "Salaried coaching", 420_000),
  ],
  indirect: [
    account(null, "Management and general", 3_900_000, [
      line(
        "Executive Director: Management and general",
        "Management and general: Executive Director: $90,000 salary × 1,248 hours ÷ 2,080 hours allocated",
        2_700_000,
      ),
      line("Insurance", "Management and general: Insurance", 900_000),
      line("Payroll tax", "Management and general: 0.1 × wages", 300_000),
    ]),
    account(null, "Program admin", 1_100_000),
    account(null, "Space", 600_000),
  ],
};

export const summerPrograms: ProgramSettings[] = [
  {
    name: "Guppies",
    staff_level: "Instructor",
    sailors_per_coach: 10,
    sailboats_per_powerboat: 3,
    note: "If there are more than 12 Guppies, add a **Junior Instructor**. Guppies sail Sailqubes.",
  },
  {
    name: "Opti Camp",
    staff_level: "Senior Instructor",
    sailors_per_coach: 8,
    sailboats_per_powerboat: 6,
    note: "About a third bring their own Optis; never fewer than 2 coaches on the water.",
  },
  {
    name: "Race Camp",
    program_id: "product-race-camp",
    staff_level: "Coach",
    sailors_per_coach: 10,
    sailboats_per_powerboat: null,
    note: null,
  },
];

const week = (n: number) => {
  const start = new Date(Date.UTC(2027, 5, 21 + 7 * n));
  const end = new Date(start.getTime() + 4 * 86_400_000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { session: `Week ${n + 1}`, starts_on: iso(start), ends_on: iso(end) };
};

const camp = (program: string, n: number, fee: number, estimated: number, max: number, hours: number) => ({
  key: `${program}-${n}`,
  program,
  program_id: `product-${program.toLowerCase().replace(" ", "-")}`,
  program_sort: ["Guppies", "Opti Camp", "Race Camp"].indexOf(program) + 1,
  ...week(n),
  fee_cents: fee,
  estimated,
  capacity: max,
  capacity_set: true,
  // Race Camp runs outside the summer term, as a one-off, in the term that covers the whole year.
  term_id: program === "Race Camp" ? "term-year" : "term-summer",
  term: program === "Race Camp" ? null : "Summer",
  // Week 5's Opti Camp is short a coach, and Race Camp needs more sailors than it expects.
  allocated_capacity: program === "Opti Camp" && n === 4 ? 12 : max,
  breakeven: program === "Race Camp" ? 9 : program === "Guppies" ? 7 : 10,
  days: 5,
  activity_hours: hours,
  cogs_rate: program === "Race Camp" ? 0.08 : null,
  note: program === "Race Camp" && n === 4 ? "Doubles as the regional qualifier." : null,
});

// Listed out of order on purpose: the report sorts them by start date.
export const summerOfferings: ReportOffering[] = [
  ...[0, 2, 4, 6, 8, 1, 3, 5, 7].map((n) => camp("Opti Camp", n, 52_500, n % 3 === 0 ? 12 : 16, 16, 30)),
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => camp("Guppies", n, 39_500, n < 2 ? 6 : 9, 10, 15)),
  ...[1, 4, 7].map((n) => camp("Race Camp", n, 61_000, 8, 12, 35)),
];

const termOffering = (
  program: string,
  session: string,
  starts_on: string,
  ends_on: string,
  estimated: number,
): ReportOffering => ({
  key: `${program}-${session}`,
  program,
  session,
  product_id: `product-${program.toLowerCase()}`,
  term_id: `term-${session.toLowerCase()}`,
  term: session,
  starts_on,
  ends_on,
  fee_cents: 145_000,
  estimated,
  capacity: 16,
  capacity_set: true,
  allocated_capacity: 16,
  breakeven: session === "Summer" ? null : 9,
  days: 22,
  activity_hours: 55,
  cogs_rate: null,
  note: session === "Summer" ? "Only if enough sailors sign up by May." : null,
});

// Spring and fall interleaved, as the old pages listed them.
export const doublehandedOfferings: ReportOffering[] = [
  termOffering("J-Pod", "Spring", "2027-03-01", "2027-06-11", 12),
  termOffering("J-Pod", "Fall", "2027-09-07", "2027-11-19", 10),
  termOffering("K-Pod", "Spring", "2027-03-02", "2027-06-12", 14),
  termOffering("L-Pod", "Spring", "2027-03-04", "2027-06-10", 8),
  termOffering("K-Pod", "Fall", "2027-09-08", "2027-11-20", 12),
  termOffering("L-Pod", "Fall", "2027-09-09", "2027-11-18", 10),
  termOffering("J-Pod", "Summer", "2027-06-22", "2027-08-12", 9),
  termOffering("K-Pod", "Summer", "2027-06-23", "2027-08-13", 11),
];

/** Each Doublehanded offering's Tuesday and Thursday practices, J-Pod on Tuesdays and the rest on Thursdays. */
export const doublehandedSchedule: ScheduleBlock[] = doublehandedOfferings.flatMap((o) => {
  const out: ScheduleBlock[] = [];
  for (
    let d = new Date(`${o.starts_on}T00:00:00Z`);
    d <= new Date(`${o.ends_on}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1)
  ) {
    if (d.getUTCDay() !== (o.program === "J-Pod" ? 2 : 4)) {
      continue;
    }
    const date = d.toISOString().slice(0, 10);
    out.push({
      key: `${o.key} ${date}`,
      date,
      // Named after its one offering, as a block often is.
      name: `${o.program} ${o.session} ${date}`,
      activities: [
        {
          key: `${o.key} ${date}`,
          offering_id: o.key,
          kind: "practice",
          start_time: "16:00:00",
          end_time: "19:00:00",
          parts: ["2 Coaches", "2 powerboats", "6 420s", "4 420s from Participants"],
          // On the water for the middle two hours of the practice.
          on_water_start_time: "16:30:00",
          on_water_end_time: "18:30:00",
        },
      ],
    });
  }
  // J-Pod drives to a regatta on a Saturday in its summer.
  if (o.key === "J-Pod-Summer") {
    const date = "2027-08-07";
    const leg = (key: string, start_time: string, end_time: string) => ({
      key: `${o.key} ${date} ${key}`,
      offering_id: o.key,
      kind: "travel" as const,
      start_time,
      end_time,
      parts: ["2 Coaches"],
    });
    out.push({
      key: `${o.key} ${date}`,
      date,
      name: "Islands Regatta",
      activities: [
        leg("there", "06:30:00", "08:30:00"),
        {
          key: `${o.key} ${date} regatta`,
          offering_id: o.key,
          kind: "regatta",
          start_time: "09:00:00",
          end_time: "16:00:00",
          on_water_start_time: "09:30:00",
          on_water_end_time: "15:30:00",
          parts: ["2 Coaches", "2 powerboats", "Hotel $600 (4 nights × $150)", "Regatta entry $170"],
        },
        leg("back", "16:30:00", "18:30:00"),
      ],
    });
  }
  return out;
});

const offering = (
  program: string,
  session: string,
  starts_on: string,
  ends_on: string,
  fee_cents: number,
  estimated: number,
  max: number,
  days: number,
  hours: number,
): ReportOffering => ({
  key: `${program}-${session}`,
  program,
  session,
  starts_on,
  ends_on,
  fee_cents,
  estimated,
  capacity: max,
  days,
  activity_hours: hours,
  cogs_rate: null,
  note: null,
});

/** Every program area's offerings, for the Overview's fees and enrollment. */
export const areaOfferings: Record<string, ReportOffering[]> = {
  summer: summerOfferings,
  doublehanded: doublehandedOfferings,
  singlehanded: [
    offering("Opti Green", "Spring", "2027-03-06", "2027-06-05", 98_000, 10, 12, 14, 42),
    offering("Opti Green", "Fall", "2027-09-11", "2027-11-13", 88_000, 8, 12, 10, 30),
    offering("Opti Gold", "Spring", "2027-03-07", "2027-06-06", 125_000, 9, 10, 14, 49),
    offering("Opti Gold", "Fall", "2027-09-12", "2027-11-14", 110_000, 8, 10, 10, 35),
    offering("ILCA", "Spring", "2027-03-07", "2027-06-06", 135_000, 9, 12, 14, 49),
    offering("ILCA", "Fall", "2027-09-12", "2027-11-14", 120_000, 8, 12, 10, 35),
  ],
  lts: [
    offering("Adult Learn to Sail", "Spring", "2027-04-10", "2027-05-15", 52_000, 6, 6, 6, 21),
    offering("Adult Learn to Sail", "Summer", "2027-06-12", "2027-07-17", 52_000, 6, 6, 6, 21),
    offering("Adult Learn to Sail", "Fall", "2027-08-21", "2027-09-25", 52_000, 6, 6, 6, 21),
    offering("Youth Learn to Sail", "Spring", "2027-04-06", "2027-05-25", 42_000, 10, 12, 8, 24),
    offering("Youth Learn to Sail", "Fall", "2027-09-14", "2027-10-26", 42_000, 10, 12, 7, 21),
  ],
  adventure: [
    offering("Adventure", "Spring", "2027-04-03", "2027-06-05", 72_000, 8, 12, 10, 35),
    offering("Adventure", "Fall", "2027-09-11", "2027-11-06", 72_000, 7, 12, 9, 31),
  ],
  hp: [
    offering("High Performance", "Spring", "2027-03-06", "2027-06-12", 300_000, 6, 6, 30, 180),
    offering("High Performance", "Fall", "2027-09-11", "2027-11-20", 300_000, 6, 6, 30, 180),
  ],
};

// How much more or less than its share of the fees each program costs, in turn, so some programs lose money.
const leans = [1.25, 0.8, 1.1, 0.85, 1.3, 0.9];

/** What Doublehanded charges to the area itself, such as its director's time, rather than to any program. */
const chargedToDoublehanded = 300_000;

/**
 * Each program's revenue, direct costs and indirect costs: its area's, split by the fees its offerings take in, its
 * costs leaning more or less than that, adding up to the area's, but for what Doublehanded charges to the area itself.
 */
export const overviewPrograms: Record<string, ProgramRow[]> = Object.fromEntries(
  overviewRows
    .filter((r) => r.offerings > 0)
    .map((r) => {
      const own = areaOfferings[r.report] ?? [];
      const names = [...new Set(own.map((o) => o.program))].sort();
      const fees = names.map((n) =>
        own.filter((o) => o.program === n).reduce((t, o) => t + o.fee_cents * o.estimated, 0),
      );
      const all = fees.reduce((t, f) => t + f, 0);
      const costs = fees.map((f, i) => (f / all) * leans[i % leans.length]!);
      const tilt = costs.reduce((t, c) => t + c, 0);
      const split = (total: number, weights: number[]) => {
        let left = total;
        return weights.map((w, i) => {
          const cents = i === weights.length - 1 ? left : Math.round(total * w);
          left -= cents;
          return cents;
        });
      };
      const direct = r.direct_cents - (r.report === "doublehanded" ? chargedToDoublehanded : 0);
      const revenue = split(
        r.revenue_cents,
        fees.map((f) => f / all),
      );
      const directs = split(
        direct,
        costs.map((c) => c / tilt),
      );
      const indirects = split(
        r.indirect_cents,
        costs.map((c) => c / tilt),
      );
      return [
        r.report,
        names.map((name, i) => ({
          name,
          area: r.report,
          area_name: r.name,
          product_id: null,
          revenue_cents: revenue[i]!,
          direct_cents: directs[i]!,
          indirect_cents: indirects[i]!,
        })),
      ];
    }),
);

/** Every area's offerings with their part of their program's revenue and expenses, by the fees each takes in. */
export const costedOfferings: Record<string, ReportOffering[]> = Object.fromEntries(
  Object.entries(areaOfferings).map(([report, own]) => [
    report,
    own.map((o) => {
      const program = overviewPrograms[report]?.find((p) => p.name === o.program);
      const fees = own.filter((x) => x.program === o.program).reduce((t, x) => t + x.fee_cents * x.estimated, 0);
      const share = fees === 0 ? 0 : (o.fee_cents * o.estimated) / fees;
      return {
        ...o,
        revenue_cents: Math.round((program?.revenue_cents ?? 0) * share),
        expense_cents: Math.round(((program?.direct_cents ?? 0) + (program?.indirect_cents ?? 0)) * share),
      };
    }),
  ]),
);

export const doublehandedPrograms: ProgramSettings[] = [
  {
    name: "J-Pod",
    staff_level: "Coach",
    sailors_per_coach: 8,
    sailboats_per_powerboat: 8,
    note: "Travel regattas take two coaches.",
  },
  { name: "K-Pod", staff_level: "Coach", sailors_per_coach: 10, sailboats_per_powerboat: 8, note: null },
  {
    name: "L-Pod",
    staff_level: "Head Coach",
    sailors_per_coach: 12,
    sailboats_per_powerboat: 10,
    note: "Most sailors bring their own 420s.",
  },
];

export const doublehandedStatement = {
  revenue: [account("4130", "Doublehanded tuition", 9_500_000), account("4900", "Scholarships", -200_000)],
  direct: [
    account("5010", "Coach wages", 3_600_000, [
      {
        name: "Coach wages",
        explanation: null,
        cents: 3_600_000,
        programs: [
          ["J-Pod", 280, 240],
          ["K-Pod", 272, 248],
          ["L-Pod", 208, 192],
        ].map(([program, spring, fall]) => ({
          name: program as string,
          cents: ((spring as number) + (fall as number)) * 2_500,
          offerings: [
            ["Spring", spring as number],
            ["Fall", fall as number],
          ].map(([session, hours]) => ({
            key: `${program} ${session}`,
            name: session as string,
            explanation: `${formatCents((hours as number) * 2_500)} = ${hours} Senior Instructor hours × $25.00`,
            cents: (hours as number) * 2_500,
          })),
        })),
      },
    ]),
    account("5020", "Payroll tax", 360_000),
    account("5110", "Powerboat fuel", 410_000),
    account("5130", "Boat upkeep", 520_000),
    account("5310", "Card fees", 280_000),
    account("5510", "Regatta travel", 930_000),
  ],
  indirect: [
    account(null, "Management and general", 1_700_000, [
      line(
        "Executive Director's salary",
        "$11,000.00 = $24,000.00 indirect costs × $82,500.00 Executive Director's salary ÷ $180,000.00 indirect costs",
        1_100_000,
      ),
      line(
        "Insurance",
        "$6,000.00 = $24,000.00 indirect costs × $45,000.00 Insurance ÷ $180,000.00 indirect costs",
        600_000,
      ),
    ]),
    account(null, "Program admin", 500_000),
    account(null, "Space", 200_000),
  ],
};

/** A program area's revenue and expenses, from its statement. */
const totalOf = (statement: { revenue: AccountAmount[]; direct: AccountAmount[]; indirect: AccountAmount[] }) => ({
  revenue_cents: statement.revenue.reduce((t, a) => t + a.cents, 0),
  expense_cents: [...statement.direct, ...statement.indirect].reduce((t, a) => t + a.cents, 0),
});

/**
 * Shares a program area's total out among its offerings, revenue by what their participants pay and expenses by how big
 * they're planned, all but `charged`, which is the program area's own, so the Budget adds up to the statement.
 */
function fit(offerings: ReportOffering[], total: ReturnType<typeof totalOf>, charged: number): void {
  const share = (cents: number, weight: (o: ReportOffering) => number) => {
    const all = offerings.reduce((t, o) => t + weight(o), 0);
    let left = cents;
    return offerings.map((o, i) => {
      const part = i === offerings.length - 1 ? left : Math.round((cents * weight(o)) / all);
      left -= part;
      return part;
    });
  };
  const revenue = share(total.revenue_cents, (o) => o.fee_cents * o.estimated);
  // Summer's coaches cost more than its sailors pay.
  const expenses = share(
    total.expense_cents - charged,
    (o) => o.fee_cents * o.capacity * (o.session === "Summer" ? 2 : 1),
  );
  offerings.forEach((o, i) => Object.assign(o, { revenue_cents: revenue[i], expense_cents: expenses[i] }));
}

/**
 * How platform would explain offerings' figures, the way it stores them: the result first, one step a line. Indirect
 * costs are a fifth of expenses.
 */
function explain(offerings: ReportOffering[]): void {
  for (const o of offerings) {
    const expense = o.expense_cents ?? 0;
    const indirect = Math.round(expense / 5);
    const direct = expense - indirect;
    const mtdc = Math.round(indirect / 0.25);
    Object.assign(o, {
      revenue_explanation: `${formatCents(o.revenue_cents ?? 0)} = ${formatCents(o.fee_cents)} fee × ${o.estimated} target enrollment`,
      expense_explanation: [
        `${formatCents(expense)} = ${formatCents(direct)} direct costs + ${formatCents(indirect)} indirect costs`,
        `${formatCents(indirect)} = 25% indirect cost rate × ${formatCents(mtdc)} MTDC`,
        `${formatCents(mtdc)} MTDC = ${formatCents(direct)} direct costs − ${formatCents(direct - mtdc)} excluded direct costs`,
      ].join("\n"),
      breakeven_explanation:
        o.breakeven == null
          ? null
          : [
              `${o.breakeven} enrollment: ${formatCents(o.fee_cents * o.breakeven)} in fees covers ${formatCents(o.fee_cents * o.breakeven - 41_250)} in costs`,
              `${o.breakeven - 1} enrollment: ${formatCents(o.fee_cents * (o.breakeven - 1))} in fees is ${formatCents(103_750)} short of ${formatCents(o.fee_cents * (o.breakeven - 1) + 103_750)}`,
            ].join("\n"),
    });
  }
}

/** Doublehanded's total, with $7,000 of coaching charged to the program area itself. */
export const doublehandedTotal = totalOf(doublehandedStatement);
fit(doublehandedOfferings, doublehandedTotal, 700_000);
explain(doublehandedOfferings);

/** Summer's total, with $9,000 of its director's time charged to the program area itself. */
export const summerTotal = totalOf(summerStatement);
fit(summerOfferings, summerTotal, 900_000);

/** Splits cents by weights, the last part taking what's left, so the parts add up. */
const parts = (cents: number, weights: number[]) => {
  let left = cents;
  return weights.map((w, i) => {
    const part = i === weights.length - 1 ? left : Math.round(cents * w);
    left -= part;
    return part;
  });
};

const noValues: Values = {
  calculated_as: "entered",
  quantity: null,
  quantity_unit: null,
  unit_rate_cents: null,
  percent_rate: null,
  percent_of_cents: null,
  percent_of: null,
  share_percent: null,
  share_basis: null,
  whole: null,
  rounding_cents: 0,
};
/** `quantity` of `unit` at a rate, as platform stores them: none for a blend, which reads as its average. */
const atRate = (quantity: number, unit: string, rate: number): Values => ({
  ...noValues,
  calculated_as: "quantity_at_rate",
  quantity: Math.round(quantity * 10_000) / 10_000,
  quantity_unit: unit,
  unit_rate_cents: Number.isInteger(rate) ? rate : null,
});
/** `rate` of the amount it takes to make `cents`. */
const percentOf = (rate: number, cents: number, of: string): Values => ({
  ...noValues,
  calculated_as: "percent_of_amount",
  percent_rate: rate,
  percent_of_cents: Math.round(cents / rate),
  percent_of: of,
  rounding_cents: cents - Math.round(rate * Math.round(cents / rate)),
});
/** A whole split among offerings by their MTDC, which every program's MTDC is the total of. */
const mtdcWhole = (id: string, name: string, cents: number): Whole => ({
  id,
  name,
  cents,
  basis: { money: true, unit: "MTDC", of: "programs' MTDC", mtdc: true },
  total: 10_000_000,
  steps: [],
});
const insuranceWhole = mtdcWhole("insurance", "Insurance", 2_400_000);
const directorWhole = mtdcWhole("ed", "Executive Director's salary", 9_000_000);
/** A share of `whole` that comes to `cents`. */
const shareOf = (whole: Whole, cents: number): Values => {
  const percent = cents / whole.cents;
  return {
    ...noValues,
    calculated_as: "share",
    share_percent: percent,
    share_basis: Math.round(percent * whole.total),
    whole,
    rounding_cents: cents - Math.round(percent * whole.cents),
  };
};
const mtdcShare = shareOf;

/**
 * Each offering's lines, adding up to its revenue and expenses: a fifth of its expenses indirect, and with `bonus`, a
 * tenth of its direct costs its share of the director's bonus. Each term's bonus is its offerings' shares added up, on
 * a base a ninth bigger. `charged` is coaching on the program area itself.
 */
function linesOf(
  offerings: ReportOffering[],
  charged: number,
  bonus: boolean,
): { lines: PlanLine[]; bonuses: ResultBonus[]; bonus: BonusResults } {
  const lines: PlanLine[] = [];
  const terms = new Map<string | null, number>();
  const line = (
    cost_center_id: string,
    key: string,
    name: string,
    account: [string, string, string, string],
    cents: number,
    fields: Partial<PlanLine> = {},
  ): PlanLine => ({
    id: `${cost_center_id} ${key}`,
    key,
    name,
    account_number: account[0],
    account_name: account[1],
    account_parent: { number: account[2], name: account[3] },
    cost_center_id,
    cost_center_type: "offering",
    amount_cents: cents,
    revenue: false,
    capital: false,
    function: "program",
    source: null,
    cogs: false,
    pool: null,
    explanation: null,
    plan: null,
    ...fields,
  });
  const wagesAccount: [string, string, string, string] = ["7220", "Hourly wages", "7200", "Payroll"];
  const taxAccount: [string, string, string, string] = ["7250", "Payroll taxes", "7200", "Payroll"];
  for (const o of offerings) {
    const expense = o.expense_cents ?? 0;
    const indirect = Math.round(expense / 5);
    const [wages, boats, share, fees, tax] = parts(expense - indirect, [0.55, 0.15, bonus ? 0.1 : 0, 0.05, 0.15]);
    const [insurance, director] = parts(indirect, [0.4, 0.6]);
    const pool = { id: "mg", name: "Management and general" };
    if (bonus) terms.set(o.term_id ?? null, (terms.get(o.term_id ?? null) ?? 0) + share!);
    lines.push(
      line(
        o.key,
        `revenue:${o.key}`,
        "Revenue",
        ["4130", "Tuition", "4100", "Program service revenue"],
        o.revenue_cents ?? 0,
        {
          revenue: true,
          kind: "revenue",
          values: atRate(o.estimated, "enrollments", (o.revenue_cents ?? 0) / o.estimated),
        },
      ),
      line(o.key, `coach_wages:${o.key}`, "Coach wages", wagesAccount, wages!, {
        kind: "coach_wages",
        values: atRate(wages! / 2_500, "hours", 2_500),
      }),
      line(o.key, `boats:rib:${o.key}`, "Boats: RIB", ["6510", "Powerboat fuel and upkeep", "6500", "Boats"], boats!, {
        kind: "boats:rib",
        values: atRate(boats! / 1_000, "boat hours", 1_000),
      }),
      // Its share of its program's part of the bonus, which the bonus results link it to.
      ...(bonus
        ? [
            line(o.key, "bonus:director", "Bonus: Director", ["7230", "Bonuses", "7200", "Payroll"], share!, {
              kind: "bonus",
            }),
          ]
        : []),
      line(o.key, `charge:card:${o.key}`, "Card fees paid", ["6310", "Card fees", "6300", "Fees"], fees!, {
        kind: "charge:card",
        values: percentOf(0.03, fees!, "revenue"),
      }),
      line(o.key, "payroll_tax:ss", "Social Security", taxAccount, tax!, {
        kind: "payroll_tax:ss",
        values: percentOf(0.062, tax!, "wages"),
      }),
      line(o.key, "pool:mg:insurance", "Insurance", ["6110", "Insurance", "6100", "Insurance"], insurance!, {
        pool,
        kind: "pool:mg:insurance",
        values: mtdcShare(insuranceWhole, insurance!),
      }),
      line(o.key, "pool:mg:ed", "Executive Director's salary", ["7210", "Salaries", "7200", "Payroll"], director!, {
        pool,
        kind: "pool:mg:ed",
        values: mtdcShare(directorWhole, director!),
      }),
    );
  }
  if (charged) {
    lines.push({
      ...line("area", "labor:director", "Program director's time", wagesAccount, charged, {
        kind: "labor:director",
        values: atRate(charged / 4_000, "hours", 4_000),
      }),
      cost_center_type: "program_area",
    });
  }
  const bonuses = [...terms].map(([term_id, cents]) => ({
    id: `bonus-${term_id ?? "year"}`,
    owner: "director",
    name: "Director",
    term_id,
    term_name: offerings.find((o) => (o.term_id ?? null) === term_id)?.term ?? null,
    bonus_cents: cents,
    bonus_rate: 0.9,
    net_cents: Math.round(cents / 0.9),
  }));
  return { lines, bonuses, bonus: bonusesOf(offerings, lines, bonuses) };
}

/**
 * What each term's bonus base counts of its offerings' lines: their revenue, and their costs but the bonus, and in
 * place of indirect costs, shared costs a seventh of their direct costs, split over their indirect cost lines.
 */
function bonusesOf(offerings: ReportOffering[], lines: PlanLine[], bonuses: ResultBonus[]): BonusResults {
  const bonus_programs: ResultBonusProgram[] = [];
  const bonus_lines: ResultBonusLine[] = [];
  for (const b of bonuses) {
    const inTerm = offerings.filter((o) => (o.term_id ?? null) === b.term_id);
    for (const product of new Set(inTerm.map((o) => o.product_id!))) {
      const own = lines.filter((l) => inTerm.some((o) => o.product_id === product && o.key === l.cost_center_id));
      const sum = (f: (l: PlanLine) => boolean) => own.filter(f).reduce((t, l) => t + l.amount_cents, 0);
      const revenue = sum((l) => l.revenue);
      const direct = sum((l) => !l.revenue && !l.pool && !l.key.startsWith("bonus:"));
      const shared = Math.round(direct / 7);
      const bonus = sum((l) => l.key.startsWith("bonus:"));
      const product_name = inTerm.find((o) => o.product_id === product)?.program ?? "Program";
      const sharedSteps = [`${formatCents(shared)} = 15% shared cost rate × ${formatCents(direct)} bonus direct costs`];
      const part: Whole = {
        id: `part:${b.id}:${product}`,
        name: `${product_name} part of the bonus`,
        cents: bonus,
        basis: { money: true, unit: "revenue", of: `${product_name} revenue` },
        total: revenue,
        steps: [
          `${formatCents(b.bonus_cents)} = 90% × ${formatCents(b.net_cents)} bonus base${b.term_name ? ` in ${b.term_name}` : ""}`,
        ],
      };
      bonus_programs.push({
        bonus: b.id!,
        product_id: product,
        revenue_cents: revenue,
        direct_cents: direct,
        shared_cost_rate: 0.15,
        shared_cents: shared,
        base_cents: revenue - direct - shared,
        bonus_cents: bonus,
        share_percent: bonus === b.bonus_cents ? 1 : bonus / b.bonus_cents,
        rounding_cents: 0,
        part,
        shared: {
          id: `shared:${b.id}:${product}`,
          name: `${product_name} shared costs`,
          cents: shared,
          basis: { money: true, unit: "bonus direct costs", of: `${product_name} bonus direct costs` },
          total: direct,
          steps: sharedSteps,
        },
      });
      const indirect = sum((l) => !!l.pool);
      // Each indirect cost line's part of the shared costs, by its share of their indirect costs.
      const offeringShared: Whole = {
        id: `offering-shared:${b.id}:${product}`,
        name: "shared costs",
        cents: shared,
        basis: { money: true, unit: null, of: "indirect costs" },
        total: indirect,
        steps: sharedSteps,
      };
      for (const l of own) {
        if (l.key.startsWith("bonus:")) {
          const counted = own.filter((x) => x.revenue && x.cost_center_id === l.cost_center_id);
          const basis = counted.reduce((t, x) => t + x.amount_cents, 0);
          l.values = {
            ...shareOf(part, l.amount_cents),
            share_percent: basis / revenue,
            share_basis: basis,
            rounding_cents: l.amount_cents - Math.round((basis / revenue) * bonus),
          };
        }
        const counted = l.pool ? Math.round((shared * l.amount_cents) / indirect) : 0;
        bonus_lines.push({
          bonus: b.id!,
          line: l.id!,
          counted_cents: l.pool ? counted : l.key.startsWith("bonus:") ? 0 : l.amount_cents,
          counted: l.pool
            ? {
                ...shareOf(offeringShared, counted),
                share_percent: l.amount_cents / indirect,
                share_basis: l.amount_cents,
                rounding_cents: counted - Math.round((l.amount_cents / indirect) * shared),
              }
            : null,
          left_out_reason: l.pool ? "indirect_costs" : l.key.startsWith("bonus:") ? "bonus" : null,
        });
      }
    }
  }
  return { bonuses, bonus_programs, bonus_lines };
}

const doublehanded = linesOf(doublehandedOfferings, 700_000, true);
/** Doublehanded's lines, each offering with its share of the director's bonus. */
export const doublehandedLines = doublehanded.lines;
/** What Doublehanded's director's bonus bases count. */
export const doublehandedBonus = doublehanded.bonus;

/** Summer's lines, and its director's time charged to the program area itself. */
export const summerLines = linesOf(summerOfferings, 900_000, false).lines;

/** What CSC sells outside the programs. */
export const fundraising = {
  revenue: [
    account("4510", "Individual gifts", 3_000_000),
    account("4520", "Grants", 2_500_000),
    account("4530", "Corporate sponsorships", 1_800_000),
    account("4540", "In-kind gifts", 400_000),
  ],
  costs: [account("7010", "Event costs", 900_000), account("7020", "Donor mailings", 150_000)],
};

const item = (
  rank: number | null,
  name: string,
  amount_cents: number,
  running_cents: number,
  extra: Partial<CapitalItem> = {},
): CapitalItem => ({
  key: `capital-${name}`,
  rank,
  name,
  account_number: "1510",
  account_name: "Equipment",
  amount_cents,
  running_cents,
  funded: running_cents <= 6_000_000,
  note: null,
  link: null,
  ...extra,
});

/** Four ranked purchases, where the money runs out after the second, and one entered as a budget line. */
export const capital: { items: CapitalItem[]; available_cents: number } = {
  available_cents: 6_000_000,
  items: [
    item(1, "Powerboat", 3_500_000, 3_500_000, {
      note: "Replaces the oldest RIB, which failed its survey.",
      link: "https://example.org/quote",
    }),
    item(2, "Six Optis", 2_100_000, 5_600_000),
    item(3, "Float repairs", 1_200_000, 6_800_000, { account_number: "1520", account_name: "Buildings" }),
    item(4, "Sail locker", 500_000, 7_300_000),
    item(null, "Trailer", 500_000, 7_800_000),
  ],
};

const programDirectorBonus: Bonus = {
  key: "pd-bonus",
  role_name: "Program Director",
  programs: [
    { key: "pd-guppies", program: "Guppies", bonus_rate: 0.1, shared_cost_rate: 0.15 },
    { key: "pd-j-pod", program: "J-Pod", bonus_rate: 0.1, shared_cost_rate: 0.15 },
    { key: "pd-opti-camp", program: "Opti Camp", bonus_rate: 0.05, shared_cost_rate: 0.2 },
  ],
  account: { number: "5030", name: "Salaries" },
  position: "Program Director",
  term: null,
};

const fixedCost = (
  key: string,
  name: string,
  account: string,
  amount_cents: number,
  charged_to: string,
  more: Partial<FixedCost> = {},
): FixedCost => ({
  key,
  name,
  account: { number: account.split(" ")[0]!, name: account.slice(account.indexOf(" ") + 1) },
  amount_cents,
  charged_to,
  in_mtdc: true,
  note: null,
  revenue: false,
  ...more,
});

/** Summer's own fixed costs and staff time, on its report's inputs. */
export const summerFixedCosts: FixedCost[] = [
  fixedCost("tents", "Tent rental", "5410 Rentals", 180_000, "Summer", { in_mtdc: false }),
  fixedCost("shirts", "Camp shirts", "5420 Supplies", 95_000, "Opti Camp", { note: "One per sailor." }),
];
export const summerStaffTime: StaffTime[] = [
  {
    key: "setup",
    name: "Camp setup",
    staff_level: "Instructor",
    hours: 40,
    account: { number: "5010", name: "Coach wages" },
    charged_to: "Summer",
    note: null,
  },
];

/** The Operations Plan's rates for the year, with each bonus on the salaried position it pays. */
export const reportInputs: OperationsInputs = {
  rates: [
    { key: "lodging", name: "Lodging, a night", amount_cents: 15_000, unit: "nights", listed: true },
    { key: "mileage", name: "Mileage, a mile", amount_cents: 70, unit: "miles", listed: true },
  ],
  payrollTaxes: [
    { key: "ss", name: "Social Security", wage_share: 0.062, hourly_cents: null },
    { key: "medicare", name: "Medicare", wage_share: 0.0145, hourly_cents: null },
    { key: "suta", name: "WA unemployment", wage_share: 0.0027, hourly_cents: null },
    { key: "li", name: "L&I", wage_share: null, hourly_cents: 45.235 },
  ],
  staffLevels: [
    { key: "level-jr", id: "jr", name: "Junior Instructor", hourly_rate_cents: 0 },
    { key: "level-l1", id: "l1", name: "Instructor", hourly_rate_cents: 2_200 },
    { key: "level-l2", id: "l2", name: "Senior Instructor", hourly_rate_cents: 2_600 },
    { key: "level-vc", id: "vc", name: "Volunteer Coach", hourly_rate_cents: 0 },
    { key: "level-l3", id: "l3", name: "Coach", hourly_rate_cents: 3_200 },
  ],
  positions: [
    {
      key: "ed",
      name: "Executive Director",
      annual_salary_cents: 9_000_000,
      hourly_coaching_rate_cents: null,
    },
    {
      key: "pd",
      name: "Program Director",
      annual_salary_cents: 6_500_000,
      hourly_coaching_rate_cents: 3_500,
    },
  ],
  charges: [
    {
      key: "card",
      name: "Card fees",
      rate: 0.03,
      product_kinds: ["program", "charter"],
      account: { number: "5310", name: "Card fees" },
      in_mtdc: true,
      note: null,
    },
    {
      key: "scholarships",
      name: "Scholarships",
      rate: 0.05,
      product_kinds: ["program"],
      account: { number: "4900", name: "Scholarships" },
      in_mtdc: false,
      note: "Matches what the board set aside last year.",
    },
    {
      key: "bo",
      name: "B&O tax",
      rate: 0.015,
      product_kinds: null,
      account: { number: "6510", name: "B&O tax" },
      in_mtdc: true,
      note: null,
    },
  ],
  boatRates: [
    {
      key: "opti",
      boat_class: "Opti",
      fuel_per_hour_cents: null,
      maintenance_per_boat_hour_cents: 150,
    },
    {
      key: "sailqube",
      boat_class: "Sailqube",
      boat_class_id: "class-sailqube",
      fuel_per_hour_cents: null,
      maintenance_per_boat_hour_cents: 200,
    },
    {
      key: "420",
      boat_class: "420",
      fuel_per_hour_cents: null,
      maintenance_per_boat_hour_cents: 300,
    },
    {
      key: "rib",
      boat_class: "RIB",
      fuel_per_hour_cents: 1_500,
      maintenance_per_boat_hour_cents: 800,
    },
  ],
  boatProviders: [
    { key: "csc", name: "CSC", owned_by_organization: true, rates: [] },
    {
      key: "charter",
      name: "Sound Charters",
      owned_by_organization: false,
      rates: [
        { key: "charter-420", boat_class: "420", per_day_cents: 7_500 },
        { key: "charter-rib", boat_class: "RIB", per_day_cents: 30_000 },
      ],
    },
    { key: "participants", name: "Participants", owned_by_organization: false, rates: [] },
    { key: "host", name: "Regatta host", owned_by_organization: false, rates: [] },
  ],
  bonuses: [
    programDirectorBonus,
    {
      key: "summer",
      role_name: "Summer Director",
      programs: [{ key: "summer-opti-camp", program: "Opti Camp", bonus_rate: 0.08, shared_cost_rate: 0.2 }],
      account: { number: "5030", name: "Salaries" },
      position: null,
      term: "Summer",
    },
  ],
  fixedCosts: [
    fixedCost("insurance", "Insurance", "6110 Insurance", 900_000, "Management and general"),
    fixedCost("rent", "Clubhouse rent", "6310 Clubhouse rent", 600_000, "Management and general", {
      note: "Lease renews in March.",
    }),
    fixedCost("audit", "Audit", "6410 Audit", 450_000, "Management and general", { in_mtdc: false }),
    fixedCost("software", "Registration software", "6420 Software", 240_000, "Program admin"),
    fixedCost("gala", "Spring gala costs", "7010 Event costs", 300_000, "Fundraising"),
    fixedCost("gifts", "Spring gala gifts", "4500 Individual gifts", 2_000_000, "Example Sailing Club", {
      revenue: true,
    }),
    // Charged to the whole club before the database refused it (cyc-seattle/platform#512).
    fixedCost("lockers", "Locker rental", "6310 Clubhouse rent", 120_000, "Example Sailing Club"),
    fixedCost("dock", "Storage dock upkeep", "5130 Boat upkeep", 300_000, "Boat storage 2027"),
  ],
  staffTime: [
    {
      key: "repairs",
      name: "Winter boat repairs",
      staff_level: "Instructor",
      staff_level_id: "instructor",
      hours: 120,
      account: { number: "5130", name: "Boat upkeep" },
      charged_to: "Program admin",
      note: "Two instructors, three weeks in February.",
    },
    {
      key: "training",
      name: "Staff training week",
      staff_level: "Junior Instructor",
      staff_level_id: "junior-instructor",
      hours: 240,
      account: { number: "5010", name: "Coach wages" },
      charged_to: "Summer",
      note: null,
    },
  ],
  salariedHours: [
    {
      key: "ed-mg",
      position: "Executive Director",
      position_id: "ed",
      booked_to: "Management and general",
      target: { kind: "pool", id: "pool-mg" },
      hours: 1_248,
    },
    {
      key: "pd-summer",
      position: "Program Director",
      position_id: "pd",
      booked_to: "Summer",
      target: { kind: "program_area", id: "area-summer" },
      hours: 400,
    },
    {
      key: "pd-jpod",
      position: "Program Director",
      position_id: "pd",
      booked_to: "J-Pod",
      target: { kind: "product", id: "product-jpod" },
      hours: 120.5,
    },
  ],
  bookingTargets: [
    { kind: "product", id: "product-guppies", name: "Guppies" },
    { kind: "product", id: "product-jpod", name: "J-Pod" },
    { kind: "product", id: "product-opti-camp", name: "Opti Camp" },
    { kind: "program_area", id: "area-doublehanded", name: "Doublehanded" },
    { kind: "program_area", id: "area-summer", name: "Summer" },
    { kind: "pool", id: "pool-mg", name: "Management and general" },
    { kind: "pool", id: "pool-admin", name: "Program admin" },
  ],
  closedDays: [
    { key: "july4", date: "2027-07-05", name: "Independence Day, observed" },
    { key: "labor", date: "2027-09-06", name: "Labor Day" },
  ],
};

export const summerNotes = [
  "Guppies and Opti Camp share the dock in the morning.",
  "No sailing on Monday, July 5.",
  "The Program Director coaches Race Camp, *at salary*.",
];

export const doublehandedNotes = ["J-Pod and K-Pod share coaches on Wednesdays."];

export const operationsNotes = [
  "Keep one RIB ashore for repairs on summer weekdays.",
  "No more than 6 RIBs on the water at once.",
];

export const storageCosts: StorageCost[] = [
  { payer: "Doublehanded", kind: "area", name: "Storage (dinghy float and dry storage, by area)", cents: 699_500 },
  { payer: "Summer", kind: "area", name: "Storage (dinghy float and dry storage, by area)", cents: 982_400 },
  {
    payer: "Management and general",
    kind: "indirect",
    name: "Self storage facility",
    cents: 172_800,
  },
  { payer: "Organization", kind: "organization", name: "Storage not charged to programs", cents: 1_307_000 },
];

export const warnings: PlanWarning[] = [
  {
    key: "w1",
    code: "short_of_powerboats",
    category: "allocation",
    severity: "error",
    subject: "dock-2027-07-12",
    area: "summer",
    date: "2027-07-12",
    message:
      "Mon July 12, 9:00 am-4:00 pm: Summer Camp needs 4 powerboats and has 3: 14 Optis at 6 per powerboat (2.33) and 11 Sailqubes at 8 per powerboat (1.38).",
  },
  {
    key: "w2",
    code: "over_inventory_boats",
    category: "allocation",
    severity: "warning",
    subject: "sailqube",
    area: "summer",
    date: "2027-07-12",
    message: "Mon July 12, 9:30 am-3:30 pm: 11 Sailqubes out at once. CSC has 8.",
  },
  {
    key: "w3",
    code: "closed_date",
    category: "allocation",
    severity: "warning",
    subject: "guppies-2027-07-05",
    area: "summer",
    date: "2027-07-05",
    message: "Guppies Week 3 is on Independence Day, observed.",
  },
  {
    key: "w4",
    code: "no_indirect_cost_rate",
    category: "data",
    severity: "warning",
    subject: "product-race-camp",
    area: "summer",
    date: null,
    message: "Race Camp has no indirect cost rate, so it pays no indirect costs.",
  },
  {
    key: "w7",
    code: "breakeven_above_target",
    category: "data",
    severity: "warning",
    subject: "Race Camp-1",
    area: "summer",
    date: null,
    message: "Race Camp Week 2 breaks even at 9. Target is 8.",
  },
  {
    key: "w8",
    code: "breakeven_above_target",
    category: "data",
    severity: "warning",
    subject: "Race Camp-4",
    area: "summer",
    date: null,
    message: "Race Camp Week 5 breaks even at 9. Target is 8.",
  },
  {
    key: "w9",
    code: "breakeven_above_target",
    category: "data",
    severity: "warning",
    subject: "Race Camp-7",
    area: "summer",
    date: null,
    message: "Race Camp Week 8 breaks even at 9. Target is 8.",
  },
  {
    key: "w10",
    code: "breakeven_above_target",
    category: "data",
    severity: "warning",
    subject: "Guppies-0",
    area: "summer",
    date: null,
    message: "Guppies Week 1 breaks even at 7. Target is 6.",
  },
  {
    key: "w11",
    code: "breakeven_above_target",
    category: "data",
    severity: "warning",
    subject: "Guppies-1",
    area: "summer",
    date: null,
    message: "Guppies Week 2 breaks even at 7. Target is 6.",
  },
  {
    key: "w12",
    code: "capacity_below_max",
    category: "allocation",
    severity: "warning",
    subject: "Opti Camp-4",
    area: "summer",
    date: null,
    message: "Opti Camp Week 5's allocated capacity is 12. Its capacity is 16.",
  },
  {
    key: "w5",
    code: "position_double_booked",
    category: "allocation",
    severity: "warning",
    subject: "program-director",
    area: "doublehanded",
    date: "2027-08-02",
    message: "Program Director is on J-Pod and Race Camp at once for 2 hours.",
  },
  {
    key: "w6",
    code: "capital_budget_line",
    category: "data",
    severity: "warning",
    subject: "launch-ramp",
    area: "non-program",
    date: null,
    message: "Launch ramp repair is on an asset account, so it's left out. Add it to the capital list instead.",
  },
];

/**
 * The year from the Overview's rows, the fundraising, and the capital below: the programs' revenue is program service
 * revenue, and their indirect costs are management and general.
 */
export const year: YearTotals = (() => {
  const add = (of: (r: OverviewRow) => number) => overviewRows.reduce((total, r) => total + of(r), 0);
  const other = overviewRows.find((r) => r.report === "non-program")!;
  const indirect = add((r) => r.indirect_cents);
  return {
    program_service_cents: add((r) => r.revenue_cents) - other.revenue_cents,
    contributions_cents: 7_700_000,
    other_cents: other.revenue_cents,
    unclassified_cents: 0,
    program_cents: add((r) => r.direct_cents),
    management_cents: indirect,
    fundraising_cents: 1_050_000,
    capital_purchases_cents: 7_800_000,
  };
})();

/** Each program area's part of program service revenue and program services, A to Z, then the Operations Plan's. */
export const form990Areas = [
  ...overviewRows
    .filter((r) => r.report !== "non-program")
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((r) => ({
      key: r.report,
      name: r.name,
      program_service_cents: r.revenue_cents,
      program_cents: r.direct_cents,
    })),
  {
    key: "non-program",
    name: "Non-program",
    program_service_cents: 0,
    program_cents: overviewRows.find((r) => r.report === "non-program")!.direct_cents,
  },
];

/** What no program area holds, by Form 990 group, adding up to the year's other revenue and management and general. */
export const nonProgram: NonProgram = (() => {
  const line = (name: string, cents: number): LineAmount => ({ name, explanation: null, cents });
  const insurance = 1_800_000;
  const rent = 2_000_000;
  const scholarships = form990Areas.find((a) => a.key === "non-program")!.program_cents;
  return {
    other: [
      account("4320", "Merchandise sales", year.other_cents + 600_000, [
        line("Merchandise", year.other_cents + 600_000),
      ]),
      account("6220", "Cost of goods sold", -600_000, [line("Cost of goods sold", -600_000)]),
    ],
    management: [
      account("7210", "Salaried wages", year.management_cents - insurance - rent, [
        line("Director's salary", year.management_cents - insurance - rent),
      ]),
      account("7350", "Occupancy", rent, [line("Clubhouse fee", 1_200_000), line("Dinghy floats", 800_000)]),
      account("7530", "Insurance", insurance, [line("Insurance", insurance)]),
    ],
    program: [account("6120", "Scholarships", scholarships, [line("Scholarships", scholarships)])],
    program_service: [],
  };
})();

/** The Operations Plan's row in two: its sales, which are other revenue, and the organization's own costs. */
export const operationsSplit: { other: Steps; organization: Steps } = {
  other: { revenue_cents: 2_400_000, direct_cents: 900_000, indirect_cents: 0 },
  organization: { revenue_cents: 0, direct_cents: 1_300_000, indirect_cents: 0 },
};

const activityAccount = (number: string, name: string, cents: number): ActivityAccount => ({ number, name, cents });
const parentOf = (number: string, name: string) => ({ number, name });
const sectionOf = (groups: ActivityGroup[]): ActivitySection => ({
  groups,
  cents: groups.reduce((t, g) => t + g.accounts.reduce((s, a) => s + a.cents, 0), 0),
});

/**
 * The year by account, adding up to `year`: each program area's revenue on its own account, the programs' direct costs
 * split over the 6000s and payroll, the indirect costs over the overhead accounts, and the Operations Plan's own.
 */
export const activity: Activity = (() => {
  const revenueOf = (report: string) => overviewRows.find((r) => r.report === report)!.revenue_cents;
  const direct = year.program_cents;
  const organization = operationsSplit.organization.direct_cents;
  const indirect = year.management_cents - organization;
  const part = (share: number) => Math.round(direct * share);
  const pool = (share: number) => Math.round(indirect * share);
  const salaried = part(0.15) + pool(0.3);
  return {
    operating: sectionOf([
      {
        parent: parentOf("4100", "Program Revenue"),
        accounts: [
          activityAccount("4110", "Singlehanded Race Teams", revenueOf("singlehanded")),
          activityAccount("4120", "Adult Learn to Sail", revenueOf("lts")),
          activityAccount("4122", "Adventure Sailing", revenueOf("adventure")),
          activityAccount("4130", "Doublehanded Race Teams", revenueOf("doublehanded")),
          activityAccount("4140", "Summer Camps", revenueOf("summer")),
          activityAccount("4150", "High Performance", revenueOf("hp")),
        ],
      },
      {
        parent: parentOf("4300", "Retail sales revenue"),
        accounts: [activityAccount("4320", "Merchandise sales and other retail revenue", year.other_cents)],
      },
    ]),
    variable: sectionOf([
      {
        parent: parentOf("6100", "Program service expenses"),
        accounts: [
          activityAccount("6132", "RIB maintenance", part(0.1)),
          activityAccount("6140", "Other program costs", part(0.12)),
        ],
      },
    ]),
    administrative: sectionOf([
      {
        parent: parentOf("7200", "Payroll"),
        accounts: [
          activityAccount("7210", "Salaried wages", salaried),
          activityAccount("7220", "Hourly wages", direct - part(0.1) - part(0.12) - part(0.15) - part(0.08)),
        ],
      },
      {
        parent: parentOf("7300", "Contractors"),
        accounts: [activityAccount("7315", "Accounting / Bookkeeping fees", pool(0.25))],
      },
      {
        parent: parentOf("7350", "Occupancy/Rent"),
        accounts: [
          activityAccount("7350", "Occupancy/Rent", pool(0.25)),
          activityAccount("7351", "Storage", part(0.08) + organization),
        ],
      },
      {
        parent: parentOf("7500", "Other G&A expenses"),
        accounts: [activityAccount("7530", "Insurance", indirect - pool(0.3) - pool(0.25) - pool(0.25))],
      },
    ]),
    outside: sectionOf([
      {
        parent: parentOf("5000", "Outside Support Revenue"),
        accounts: [activityAccount("5350", "Donations by Individual - unrestricted", year.contributions_cents)],
      },
      { parent: null, accounts: [activityAccount("7510", "Fundraising expenses", -year.fundraising_cents)] },
    ]),
    capital_purchases_cents: year.capital_purchases_cents,
  };
})();

const planSummary = (
  fields: Partial<Omit<ListedPlan, "cash_cents">> & Pick<ListedPlan, "id" | "name" | "status">,
): ListedPlan => ({
  year: 2027,
  in_force: null,
  frozen_at: null,
  frozen_by: null,
  parent: null,
  archived: false,
  checkpoints: [],
  note: null,
  platform: null,
  warnings: 0,
  revenue_cents: 49_900_000,
  expense_cents: 44_600_000,
  ...fields,
  cash_cents: (fields.revenue_cents ?? 49_900_000) - (fields.expense_cents ?? 44_600_000),
});

/**
 * Two years of Financial Plans: each year's plan in force, a draft made active from a later date, drafts including one
 * from the planning agent, an older frozen one that was in force, and an archived one.
 */
export const planningPlans: ListedPlan[] = [
  planSummary({
    id: "budget",
    name: "Budget",
    status: "frozen",
    in_force: { when: "now", from: "2026-07-01", to: "2027-08-31" },
    frozen_at: "2027-03-10T18:00:00Z",
    frozen_by: "Morgan Keel",
    platform: "1.38.1",
    note: "From the [board's budget spreadsheet](https://example.com/budget-2027)",
    warnings: 2,
  }),
  planSummary({
    id: "agent",
    name: "2027 allocations, Nov 9",
    status: "draft",
    parent: { id: "budget", name: "Budget" },
    warnings: 4,
    expense_cents: 44_100_000,
    note: "Allocated every summer week and the spring and fall terms. **4 warnings** left",
  }),
  planSummary({
    id: "two-coaches",
    name: "Fall re-plan",
    status: "draft",
    in_force: { when: "later", from: "2027-09-01", to: null },
    parent: { id: "budget", name: "Budget" },
    note: "What a second full-time coach would cost.",
    platform: "1.39.0",
    expense_cents: 47_800_000,
    checkpoints: [
      {
        id: "april",
        note: "Before **Summer** staffing changes",
        saved_at: "2027-04-01T21:45:00Z",
        saved_by: "Morgan Keel",
        warnings: 2,
        revenue_cents: 29_629_400,
        expense_cents: 29_037_800,
        cash_cents: -7_208_400,
      },
      {
        id: "march",
        note: "Before adding a fourth summer instructor",
        saved_at: "2027-03-18T17:20:00Z",
        saved_by: null,
        warnings: 0,
        revenue_cents: 29_629_400,
        expense_cents: 28_412_000,
        cash_cents: 1_217_400,
      },
    ],
  }),
  planSummary({
    id: "board",
    name: "Board review",
    status: "frozen",
    in_force: { when: "past", from: "2026-03-01", to: "2026-06-30" },
    frozen_at: "2027-02-02T18:00:00Z",
    frozen_by: "Sam Halyard",
    platform: "1.36.0",
    expense_cents: 45_500_000,
  }),
  planSummary({
    id: "first",
    name: "First pass",
    status: "frozen",
    frozen_at: "2027-01-15T18:00:00Z",
    expense_cents: 48_700_000,
    archived: true,
  }),
  planSummary({
    id: "2026",
    name: "2026 Budget",
    year: 2026,
    status: "frozen",
    in_force: { when: "now", from: "2025-07-01", to: null },
    frozen_at: "2026-03-04T18:00:00Z",
    revenue_cents: 45_200_000,
    expense_cents: 42_900_000,
  }),
];

const scheduled = (
  key: string,
  offering_id: string | null,
  start_time: string,
  end_time: string,
  parts: string[],
  kind: ScheduledActivity["kind"] = "practice",
): ScheduledActivity => ({
  key,
  offering_id,
  kind,
  start_time,
  end_time,
  // On the water for all of it, but for setup and clean up.
  ...(kind === "practice" && { on_water_start_time: start_time, on_water_end_time: end_time }),
  parts,
});

/**
 * Summer's nine weeks: Guppies and Opti Camp are one Summer Camp each weekday, sharing its setup, clean up and RIBs, short
 * an instructor in week 2 and over on Sailqubes in week 4, and Race Camp has a Wednesday clinic in its weeks, then an
 * overnight to Thursday morning.
 */
export const summerSchedule: ScheduleBlock[] = summerOfferings
  .filter((o) => o.program === "Guppies")
  .flatMap((guppies) => {
    const n = Number(guppies.key.split("-")[1]);
    const days = [0, 1, 2, 3, 4].map((d) => {
      const date = new Date(`${guppies.starts_on}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + d);
      return date.toISOString().slice(0, 10);
    });
    return days.flatMap((date, d) => {
      const dock: ScheduleBlock = {
        key: `dock-${date}`,
        date,
        name: "Summer Camp",
        activities: [
          scheduled(`setup-${date}`, null, "08:45:00", "09:00:00", ["4 Instructors"], "setup"),
          scheduled(`shared-${date}`, null, "09:00:00", "16:00:00", ["6 powerboats"]),
          // Opti Camp before Guppies, as Directus may return them: the calendar puts them in the catalog's order.
          scheduled(`opti-${date}`, `Opti Camp-${n}`, "09:00:00", "16:00:00", ["2 Instructors", "14 Optis"]),
          scheduled(`guppies-${date}`, guppies.key, "09:00:00", "16:00:00", [
            n === 1 ? "1 Instructor" : "2 Instructors",
            n === 3 ? "11 Sailqubes" : "5 Sailqubes",
          ]),
          scheduled(`clean-up-${date}`, null, "16:00:00", "16:30:00", ["4 Instructors"], "clean_up"),
        ],
      };
      const clinic: ScheduleBlock[] =
        d === 2 && [1, 4, 7].includes(n)
          ? [
              {
                key: `clinic-${date}`,
                date,
                name: null,
                activities: [
                  {
                    ...scheduled(`race-${date}`, `Race Camp-${n}`, "13:00:00", "16:00:00", [
                      "1 Program Director",
                      "1 RIB",
                      "6 420s",
                      "4 420s from Participants",
                    ]),
                    hourly: ["1 Program Director"],
                  },
                ],
              },
              {
                key: `overnight-${date}`,
                date,
                name: null,
                activities: [
                  scheduled(`overnight-${date}`, `Race Camp-${n}`, "16:00:00", "09:00:00", [
                    "2 Coaches",
                    "1 RIB",
                    "Food $450",
                  ]),
                ],
              },
            ]
          : [];
      return [dock, ...clinic];
    });
  });

export const closedDays = [{ date: "2027-07-05", name: "Independence Day, observed" }];

const rowWarning = (
  key: string,
  code: string,
  subject: string,
  area: string,
  message: string,
  date: string | null = null,
): PlanWarning => ({ key, code, category: "data", severity: "warning", subject, area, date, message });

/** Warnings about one row each, which show on that row: on Inputs, Operations, and a program area's tables. */
export const rowWarnings: PlanWarning[] = [
  rowWarning(
    "r0",
    "expense_on_organization",
    "lockers",
    "non-program",
    "Locker rental is charged to Example Sailing Club, so no program pays it. Charge it to a program, a program area, a pool, or Fundraising.",
  ),
  {
    ...rowWarning(
      "r1",
      "salary_not_allocated",
      "pd",
      "non-program",
      "Program Director's salary isn't allocated to anything. Book their hours to a program area or to Management and general.",
    ),
    severity: "error",
  },
  rowWarning(
    "r2",
    "bonus_without_revenue",
    "summer",
    "non-program",
    "Summer Director's offerings have no revenue, so its bonus is split evenly.",
  ),
  rowWarning(
    "r3",
    "no_charter_rate",
    "class-sailqube",
    "summer",
    "Morning dock charters Sailqubes, which have no charter rate. They cost nothing.",
    "2027-07-12",
  ),
  rowWarning("r4", "cost_off_programs", "tents", "summer", "Tent rental is charged to an indirect cost pool."),
  rowWarning(
    "r5",
    "trip_without_staff",
    "fall-regatta",
    "doublehanded",
    "Fall regatta has no staff on its travel days, so no coach airfare or lodging.",
    "2027-10-16",
  ),
  rowWarning(
    "r6",
    "area_on_non_program",
    "product-charters",
    "non-program",
    "Charters isn't a program, but it's in a program area.",
  ),
  rowWarning(
    "r7",
    "capital_not_asset",
    "capital-Trailer",
    "non-program",
    "Trailer isn't on an asset account. It's left out.",
  ),
];

/** Each program's MTDC and its share: four fifths of its area's direct costs, split evenly. */
export const mtdc: Record<string, MtdcRow[]> = (() => {
  const programs = overviewRows
    .filter((r) => (areaOfferings[r.report] ?? []).length > 0)
    .flatMap((r) => {
      const names = [...new Set((areaOfferings[r.report] ?? []).map((o) => o.program))].sort();
      return names.map((name) => ({
        report: r.report,
        name,
        mtdc_cents: Math.round((r.direct_cents * 0.8) / names.length),
      }));
    });
  const total = programs.reduce((t, p) => t + p.mtdc_cents, 0);
  const indirect = overviewRows.filter((r) => r.report !== "non-program").reduce((t, r) => t + r.indirect_cents, 0);
  let left = indirect;
  const rows = programs.map((p, i) => {
    const cents = i === programs.length - 1 ? left : Math.round((indirect * p.mtdc_cents) / total);
    left -= cents;
    return { ...p, share: p.mtdc_cents / total, indirect_cents: cents };
  });
  return Object.fromEntries(
    [...new Set(rows.map((p) => p.report))].map((report) => [
      report,
      rows
        .filter((p) => p.report === report)
        .map((p) => ({ name: p.name, mtdc_cents: p.mtdc_cents, share: p.share, indirect_cents: p.indirect_cents })),
    ]),
  );
})();

/** The year's indirect costs and programs' MTDC, as platform stores them, adding up to `mtdc`. */
export const indirectTotals: IndirectTotals = (() => {
  const every = Object.values(mtdc).flat();
  const indirect_cents = overviewRows
    .filter((r) => r.report !== "non-program")
    .reduce((t, r) => t + r.indirect_cents, 0);
  const program_mtdc_cents = every.reduce((t, r) => t + r.mtdc_cents, 0);
  return {
    indirect_cents,
    program_mtdc_cents,
    indirect_cost_rate: Math.round((indirect_cents / program_mtdc_cents) * 10_000) / 10_000,
  };
})();

/** The programs' direct costs: their MTDC and $2,500 of storage, which doesn't count in it. */
export const mtdcCosts: MtdcCosts = {
  direct_cents: indirectTotals.program_mtdc_cents + 250_000,
  excluded: [account("7351", "Storage", 250_000)],
};
