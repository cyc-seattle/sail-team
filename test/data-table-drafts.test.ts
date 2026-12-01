import { describe, expect, it } from "vitest";
import {
  changesOf,
  countDrafts,
  draftErrors,
  pruneDrafts,
  setDraft,
  type Drafts,
} from "../src/components/data-table/drafts.ts";

interface Sail {
  id: string;
  name: string;
  cost: number | null;
}

const laser: Sail = { id: "1", name: "Laser main", cost: 52_000 };
const jib: Sail = { id: "2", name: "420 jib", cost: null };
const saved = [laser, jib];
const byId = new Map(saved.map((s) => [s.id, s]));

describe("setDraft", () => {
  it("holds a field that differs from what's saved", () => {
    expect(setDraft<Sail>({}, laser, "1", "name", "Laser main 2")).toEqual({ "1": { name: "Laser main 2" } });
  });

  it("clears a field changed back, and the row once nothing's left", () => {
    const held = setDraft<Sail>({}, laser, "1", "name", "Laser main 2");
    expect(setDraft(held, laser, "1", "name", "Laser main")).toEqual({});
  });

  it("keeps the row's other fields", () => {
    const held = setDraft<Sail>({ "1": { name: "Laser main 2", cost: 1 } }, laser, "1", "cost", 52_000);
    expect(held).toEqual({ "1": { name: "Laser main 2" } });
  });

  it("tells null from zero", () => {
    expect(setDraft<Sail>({}, jib, "2", "cost", 0)).toEqual({ "2": { cost: 0 } });
  });
});

describe("pruneDrafts", () => {
  it("drops fields saved elsewhere since, and rows that are gone", () => {
    const held: Drafts<Sail> = { "1": { name: "Laser main", cost: 1 }, "3": { name: "Gone" } };
    expect(pruneDrafts(held, byId)).toEqual({ "1": { cost: 1 } });
  });
});

describe("countDrafts", () => {
  it("counts every held field", () => {
    expect(countDrafts<Sail>({ "1": { name: "x", cost: 1 }, "2": { cost: 3 } })).toBe(3);
  });
});

describe("draftErrors", () => {
  it("says what's wrong with each held field, by row and field", () => {
    const negative = (field: keyof Sail, value: unknown) =>
      field === "cost" && typeof value === "number" && value < 0 ? "Can't be negative" : null;
    expect(draftErrors<Sail>({ "1": { name: "x", cost: -5 }, "2": { cost: 3 } }, negative)).toEqual({
      "1:cost": "Can't be negative",
    });
  });
});

describe("changesOf", () => {
  it("gives each changed row as saved and as it will be, in the saved order", () => {
    expect(changesOf<Sail>({ "2": { cost: 38_000 }, "1": { name: "Laser main 2" } }, saved)).toEqual([
      { saved: laser, next: { ...laser, name: "Laser main 2" }, fields: ["name"] },
      { saved: jib, next: { ...jib, cost: 38_000 }, fields: ["cost"] },
    ]);
  });
});
