import { useState } from "react";
import type { FixedCost, StaffTime } from "@/model/assumptions";
import type { ScheduleBlock } from "@/model/schedule";
import type { Explained, Per, PlanWarning, ProgramSettings, ReportOffering, StatementFor } from "@/model/reports";
import type { PlanLine } from "@/model/financial-plans";
import { isFleet, placeOf } from "@/model/warnings";
import { BudgetLines, StaffTimeTable } from "../assumptions";
import { HeldNumber, HeldSelect } from "../held-field";
import { usePlanEditing } from "../plan-editing";
import { EditableNotes } from "./editable-notes";
import { CollapsibleSection } from "./collapsible-section";
import { PerSelect } from "../report-table";
import { AreaStatement } from "./area-statement";
import { OfferingsTable } from "./offerings-table";
import { ReportSection } from "./report-page";
import { NotesList } from "./notes-list";
import { WarningMark } from "../warning-mark";
import { WarningsSection } from "./warnings-section";
import { PlanCalendar } from "./plan-calendar";

const none = <span className="text-muted-foreground">—</span>;

/**
 * The program area's notes, then each program's settings and notes, closed until someone opens them. The planning
 * agent reads the notes; the engine checks only the settings.
 */
function AreaAssumptions({
  area,
  notes,
  programs,
  fixedCosts,
  staffTime,
  warnings,
}: {
  area: string;
  notes: string[] | null;
  warnings: PlanWarning[];
  programs: ProgramSettings[];
  fixedCosts: FixedCost[];
  staffTime: StaffTime[];
}) {
  const editing = usePlanEditing();
  return (
    <CollapsibleSection title="Assumptions">
      <div className="grid max-w-3xl gap-6">
        <section aria-labelledby="area-notes" className="grid gap-2">
          <h3 id="area-notes" className="text-sm font-medium">
            {area}
          </h3>
          {editing?.saveAreaNotes ? (
            <EditableNotes notes={notes} label={`${area} notes`} onSave={editing.saveAreaNotes} />
          ) : (
            <NotesList notes={notes} label={`${area} notes`} />
          )}
        </section>
        {programs.map((p) => (
          <section key={p.name} aria-label={p.name} className="grid gap-2 border-t pt-4">
            <h3 className="flex items-center gap-1 text-sm font-medium">
              {p.name}
              <WarningMark warnings={programWarnings(warnings, p.program_id)} />
            </h3>
            <ProgramSettingsList program={p} />
            {editing?.saveProgramNotes && p.id ? (
              <EditableNotes
                notes={p.notes}
                label={`${p.name} notes`}
                onSave={(next) => editing.saveProgramNotes!(p.id!, next)}
              />
            ) : (
              <NotesList notes={p.notes} label={`${p.name} notes`} />
            )}
          </section>
        ))}
        {fixedCosts.length > 0 && (
          <div className="border-t pt-4">
            <div className="grid gap-6">
              <BudgetLines costsTitle="Fixed costs" lines={fixedCosts} level={3} warnings={warnings} />
            </div>
          </div>
        )}
        {staffTime.length > 0 && (
          <div className="border-t pt-4">
            <StaffTimeTable lines={staffTime} level={3} warnings={warnings} />
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
}

/** A program's settings, each changed in place, held until Apply, when the report can change it. */
function ProgramSettingsList({ program: p }: { program: ProgramSettings }) {
  const editing = usePlanEditing();
  const row = (field: string) => ({ table: "plan_programs" as const, id: p.id!, field });
  const settings = !!editing?.can.settings && !!p.id;
  return (
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 text-sm">
      <dt className="text-muted-foreground">Staff level</dt>
      <dd>
        {settings ? (
          <HeldSelect
            refTo={row("staff_level_id")}
            was={p.staff_level_id ?? null}
            options={editing!.staffLevels}
            label={`${p.name} staff level`}
          />
        ) : (
          (p.staff_level ?? none)
        )}
      </dd>
      <dt className="text-muted-foreground">Sailors per coach</dt>
      <dd className="tabular-nums">
        {settings ? (
          <HeldNumber
            refTo={row("sailors_per_coach")}
            was={p.sailors_per_coach}
            kind="decimal"
            optional
            label={`${p.name} sailors per coach`}
          />
        ) : (
          (p.sailors_per_coach ?? none)
        )}
      </dd>
      <dt className="text-muted-foreground">Sailboats per powerboat</dt>
      <dd className="tabular-nums">
        {settings ? (
          <HeldNumber
            refTo={row("sailboats_per_powerboat")}
            was={p.sailboats_per_powerboat}
            kind="decimal"
            optional
            label={`${p.name} sailboats per powerboat`}
          />
        ) : (
          (p.sailboats_per_powerboat ?? none)
        )}
      </dd>
    </dl>
  );
}

/** The warnings shown on a program: about its settings or its product. */
const programWarnings = (warnings: PlanWarning[], programId: string | null | undefined) =>
  programId ? warnings.filter((w) => placeOf(w) === "program" && w.subject === programId) : [];

export interface ProgramAreaReportProps {
  /** The program area's name, such as Summer. */
  area: string;
  /** Its programs' P&L rows, by `product:<id>`, whose explanations their figures open to. */
  explained?: Map<string, Explained>;
  /** The program area's own notes, for what spans its programs. */
  notes: string[] | null;
  /** Every warning in the Financial Plan: its own are listed and on its calendar, and any about one of its rows show there. */
  warnings: PlanWarning[];
  /** Its lines, which its offerings' money and its revenue and expenses add up, each bonus share explained. */
  lines: PlanLine[];
  programs: ProgramSettings[];
  offerings: ReportOffering[];
  /** This program area's report key. */
  areaKey: string;
  /** Its activity blocks, for its calendar, and the days CSC is closed. */
  schedule: ScheduleBlock[];
  closedDays: { date: string; name: string }[];
  /** The calendar's day. Kept by the report when not given. */
  day?: string | null;
  onDayChange?: (day: string) => void;
  /** The Program Plan's own fixed costs and staff time outside its programs. */
  fixedCosts: FixedCost[];
  staffTime: StaffTime[];
  /** The Financial Plan's year, which heads the term that covers the whole year. */
  year?: number;
  /** Whether its Budget's money is in all, or for each participant or hour on the water. Kept by the report when not given. */
  per?: Per;
  onPerChange?: (per: Per) => void;
  /** What its revenue and expenses show: the whole area, a program or an offering. Kept by the report when not given. */
  show?: StatementFor;
  onShowChange?: (show: StatementFor) => void;
}

/**
 * One program area: its warnings and its assumptions, both closed at first, its calendar, its offerings by term, then
 * program, then its revenue and expenses by account, for the whole area or the program or offering an offering's row
 * links to.
 */
export function ProgramAreaReport({
  area,
  explained = new Map(),
  notes,
  warnings,
  lines,
  programs,
  offerings,
  areaKey,
  schedule,
  closedDays,
  day,
  onDayChange,
  fixedCosts,
  staffTime,
  year,
  per,
  onPerChange,
  show,
  onShowChange,
}: ProgramAreaReportProps) {
  const [ownShow, setOwnShow] = useState<StatementFor>(null);
  const showFor = onShowChange ?? setOwnShow;
  const [ownDay, setOwnDay] = useState<string | null>(null);
  const [ownPer, setOwnPer] = useState<Per>("overall");
  const own = warnings.filter((w) => w.area === areaKey);
  return (
    <>
      <WarningsSection
        // The organization's boats are looked into on the plan's Calendar, beside every area's blocks, though its own
        // calendar still marks them on its blocks.
        warnings={own.filter((w) => !isFleet(w))}
        onDay={(d) => (onDayChange ?? setOwnDay)(d)}
      />
      <div className="grid gap-2">
        <AreaAssumptions
          area={area}
          notes={notes}
          programs={programs}
          fixedCosts={fixedCosts}
          staffTime={staffTime}
          warnings={warnings}
        />
      </div>

      <ReportSection id="calendar" title="Calendar">
        <PlanCalendar
          areas={[{ key: areaKey, name: area, blocks: schedule, offerings }]}
          closedDays={closedDays}
          day={day === undefined ? ownDay : day}
          onDayChange={onDayChange ?? setOwnDay}
          warnings={own}
        />
      </ReportSection>

      <ReportSection
        id="offerings"
        title="Offerings"
        controls={<PerSelect per={per ?? ownPer} onChange={onPerChange ?? setOwnPer} />}
      >
        <OfferingsTable
          offerings={offerings}
          lines={lines}
          explained={explained}
          warnings={warnings}
          year={year}
          per={per ?? ownPer}
          linkTo={(to) => ({
            href: "#revenue-and-expenses",
            onClick: (e) => {
              e.preventDefault();
              showFor(to);
              document.getElementById("revenue-and-expenses")?.scrollIntoView({ block: "start" });
            },
          })}
        />
      </ReportSection>

      <AreaStatement
        area={area}
        offerings={offerings}
        lines={lines}
        show={show === undefined ? ownShow : show}
        onShow={showFor}
      />
    </>
  );
}
