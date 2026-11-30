import { customEndpoint } from "@directus/sdk";
import { queryOptions } from "@tanstack/react-query";
import {
  buildRaceTeams,
  withPods,
  type GoogleGroup,
  type GroupRow,
  type RaceTeam,
  type TeamOfferingRow,
  type TeamProgramRow,
  type TeamTermRow,
} from "@/model/teams";
import { canRead, canSeeTeams, readableFields, type Permissions } from "./access.ts";
import { appDirectus } from "./app.ts";
import { SESSION_FIELDS, throughSession, type WithSession } from "./offering-session.ts";

const client = () => appDirectus().client;

// Everyone stays on a team for 12 months after its last offering ends (platform's TEAM_MONTHS).
export const RECENT_MONTHS = 12;
// Keeps a list of ids in the query string well under what a proxy accepts.
const CHUNK = 80;

/**
 * Every row of `table` that matches `filter`. The query guard refuses a filter on a field the person can't read on
 * every row, so the pages filter only on ids, statuses, and dates, and join the rest in the browser.
 */
export function readAll<T>(table: string, fields: string[], filter?: object): Promise<T[]> {
  return client().request(
    customEndpoint<T[]>({
      path: `/items/${table}`,
      method: "GET",
      params: { limit: -1, fields, ...(filter && { filter }) },
    }),
  );
}

/** Every row of `table` whose `field` is one of `ids`, and matches `filter`. */
export async function readByIds<T>(table: string, field: string, ids: string[], fields: string[], filter = {}) {
  const rows: T[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) {
    rows.push(...(await readAll<T>(table, fields, { _and: [{ [field]: { _in: ids.slice(i, i + CHUNK) } }, filter] })));
  }
  return rows;
}

interface RaceTeamRead {
  id: string;
  program_group_id: string;
  google_group_id?: string | GoogleGroup | null;
}

/** Every race team the person can read, as a tree of top-level teams and their pods. */
export async function readRaceTeams(permissions: Permissions | undefined): Promise<RaceTeam[]> {
  if (!canSeeTeams(permissions)) {
    return [];
  }
  const group =
    readableFields(permissions, "race_teams", ["google_group_id"]).length > 0 &&
    readableFields(permissions, "google_groups", ["email"]).length > 0;
  const raceTeams = await readAll<RaceTeamRead>("race_teams", [
    "id",
    "program_group_id",
    ...(group ? ["google_group_id.email", "google_group_id.name"] : []),
  ]);
  const groups = await readByIds<GroupRow>(
    "program_groups",
    "id",
    raceTeams.map((t) => t.program_group_id),
    readableFields(permissions, "program_groups", ["id", "name", "parent_id", "sort", "archived_at"]),
  );
  return buildRaceTeams(
    groups.map((g) => ({ ...g, parent_id: g.parent_id ?? null })),
    raceTeams.map((t) => ({
      id: t.id,
      program_group_id: t.program_group_id,
      google_group: t.google_group_id && typeof t.google_group_id === "object" ? t.google_group_id : null,
    })),
  );
}

export const raceTeamsQuery = (permissions: Permissions | undefined) =>
  queryOptions({ queryKey: ["teams"], queryFn: () => readRaceTeams(permissions) });

interface ProgramRead {
  id: string;
  name: string;
  product_id: string;
  program_group_id: string | null;
}

/**
 * The programs in any of these race teams' groups. Everyone reads every program's name, but a household on a team
 * reads `program_group_id` only on team programs, so the query guard refuses a filter on it: this reads them all and
 * keeps the teams' here.
 */
export async function readTeamPrograms(teams: RaceTeam[]): Promise<TeamProgramRow[]> {
  const groups = new Set(teams.flatMap(withPods).map((t) => t.id));
  const programs = await readAll<ProgramRead>("programs", ["id", "name", "product_id", "program_group_id"]);
  return programs
    .filter((p) => p.program_group_id != null && groups.has(p.program_group_id))
    .map((p) => ({ id: p.id, name: p.name, productId: p.product_id, groupId: p.program_group_id }));
}

/** Everything a team's page shows beyond the team itself: its programs' offerings, and who holds a position on it. */
export interface TeamDetails {
  programs: TeamProgramRow[];
  offerings: TeamOfferingRow[];
  terms: TeamTermRow[];
}

interface TermRead {
  id: string;
  crew_member_id: string | null;
  position_id: string | null;
  race_team_id: string | null;
  starts_on: string | null;
  ends_on: string | null;
}

/**
 * The Crew terms on these race teams that haven't ended, with each one's position and person by name. Each is read on
 * its own and joined here, since a household on a team reads only those names.
 */
async function readTeamTerms(permissions: Permissions | undefined, teams: RaceTeam[]): Promise<TeamTermRow[]> {
  if (!canRead(permissions, "crew_terms") || readableFields(permissions, "crew_terms", ["race_team_id"]).length === 0) {
    return [];
  }
  const terms = await readByIds<TermRead>(
    "crew_terms",
    "race_team_id",
    teams.flatMap(withPods).map((t) => t.raceTeamId),
    ["id", "crew_member_id", "position_id", "race_team_id", "starts_on", "ends_on"],
  );
  const ids = (field: "crew_member_id" | "position_id") => [
    ...new Set(terms.flatMap((t) => (t[field] ? [t[field]] : []))),
  ];
  const [positions, members] = await Promise.all([
    canRead(permissions, "crew_positions")
      ? readByIds<{ id: string; name: string }>("crew_positions", "id", ids("position_id"), ["id", "name"])
      : [],
    canRead(permissions, "crew_members")
      ? readByIds<{ id: string; person_id: string | null }>("crew_members", "id", ids("crew_member_id"), [
          "id",
          "person_id",
        ])
      : [],
  ]);
  const people = await readByIds<{ id: string; first_name: string | null; last_name: string | null }>(
    "people",
    "id",
    [...new Set(members.flatMap((m) => (m.person_id ? [m.person_id] : [])))],
    ["id", "first_name", "last_name"],
  );
  const personOf = (memberId: string | null) =>
    people.find((p) => p.id === members.find((m) => m.id === memberId)?.person_id);
  return terms.map((t) => ({
    id: t.id,
    race_team_id: t.race_team_id,
    position: positions.find((p) => p.id === t.position_id)?.name ?? null,
    first_name: personOf(t.crew_member_id)?.first_name ?? null,
    last_name: personOf(t.crew_member_id)?.last_name ?? null,
    starts_on: t.starts_on,
    ends_on: t.ends_on,
  }));
}

/** The details of every team the person can see, read once for all of their pages. */
export const teamDetailsQuery = (permissions: Permissions | undefined) =>
  queryOptions({
    queryKey: ["teams", "details"],
    queryFn: async (): Promise<TeamDetails> => {
      const teams = await readRaceTeams(permissions);
      const programs = await readTeamPrograms(teams);
      const [offerings, terms] = await Promise.all([
        readByIds<Omit<TeamOfferingRow, "name" | "starts_on" | "ends_on"> & WithSession>(
          "offerings",
          "product_id",
          [...new Set(programs.map((p) => p.productId))],
          [...readableFields(permissions, "offerings", ["id", "product_id"]), ...SESSION_FIELDS],
        ).then((rows) => rows.map(throughSession)),
        readTeamTerms(permissions, teams),
      ]);
      return { programs, offerings, terms };
    },
  });
