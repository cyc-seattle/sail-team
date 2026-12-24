import { useState } from "react";
import { ReportSection } from "@/components/plans/reports/report-page";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  clubspotGroups,
  describeClubspotRow,
  linkable,
  type ClubspotLink,
  type ClubspotRow,
  type ClubspotSyncInput,
} from "@/model/clubspot-sync";
import { ActionIcon, GroupHeading } from "./sync-parts.tsx";

/** Every row once: a session shared by offerings is in each. */
const unique = (rows: ClubspotRow[]) => [...new Map(rows.map((r) => [r.id, r])).values()];

/**
 * Sync to Clubspot: the year's catalog sessions and offerings that aren't linked to Clubspot yet, by program area and
 * offering, each matched to the Clubspot session or class it's sold as. The Catalog Writer ticks the links to write.
 * It only links: what Clubspot doesn't have can't sync until it's made there (cyc-seattle/platform#453).
 */
export function ClubspotSyncReview({
  input,
  years,
  onYear,
  onApply,
  missing = [],
}: {
  input: ClubspotSyncInput;
  years: number[];
  onYear: (year: number) => void;
  /** Writes the links, and gives back each one that failed, with why. */
  onApply: (links: ClubspotLink[]) => Promise<Map<string, string>>;
  /** The policies applying needs that the person doesn't have, such as Catalog Writer. */
  missing?: string[];
}) {
  const groups = clubspotGroups(input);
  const all = unique(groups.flatMap((g) => g.offerings.flatMap((o) => o.rows)));
  const [ticked, setTicked] = useState(() => new Set(all.filter(linkable).map((r) => r.id)));
  const [chosen, setChosen] = useState(new Map<string, string>());
  const [errors, setErrors] = useState(new Map<string, string>());
  const [applying, setApplying] = useState(false);
  const toApply = all.filter((r) => linkable(r) && ticked.has(r.id));

  const tick = (rows: ClubspotRow[], on: boolean) =>
    setTicked((was) => {
      const next = new Set(was);
      for (const r of rows.filter(linkable)) {
        if (on) next.add(r.id);
        else next.delete(r.id);
      }
      return next;
    });
  const linkOf = (row: ClubspotRow): ClubspotLink[] => {
    if (row.kind === "link-session") {
      const c = row.choices.find((c) => c.session_id === chosen.get(row.id)) ?? row.choices[0]!;
      return [
        {
          row_id: row.id,
          kind: "session",
          session_id: row.session_id,
          camp_id: c.camp_id,
          clubspot_session_id: c.session_id,
        },
      ];
    }
    if (row.kind === "link-class") {
      const c = row.choices.find((c) => c.class_id === chosen.get(row.id)) ?? row.choices[0]!;
      return [{ row_id: row.id, kind: "class", offering_id: row.offering_id, class_id: c.class_id }];
    }
    return [];
  };
  const apply = async () => {
    setApplying(true);
    try {
      setErrors(await onApply(toApply.flatMap(linkOf)));
    } finally {
      setApplying(false);
    }
  };

  const controls = (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        items={years.map((y) => ({ label: String(y), value: String(y) }))}
        value={String(input.year)}
        onValueChange={(value) => onYear(Number(value))}
      >
        <SelectTrigger aria-label="Year" className="w-24">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {years.map((y) => (
            <SelectItem key={y} value={String(y)}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {all.length > 0 && (
        <Button onClick={apply} disabled={applying || toApply.length === 0 || missing.length > 0}>
          {applying ? "Linking…" : `Link ${toApply.length}`}
        </Button>
      )}
    </div>
  );

  return (
    <ReportSection id="clubspot-sync" title="Sync to Clubspot" actions={controls}>
      <div className="grid gap-6">
        {missing.length > 0 && (
          <p role="alert" className="text-sm text-destructive">
            You need {missing.join(" and ")} to link.
          </p>
        )}
        {all.length === 0 && <p className="text-sm">Everything in {input.year} is linked.</p>}
        {groups.map((g) => {
          const name = g.area?.name ?? "No program area";
          return (
            <section key={g.area?.id ?? "none"} aria-label={name} className="grid gap-4">
              <GroupHeading
                level="area"
                label={name}
                rows={unique(g.offerings.flatMap((o) => o.rows))}
                ticked={ticked}
                onTick={tick}
                isTickable={linkable}
              />
              <div className="grid gap-3 border-l pl-3 sm:pl-4">
                {g.offerings.map((o) => (
                  <div key={o.key} className="grid gap-1.5 rounded-md border bg-card p-3">
                    <GroupHeading
                      level="offering"
                      label={o.label}
                      rows={o.rows}
                      ticked={ticked}
                      onTick={tick}
                      isTickable={linkable}
                    />
                    <ul className="grid gap-1">
                      {o.rows.map((r) => (
                        <Row
                          key={r.id}
                          row={r}
                          ticked={ticked.has(r.id)}
                          chosen={chosen.get(r.id)}
                          error={errors.get(r.id)}
                          onTick={tick}
                          onChoose={(value) => setChosen((was) => new Map(was).set(r.id, value))}
                        />
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </ReportSection>
  );
}

function Row({
  row,
  ticked,
  chosen,
  error,
  onTick,
  onChoose,
}: {
  row: ClubspotRow;
  ticked: boolean;
  chosen: string | undefined;
  error: string | undefined;
  onTick: (rows: ClubspotRow[], on: boolean) => void;
  onChoose: (value: string) => void;
}) {
  const { action, what } = describeClubspotRow(row);
  const choices =
    row.kind === "link-session"
      ? row.choices.map((c) => ({ value: c.session_id, label: c.label }))
      : row.kind === "link-class"
        ? row.choices.map((c) => ({ value: c.class_id, label: c.label }))
        : [];
  const value = chosen ?? choices[0]?.value;
  return (
    <li className="grid gap-0.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <Checkbox
          aria-label={`${action}: ${what}`}
          checked={ticked}
          disabled={!linkable(row)}
          onCheckedChange={(on) => onTick([row], on)}
        />
        <span className={linkable(row) ? undefined : "text-muted-foreground"}>
          <ActionIcon action={action} />
          {what}
        </span>
        {choices.length === 1 && <span>→ {choices[0]!.label}</span>}
        {choices.length > 1 && (
          <>
            <span aria-hidden>→</span>
            <Select items={choices} value={value} onValueChange={(v) => onChoose(String(v))}>
              <SelectTrigger
                aria-label={`Clubspot ${row.kind === "link-session" ? "session" : "class"} for ${what}`}
                size="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {choices.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="ml-6 text-sm text-destructive">
          Not linked: {error}
        </p>
      )}
    </li>
  );
}
