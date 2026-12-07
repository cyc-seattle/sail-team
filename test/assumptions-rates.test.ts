import { describe, expect, it } from "vitest";
import { ratesOf } from "@/model/assumptions";

describe("ratesOf", () => {
  it("lists a row for each price", () => {
    expect(
      ratesOf([
        { id: "m", name: "Mileage, a mile", amount_cents: 73, account_id: "a", unit: "miles" },
        { id: "l", name: "Lodging, a night", amount_cents: 15_000, account_id: "a", unit: "nights" },
      ]),
    ).toEqual([
      { key: "l", name: "Lodging, a night", amount_cents: 15_000, unit: "nights", listed: true },
      { key: "m", name: "Mileage, a mile", amount_cents: 73, unit: "miles", listed: true },
    ]);
  });

  it("reads the one row of lodging and mileage the rates were before they were a list", () => {
    expect(ratesOf([{ id: "r", lodging_per_night_cents: null, mileage_rate_cents: 66 }])).toEqual([
      { key: "mileage_rate_cents", name: "Mileage, a mile", amount_cents: 66, unit: "miles", listed: false },
    ]);
  });
});
