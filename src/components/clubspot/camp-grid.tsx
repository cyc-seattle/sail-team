import { PageHeader } from "@/components/plans/page-header";
import { RegistrationCount } from "@/components/registration-count";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cellKey, type ClubspotData } from "@/directus/sessions";
import { cn } from "@/lib/utils";
import { formatDays } from "@/model/dates";
import { noRegistrations, type ClubspotCamp } from "@/model/sessions";

const pinned = "sticky left-0 z-10 bg-background";

/**
 * One Clubspot camp as Clubspot lays it out: a row for each class, a column for each session, and in each cell how
 * many have signed up of the class's cap in that session. A cell is blank where the session doesn't offer the class.
 */
export function CampGrid({ camp, data }: { camp: ClubspotCamp; data: ClubspotData }) {
  const sessions = data.clubspotSessions
    .filter((s) => s.camp_id === camp.id)
    .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? ""));
  const classes = data.classes.filter((c) => c.camp_id === camp.id).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <main className="mx-auto grid max-w-screen-2xl gap-6 p-card">
      <PageHeader
        title={camp.name}
        back={{ to: "/clubspot", label: "Camps" }}
        badge={
          <span className="flex gap-2">
            {camp.archived && <Badge variant="secondary">Archived</Badge>}
            {camp.registration_closed && <Badge variant="outline">Registration closed</Badge>}
          </span>
        }
      />
      {sessions.length === 0 || classes.length === 0 ? (
        <p className="text-sm text-muted-foreground">No sessions or classes in Clubspot yet.</p>
      ) : (
        <Table aria-label={`${camp.name} classes`}>
          <TableHeader>
            <TableRow>
              <TableHead className={cn(pinned, "align-bottom")}>Class</TableHead>
              {sessions.map((s) => (
                <TableHead key={s.id} scope="col" className="min-w-32 py-2 align-bottom">
                  <div className="grid gap-0.5">
                    <span>{s.name ?? "Unnamed session"}</span>
                    <span className="text-xs font-normal whitespace-normal text-muted-foreground">
                      {formatDays(s.start_date, s.end_date)}
                    </span>
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {classes.map((c) => (
              <TableRow key={c.id} highlight={false}>
                <TableHead scope="row" className={cn(pinned, "py-2")}>
                  {c.name}
                </TableHead>
                {sessions.map((s) => {
                  const key = cellKey(s.id, c.id);
                  return (
                    <TableCell key={s.id} className="py-2 align-top">
                      {data.offered.has(key) && (
                        <RegistrationCount
                          registrations={data.registrations.get(key) ?? noRegistrations}
                          capacity={data.caps.get(key) ?? null}
                        />
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </main>
  );
}
