import { describe, expect, it } from "vitest";
import { explainLines, isFixed, mtdcShareOf } from "../src/model/explain.ts";

const share = (offering: string, cents: number) => ({
  name: "Storage",
  amount_cents: cents,
  cost_center_id: offering,
  explanation: `$${(cents / 100).toFixed(2)} = $300.00 Storage × $1.00 own MTDC ÷ $3.00 Youth own MTDC\n$300.00, entered as a fixed cost`,
});

describe("an amount made of several lines, explained", () => {
  it("is its one line's own steps", () => {
    expect(
      explainLines([{ name: "Coach wages", amount_cents: 280_000, explanation: "$2,800.00 = 140 hours × $20.00" }]),
    ).toBe("$2,800.00 = 140 hours × $20.00");
  });

  it("adds up its lines by name, then gives each one's steps", () => {
    expect(
      explainLines([
        { name: "Social Security", amount_cents: 6_200, explanation: "$62.00 = 6.2% × $1,000.00 wages" },
        { name: "Medicare", amount_cents: 1_450, explanation: "$14.50 = 1.45% × $1,000.00 wages" },
      ])?.split("\n"),
    ).toEqual([
      "$76.50 = $62.00 Social Security + $14.50 Medicare",
      "$62.00 = 6.2% × $1,000.00 wages",
      "$14.50 = 1.45% × $1,000.00 wages",
    ]);
  });

  it("shows a cost split over offerings once, at its whole amount, where every share of it is there", () => {
    expect(explainLines([share("a", 10_000), share("b", 20_000)])).toBe("$300.00, entered as a fixed cost");
    // One share is that share's own step, then the whole's.
    expect(explainLines([share("a", 10_000)])?.split("\n")[0]).toMatch(/^\$100\.00 = \$300\.00 Storage × /);
  });

  it("is none for a fixed cost, a capital purchase, or a pool's share of a fixed cost", () => {
    expect(
      explainLines([
        { ...share("a", 10_000), key: "budget:1" },
        { ...share("b", 20_000), key: "budget:1" },
      ]),
    ).toBeNull();
    expect(explainLines([{ ...share("a", 10_000), key: "budget:1" }])).toBeNull();
    expect(
      explainLines([
        { name: "Trailer", amount_cents: 100, explanation: "$1.00, entered as a capital purchase", key: "capital:1" },
      ]),
    ).toBeNull();
    expect(isFixed({ key: "pool:2:budget:1" })).toBe(true);
    expect(isFixed({ key: "pool:2:labor:1" })).toBe(false);
  });

  it("is none for lines on several offerings that aren't one cost's shares, until cyc-seattle/platform#554", () => {
    expect(
      explainLines([
        { name: "Coach wages", amount_cents: 100, cost_center_id: "a", explanation: "$1.00 = 1 hour × $1.00" },
        { name: "Coach wages", amount_cents: 200, cost_center_id: "b", explanation: "$2.00 = 2 hours × $1.00" },
      ]),
    ).toBeNull();
  });

  it("is none when a line has no explanation, as in results from before platform explained them", () => {
    expect(explainLines([{ name: "Insurance", amount_cents: 100, explanation: null }])).toBeNull();
  });
});

describe("the MTDC share indirect costs are by", () => {
  it("is named by its percent, and opens to platform's steps from it", () => {
    const expense = [
      "$2,000.00 = $1,500.00 direct costs + $500.00 indirect costs",
      "$500.00 = $4,000.00 indirect costs × $1,250.00 MTDC ÷ $10,000.00 programs' MTDC",
      "$1,250.00 MTDC = $1,500.00 direct costs − $250.00 excluded direct costs",
    ].join("\n");
    expect(mtdcShareOf(expense)).toEqual({
      name: "12.5% MTDC share",
      how: expense.split("\n").slice(1).join("\n"),
    });
  });

  it("is none in results from before platform stated it", () => {
    expect(mtdcShareOf("$2,000.00 = $1,500.00 direct costs + $500.00 indirect costs")).toBeNull();
  });
});
