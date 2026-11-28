import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { NoAccess } from "@/components/shell/no-access";
import type { Permissions } from "@/directus/access";
import { myIdQuery, rosterQuery } from "@/directus/roster";
import { defaultTeam } from "@/model/roster";
import { rosterSearch, useTeamsAccess } from "../teams/-teams";

// Where the roster was before each race team had its own. Old links land on the person's own team's roster.
export const Route = createFileRoute("/roster/")({
  validateSearch: rosterSearch,
  component: OwnRoster,
});

function OwnRoster() {
  const { permissions, allowed } = useTeamsAccess();
  return allowed && permissions ? <ToOwnTeam permissions={permissions} /> : <NoAccess what="teams" />;
}

function ToOwnTeam({ permissions }: { permissions: Permissions }) {
  const { data: rosters } = useSuspenseQuery(rosterQuery(permissions));
  const { data: myId } = useSuspenseQuery(myIdQuery);
  const search = Route.useSearch();
  const team = defaultTeam(rosters, myId);
  return team ? (
    <Navigate to="/teams/$teamId/roster" params={{ teamId: team }} search={search} replace />
  ) : (
    <Navigate to="/teams" replace />
  );
}
