import { describe, expect, it } from "vitest";
import {
  batchesOf,
  countHeld,
  heldErrors,
  hold,
  parseNumber,
  withNote,
  withoutTable,
  type FieldRef,
} from "../src/model/held-edits.ts";

const sailors: FieldRef = { table: "plan_programs", id: "guppies", field: "sailors_per_coach" };
const level: FieldRef = { table: "plan_programs", id: "guppies", field: "staff_level_id" };
const fee: FieldRef = { table: "plan_offerings", id: "week-1", field: "price_cents" };

describe("hold", () => {
  it("holds a change, and lets it go when it's changed back", () => {
    const once = hold({}, sailors, 6, 5);
    expect(countHeld(once)).toBe(1);
    expect(hold(once, sailors, 5, 6)).toEqual({});
  });

  it("keeps what it was from the first change", () => {
    const twice = hold(hold({}, sailors, 6, 5), sailors, 5, 4);
    expect(Object.values(twice)[0]).toMatchObject({ was: 6, value: 4 });
  });

  it("keeps a wrong value, with what's wrong, even when it reads like what was there", () => {
    const wrong = hold({}, sailors, 6, "six", "Enter a number");
    expect(heldErrors(wrong)).toBe(1);
  });

  it("lets go of a set of choices chosen again in another order", () => {
    const kinds = { table: "plan_revenue_charges" as const, id: "card", field: "product_kinds" };
    const once = hold({}, kinds, ["program", "charter"], ["program"]);
    expect(countHeld(once)).toBe(1);
    expect(hold(once, kinds, ["program"], ["charter", "program"])).toEqual({});
  });
});

describe("batchesOf", () => {
  it("gives one batch per table, each row with its changed fields", () => {
    const edits = hold(hold(hold({}, sailors, 6, 5), level, "a", "b"), fee, 65_000, 67_500);
    expect(batchesOf(edits)).toEqual([
      { table: "plan_programs", rows: [{ id: "guppies", sailors_per_coach: 5, staff_level_id: "b" }] },
      { table: "plan_offerings", rows: [{ id: "week-1", price_cents: 67_500 }] },
    ]);
    expect(countHeld(withoutTable(edits, "plan_programs"))).toBe(1);
  });
});

describe("parseNumber", () => {
  it("reads numbers as people type them", () => {
    expect(parseNumber("$1,200")).toEqual({ value: 1200 });
    expect(parseNumber(" 4.5 ")).toEqual({ value: 4.5 });
  });

  it("says what's wrong", () => {
    expect(parseNumber("lots").error).toBe("Enter a number");
    expect(parseNumber("").error).toBe("Enter a number");
    expect(parseNumber("-3").error).toBe("Can't be below zero");
    expect(parseNumber("4.5", { whole: true }).error).toBe("Enter a whole number");
  });

  it("takes blank as none when it may be left out", () => {
    expect(parseNumber("", { optional: true })).toEqual({ value: null });
  });
});

describe("withNote", () => {
  const notes = ["Sail in pairs", "Two RIBs"];

  it("changes a note, and adds one at the top", () => {
    expect(withNote(notes, 0, "Sail in threes")).toEqual(["Sail in threes", "Two RIBs"]);
    expect(withNote(notes, -1, "No lightning")).toEqual(["No lightning", ...notes]);
  });

  it("drops a blank note, and keeps one note to one line", () => {
    expect(withNote(notes, 0, "  ")).toEqual(["Two RIBs"]);
    expect(withNote(notes, -1, "")).toEqual(notes);
    expect(withNote([], -1, "Two\nlines")).toEqual(["Two lines"]);
  });
});
