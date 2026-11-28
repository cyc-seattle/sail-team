import { Link } from "@tanstack/react-router";
import { MailIcon } from "lucide-react";
import { ReportSection } from "@/components/plans/reports/report-page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDays } from "@/model/dates";
import type { RaceTeam, TeamCrew, TeamOffering } from "@/model/teams";

export interface TeamOverviewProps {
  team: RaceTeam;
  /** Who holds a position on the team today. */
  crew: TeamCrew[];
  /** The offerings of its programs, its pods' included, that haven't ended. */
  offerings: TeamOffering[];
}

/**
 * A race team's Overview: its Google Group, its pods, its coaches and Parent Coordinators, and its offerings under
 * their programs, as the Catalog shows them.
 */
export function TeamOverview({ team, crew, offerings }: TeamOverviewProps) {
  // A household on a team can't read an offering's own name, such as Fall, so it sees each program's by their dates.
  const named = offerings.some((o) => o.name);
  return (
    <>
      {team.group && (
        <ReportSection id="google-group" title="Google Group">
          <a
            href={`mailto:${team.group.email}`}
            className="inline-flex min-h-tap items-center gap-1 justify-self-start text-sm break-all text-link hover:underline md:min-h-0"
          >
            <MailIcon className="size-4 shrink-0" aria-hidden />
            {team.group.email}
          </a>
        </ReportSection>
      )}
      {team.pods.length > 0 && (
        <ReportSection id="pods" title="Pods">
          <ul className="grid gap-1 text-sm">
            {team.pods.map((pod) => (
              <li key={pod.id}>
                <Link
                  to="/teams/$teamId"
                  params={{ teamId: pod.id }}
                  className="inline-flex min-h-tap items-center text-link hover:underline md:min-h-0"
                >
                  {pod.name}
                </Link>
              </li>
            ))}
          </ul>
        </ReportSection>
      )}
      <ReportSection id="crew" title="Crew">
        {crew.length === 0 ? (
          <p className="text-sm text-muted-foreground">No crew members yet.</p>
        ) : (
          <Table aria-label="Crew">
            <TableHeader>
              <TableRow>
                <TableHead>Position</TableHead>
                <TableHead>Name</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {crew.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>{c.position}</TableCell>
                  <TableCell>{c.name}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </ReportSection>
      <ReportSection id="offerings" title="Offerings">
        {offerings.length === 0 ? (
          <p className="text-sm text-muted-foreground">No offerings coming up.</p>
        ) : (
          <Table aria-label="Offerings">
            <TableHeader>
              <TableRow>
                {named && <TableHead>Offering</TableHead>}
                <TableHead>Dates</TableHead>
              </TableRow>
            </TableHeader>
            {[...new Set(offerings.map((o) => o.program))].map((program) => (
              <TableBody key={program}>
                <TableRow highlight={false} className="bg-muted/50">
                  <TableHead scope="rowgroup" colSpan={named ? 2 : 1}>
                    {program}
                  </TableHead>
                </TableRow>
                {offerings
                  .filter((o) => o.program === program)
                  .map((o) => (
                    <TableRow key={o.id}>
                      {named && <TableCell>{o.name}</TableCell>}
                      <TableCell className="tabular-nums">{formatDays(o.startsOn, o.endsOn)}</TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            ))}
          </Table>
        )}
      </ReportSection>
    </>
  );
}
