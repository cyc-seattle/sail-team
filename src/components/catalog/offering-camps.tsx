import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { LabeledSwitch } from "@/components/labeled-switch";
import { ReportSection } from "@/components/plans/reports/report-page";
import { RegistrationCount } from "@/components/registration-count";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { CatalogOffering } from "@/model/catalog";
import { formatDays } from "@/model/dates";
import {
  addRegistrations,
  noRegistrations,
  sessionsIn,
  sortCamps,
  spanOf,
  type ClubspotCamp,
  type Registrations,
  type SessionsData,
} from "@/model/sessions";

/** The key a camp's grid takes in its address; `none` for the sessions in no camp yet. */
export const NO_CAMP = "none";

interface CampRow {
  camp: ClubspotCamp | null;
  from: string | null;
  to: string | null;
  sessions: number;
  programs: number;
  registrations: Registrations;
  /** Every offering's places together, or none when one doesn't say. */
  capacity: number | null;
}

/**
 * Each camp CSC sells on, newest first, with the sessions planned before their camp is made in Clubspot at the top:
 * its dates, how many sessions and programs it has, and how full its offerings are. Each opens the camp's grid of
 * offerings. Camps that have ended show only when turned on.
 */
export function OfferingCamps({
  data,
  offerings,
  registrations,
  today,
  actions,
}: {
  data: SessionsData;
  offerings: CatalogOffering[];
  /** Each offering's registrations, by its id, or none for someone who can't read them. */
  registrations: Map<string, Registrations> | null;
  /** Today, `YYYY-MM-DD`. */
  today: string;
  /** Its buttons, such as Sync from plan for a Catalog Writer. */
  actions?: ReactNode;
}) {
  const [showPast, setShowPast] = useState(false);
  const row = (camp: ClubspotCamp | null): CampRow => {
    const sessions = sessionsIn(data, camp?.id ?? null, false);
    const own = offerings.filter((o) => o.archived_at === null && sessions.some((s) => s.id === o.session_id));
    const span = spanOf(sessions);
    return {
      camp,
      from: span.from ?? camp?.start_date ?? null,
      to: span.to ?? camp?.end_date ?? null,
      sessions: sessions.length,
      programs: new Set(own.map((o) => o.product_id)).size,
      registrations: own
        .map((o) => registrations?.get(o.id) ?? noRegistrations)
        .reduce(addRegistrations, noRegistrations),
      capacity: own.some((o) => o.capacity === null) ? null : own.reduce((sum, o) => sum + (o.capacity ?? 0), 0),
    };
  };
  const unplaced = row(null);
  const rows = [
    ...(unplaced.sessions > 0 ? [unplaced] : []),
    ...sortCamps(data.camps.filter((c) => !c.archived)).map(row),
  ].filter((r) => showPast || r.to === null || r.to >= today);

  return (
    <ReportSection id="offerings" title="Offerings" actions={actions}>
      <div>
        <LabeledSwitch label="Show past" checked={showPast} onChange={setShowPast} />
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No camps coming up.</p>
      ) : (
        <Table aria-label="Camps">
          <TableHeader>
            <TableRow>
              <TableHead>Camp</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead className="text-right">Sessions</TableHead>
              <TableHead className="text-right">Programs</TableHead>
              {registrations && <TableHead>Registrations</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow
                key={r.camp?.id ?? NO_CAMP}
                className={cn(r.to !== null && r.to < today && "text-muted-foreground")}
              >
                <TableCell className="font-medium">
                  <Link
                    to="/catalog/offerings/$campId"
                    params={{ campId: r.camp?.id ?? NO_CAMP }}
                    className="text-link hover:underline"
                  >
                    {r.camp?.name ?? "No camp yet"}
                  </Link>
                </TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">{formatDays(r.from, r.to)}</TableCell>
                <TableCell className="text-right tabular-nums">{r.sessions}</TableCell>
                <TableCell className="text-right tabular-nums">{r.programs}</TableCell>
                {registrations && (
                  <TableCell>
                    {r.programs > 0 && <RegistrationCount registrations={r.registrations} capacity={r.capacity} />}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </ReportSection>
  );
}
