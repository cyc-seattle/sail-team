import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { LabeledSwitch } from "@/components/labeled-switch";
import { RegistrationCount } from "@/components/registration-count";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ClubspotData } from "@/directus/sessions";
import { cn } from "@/lib/utils";
import { formatDay } from "@/model/dates";
import { sortCamps } from "@/model/sessions";
import { CampLinksMenu, CampStatusBadge } from "./camp-links";
import { campTotals } from "./camp-totals";

const dash = <span className="text-muted-foreground">–</span>;

/**
 * Every camp in Clubspot, newest first: its dates, how full it is, and whether it's taking registrations, with links to
 * its entries and its registration form in Clubspot. Archived camps show only when turned on. It's synced from
 * Clubspot, so it's changed there, not here.
 */
export function CampsList({ data }: { data: ClubspotData }) {
  const [showArchived, setShowArchived] = useState(false);
  const shown = sortCamps(data.camps).filter((c) => showArchived || !c.archived);
  return (
    <section aria-label="Camps" className="grid gap-4">
      <div>
        <LabeledSwitch label="Show archived" checked={showArchived} onChange={setShowArchived} />
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">No camps yet.</p>
      ) : (
        <Table aria-label="Camps">
          <TableHeader>
            <TableRow>
              <TableHead>Camp</TableHead>
              <TableHead>Start</TableHead>
              <TableHead>End</TableHead>
              <TableHead>Registrations</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((c) => {
              const totals = campTotals(data, c.id);
              return (
                <TableRow key={c.id} className={cn(c.archived && "text-muted-foreground")}>
                  <TableCell className="font-medium">
                    <Link to="/clubspot/camps/$campId" params={{ campId: c.id }} className="text-link hover:underline">
                      {c.name}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {c.start_date ? formatDay(c.start_date) : dash}
                  </TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {c.end_date ? formatDay(c.end_date) : dash}
                  </TableCell>
                  <TableCell>
                    <RegistrationCount registrations={totals.registrations} capacity={totals.capacity || null} />
                  </TableCell>
                  <TableCell>
                    <CampStatusBadge camp={c} />
                  </TableCell>
                  <TableCell className="text-right">
                    <CampLinksMenu camp={c} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
