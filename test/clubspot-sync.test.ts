import { describe, expect, it } from "vitest";
import { clubspotSync } from "@/mocks/clubspot-sync";
import { clubspotGroups, describeClubspotRow, shortDates, type ClubspotRow } from "@/model/clubspot-sync";

const read = (row: ClubspotRow) => {
  const { action, what } = describeClubspotRow(row);
  const choices = "choices" in row ? row.choices.map((c) => c.label) : [];
  return [action, what, ...choices];
};

describe("clubspotGroups", () => {
  const groups = clubspotGroups(clubspotSync);
  const offerings = Object.fromEntries(
    groups.flatMap((g) => g.offerings.map((o) => [o.label, o.rows.map(read)] as const)),
  );

  it("groups what needs linking by program area, leaving out what's linked", () => {
    expect(groups.map((g) => [g.area?.name, g.offerings.map((o) => o.label)])).toEqual([
      ["Adult", ["Adult Learn to Sail Session 1"]],
      ["Summer", ["Guppies Week 1", "Teen Adventure Week 1", "Guppies Week 2", "Guppies Week 3"]],
    ]);
  });

  it("links a session to the Clubspot session on its days, in a camp that isn't archived", () => {
    expect(offerings["Guppies Week 1"]![0]).toEqual([
      "Link",
      "Session: Week 1, Jun 21–25",
      "2027 Summer Sailing Camps · Week 1",
    ]);
  });

  it("links an offering to its program's class, the one its session offers first", () => {
    expect(offerings["Guppies Week 1"]![1]).toEqual(["Link", "Class", "Guppies", "Guppies AM"]);
    expect(offerings["Guppies Week 2"]).toEqual([["Link", "Class", "Guppies", "Guppies AM"]]);
  });

  it("offers each camp's session when two match, its own name first", () => {
    expect(offerings["Adult Learn to Sail Session 1"]![0]).toEqual([
      "Link",
      "Session: Session 1, Apr 20–May 13",
      "2027 Adult Learn to Sail · Session 1",
      "2027 Adult Learn to Sail (Private) · April",
    ]);
  });

  it("says what isn't in Clubspot yet", () => {
    expect(offerings["Guppies Week 3"]).toEqual([
      ["Can't sync", "Session: Week 3, Jul 5–9 isn't in Clubspot"],
      ["Can't sync", "Class: needs its session linked first"],
    ]);
  });
});

describe("shortDates", () => {
  it("leaves out a month it repeats", () => {
    expect(shortDates("2027-08-16", "2027-08-20")).toBe("Aug 16–20");
    expect(shortDates("2027-06-28", "2027-07-02")).toBe("Jun 28–Jul 2");
  });
});
