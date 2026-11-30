import { cellKey, type ClubspotData } from "@/directus/sessions";
import { addRegistrations, noRegistrations, type Registrations } from "@/model/sessions";

/** A camp's sign-ups across its classes and sessions, and its places: the caps of what its sessions offer. */
export function campTotals(data: ClubspotData, campId: string): { registrations: Registrations; capacity: number } {
  const sessions = data.clubspotSessions.filter((s) => s.camp_id === campId);
  const classes = data.classes.filter((c) => c.camp_id === campId);
  const cells = sessions.flatMap((s) => classes.map((c) => cellKey(s.id, c.id)));
  return {
    registrations: cells
      .map((k) => data.registrations.get(k) ?? noRegistrations)
      .reduce(addRegistrations, noRegistrations),
    capacity: cells.filter((k) => data.offered.has(k)).reduce((sum, k) => sum + (data.caps.get(k) ?? 0), 0),
  };
}
