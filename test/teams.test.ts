import { setupServer } from "msw/node";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { raceTeamsQuery, teamDetailsQuery, type TeamDetails } from "../src/directus/teams.ts";
import { parentPermissions, teamPermissions } from "../src/mocks/fixtures.ts";
import { handlers } from "../src/mocks/handlers.ts";
import { rosterIds } from "../src/mocks/roster.ts";
import { seattleToday } from "../src/model/roster.ts";
import {
  buildRaceTeams,
  findTeam,
  teamCrew,
  teamOfferings,
  withPods,
  type RaceTeam,
  type TeamTermRow,
} from "../src/model/teams.ts";

// Junior Race Teams isn't a race team. Doublehanded Race Team is in it, with J-Pod and K-Pod, and Laser is archived.
const groups = [
  { id: "juniors", name: "Junior Race Teams", parent_id: null },
  { id: "dh", name: "Doublehanded Race Team", parent_id: "juniors", sort: 1 },
  { id: "k", name: "K-Pod", parent_id: "dh", sort: 2 },
  { id: "j", name: "J-Pod", parent_id: "dh", sort: 1 },
  { id: "opti", name: "Opti Race Team", parent_id: "juniors", sort: 2 },
  { id: "laser", name: "Laser Race Team", parent_id: null, archived_at: "2025-12-01T00:00:00Z" },
];
const raceTeams = [
  { id: "rt-opti", program_group_id: "opti" },
  { id: "rt-dh", program_group_id: "dh", google_group: { email: "dh@example.org", name: "Doublehanded" } },
  { id: "rt-j", program_group_id: "j" },
  { id: "rt-k", program_group_id: "k" },
  { id: "rt-laser", program_group_id: "laser" },
];
const teams = buildRaceTeams(groups, raceTeams);
const tree = (t: RaceTeam): unknown => (t.pods.length ? [t.name, t.pods.map(tree)] : t.name);

describe("buildRaceTeams", () => {
  it("makes a tree of race teams in the groups' order, top-level where the parent isn't a race team", () => {
    expect(teams.map(tree)).toEqual([["Doublehanded Race Team", ["J-Pod", "K-Pod"]], "Opti Race Team"]);
    expect(teams[0]).toMatchObject({ raceTeamId: "rt-dh", group: { email: "dh@example.org" }, parentId: null });
  });

  it("makes a pod top-level when its parent can't be read", () => {
    const pods = buildRaceTeams(
      groups.filter((g) => g.id !== "dh"),
      raceTeams,
    );
    expect(pods.map(tree)).toEqual(["J-Pod", "K-Pod", "Opti Race Team"]);
  });

  it("finds a team at any depth, with its parent and its top-level team", () => {
    const found = findTeam(teams, "k");
    expect([found?.team.name, found?.parent?.name, found?.top.name]).toEqual([
      "K-Pod",
      "Doublehanded Race Team",
      "Doublehanded Race Team",
    ]);
    expect(findTeam(teams, "laser")).toBeUndefined();
    expect(withPods(teams[0]!).map((t) => t.id)).toEqual(["dh", "j", "k"]);
  });
});

describe("teamOfferings", () => {
  const programs = [
    { id: "jp", name: "J-Pod", productId: "jp", groupId: "j" },
    { id: "op", name: "Opti", productId: "op", groupId: "opti" },
  ];
  const offerings = [
    { id: "spring", product_id: "jp", name: "Spring", starts_on: "2027-03-01", ends_on: "2027-05-30" },
    { id: "fall", product_id: "jp", name: null, starts_on: "2026-09-08", ends_on: "2026-12-10" },
    { id: "summer", product_id: "jp", name: "Summer", starts_on: "2026-06-01", ends_on: "2026-08-20" },
    { id: "opti", product_id: "op", name: "Fall", starts_on: "2026-09-08", ends_on: "2026-12-10" },
  ];

  it("lists a parent team's pods' offerings that haven't ended, by program then start", () => {
    const named = (team: RaceTeam) =>
      teamOfferings(team, programs, offerings, "2026-11-28").map((o) => [o.program, o.name]);
    expect(named(teams[0]!)).toEqual([
      ["J-Pod", null],
      ["J-Pod", "Spring"],
    ]);
    expect(named(teams[1]!)).toEqual([["Opti", "Fall"]]);
  });
});

describe("teamCrew", () => {
  const term = (id: string, race_team_id: string, rest: Partial<TeamTermRow> = {}): TeamTermRow => ({
    id,
    race_team_id,
    position: "Parent Coordinator",
    first_name: "Casey",
    last_name: "Nguyen",
    starts_on: null,
    ends_on: null,
    ...rest,
  });

  it("lists who holds a position on the team itself today, by position then name", () => {
    const crew = teamCrew(
      teams[0]!,
      [
        term("pc", "rt-dh"),
        term("coach", "rt-dh", { position: "Head Coach", first_name: "Riley", last_name: "Kim" }),
        term("ended", "rt-dh", { ends_on: "2026-06-30" }),
        term("later", "rt-dh", { starts_on: "2027-01-01" }),
        term("pod", "rt-j"),
        term("last-day", "rt-dh", { first_name: "Pat", last_name: "Doe", ends_on: "2026-11-28" }),
      ],
      "2026-11-28",
    );
    expect(crew.map((c) => `${c.position}: ${c.name}`)).toEqual([
      "Head Coach: Riley Kim",
      "Parent Coordinator: Casey Nguyen",
      "Parent Coordinator: Pat Doe",
    ]);
  });
});

vi.stubGlobal("window", { location: { hostname: "example.org" } });
const server = setupServer(...handlers("https://directus.example.org"));
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());

const run = <T>(options: { queryFn?: unknown }) => (options.queryFn as () => Promise<T>)();

describe("reading race teams from Directus", () => {
  it("reads the race teams as a tree, leaving out an archived one", async () => {
    const read = await run<RaceTeam[]>(raceTeamsQuery(teamPermissions));
    expect(read.map(tree)).toEqual([["Doublehanded Race Team", ["J-Pod", "K-Pod"]], "Opti Race Team"]);
    expect(read[0]).toMatchObject({ id: rosterIds.doublehanded, group: { email: "doublehanded@example.org" } });
  });

  it("reads each team's offerings and who holds a position on it, by name", async () => {
    const read = await run<RaceTeam[]>(raceTeamsQuery(teamPermissions));
    const details = await run<TeamDetails>(teamDetailsQuery(teamPermissions));
    const today = seattleToday();
    expect(teamCrew(read[0]!, details.terms, today).map((c) => `${c.position}: ${c.name}`)).toEqual([
      "Head Coach: Riley Kim",
      "Parent Coordinator: Casey Nguyen",
    ]);
    expect(teamOfferings(read[0]!, details.programs, details.offerings, today).map((o) => o.program)).toEqual([
      "J-Pod",
      "J-Pod",
      "K-Pod",
    ]);
  });

  it("reads nothing for a household on no team", async () => {
    expect(await run(raceTeamsQuery(parentPermissions))).toEqual([]);
  });
});
