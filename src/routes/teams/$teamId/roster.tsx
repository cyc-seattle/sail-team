import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { Roster } from "@/components/roster/roster";
import { NoAccess } from "@/components/shell/no-access";
import { NoticePage } from "@/components/shell/notice-page";
import { TeamPage } from "@/components/teams/team-page";
import type { Permissions } from "@/directus/access";
import { rosterQuery } from "@/directus/roster";
import { raceTeamsQuery } from "@/directus/teams";
import { withFilters } from "@/model/roster";
import { findTeam } from "@/model/teams";
import { rosterSearch, useTeamsAccess } from "../-teams";

export const Route = createFileRoute("/teams/$teamId/roster")({
  validateSearch: rosterSearch,
  component: TeamRosterPage,
});

function TeamRosterPage() {
  const { permissions, allowed } = useTeamsAccess();
  return allowed && permissions ? <TeamRoster permissions={permissions} /> : <NoAccess what="teams" />;
}

function TeamRoster({ permissions }: { permissions: Permissions }) {
  const { teamId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: teams } = useSuspenseQuery(raceTeamsQuery(permissions));
  const { data: rosters } = useSuspenseQuery(rosterQuery(permissions));
  const found = findTeam(teams, teamId);
  if (!found) {
    return <NoticePage title="There's no team here" />;
  }
  // A roster is a top-level team's, so a pod's is its team's, narrowed to the pod.
  if (found.top.id !== teamId) {
    return (
      <Navigate
        to="/teams/$teamId/roster"
        params={{ teamId: found.top.id }}
        search={withFilters(search, { division: teamId })}
        replace
      />
    );
  }
  const roster = rosters.find((t) => t.id === teamId);
  // A division from an old link that isn't the team's is left out.
  const division = roster?.divisions.some((d) => d.id === search.division) ? search.division : undefined;
  return (
    <TeamPage team={found.team} parent={null} current="roster">
      <Roster
        teams={rosters}
        filters={withFilters(search, { team: teamId, division })}
        onFiltersChange={(next) => navigate({ search: withFilters(next, { team: undefined }), replace: true })}
      />
    </TeamPage>
  );
}
