import { describe, expect, it } from "vitest";
import { explainLines, mtdcShareOf, sublinesOf, type Values, type Whole } from "../src/model/explain.ts";

const none: Values = {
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
const atRate = (quantity: number, unit: string, rate: number | null): Values => ({
  ...none,
  calculated_as: "quantity_at_rate",
  quantity,
  quantity_unit: unit,
  unit_rate_cents: rate,
});
const percentOf = (rate: number, of: number, what: string): Values => ({
  ...none,
  calculated_as: "percent_of_amount",
  percent_rate: rate,
  percent_of_cents: of,
  percent_of: what,
});
const coaching: Whole = {
  id: "shared-1",
  name: "Coach wages",
  cents: 32_000,
  basis: { money: false, unit: "target enrollment", of: "target enrollment" },
  total: 160,
  steps: ["$320.00 = 16 hours at $20.00 an hour"],
};
const shareOf = (whole: Whole, percent: number, basis: number, rounding = 0): Values => ({
  ...none,
  calculated_as: "share",
  share_percent: percent,
  share_basis: basis,
  whole,
  rounding_cents: rounding,
});
const line = (cents: number, values: Values | null, kind = "coach_wages", name = "Coach wages") => ({
  name,
  amount_cents: cents,
  kind,
  values,
});

describe("an amount, explained from its values", () => {
  it("reads a quantity at its rate", () => {
    expect(explainLines([line(280_000, atRate(140, "hours", 2_000))])).toBe("$2,800.00 = 140 hours at $20.00 an hour");
    expect(explainLines([line(1_601, atRate(35.3921, "paid hours", 45.235))])).toBe(
      "$16.01 = 35.3921 paid hours at $0.45235 a paid hour",
    );
  });

  it("reads a blend of rates as one quantity at its average rate", () => {
    expect(explainLines([line(92_008, atRate(40, "boat hours", null))])).toBe(
      "$920.08 = 40 boat hours at $23.00 a boat hour (avg.)",
    );
  });

  it("reads a rate as a percent of an amount", () => {
    expect(explainLines([line(6_200, percentOf(0.062, 100_000, "wages"), "tax", "Social Security")])).toBe(
      "$62.00 = 6.2% × $1,000.00 wages",
    );
  });

  it("reads a share as its percent of the whole, with the percent on its own step, then the whole's", () => {
    expect(explainLines([line(4_000, shareOf(coaching, 0.125, 20))])?.split("\n")).toEqual([
      "$40.00 = 12.5% × $320.00 Coach wages",
      "12.5% = 20 target enrollment ÷ 160 target enrollment",
      "$320.00 = 16 hours at $20.00 an hour",
    ]);
  });

  it("reads an MTDC share as one step, its percent stated on Indirect costs' heading", () => {
    const insurance: Whole = {
      id: "shared-2",
      name: "Insurance",
      cents: 2_400_000,
      basis: { money: true, unit: "MTDC", of: "programs' MTDC", mtdc: true },
      total: 10_000_000,
      steps: [],
    };
    expect(explainLines([line(338_302, shareOf(insurance, 0.1409591667, 1_409_592, 1), "pool:insurance")])).toBe(
      "$3,383.02 = 14.1% MTDC share × $24,000.00 Insurance + $0.01 rounding",
    );
  });

  it("is none for an entered amount", () => {
    expect(explainLines([line(30_000, none, "budget:1", "Storage")])).toBeNull();
  });
});

describe("lines added up across offerings, explained", () => {
  it("are one share of their whole, or the whole where every share is there", () => {
    expect(
      explainLines([line(4_000, shareOf(coaching, 0.125, 20)), line(8_000, shareOf(coaching, 0.25, 40))])?.split("\n"),
    ).toEqual([
      "$120.00 = 37.5% × $320.00 Coach wages",
      "37.5% = 60 target enrollment ÷ 160 target enrollment",
      "$320.00 = 16 hours at $20.00 an hour",
    ]);
    expect(explainLines([line(4_000, shareOf(coaching, 0.125, 20)), line(28_000, shareOf(coaching, 0.875, 140))])).toBe(
      "$320.00 = 16 hours at $20.00 an hour",
    );
  });

  it("are one quantity at the average rate, or the rate they all have", () => {
    expect(explainLines([line(2_000, atRate(1, "hours", 2_000)), line(6_000, atRate(2, "hours", 3_000))])).toBe(
      "$80.00 = 3 hours at $26.67 an hour (avg.)",
    );
    expect(explainLines([line(2_000, atRate(1, "hours", 2_000)), line(4_000, atRate(2, "hours", 2_000))])).toBe(
      "$60.00 = 3 hours at $20.00 an hour",
    );
  });

  it("are one percent of every amount", () => {
    expect(
      explainLines([
        line(6_200, percentOf(0.062, 100_000, "wages"), "tax"),
        line(12_400, percentOf(0.062, 200_000, "wages"), "tax"),
      ]),
    ).toBe("$186.00 = 6.2% × $3,000.00 wages");
  });

  it("are none with no single unit: shares of several wholes, or several units", () => {
    const other = { ...coaching, id: "shared-3" };
    expect(
      explainLines([line(100, { ...shareOf(coaching, 0.5, 1) }), line(200, { ...shareOf(other, 0.5, 1) })]),
    ).toBeNull();
    expect(explainLines([line(100, atRate(1, "hours", 100)), line(200, atRate(1, "boat days", 200))])).toBeNull();
  });

  it("show results from before platform stored values whole for one line, and nothing for several", () => {
    const old = { name: "Insurance", amount_cents: 100, explanation: "$1.00 = $10.00 Insurance × MTDC share" };
    expect(explainLines([old])).toBe("$1.00 = $10.00 Insurance × MTDC share");
    expect(explainLines([old, old])).toBeNull();
  });
});

describe("an account's sublines", () => {
  it("are its lines by kind and unit, two of one name told apart by their pool", () => {
    const pooled = (cents: number, pool: string) => ({
      ...line(cents, percentOf(0.062, cents * 16, "wages"), `pool:${pool}:ss`, "Social Security"),
      pool: { name: pool },
    });
    expect(
      sublinesOf([line(500, atRate(5, "hours", 100)), pooled(300, "Program admin"), pooled(200, "Management")]).map(
        (l) => l.name,
      ),
    ).toEqual(["Coach wages", "Social Security · Program admin", "Social Security · Management"]);
  });
});

describe("the MTDC share indirect costs are by", () => {
  it("is named by its percent, and opens to its MTDC out of every program's", () => {
    expect(mtdcShareOf({ indirect_share_percent: 0.125, mtdc_cents: 125_000, program_mtdc_cents: 1_000_000 })).toEqual({
      name: "12.5% MTDC share",
      how: "12.5% = $1,250.00 MTDC ÷ $10,000.00 programs' MTDC",
    });
  });

  it("is none in results from before platform stored it", () => {
    expect(mtdcShareOf({ indirect_share_percent: null })).toBeNull();
  });
});
