import { setupServer } from "msw/node";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { readableFields } from "../src/directus/access.ts";
import { myIdQuery, rosterQuery } from "../src/directus/roster.ts";
import { parentPermissions, teamPermissions } from "../src/mocks/fixtures.ts";
import { handlers } from "../src/mocks/handlers.ts";
import { rosterIds } from "../src/mocks/roster.ts";
import { formatDays } from "../src/model/dates.ts";
import {
  buildTeams,
  currentOfferings,
  defaultTeam,
  divisionsIn,
  filterRoster,
  groupUrl,
  monthsBefore,
  NO_SCHOOL,
  onTeam,
  rosterEntries,
  schoolsOn,
  withFilters,
  seattleToday,
  type OfferingRow,
  type TeamRoster,
} from "../src/model/roster.ts";
import { buildRaceTeams } from "../src/model/teams.ts";

const offering = (id: string, starts_on: string | null, ends_on: string | null, product_id = "p"): OfferingRow => ({
  id,
  product_id,
  starts_on,
  ends_on,
});

describe("currentOfferings", () => {
  const today = "2026-11-04";

  it("picks the offering that started last, over one that hasn't started", () => {
    const picked = currentOfferings(
      [
        offering("spring", "2026-03-01", "2026-05-30"),
        offering("fall", "2026-09-08", "2026-11-20"),
        offering("next", "2027-03-01", "2027-05-30"),
      ],
      today,
    );
    expect(picked.map((o) => o.id)).toEqual(["fall"]);
  });

  it("picks the one starting soonest when none has started", () => {
    const picked = currentOfferings(
      [offering("later", "2027-06-01", null), offering("sooner", "2027-03-01", "2027-05-30")],
      today,
    );
    expect(picked.map((o) => o.id)).toEqual(["sooner"]);
  });

  it("picks one for each program", () => {
    const picked = currentOfferings(
      [offering("a", "2026-01-01", null, "one"), offering("b", "2026-02-01", null, "two")],
      today,
    );
    expect(picked.map((o) => o.id).sort()).toEqual(["a", "b"]);
  });
});

describe("buildTeams", () => {
  const people = [
    { id: "child", first_name: "Ada", last_name: "Bowline", school_id: { name: "Lakeside" }, school: null },
    { id: "guardian", first_name: "Pat", last_name: "Bowline", email: "pat@example.org", phone: null },
    { id: "quiet", first_name: "Sam", last_name: "Bowline", email: null, phone: null },
    { id: "other", first_name: "Kai", last_name: "Halyard", school: "" },
  ];
  // Doublehanded Race Team, with J-Pod and K-Pod in it, and a camp whose group isn't a race team.
  const group = { email: "j-pod@example.org", name: "J-Pod" };
  const raceTeams = buildRaceTeams(
    [
      { id: "dh", name: "Doublehanded Race Team", parent_id: null },
      { id: "j-group", name: "J-Pod", parent_id: "dh", sort: 1 },
      { id: "k-group", name: "K-Pod", parent_id: "dh", sort: 2 },
    ],
    [
      { id: "rt-dh", program_group_id: "dh", google_group: { email: "dh@example.org", name: null } },
      { id: "rt-j", program_group_id: "j-group", google_group: group },
      { id: "rt-k", program_group_id: "k-group" },
    ],
  );
  const programs = [
    { id: "j", productId: "j", name: "J-Pod", groupId: "j-group" },
    { id: "k", productId: "k", name: "K-Pod", groupId: "k-group" },
    { id: "camp", productId: "camp", name: "Summer Camp", groupId: "camps" },
  ];
  const teams = buildTeams({
    teams: raceTeams,
    programs,
    offerings: [
      offering("j-fall", "2026-09-08", "2026-11-20", "j"),
      offering("k-fall", "2026-09-08", "2026-11-20", "k"),
      offering("camp-summer", "2026-07-06", "2026-07-17", "camp"),
    ],
    registrations: [
      { person_id: "other", offering_id: "j-fall", status: "confirmed" },
      { person_id: "child", offering_id: "j-fall", status: "confirmed" },
      { person_id: "gone", offering_id: "j-fall", status: "cancelled" },
      { person_id: "other", offering_id: "k-fall", status: "confirmed" },
      { person_id: "child", offering_id: "camp-summer", status: "confirmed" },
    ],
    contacts: [
      { subject_id: "child", contact_id: "quiet", relationship_type: "guardian" },
      { subject_id: "child", contact_id: "guardian", relationship_type: "guardian" },
      { subject_id: "other", contact_id: "guardian", relationship_type: "emergency" },
    ],
    people,
  });

  it("makes one roster of a top-level race team, its pods its divisions, and none of a program on no race team", () => {
    expect(teams.map((t) => [t.name, t.divisions.map((d) => d.name)])).toEqual([
      ["Doublehanded Race Team", ["J-Pod", "K-Pod"]],
    ]);
    expect(teams[0]).toMatchObject({ id: "dh", group: { email: "dh@example.org" } });
    expect(teams[0]!.divisions[0]).toMatchObject({ id: "j-group", group });
  });

  it("lists confirmed sailors by name, each with their school and guardians, and their guardians' details when shared", () => {
    const jPod = teams[0]!.divisions[0]!;
    expect(jPod.sailors.map((s) => [s.name, s.school])).toEqual([
      ["Ada Bowline", "Lakeside"],
      ["Kai Halyard", null],
    ]);
    expect(jPod.sailors[0]!.guardians).toEqual([
      { id: "guardian", name: "Pat Bowline", email: "pat@example.org", phone: null },
      { id: "quiet", name: "Sam Bowline", email: null, phone: null },
    ]);
  });

  it("knows who is on a team, sailors and guardians both", () => {
    expect(["child", "guardian", "other", "stranger"].map((id) => onTeam(teams[0]!, id))).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });

  it("makes a team's programs its divisions when it has no pods", () => {
    const [team] = buildTeams({
      teams: buildRaceTeams(
        [{ id: "opti", name: "Opti Race Team", parent_id: null }],
        [{ id: "rt-opti", program_group_id: "opti" }],
      ),
      programs: [
        { id: "a", productId: "a", name: "Opti A", groupId: "opti" },
        { id: "b", productId: "b", name: "Opti B", groupId: "opti" },
      ],
      offerings: [offering("a-fall", "2026-09-08", null, "a"), offering("b-fall", "2026-09-08", null, "b")],
      registrations: [
        { person_id: "child", offering_id: "a-fall", status: "confirmed" },
        { person_id: "other", offering_id: "b-fall", status: "confirmed" },
      ],
      contacts: [],
      people,
    });
    expect(team).toMatchObject({ id: "opti", name: "Opti Race Team" });
    expect(team!.divisions.map((d) => [d.id, d.name])).toEqual([
      ["a", "Opti A"],
      ["b", "Opti B"],
    ]);
  });

  // Kai is on Singlehanded's Opti too.
  const singlehanded: TeamRoster = {
    id: "sh",
    name: "Singlehanded",
    group: null,
    divisions: [{ ...teams[0]!.divisions[1]!, id: "opti", name: "Opti" }],
  };
  const entries = rosterEntries([...teams, singlehanded]);
  const names = (filters: Parameters<typeof filterRoster>[1]) =>
    filterRoster(entries, filters).map((e) => `${e.name} (${e.team})`);

  it("lists each sailor once on each team they're on, by name, with the team's divisions they're on", () => {
    expect(entries.map((e) => [e.name, e.team, e.divisions.map((d) => d.name)])).toEqual([
      ["Ada Bowline", "Doublehanded Race Team", ["J-Pod"]],
      ["Kai Halyard", "Doublehanded Race Team", ["J-Pod", "K-Pod"]],
      ["Kai Halyard", "Singlehanded", ["Opti"]],
    ]);
  });

  it("narrows the roster to a team, one of its divisions, or a school", () => {
    expect(names({ team: "dh" })).toEqual([
      "Ada Bowline (Doublehanded Race Team)",
      "Kai Halyard (Doublehanded Race Team)",
    ]);
    expect(names({ team: "sh" })).toEqual(["Kai Halyard (Singlehanded)"]);
    expect(names({ team: "dh", division: "k-group" })).toEqual(["Kai Halyard (Doublehanded Race Team)"]);
    expect(names({ team: "dh", school: "Lakeside" })).toEqual(["Ada Bowline (Doublehanded Race Team)"]);
    expect(names({ team: "dh", school: NO_SCHOOL })).toEqual(["Kai Halyard (Doublehanded Race Team)"]);
  });

  it("finds a sailor on every team by their own name or a guardian's, whatever the case, accents, or spaces", () => {
    expect(names({ team: "dh", division: "j-group", q: "kai" })).toEqual([
      "Kai Halyard (Doublehanded Race Team)",
      "Kai Halyard (Singlehanded)",
    ]);
    expect(names({ team: "sh", q: "SAM  bowline" })).toEqual(["Ada Bowline (Doublehanded Race Team)"]);
    expect(names({ q: "Bówline" })).toEqual(["Ada Bowline (Doublehanded Race Team)"]);
    expect(names({ q: "nobody" })).toEqual([]);
  });

  it("opens on the viewer's own team, or the first one they can see", () => {
    expect(defaultTeam([singlehanded, ...teams], "child")).toBe("dh");
    expect(defaultTeam([singlehanded, ...teams], "stranger")).toBe("sh");
    expect(defaultTeam([singlehanded, ...teams], null)).toBe("sh");
    expect(defaultTeam([], "child")).toBeUndefined();
  });

  it("changes a filter, leaving out any that's unset or empty", () => {
    expect(withFilters({ team: "dh", q: "kai" }, { team: false, division: "k", q: " " })).toEqual({ division: "k" });
    expect(withFilters({}, { school: 3, q: undefined })).toEqual({});
  });

  it("lists the schools on the roster, and the divisions a filter picks", () => {
    expect(schoolsOn(entries)).toEqual(["Lakeside"]);
    expect(divisionsIn(teams, {}).map((d) => d.name)).toEqual(["J-Pod", "K-Pod"]);
    expect(divisionsIn(teams, { division: "k-group" }).map((d) => d.name)).toEqual(["K-Pod"]);
    expect(divisionsIn(teams, { team: "other" })).toEqual([]);
  });

  it("links a group's page on Google Groups", () => {
    expect(groupUrl("j-pod@example.org")).toBe("https://groups.google.com/a/example.org/g/j-pod");
  });
});

describe("dates", () => {
  it("goes back a number of months", () => {
    expect(monthsBefore("2026-11-04", 12)).toBe("2025-11-04");
  });

  it("knows today in Seattle, not in UTC", () => {
    expect(seattleToday(new Date("2026-11-05T03:00:00Z"))).toBe("2026-11-04");
  });

  it("writes a span of days as the club would", () => {
    expect(formatDays("2026-09-08", "2026-11-20")).toBe("Sep 8, 2026 to Nov 20, 2026");
    expect(formatDays("2026-09-08", null)).toBe("From Sep 8, 2026");
    expect(formatDays(null, null)).toBe("");
  });
});

describe("readableFields", () => {
  const permissions = {
    people: { read: { access: "partial", fields: ["id", "first_name"] } },
    programs: { read: { access: "full", fields: ["*"] } },
  } as never;

  it("asks only for the fields some rule gives", () => {
    expect(readableFields(permissions, "people", ["id", "first_name", "email"])).toEqual(["id", "first_name"]);
    expect(readableFields(permissions, "programs", ["id", "program_group_id"])).toEqual(["id", "program_group_id"]);
  });
});

vi.stubGlobal("window", { location: { hostname: "example.org" } });
const server = setupServer(...handlers("https://directus.example.org"));
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());

const run = <T>(options: { queryFn?: unknown }) => (options.queryFn as () => Promise<T>)();

describe("reading rosters from Directus", () => {
  it("reads each top-level race team's pods in their current or most recent offering, with schools and Google Groups", async () => {
    const teams = await run<TeamRoster[]>(rosterQuery(teamPermissions));
    expect(teams.map((t) => [t.id, t.name, t.divisions.map((d) => d.name)])).toEqual([
      [rosterIds.doublehanded, "Doublehanded Race Team", ["J-Pod", "K-Pod"]],
      [rosterIds.opti, "Opti Race Team", ["Opti Race Team"]],
    ]);
    expect(teams[0]!.group?.email).toBe("doublehanded@example.org");
    const jPod = teams[0]!.divisions[0]!;
    expect(jPod.group?.email).toBe("j-pod@example.org");
    expect(jPod.sailors.find((s) => s.id === rosterIds.child)?.school).toBe("Lakeside Middle School");
    expect(jPod.sailors.find((s) => s.id === rosterIds.teammate)?.guardians.map((p) => p.name)).toEqual([
      "Lee Halyard",
    ]);
  });

  it("reads nothing for a household on no team", async () => {
    expect(await run(rosterQuery(parentPermissions))).toEqual([]);
  });

  it("finds the signed-in person's own record by their login, so the roster opens on their team", async () => {
    expect(await run(myIdQuery)).toBe(rosterIds.me);
  });
});
