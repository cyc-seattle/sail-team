import { Link } from "@tanstack/react-router";
import type { RaceTeam } from "@/model/teams";

const link = "inline-flex min-h-tap items-center text-link hover:underline md:min-h-0";

/** Every top-level race team someone can see, in the teams' order, each with its pods under it. */
export function TeamsList({ teams }: { teams: RaceTeam[] }) {
  if (teams.length === 0) {
    return <p className="text-sm text-muted-foreground">No teams yet.</p>;
  }
  return (
    <ul aria-label="Teams" className="grid gap-2 md:grid-cols-2">
      {teams.map((team) => (
        <li key={team.id} className="grid content-start gap-1 rounded-lg bg-card p-card text-sm ring-1 ring-border">
          <Link to="/teams/$teamId" params={{ teamId: team.id }} className={`${link} text-base font-medium`}>
            {team.name}
          </Link>
          {team.pods.length > 0 && (
            <ul aria-label={`${team.name} pods`} className="grid gap-1 pl-4">
              {team.pods.map((pod) => (
                <li key={pod.id}>
                  <Link to="/teams/$teamId" params={{ teamId: pod.id }} className={link}>
                    {pod.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
