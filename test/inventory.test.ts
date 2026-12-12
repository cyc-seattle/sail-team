import { describe, expect, it } from "vitest";
import {
  assetGroups,
  assetName,
  boatsInService,
  dollarsText,
  inService,
  NO_LOCATION,
  parseDollars,
  sortAssets,
  storageByArea,
  type Asset,
  type BoatClass,
  type StorageArea,
} from "../src/model/inventory.ts";

const opti: BoatClass = { id: "opti", name: "Opti", max_capacity: 1, footprint_sq_ft: 40, account_id: null };
const rib: BoatClass = { id: "rib", name: "RIB", max_capacity: 0, footprint_sq_ft: null, account_id: null };
const classes = [rib, opti];

const asset = (id: string, changes: Partial<Asset> = {}): Asset => ({
  id,
  kind: "sailboat",
  name: null,
  make: null,
  model: null,
  identifier: null,
  registration_number: null,
  value_cents: null,
  acquired_on: null,
  disposed_on: null,
  note: null,
  location_id: null,
  boat: null,
  ...changes,
});
const boat = (classId: string, sail: string | null = null) => ({
  id: `b-${classId}-${sail}`,
  boat_class_id: classId,
  sail_number: sail,
});

describe("inService", () => {
  it("counts an asset from the day it's acquired until the day it's disposed of", () => {
    const a = asset("a", { acquired_on: "2026-05-01", disposed_on: "2026-09-01" });
    expect(inService(a, "2026-04-30")).toBe(false);
    expect(inService(a, "2026-05-01")).toBe(true);
    expect(inService(a, "2026-08-31")).toBe(true);
    expect(inService(a, "2026-09-01")).toBe(false);
  });

  it("counts one with no dates always", () => {
    expect(inService(asset("a"), "2026-01-01")).toBe(true);
  });
});

describe("assetName", () => {
  it("uses its name, or else its class and sail number, or its make and model", () => {
    expect(assetName(asset("a", { name: "Scooter" }), classes)).toBe("Scooter");
    expect(assetName(asset("a", { boat: boat("opti", "12") }), classes)).toBe("Opti 12");
    expect(assetName(asset("a", { kind: "motor", make: "Yamaha", model: "F25" }), classes)).toBe("Yamaha F25");
    expect(assetName(asset("a", { kind: "other" }), classes)).toBe("Unnamed");
  });

  it("leaves out a boat's model, which is often its class", () => {
    expect(assetName(asset("a", { model: "Opti", boat: boat("opti") }), classes)).toBe("Opti");
  });
});

describe("assetGroups", () => {
  const dock: StorageArea = { id: "dock", name: "Docks", area_sq_ft: null, note: null };
  const yard: StorageArea = { id: "yard", name: "Yard Arm", area_sq_ft: null, note: null };
  const line = (kind: Asset["kind"], boat_class_id: string | null, location_id: string | null) => ({
    kind,
    boat_class_id,
    location_id,
  });

  it("groups by class, by name, then what has no class by kind", () => {
    const { groups, keyOf } = assetGroups("class", classes, [dock]);
    expect(groups.map((g) => g.label)).toEqual(["Opti", "RIB", "Sailboats", "Powerboats", "Motors", "Other"]);
    expect(keyOf(line("sailboat", "opti", null))).toBe("opti");
    expect(keyOf(line("sailboat", "gone", null))).toBe("sailboat");
    expect(keyOf(line("motor", null, "dock"))).toBe("motor");
  });

  it("groups by location, by name, then what has none or one this person can't read", () => {
    const { groups, keyOf } = assetGroups("location", classes, [yard, dock]);
    expect(groups.map((g) => g.label)).toEqual(["Docks", "Yard Arm", "No location"]);
    expect(keyOf(line("motor", null, "yard"))).toBe("yard");
    expect(keyOf(line("motor", null, null))).toBe(NO_LOCATION);
    expect(keyOf(line("motor", null, "hidden"))).toBe(NO_LOCATION);
  });
});

describe("sortAssets", () => {
  it("sorts by kind, then class, then name with numbers in order", () => {
    const sorted = sortAssets(
      [
        asset("motor", { kind: "motor", make: "Yamaha" }),
        asset("opti10", { boat: boat("opti", "10") }),
        asset("rib", { kind: "powerboat", boat: boat("rib") }),
        asset("opti2", { boat: boat("opti", "2") }),
      ],
      classes,
    );
    expect(sorted.map((a) => a.id)).toEqual(["opti2", "opti10", "rib", "motor"]);
  });
});

describe("boatsInService", () => {
  it("counts each class's boats CSC has on the day", () => {
    const assets = [
      asset("1", { boat: boat("opti", "1") }),
      asset("2", { boat: boat("opti", "2") }),
      asset("3", { boat: boat("opti", "3"), disposed_on: "2026-01-01" }),
      asset("4", { kind: "powerboat", boat: boat("rib") }),
      asset("5", { kind: "motor" }),
    ];
    expect(boatsInService(assets, "2026-06-01")).toEqual(
      new Map([
        ["opti", 2],
        ["rib", 1],
      ]),
    );
  });
});

describe("parseDollars", () => {
  it.each([
    ["", null],
    ["900", 90_000],
    ["$1,250.50", 125_050],
    ["12.5", 1_250],
    ["abc", Number.NaN],
    ["1.234", Number.NaN],
  ])("reads %j as %s cents", (text, cents) => {
    expect(parseDollars(text)).toBe(cents);
  });

  it("writes cents back as dollars to edit", () => {
    expect(dollarsText(90_000)).toBe("900");
    expect(dollarsText(125_050)).toBe("1250.50");
    expect(dollarsText(null)).toBe("");
  });
});

describe("storageByArea", () => {
  const docks = { id: "docks", name: "Docks", area_sq_ft: 1000, note: null };
  const yard = { id: "yard", name: "Yard Arm", area_sq_ft: null, note: null };

  it("lists each area by name with its boats by class and their area, then other assets, then what has no location", () => {
    const groups = storageByArea(
      [
        asset("1", { boat: boat("opti", "1"), location_id: "docks" }),
        asset("2", { boat: boat("opti", "2"), location_id: "docks" }),
        asset("3", { kind: "powerboat", boat: boat("rib"), location_id: "docks" }),
        asset("4", { kind: "motor", location_id: "docks" }),
        asset("5", { boat: boat("opti", "5"), disposed_on: "2026-01-01", location_id: "docks" }),
        asset("6", { kind: "other" }),
      ],
      classes,
      [yard, docks],
      "2026-06-01",
    );
    expect(groups).toEqual([
      {
        area: docks,
        lines: [
          { key: "opti", label: "Opti", count: 2, sq_ft: 80 },
          { key: "rib", label: "RIB", count: 1, sq_ft: null },
          { key: "motor", label: "Motors", count: 1, sq_ft: null },
        ],
        used_sq_ft: 80,
        unmeasured: ["RIB"],
      },
      { area: yard, lines: [], used_sq_ft: 0, unmeasured: [] },
      { area: null, lines: [{ key: "other", label: "Other", count: 1, sq_ft: null }], used_sq_ft: 0, unmeasured: [] },
    ]);
  });
});
