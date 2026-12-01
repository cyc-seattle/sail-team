import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { LabeledSwitch } from "@/components/labeled-switch";
import { Money } from "@/components/plans/money";
import { RegistrationCount } from "@/components/registration-count";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cellKey, type ClubspotData, type PlannedOffering } from "@/directus/sessions";
import { cn } from "@/lib/utils";
import type { CatalogOffering, CatalogProduct } from "@/model/catalog";
import { formatDay } from "@/model/dates";
import { compare, differs, type Comparison } from "@/model/offering-checks";
import {
  noRegistrations,
  sortCamps,
  registrationTotal,
  type CatalogSession,
  type CatalogTerm,
  type ClubspotCamp,
  type Registrations,
} from "@/model/sessions";
import { WarningsMark } from "./warnings-mark";

export type GroupBy = "camp" | "program" | "session" | "term";

const groupings: { value: GroupBy; label: string }[] = [
  { value: "camp", label: "Camp" },
  { value: "program", label: "Program" },
  { value: "session", label: "Session" },
  { value: "term", label: "Term" },
];

/** How a term reads where its year is already shown: its name, or the year for the one with none. */
const termLabel = (term: CatalogTerm | null) => (term === null ? "No term" : (term.name ?? String(term.year)));

interface OfferingRow {
  offering: CatalogOffering;
  program: string;
  session: CatalogSession | null;
  term: CatalogTerm | null;
  camp: ClubspotCamp | null;
  comparison: Comparison;
}

const byName = new Intl.Collator("en-US", { numeric: true, sensitivity: "base" });
const none: Comparison = { fields: [], notes: [] };
const dash = <span className="text-muted-foreground">–</span>;

/** The group a row goes under, as a key to gather by and a heading to show, in the order the groups come. */
function groupOf(row: OfferingRow, by: GroupBy, camps: ClubspotCamp[]): { key: string; label: string; order: string } {
  if (by === "program") {
    return { key: row.offering.product_id, label: row.program, order: row.program };
  }
  if (by === "term") {
    const t = row.term;
    // The whole year's first, then by the day each starts.
    return { key: t?.id ?? "", label: termLabel(t), order: t === null ? "~" : `${t.name ? "1" : "0"}|${t.starts_on}` };
  }
  if (by === "session") {
    const s = row.session;
    const label = [s?.name ?? "No session", row.camp?.name].filter(Boolean).join(" · ");
    return { key: s?.id ?? "", label, order: `${s?.starts_on ?? ""}|${label}` };
  }
  const rank = row.camp ? sortCamps(camps).findIndex((c) => c.id === row.camp!.id) : -1;
  return { key: row.camp?.id ?? "", label: row.camp?.name ?? "No camp yet", order: String(rank + 1).padStart(4, "0") };
}

/** The year an offering runs in: its term's, else its session's. One in neither runs in every year. */
const yearOf = (row: OfferingRow) =>
  row.term ? row.term.year : row.session ? Number(row.session.starts_on.slice(0, 4)) : null;

/**
 * Every offering in a year, one to a row, grouped by camp, program or session, each group with its registrations
 * added up: its session's dates, its camp, its price, and how full it is. An offering that differs from the plan in
 * force, or from Clubspot, has a warning that compares them. Offerings change in the plan, then Sync from plan, so
 * nothing here is edited.
 */
export function OfferingsTable({
  offerings,
  products,
  sessions,
  terms = [],
  camps,
  clubspot,
  registrations,
  planned,
  year,
  onYear,
  groupBy,
  onGroupBy,
  actions,
}: {
  offerings: CatalogOffering[];
  products: CatalogProduct[];
  sessions: CatalogSession[];
  /** The catalog's terms, which name each offering's. */
  terms?: CatalogTerm[];
  camps: ClubspotCamp[];
  /** What Clubspot has, to compare with, or none for someone who can't read it. */
  clubspot: ClubspotData | null;
  /** Each offering's registrations, by its id, or none for someone who can't read them. */
  registrations: Map<string, Registrations> | null;
  /** What the plan in force says of each offering it plans, or none for someone who can't read plans. */
  planned: Map<string, PlannedOffering> | null;
  year: number;
  onYear: (year: number) => void;
  groupBy: GroupBy;
  onGroupBy: (groupBy: GroupBy) => void;
  /** Its buttons, such as Sync from plan for a Catalog Writer. */
  actions?: ReactNode;
}) {
  const [showArchived, setShowArchived] = useState(false);
  const [onlyWarnings, setOnlyWarnings] = useState(false);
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
      term: terms.find((t) => t.id === offering.term_id) ?? null,
      camp,
      // An archived offering has left the plan, and Clubspot, on purpose.
      comparison:
        offering.archived_at !== null
          ? none
          : compare(
              offering,
              session,
              planned === null ? null : planned.get(offering.id),
              clubspot && {
                session: theirs,
                class: theirClass,
                offered: clubspot.offered.has(key),
                fee: clubspot.fees.get(key) ?? null,
                cap: clubspot.caps.get(key) ?? null,
              },
            ),
    };
  });
  const years = [...new Set([year, ...rows.flatMap((r) => yearOf(r) ?? [])])].sort((a, b) => b - a);
  const shown = rows
    .filter(
      (r) =>
        (yearOf(r) === null || yearOf(r) === year) &&
        (showArchived || r.offering.archived_at === null) &&
        (!onlyWarnings || differs(r.comparison)),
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
  const show = {
    program: groupBy !== "program",
    session: groupBy !== "session",
    term: groupBy !== "term",
    camp: groupBy !== "camp",
  };
  // The columns up to and including Price, which the group row's label spans: the shown ones of Program, Session,
  // Term and Camp, Start, End, and Price.
  const lead = Number(show.program) + Number(show.session) + Number(show.term) + Number(show.camp) + 3;
  const counted = (r: OfferingRow) => ({
    registrations: registrations?.get(r.offering.id) ?? noRegistrations,
    capacity: r.offering.capacity,
  });

  return (
    <section aria-label="Offerings" className="grid gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Choice
          label="Year"
          items={years.map((y) => ({ value: String(y), label: String(y) }))}
          value={String(year)}
          onChange={(v) => onYear(Number(v))}
        />
        <Choice label="Group by" items={groupings} value={groupBy} onChange={(v) => onGroupBy(v as GroupBy)} />
        <LabeledSwitch label="Show archived" checked={showArchived} onChange={setShowArchived} />
        {(planned !== null || clubspot !== null) && (
          <LabeledSwitch label="Show only warnings" checked={onlyWarnings} onChange={setOnlyWarnings} />
        )}
        <div className="ml-auto">{actions}</div>
      </div>
      {ordered.length === 0 ? (
        <p className="text-sm text-muted-foreground">{onlyWarnings ? "No warnings." : `No offerings in ${year}.`}</p>
      ) : (
        <Table aria-label="Offerings">
          <TableHeader>
            <TableRow>
              {show.program && <TableHead>Program</TableHead>}
              {show.session && <TableHead>Session</TableHead>}
              {show.term && <TableHead>Term</TableHead>}
              <TableHead>Start</TableHead>
              <TableHead>End</TableHead>
              {show.camp && <TableHead>Camp</TableHead>}
              <TableHead className="text-right">Price</TableHead>
              {registrations && <TableHead>Registrations</TableHead>}
              <TableHead>Warnings</TableHead>
            </TableRow>
          </TableHeader>
          {ordered.map(([key, g]) => {
            const total = registrationTotal(g.rows.map(counted));
            return (
              <TableBody key={key}>
                <TableRow highlight={false} className="bg-muted/50">
                  <TableHead scope="rowgroup" colSpan={lead}>
                    {groupBy === "camp" && key && clubspot !== null ? (
                      <Link to="/clubspot/camps/$campId" params={{ campId: key }} className="text-link hover:underline">
                        {g.label}
                      </Link>
                    ) : (
                      g.label
                    )}
                  </TableHead>
                  {registrations && (
                    <TableCell>
                      <RegistrationCount registrations={total.registrations} capacity={total.capacity} />
                    </TableCell>
                  )}
                  <TableCell />
                </TableRow>
                {g.rows.map((r) => (
                  <OfferingLine
                    key={r.offering.id}
                    row={r}
                    show={show}
                    registrations={registrations}
                    clubspot={clubspot !== null}
                  />
                ))}
              </TableBody>
            );
          })}
        </Table>
      )}
    </section>
  );
}

/** A labelled select beside the table's switches. */
function Choice({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      {label}
      <Select items={items} value={value} onValueChange={(v) => v !== null && onChange(String(v))}>
        <SelectTrigger aria-label={label} className="h-8 w-28">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((i) => (
            <SelectItem key={i.value} value={i.value}>
              {i.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}

function OfferingLine({
  row,
  show,
  registrations,
  clubspot,
}: {
  row: OfferingRow;
  show: { program: boolean; session: boolean; term: boolean; camp: boolean };
  registrations: Map<string, Registrations> | null;
  /** Whether the person reads Clubspot's camps, to link one. */
  clubspot: boolean;
}) {
  const { offering, session, camp } = row;
  return (
    <TableRow className={cn(offering.archived_at !== null && "text-muted-foreground")}>
      {show.program && <TableCell className="font-medium">{row.program}</TableCell>}
      {show.session && <TableCell>{session?.name ?? dash}</TableCell>}
      {show.term && <TableCell>{row.term ? termLabel(row.term) : dash}</TableCell>}
      <TableCell className="whitespace-nowrap tabular-nums">{session ? formatDay(session.starts_on) : dash}</TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">{session ? formatDay(session.ends_on) : dash}</TableCell>
      {show.camp && (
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
            dash
          )}
        </TableCell>
      )}
      <TableCell className="text-right tabular-nums">
        {offering.price_cents === null ? (
          dash
        ) : (
          <Money cents={offering.price_cents} whole={offering.price_cents % 100 === 0} />
        )}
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
        <WarningsMark
          comparison={row.comparison}
          label={`Warnings for ${row.program}${session ? `, ${session.name}` : ""}`}
        />
      </TableCell>
    </TableRow>
  );
}
