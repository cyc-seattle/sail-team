import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/plans/page-header";
import { NoAccess } from "@/components/shell/no-access";
import { TeamsList } from "@/components/teams/teams-list";
import type { Permissions } from "@/directus/access";
import { raceTeamsQuery } from "@/directus/teams";
import { useTeamsAccess } from "./-teams";

export const Route = createFileRoute("/teams/")({
  component: Teams,
});

function Teams() {
  const { permissions, allowed } = useTeamsAccess();
  if (!allowed) {
    return <NoAccess what="teams" />;
  }
  return (
    <main className="mx-auto grid max-w-6xl gap-card p-card">
      <PageHeader title="Teams" />
      <AllTeams permissions={permissions} />
    </main>
  );
}

function AllTeams({ permissions }: { permissions: Permissions | undefined }) {
  const { data: teams } = useSuspenseQuery(raceTeamsQuery(permissions));
  return <TeamsList teams={teams} />;
}
