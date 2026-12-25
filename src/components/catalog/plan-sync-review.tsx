import { useState } from "react";
import { ReportSection } from "@/components/plans/reports/report-page";
import {
  Archive,
  Ban,
  CircleSlash,
  Link2,
  Minus,
  Pencil,
  Plus,
  TriangleAlert,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { VersionBadge } from "@/components/plans/version-badge";
import type { PlanSync } from "@/directus/plan-sync";
import {
  blockGroups,
  describeRow,
  sessionsOutside,
  termGroups,
  syncGroups,
  tickable,
  ticked as tickedAtFirst,
  type SyncAreaGroup,
  type SyncNames,
  type SyncRow,
} from "@/model/plan-sync";

const ALL = "all";

/** Every row under a group, an offering, or the whole review, once each: a session shared by offerings is in each. */
const rowsIn = (groups: SyncAreaGroup[]) => [
  ...new Map(
    groups.flatMap((a) => a.camps.flatMap((f) => f.offerings.flatMap((o) => o.rows))).map((r) => [r.id, r]),
  ).values(),
];

/**
 * The plan-to-catalog sync's review (cyc-seattle/platform#395): what the plan in force lacks in the catalog, as rows:
 * its terms, its offerings by program area, each with its session's rows, then its activity
 * blocks. The Catalog Writer ticks what to apply. Clubspot isn't part of it: a new session goes in no camp.
 */
export function PlanSyncReview({
  sync,
  onYear,
  onApply,
  missing = [],
}: {
  sync: PlanSync;
  onYear: (year: number) => void;
  /** Applies the ticked rows in order, with each new session's camp, and gives back each one that failed, with why. */
  onApply: (
    rows: SyncRow[],
    camps: Map<string, string | null>,
    /** Told how many rows are done as they're applied. */
    onProgress?: (done: number) => void,
  ) => Promise<Map<string, string>>;
  /** The policies applying needs that the person doesn't have, such as Plan Admin. */
  missing?: string[];
}) {
  const terms = sync.state === "ready" ? termGroups(sync.difference) : [];
  const groups = sync.state === "ready" ? syncGroups(sync.difference, sync.names) : [];
  const sessions = sync.state === "ready" ? sessionsOutside(sync.difference, groups, sync.names) : [];
  const blocks = sync.state === "ready" ? blockGroups(sync.difference) : [];
  const names = sync.state === "ready" ? sync.names : undefined;
  const [ticked, setTicked] = useState(() =>
    tickedAtFirst([
      ...terms.flatMap((g) => g.rows),
      ...sessions.flatMap((g) => g.rows),
      ...rowsIn(groups),
      ...blocks.flatMap((g) => g.rows),
    ]),
  );
  const [area, setArea] = useState(ALL);
  const [errors, setErrors] = useState(new Map<string, string>());
  const [applying, setApplying] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const shown = area === ALL ? groups : groups.filter((g) => (g.area?.id ?? "none") === area);
  const toApply = [
    ...new Map(
      [
        ...terms.flatMap((g) => g.rows),
        ...sessions.flatMap((g) => g.rows),
        ...rowsIn(shown),
        ...blocks.flatMap((g) => g.rows),
      ].map((r) => [r.id, r]),
    ).values(),
  ].filter((r) => ticked.has(r.id));

  const tick = (rows: SyncRow[], on: boolean) =>
    setTicked((was) => {
      const next = new Set(was);
      for (const r of rows.filter(tickable)) {
        if (on) next.add(r.id);
        else next.delete(r.id);
      }
      return next;
    });
  const apply = async () => {
    setApplying(true);
    const total = toApply.length;
    setProgress({ done: 0, total });
    try {
      // Sessions go in no Clubspot camp: matching them to Clubspot is a step of its own.
      setErrors(await onApply(toApply, new Map(), (done) => setProgress({ done, total })));
    } finally {
      setApplying(false);
      setProgress(null);
    }
  };

  const years = sync.years.length > 0 ? sync.years : [sync.year];
  const controls = (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        items={years.map((y) => ({ label: String(y), value: String(y) }))}
        value={String(sync.year)}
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
      {sync.state === "ready" && (
        <span className="inline-flex items-center gap-2 text-sm font-medium">
          {sync.plan.name}
          <VersionBadge state={sync.plan.status} />
        </span>
      )}
      {groups.length > 1 && (
        <Select
          items={[
            { label: "Every program area", value: ALL },
            ...groups.map((g) => ({ label: g.area?.name ?? "No program area", value: g.area?.id ?? "none" })),
          ]}
          value={area}
          onValueChange={(value) => setArea(String(value))}
        >
          <SelectTrigger aria-label="Program area" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Every program area</SelectItem>
            {groups.map((g) => (
              <SelectItem key={g.area?.id ?? "none"} value={g.area?.id ?? "none"}>
                {g.area?.name ?? "No program area"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {sync.state === "ready" && groups.length + terms.length + sessions.length + blocks.length > 0 && (
        <div className="grid gap-1">
          <Button onClick={apply} disabled={applying || toApply.length === 0 || missing.length > 0}>
            {applying && progress
              ? `Applying ${progress.done} of ${progress.total}…`
              : `Apply ${toApply.length} ${toApply.length === 1 ? "change" : "changes"}`}
          </Button>
          {/* In the heading, which stays in view, so it shows however far down the page is. */}
          {progress && (
            <Progress aria-label="Applying" value={progress.total === 0 ? 0 : (progress.done / progress.total) * 100} />
          )}
        </div>
      )}
    </div>
  );

  return (
    <ReportSection id="sync" title="Sync from plan" actions={controls} sticky>
      {sync.state === "none" && (
        <p className="text-sm text-muted-foreground">No Financial Plan is in force for {sync.year}.</p>
      )}
      {sync.state === "ready" && (
        <div className="grid gap-6">
          {missing.length > 0 && (
            <p role="alert" className="text-sm text-destructive">
              You need {missing.join(" and ")} to apply.
            </p>
          )}
          {groups.length + terms.length + sessions.length + blocks.length === 0 && (
            <p className="text-sm">No differences.</p>
          )}
          {terms.length > 0 && (
            <section aria-label="Terms" className="grid gap-3">
              <GroupHeading
                level="area"
                label="Terms"
                rows={terms.flatMap((g) => g.rows)}
                ticked={ticked}
                onTick={tick}
              />
              {/* One line for each term: its own, or its name before each change to it. */}
              <ul className="grid gap-1 rounded-md border bg-card p-3">
                {terms.flatMap((g) =>
                  g.rows.map((r) => (
                    <Row
                      key={r.id}
                      row={r}
                      what={
                        r.kind === "make-term" || r.kind === "link-term" ? g.label : `${g.name}: ${describeRow(r).what}`
                      }
                      ticked={ticked.has(r.id)}
                      error={errors.get(r.id)}
                      onTick={tick}
                    />
                  )),
                )}
              </ul>
            </section>
          )}
          {sessions.length > 0 && (
            <section aria-label="Sessions" className="grid gap-3">
              <GroupHeading
                level="area"
                label="Sessions"
                rows={sessions.flatMap((g) => g.rows)}
                ticked={ticked}
                onTick={tick}
              />
              {sessions.map((g) => (
                <div key={g.key} className="grid gap-1.5 rounded-md border bg-card p-3">
                  <GroupHeading level="camp" label={g.label} rows={g.rows} ticked={ticked} onTick={tick} />
                  {g.what && <p className="ml-6 text-sm">{g.what}</p>}
                  <ul className="grid gap-1">
                    {g.rows.map((r) => (
                      <Row key={r.id} row={r} ticked={ticked.has(r.id)} error={errors.get(r.id)} onTick={tick} />
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )}
          {shown.map((g) => {
            const offerings = g.camps.flatMap((f) => f.offerings).toSorted(byFirstDay);
            return offerings.length === 0 ? null : (
              <section key={g.area?.id ?? "none"} aria-label={g.area?.name ?? "No program area"} className="grid gap-4">
                <GroupHeading
                  level="area"
                  label={g.area?.name ?? "No program area"}
                  rows={rowsIn([g])}
                  ticked={ticked}
                  onTick={tick}
                />
                <div className="grid gap-3 border-l pl-3 sm:pl-4">
                  {offerings.map((o) => (
                    <div key={o.key} className="grid gap-1.5 rounded-md border bg-card p-3">
                      <GroupHeading level="offering" label={o.label} rows={o.rows} ticked={ticked} onTick={tick} />
                      <ul className="grid gap-1">
                        {o.rows
                          .filter((r) => !ACTIVITY_KINDS.includes(r.kind))
                          .map((r) => (
                            <Row key={r.id} row={r} ticked={ticked.has(r.id)} error={errors.get(r.id)} onTick={tick} />
                          ))}
                        {ACTIVITY_KINDS.map((kind) => {
                          const rows = o.rows.filter((r) => r.kind === kind);
                          return (
                            rows.length > 0 && (
                              <Activities
                                key={kind}
                                kind={kind}
                                rows={rows}
                                ticked={ticked}
                                errors={errors}
                                onTick={tick}
                              />
                            )
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
          {blocks.length > 0 && (
            <section aria-label="Activity blocks" className="grid gap-3">
              <GroupHeading
                level="area"
                label="Activity blocks"
                rows={blocks.flatMap((g) => g.rows)}
                ticked={ticked}
                onTick={tick}
              />
              {blocks.map((g) => (
                <div key={g.key} className="grid gap-1.5 rounded-md border bg-card p-3">
                  <GroupHeading level="camp" label={g.label} rows={g.rows} ticked={ticked} onTick={tick} />
                  <ul className="grid gap-1">
                    {g.rows.map((r) => (
                      <Row
                        key={r.id}
                        row={r}
                        names={names}
                        ticked={ticked.has(r.id)}
                        error={errors.get(r.id)}
                        onTick={tick}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )}
        </div>
      )}
    </ReportSection>
  );
}

/** Offerings by first day, one with none last, then by name. */
const byFirstDay = (a: { starts_on: string | null; label: string }, b: { starts_on: string | null; label: string }) =>
  (a.starts_on ?? "9999").localeCompare(b.starts_on ?? "9999") || a.label.localeCompare(b.label);

/** A group's name, with a box that ticks every row under it. */
function GroupHeading({
  level,
  label,
  rows,
  ticked,
  onTick,
}: {
  level: "area" | "camp" | "offering";
  label: string;
  rows: SyncRow[];
  ticked: Set<string>;
  onTick: (rows: SyncRow[], on: boolean) => void;
}) {
  const own = rows.filter(tickable);
  const count = own.filter((r) => ticked.has(r.id)).length;
  // An offering sits right under its program area now that offerings aren't grouped by camp.
  const Heading = level === "area" ? "h3" : "h4";
  const text = { area: "text-base font-semibold", camp: "text-sm font-semibold", offering: "text-sm font-medium" }[
    level
  ];
  return (
    <label className="flex items-center gap-2">
      <Checkbox
        aria-label={`All of ${label}`}
        checked={own.length > 0 && count === own.length}
        indeterminate={count > 0 && count < own.length}
        disabled={own.length === 0}
        onCheckedChange={(on) => onTick(own, on)}
      />
      <Heading className={text}>{label}</Heading>
    </label>
  );
}

/** Activity rows, shown together under one line for each kind, since a season has dozens. */
const ACTIVITY_KINDS: SyncRow["kind"][] = ["add-activity", "change-activity", "archive-activity", "skipped"];
const activities = (n: number) => `${n} ${n === 1 ? "activity" : "activities"}`;
const ACTIVITY_LINES: Record<string, { action: string; line: (n: number) => string }> = {
  "add-activity": { action: "Add", line: activities },
  "change-activity": { action: "Change", line: activities },
  "archive-activity": { action: "Archive", line: activities },
  skipped: { action: "Skipped", line: (n) => `${activities(n)} with no start or end time` },
};

/** An offering's activities of one kind, under one line that ticks them all, opening to each one. */
function Activities({
  kind,
  rows,
  ticked,
  errors,
  onTick,
}: {
  kind: SyncRow["kind"];
  rows: SyncRow[];
  ticked: Set<string>;
  errors: Map<string, string>;
  onTick: (rows: SyncRow[], on: boolean) => void;
}) {
  const own = rows.filter(tickable);
  const count = own.filter((r) => ticked.has(r.id)).length;
  const { action, line: lineOf } = ACTIVITY_LINES[kind]!;
  const line = lineOf(rows.length);
  const failed = rows.filter((r) => errors.has(r.id)).length;
  return (
    <li className="flex items-start gap-2">
      <Checkbox
        aria-label={`${action}: ${line}`}
        checked={own.length > 0 && count === own.length}
        indeterminate={count > 0 && count < own.length}
        disabled={own.length === 0}
        onCheckedChange={(on) => onTick(own, on)}
        className="mt-0.5"
      />
      <details open={failed > 0} className="min-w-0 flex-1">
        <summary className="cursor-pointer text-sm">
          <ActionIcon action={action} />
          <span className={own.length === 0 ? "text-muted-foreground" : undefined}>{line}</span>
          {failed > 0 && <span className="ml-2 text-destructive">{failed} not applied</span>}
        </summary>
        <ul className="mt-1 grid gap-1">
          {rows.map((r) => (
            <Row key={r.id} row={r} ticked={ticked.has(r.id)} error={errors.get(r.id)} onTick={onTick} />
          ))}
        </ul>
      </details>
    </li>
  );
}

/** Each action's icon and color, so a row's action reads at a glance; its name is there for a screen reader. */
const ACTIONS: Record<string, { icon: LucideIcon; className: string }> = {
  Add: { icon: Plus, className: "text-success" },
  Link: { icon: Link2, className: "text-muted-foreground" },
  Change: { icon: Pencil, className: "text-info" },
  "Bring back": { icon: Undo2, className: "text-info" },
  Archive: { icon: Archive, className: "text-destructive" },
  Remove: { icon: Minus, className: "text-destructive" },
  "Can't sync": { icon: Ban, className: "text-warning" },
  Check: { icon: TriangleAlert, className: "text-warning" },
  Skipped: { icon: CircleSlash, className: "text-muted-foreground" },
};

function ActionIcon({ action }: { action: string }) {
  const { icon: Icon, className } = ACTIONS[action] ?? ACTIONS["Check"]!;
  return (
    <>
      {/* Its name on hover, for anyone who hasn't learned the icons yet. */}
      <span aria-hidden title={action}>
        <Icon className={cn("mx-1 inline size-4 shrink-0 align-[-3px]", className)} />
      </span>
      <span className="sr-only">{action}: </span>
    </>
  );
}

function Row({
  row,
  names,
  what: own,
  ticked,
  error,
  onTick,
}: {
  row: SyncRow;
  /** Names a block's activities by their offerings. */
  names?: SyncNames | undefined;
  /** What it's of, in place of its own words, such as a term's name and dates. */
  what?: string;
  ticked: boolean;
  error: string | undefined;
  onTick: (rows: SyncRow[], on: boolean) => void;
}) {
  const described = describeRow(row, names);
  const { action } = described;
  const what = own ?? described.what;
  return (
    <li className="grid gap-0.5">
      <label className="flex items-start gap-2 text-sm">
        <Checkbox
          aria-label={`${action}: ${what}`}
          checked={ticked}
          disabled={!tickable(row)}
          onCheckedChange={(on) => onTick([row], on)}
          className="mt-0.5"
        />
        <span className={tickable(row) ? undefined : "text-muted-foreground"}>
          <ActionIcon action={action} />
          {what}
        </span>
      </label>
      {error && (
        <p role="alert" className="ml-6 text-sm text-destructive">
          Not applied: {error}
        </p>
      )}
    </li>
  );
}
