import type { ReactNode } from "react";
import { SectionPage } from "@/components/section-page";
import type { RaceTeam } from "@/model/teams";

export type TeamPageKey = "overview" | "roster";

/**
 * One page of a race team: its Overview or its Roster, under the team's name, with a link back to the team it's a pod
 * of, or to Teams.
 */
export function TeamPage({
  team,
  parent,
  current,
  children,
}: {
  team: RaceTeam;
  /** The team it's a pod of, if any. */
  parent: RaceTeam | null;
  current: TeamPageKey;
  children: ReactNode;
}) {
  const params = { teamId: team.id };
  return (
    <SectionPage
      title={team.name}
      within={parent ? ["Teams", parent.name] : ["Teams"]}
      back={parent ? { to: `/teams/${parent.id}`, label: parent.name } : { to: "/teams", label: "Teams" }}
      pages={[
        { key: "overview", name: "Overview", to: "/teams/$teamId", params },
        { key: "roster", name: "Roster", to: "/teams/$teamId/roster", params },
      ]}
      current={current}
    >
      {children}
    </SectionPage>
  );
}
