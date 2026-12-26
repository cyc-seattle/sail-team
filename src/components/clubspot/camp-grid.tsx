import { Money } from "@/components/plans/money";
import { PageHeader } from "@/components/plans/page-header";
import { RegistrationCount } from "@/components/registration-count";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cellKey, type ClubspotData } from "@/directus/sessions";
import { cn } from "@/lib/utils";
import { noRegistrations, type ClubspotCamp } from "@/model/sessions";
import { CampLinks, CampStatusBadge } from "./camp-links";

const pinned = "sticky left-0 z-10 bg-background";

/**
 * One Clubspot camp as Clubspot lays it out: a row for each class, a column for each session, and in each cell the
 * class's fee in that session and how many have signed up of its cap in that session. A cell is blank where the session doesn't offer the class.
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
        path={["Clubspot", "Camps", camp.name]}
        back={{ to: "/clubspot", label: "Camps" }}
        badge={<CampStatusBadge camp={camp} />}
        actions={<CampLinks camp={camp} />}
      />
      {sessions.length === 0 || classes.length === 0 ? (
        <p className="text-sm text-muted-foreground">No sessions or classes in Clubspot yet.</p>
      ) : (
        <Table aria-label={`${camp.name} classes`}>
          <TableHeader>
            <TableRow>
              <TableHead className={pinned}>Class</TableHead>
              {sessions.map((s) => (
                <TableHead key={s.id} scope="col" className="min-w-24">
                  {s.name ?? "Unnamed session"}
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
                  const fee = data.fees.get(key) ?? null;
                  return (
                    <TableCell key={s.id} className="py-2 align-top">
                      {data.offered.has(key) && (
                        <span className="grid gap-1">
                          <span className="text-sm font-medium tabular-nums">
                            {fee === null ? (
                              <span className="text-muted-foreground">–</span>
                            ) : (
                              <Money cents={fee} whole={fee % 100 === 0} />
                            )}
                          </span>
                          <RegistrationCount
                            registrations={data.registrations.get(key) ?? noRegistrations}
                            capacity={data.caps.get(key) ?? null}
                          />
                        </span>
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
