import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { NoAccess } from "@/components/shell/no-access";
import { NoticePage } from "@/components/shell/notice-page";
import { TeamOverview } from "@/components/teams/team-overview";
import { TeamPage } from "@/components/teams/team-page";
import type { Permissions } from "@/directus/access";
import { raceTeamsQuery, teamDetailsQuery } from "@/directus/teams";
import { seattleToday } from "@/model/roster";
import { findTeam, teamCrew, teamOfferings } from "@/model/teams";
import { useTeamsAccess } from "../-teams";

export const Route = createFileRoute("/teams/$teamId/")({
  component: Team,
});

function Team() {
  const { permissions, allowed } = useTeamsAccess();
  return allowed ? <Overview permissions={permissions} /> : <NoAccess what="teams" />;
}

function Overview({ permissions }: { permissions: Permissions | undefined }) {
  const { teamId } = Route.useParams();
  const { data: teams } = useSuspenseQuery(raceTeamsQuery(permissions));
  const { data: details } = useSuspenseQuery(teamDetailsQuery(permissions));
  const found = findTeam(teams, teamId);
  if (!found) {
    return <NoticePage title="There's no team here" />;
  }
  const today = seattleToday();
  return (
    <TeamPage team={found.team} parent={found.parent} current="overview">
      <TeamOverview
        team={found.team}
        crew={teamCrew(found.team, details.terms, today)}
        offerings={teamOfferings(found.team, details.programs, details.offerings, today)}
      />
    </TeamPage>
  );
}
