import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { LabeledSwitch } from "@/components/labeled-switch";
import { ReportSection } from "@/components/plans/reports/report-page";
import { RegistrationCount } from "@/components/registration-count";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cellKey, type ClubspotData, type PlannedOffering } from "@/directus/sessions";
import { cn } from "@/lib/utils";
import type { CatalogOffering, CatalogProduct } from "@/model/catalog";
import { formatDay } from "@/model/dates";
import { formatCents } from "@/model/money";
import { differences, type CheckField, type Difference } from "@/model/offering-checks";
import {
  noRegistrations,
  sortCamps,
  type CatalogSession,
  type ClubspotCamp,
  type Registrations,
} from "@/model/sessions";
import { DifferenceMark } from "./difference-mark";

export type GroupBy = "camp" | "program" | "session";

const groupings: { value: GroupBy; label: string }[] = [
  { value: "camp", label: "Camp" },
  { value: "program", label: "Program" },
  { value: "session", label: "Session" },
];

interface OfferingRow {
  offering: CatalogOffering;
  program: string;
  session: CatalogSession | null;
  camp: ClubspotCamp | null;
  differences: Difference[];
}

const byName = new Intl.Collator("en-US", { numeric: true, sensitivity: "base" });

/** The group a row goes under, as a key to gather by and a heading to show, in the order the groups come. */
function groupOf(row: OfferingRow, by: GroupBy, camps: ClubspotCamp[]): { key: string; label: string; order: string } {
  if (by === "program") {
    return { key: row.offering.product_id, label: row.program, order: row.program };
  }
  if (by === "session") {
    const s = row.session;
    const label = [s?.name ?? "No session", row.camp?.name ?? "No camp yet"].join(" · ");
    return { key: s?.id ?? "", label, order: `${s?.starts_on ?? ""}|${label}` };
  }
  const rank = row.camp ? sortCamps(camps).findIndex((c) => c.id === row.camp!.id) : -1;
  return {
    key: row.camp?.id ?? "",
    label: row.camp?.name ?? "No camp yet",
    order: String(rank + 1).padStart(4, "0"),
  };
}

/**
 * Every offering, one to a row, grouped by camp, program or session: its session's dates, its camp, its price and
 * places, and how full it is. A value that differs from the plan in force, or from Clubspot, carries a warning that
 * says what the other side has. Offerings change in the plan, then Sync from plan, so nothing here is edited.
 */
export function OfferingsTable({
  offerings,
  products,
  sessions,
  camps,
  clubspot,
  registrations,
  planned,
  today,
  groupBy,
  onGroupBy,
  actions,
}: {
  offerings: CatalogOffering[];
  products: CatalogProduct[];
  sessions: CatalogSession[];
  camps: ClubspotCamp[];
  /** What Clubspot has, to check against, or none for someone who can't read it. */
  clubspot: ClubspotData | null;
  /** Each offering's registrations, by its id, or none for someone who can't read them. */
  registrations: Map<string, Registrations> | null;
  /** What the plan in force says of each offering it plans, or none for someone who can't read plans. */
  planned: Map<string, PlannedOffering> | null;
  /** Today, `YYYY-MM-DD`. */
  today: string;
  groupBy: GroupBy;
  onGroupBy: (groupBy: GroupBy) => void;
  /** Its buttons, such as Sync from plan for a Catalog Writer. */
  actions?: ReactNode;
}) {
  const [showPast, setShowPast] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const rows: OfferingRow[] = offerings.map((offering) => {
    const product = products.find((p) => p.id === offering.product_id);
    const session = sessions.find((s) => s.id === offering.session_id) ?? null;
    const camp = camps.find((c) => c.id === session?.clubspot_camp_id) ?? null;
    const theirs = clubspot?.clubspotSessions.find((c) => c.id === session?.clubspot_session_id) ?? null;
    const theirClass = clubspot?.classes.find((c) => c.id === offering.clubspot_class_id) ?? null;
    const key = theirs && theirClass ? cellKey(theirs.id, theirClass.id) : "";
    return {
      offering,
      program: product?.programs[0]?.name ?? product?.name ?? "",
      session,
      camp,
      // An archived offering has left the plan, and Clubspot, on purpose.
      differences:
        offering.archived_at !== null
          ? []
          : differences(
              offering,
              session,
              planned === null ? null : planned.get(offering.id),
              clubspot && {
                session: theirs,
                className: theirClass?.name ?? null,
                offered: clubspot.offered.has(key),
                cap: clubspot.caps.get(key) ?? null,
              },
            ),
    };
  });
  const shown = rows
    .filter(
      (r) =>
        (showArchived || r.offering.archived_at === null) &&
        (showPast || !r.session || r.session.ends_on >= today) &&
        (!onlyDifferences || r.differences.length > 0),
    )
    .sort(
      (a, b) =>
        (a.session?.starts_on ?? "").localeCompare(b.session?.starts_on ?? "") || byName.compare(a.program, b.program),
    );
  const groups = new Map<string, { label: string; order: string; rows: OfferingRow[] }>();
  for (const row of shown) {
    const g = groupOf(row, groupBy, camps);
    const group = groups.get(g.key) ?? { label: g.label, order: g.order, rows: [] };
    group.rows.push(row);
    groups.set(g.key, group);
  }
  const ordered = [...groups.entries()].sort(([, a], [, b]) => byName.compare(a.order, b.order));

  return (
    <ReportSection id="offerings" title="Offerings" actions={actions}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-2 text-sm">
          Group by
          <Select items={groupings} value={groupBy} onValueChange={(v) => onGroupBy((v as GroupBy | null) ?? "camp")}>
            <SelectTrigger aria-label="Group by" className="h-8 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {groupings.map((g) => (
                <SelectItem key={g.value} value={g.value}>
                  {g.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <LabeledSwitch label="Show past" checked={showPast} onChange={setShowPast} />
        <LabeledSwitch label="Show archived" checked={showArchived} onChange={setShowArchived} />
        {(planned !== null || clubspot !== null) && (
          <LabeledSwitch label="Show only differences" checked={onlyDifferences} onChange={setOnlyDifferences} />
        )}
      </div>
      {ordered.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {onlyDifferences ? "Every offering matches." : "No offerings coming up."}
        </p>
      ) : (
        <Table aria-label="Offerings">
          <TableHeader>
            <TableRow>
              <TableHead>Program</TableHead>
              <TableHead>Session</TableHead>
              <TableHead>Start</TableHead>
              <TableHead>End</TableHead>
              <TableHead>Camp</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Capacity</TableHead>
              {registrations && <TableHead>Registrations</TableHead>}
              <TableHead>Checks</TableHead>
            </TableRow>
          </TableHeader>
          {ordered.map(([key, g]) => (
            <TableBody key={key}>
              <TableRow highlight={false} className="bg-muted/50">
                <TableHead scope="rowgroup" colSpan={registrations ? 9 : 8}>
                  {g.label} <span className="font-normal text-muted-foreground tabular-nums">{g.rows.length}</span>
                </TableHead>
              </TableRow>
              {g.rows.map((r) => (
                <OfferingLine key={r.offering.id} row={r} registrations={registrations} clubspot={clubspot !== null} />
              ))}
            </TableBody>
          ))}
        </Table>
      )}
    </ReportSection>
  );
}

function OfferingLine({
  row,
  registrations,
  clubspot,
}: {
  row: OfferingRow;
  registrations: Map<string, Registrations> | null;
  /** Whether the person reads Clubspot's camps, to link one. */
  clubspot: boolean;
}) {
  const { offering, session, camp } = row;
  const at = (field: CheckField) => row.differences.filter((d) => d.field === field);
  const marked = (field: CheckField, value: ReactNode, what: string) => (
    <span className="inline-flex items-center gap-1">
      {value}
      <DifferenceMark differences={at(field)} label={`${what} differs`} />
    </span>
  );
  return (
    <TableRow className={cn(offering.archived_at !== null && "text-muted-foreground")}>
      <TableCell className="font-medium">{row.program}</TableCell>
      <TableCell>{marked("session", session?.name ?? "", "Session")}</TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">
        {marked("start", session ? formatDay(session.starts_on) : "", "Start")}
      </TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">
        {marked("end", session ? formatDay(session.ends_on) : "", "End")}
      </TableCell>
      <TableCell>
        {camp ? (
          clubspot ? (
            <Link to="/clubspot/camps/$campId" params={{ campId: camp.id }} className="text-link hover:underline">
              {camp.name}
            </Link>
          ) : (
            camp.name
          )
        ) : (
          <span className="text-muted-foreground">No camp yet</span>
        )}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {marked(
          "price",
          offering.price_cents === null ? "" : formatCents(offering.price_cents, offering.price_cents % 100 === 0),
          "Price",
        )}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {marked("capacity", offering.capacity ?? "", "Capacity")}
      </TableCell>
      {registrations && (
        <TableCell>
          <RegistrationCount
            registrations={registrations.get(offering.id) ?? noRegistrations}
            capacity={offering.capacity}
          />
        </TableCell>
      )}
      <TableCell>
        <DifferenceMark differences={at("offering")} label={`${row.program} ${session?.name ?? ""} checks`} />
      </TableCell>
    </TableRow>
  );
}
