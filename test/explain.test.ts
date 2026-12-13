import { describe, expect, it } from "vitest";
import { explainLines } from "../src/model/explain.ts";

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

  it("says how many offerings a name adds up, when they aren't one cost's shares", () => {
    expect(
      explainLines([
        { name: "Coach wages", amount_cents: 100, cost_center_id: "a", explanation: "$1.00 = 1 hour × $1.00" },
        { name: "Coach wages", amount_cents: 200, cost_center_id: "b", explanation: "$2.00 = 2 hours × $1.00" },
      ]),
    ).toBe("$3.00 Coach wages, on 2 offerings");
  });

  it("is none when a line has no explanation, as in results from before platform explained them", () => {
    expect(explainLines([{ name: "Insurance", amount_cents: 100, explanation: null }])).toBeNull();
  });
});
