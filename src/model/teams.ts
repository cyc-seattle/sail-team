// The race teams, worked out from the program groups and race teams Directus lets the signed-in person read. A race
// team is a program group with a race_teams row, and its groups form a tree, such as Doublehanded Race Team > J-Pod.

export interface GoogleGroup {
  email: string;
  name: string | null;
}

/** A program group as the app reads it. */
export interface GroupRow {
  id: string;
  name: string;
  parent_id: string | null;
  sort?: number | null;
  archived_at?: string | null;
}

/** A race team as the app reads it: its group's id, and its Google Group when the person can read it. */
export interface RaceTeamRow {
  id: string;
  program_group_id: string;
  google_group?: GoogleGroup | null;
}

/** A race team, named by its program group, with its pods: the race teams inside it. */
export interface RaceTeam {
  /** Its program group's id, which its page is at. */
  id: string;
  /** Its race_teams row's id, which a crew member's position names. */
  raceTeamId: string;
  name: string;
  group: GoogleGroup | null;
  /** The race team it's a pod of, by group id. Null for a top-level team. */
  parentId: string | null;
  pods: RaceTeam[];
}

const bySort = (groups: Map<string, GroupRow>) => (a: RaceTeam, b: RaceTeam) =>
  (groups.get(a.id)?.sort ?? Number.POSITIVE_INFINITY) - (groups.get(b.id)?.sort ?? Number.POSITIVE_INFINITY) ||
  a.name.localeCompare(b.name);

/**
 * The top-level race teams, each with its pods, in the groups' order. A race team whose parent group the person can't
 * read, or whose parent isn't a race team, such as Junior Race Teams, is top-level. An archived group is left out.
 */
export function buildRaceTeams(groups: GroupRow[], raceTeams: RaceTeamRow[]): RaceTeam[] {
  const groupOf = new Map(groups.filter((g) => !g.archived_at).map((g) => [g.id, g]));
  const teams = new Map<string, RaceTeam>();
  for (const row of raceTeams) {
    const group = groupOf.get(row.program_group_id);
    if (group) {
      teams.set(group.id, {
        id: group.id,
        raceTeamId: row.id,
        name: group.name,
        group: row.google_group?.email ? row.google_group : null,
        parentId: null,
        pods: [],
      });
    }
  }
  for (const team of teams.values()) {
    const parent = teams.get(groupOf.get(team.id)?.parent_id ?? "");
    if (parent) {
      team.parentId = parent.id;
      parent.pods.push(team);
    }
  }
  const order = bySort(groupOf);
  for (const team of teams.values()) {
    team.pods.sort(order);
  }
  return [...teams.values()].filter((t) => t.parentId === null).sort(order);
}

/** A race team and every pod inside it, at any depth. */
export function withPods(team: RaceTeam): RaceTeam[] {
  return [team, ...team.pods.flatMap(withPods)];
}

/** The race team with this group id, at any depth, with its parent and its top-level team. */
export function findTeam(
  teams: RaceTeam[],
  id: string,
): { team: RaceTeam; parent: RaceTeam | null; top: RaceTeam } | undefined {
  for (const top of teams) {
    const all = withPods(top);
    const team = all.find((t) => t.id === id);
    if (team) {
      return { team, parent: all.find((t) => t.id === team.parentId) ?? null, top };
    }
  }
  return undefined;
}

/** A program as the team pages read it. */
export interface TeamProgramRow {
  id: string;
  name: string;
  productId: string;
  /** Its program group, by id. */
  groupId: string | null;
}

/** An offering as the team pages read it. Its own name, such as Fall, is null when the person can't read it. */
export interface TeamOfferingRow {
  id: string;
  product_id: string;
  name?: string | null;
  starts_on: string | null;
  ends_on: string | null;
}

export interface TeamOffering {
  id: string;
  program: string;
  /** Its own name, such as Fall. Null when the person can't read it. */
  name: string | null;
  startsOn: string | null;
  endsOn: string | null;
}

/**
 * The offerings of a team's programs, its pods' included, that haven't ended by `today`, by program, then the day
 * they start. A pod's programs are in the pod's group, not its parent's.
 */
export function teamOfferings(
  team: RaceTeam,
  programs: TeamProgramRow[],
  offerings: TeamOfferingRow[],
  today: string,
): TeamOffering[] {
  const groups = new Set(withPods(team).map((t) => t.id));
  const programOf = new Map(programs.filter((p) => groups.has(p.groupId ?? "")).map((p) => [p.productId, p]));
  return offerings
    .filter((o) => programOf.has(o.product_id) && (o.ends_on === null || o.ends_on >= today))
    .map((o) => ({
      id: o.id,
      program: programOf.get(o.product_id)!.name,
      name: o.name ?? null,
      startsOn: o.starts_on,
      endsOn: o.ends_on,
    }))
    .sort(
      (a, b) =>
        a.program.localeCompare(b.program) ||
        (a.startsOn ?? "").localeCompare(b.startsOn ?? "") ||
        (a.name ?? "").localeCompare(b.name ?? ""),
    );
}

/** A Crew term on a race team, with its position's and person's names joined in. */
export interface TeamTermRow {
  id: string;
  /** The race_teams row, by id. */
  race_team_id: string | null;
  position: string | null;
  first_name: string | null;
  last_name: string | null;
  starts_on: string | null;
  ends_on: string | null;
}

/** Someone who holds a position on a team today, such as its Head Coach or a Parent Coordinator. */
export interface TeamCrew {
  id: string;
  position: string;
  name: string;
}

/**
 * Who holds a position on the team itself today, by position, then name. A pod's coaches are on the pod's page. A term
 * is current all of its first and last days.
 */
export function teamCrew(team: RaceTeam, terms: TeamTermRow[], today: string): TeamCrew[] {
  return terms
    .filter(
      (t) =>
        t.race_team_id === team.raceTeamId &&
        (t.starts_on === null || t.starts_on <= today) &&
        (t.ends_on === null || t.ends_on >= today),
    )
    .map((t) => ({
      id: t.id,
      position: t.position ?? "Position not on file",
      name: [t.first_name, t.last_name].filter(Boolean).join(" ") || "Name not on file",
    }))
    .sort((a, b) => a.position.localeCompare(b.position) || a.name.localeCompare(b.name));
}
