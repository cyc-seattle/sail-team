import { describe, expect, it } from "vitest";
import type { PlanWarning } from "../src/model/reports.ts";
import {
  bySeverity,
  datesOf,
  distinct,
  groupsOf,
  isFleet,
  kindName,
  placeOf,
  warningCount,
} from "../src/model/warnings.ts";

const warning = (over: Partial<PlanWarning>): PlanWarning => ({
  key: "a",
  code: "short_of_boats",
  category: "allocation",
  severity: "warning",
  subject: null,
  area: "summer",
  date: null,
  message: "a",
  ...over,
});

describe("placeOf", () => {
  it("puts a dated schedule warning in a program area on its day", () => {
    expect(placeOf(warning({ date: "2027-07-12" }))).toBe("day");
    expect(placeOf(warning({ date: "2027-07-12", area: "non-program" }))).toBe("list");
  });

  it("puts a warning about a program's product on the program, and one about break even on the offering", () => {
    expect(placeOf(warning({ code: "no_indirect_cost_rate", category: "data", subject: "p" }))).toBe("program");
    expect(
      placeOf(warning({ code: "no_sailboats_per_powerboat", category: "data", subject: "p", date: "2027-07-12" })),
    ).toBe("program");
    expect(placeOf(warning({ code: "breakeven_above_target", category: "data", subject: "o" }))).toBe("offering");
  });

  it("leaves a warning with nowhere to go in the table only", () => {
    expect(placeOf(warning({ code: "unknown_block", category: "data", subject: "b" }))).toBe("list");
    expect(placeOf(warning({ code: "no_indirect_cost_rate", category: "data" }))).toBe("list");
  });
});

describe("isFleet", () => {
  it("is a warning that counts the organization's boats, which every area's blocks share", () => {
    expect(isFleet(warning({ code: "over_inventory_boats" }))).toBe(true);
    expect(isFleet(warning({ code: "short_of_boats", severity: "error" }))).toBe(true);
    expect(isFleet(warning({ code: "short_of_powerboats", severity: "warning" }))).toBe(true);
  });

  it("isn't one about a block's own staff, seats or powerboats", () => {
    expect(isFleet(warning({ code: "short_of_powerboats", severity: "error" }))).toBe(false);
    expect(isFleet(warning({ code: "short_of_staff", severity: "error" }))).toBe(false);
    expect(isFleet(warning({ code: "boats_seat_too_few", severity: "error" }))).toBe(false);
  });
});

describe("distinct", () => {
  it("keeps one of a warning the engine repeats in each plan", () => {
    const one = warning({ key: "1", date: "2027-07-12", subject: "RIB" });
    expect(distinct([one, { ...one, key: "2", area: "doublehanded" }])).toEqual([one]);
  });
});

describe("bySeverity", () => {
  it("puts errors first, then by date, an undated one first", () => {
    const sorted = [
      warning({ key: "b", date: "2027-07-13" }),
      warning({ key: "c", severity: "error", date: "2027-07-14" }),
      warning({ key: "a" }),
    ].sort(bySeverity);
    expect(sorted.map((w) => w.key)).toEqual(["c", "a", "b"]);
  });
});

describe("warningCount", () => {
  it("counts errors and warnings in words", () => {
    expect(warningCount([warning({ severity: "error" }), warning({}), warning({})])).toBe("1 error, 2 warnings");
    expect(warningCount([warning({})])).toBe("1 warning");
  });
});

describe("kindName", () => {
  it("names a known kind, and puts an unknown code in words", () => {
    expect(kindName("short_of_boats")).toBe("Too few boats");
    expect(kindName("short_of_powerboats")).toBe("Too few powerboats");
    expect(kindName("some_new_code")).toBe("Some new code");
  });
});

describe("groupsOf", () => {
  it("makes one group of a kind about the organization's boats, whatever area each block is in", () => {
    const groups = groupsOf([
      warning({ key: "1", code: "over_inventory_boats", date: "2027-06-22", message: "a" }),
      warning({ key: "2", code: "over_inventory_boats", date: "2027-06-22", message: "b", area: "doublehanded" }),
      warning({ key: "3", code: "closed_date", date: "2027-09-06" }),
      warning({ key: "4", code: "closed_date", date: "2027-09-06", message: "b", area: "doublehanded" }),
    ]);
    expect(groups.map((g) => [g.code, g.warnings.length])).toEqual([
      ["over_inventory_boats", 2],
      ["closed_date", 1],
      ["closed_date", 1],
    ]);
  });

  it("makes one group of each kind in a plan, errors first, then the biggest", () => {
    const groups = groupsOf([
      warning({ key: "1", code: "over_inventory_boats", date: "2027-06-22", message: "a" }),
      warning({ key: "2", code: "over_inventory_boats", date: "2027-06-23", message: "b" }),
      warning({ key: "3", code: "closed_date", date: "2027-09-06" }),
      warning({ key: "4", severity: "error", date: "2027-03-05" }),
      warning({ key: "5", code: "closed_date", area: "singlehanded", date: "2027-09-06", message: "c" }),
    ]);
    expect(groups.map((g) => [g.code, g.severity, g.warnings.length])).toEqual([
      ["short_of_boats", "error", 1],
      ["over_inventory_boats", "warning", 2],
      ["closed_date", "warning", 1],
      ["closed_date", "warning", 1],
    ]);
  });

  it("keeps each group's warnings by date, once each", () => {
    const [group] = groupsOf([
      warning({ key: "1", date: "2027-03-12", message: "b" }),
      warning({ key: "2", date: "2027-03-05", message: "a" }),
      warning({ key: "3", date: "2027-03-05", message: "a" }),
    ]);
    expect(group!.warnings.map((w) => w.date)).toEqual(["2027-03-05", "2027-03-12"]);
  });
});

describe("datesOf", () => {
  const on = (...dates: (string | null)[]) => datesOf(dates.map((date) => ({ date })));

  it("names the weekdays of more than three, Monday first", () => {
    expect(on("2027-03-05", "2027-03-12", "2027-03-19", "2027-11-05")).toBe("Fridays, Mar 5 to Nov 5");
    expect(on("2027-03-07", "2027-03-05", "2027-03-06", "2027-11-05")).toBe(
      "Fridays, Saturdays and Sundays, Mar 5 to Nov 5",
    );
  });

  it("gives only the range for four weekdays or more", () => {
    expect(on("2027-03-01", "2027-03-02", "2027-03-03", "2027-03-11")).toBe("Mar 1 to Mar 11");
  });

  it("lists up to three dates, and nothing for none", () => {
    expect(on("2027-09-06", "2027-09-06")).toBe("Mon, Sep 6");
    expect(on("2027-07-08", "2027-07-05")).toBe("Mon, Jul 5 and Thu, Jul 8");
    expect(on(null)).toBe("");
  });
});
