import { useState } from "react";
import type { FixedCost, StaffTime } from "@/model/inputs";
import type { ScheduleBlock } from "@/model/schedule";
import type { Explained, Per, PlanWarning, ProgramSettings, ReportOffering, StatementFor } from "@/model/reports";
import type { PlanLine } from "@/model/financial-plans";
import { isFleet } from "@/model/warnings";
import { PerSelect } from "../report-table";
import { AreaInputs } from "./area-inputs";
import { AreaStatement } from "./area-statement";
import { OfferingsTable } from "./offerings-table";
import { BonusOfferingsTable } from "./bonus-offerings-table";
import { ViewSwitch, type ReportView } from "./view-switch";
import { hasBonus, type BonusResults } from "@/model/bonus-base";
import { ReportSection } from "./report-page";
import { WarningsSection } from "./warnings-section";
import { PlanCalendar } from "./plan-calendar";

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
  /** Whether its Budget's money is in all, or for each participant or hour of activity. Kept by the report when not given. */
  per?: Per;
  onPerChange?: (per: Per) => void;
  /** What its revenue and expenses show: the whole area, a program or an offering. Kept by the report when not given. */
  show?: StatementFor;
  onShowChange?: (show: StatementFor) => void;
  /** Its bonuses, which a program with one shows its bonus base by. */
  bonus?: BonusResults | undefined;
  /** Whether Offerings and Revenue and expenses show the net or a bonus base. Kept by the report when not given. */
  view?: ReportView;
  onViewChange?: (view: ReportView) => void;
}

/**
 * One program area: its inputs, closed at first, and its warnings; its calendar; its offerings by term, then program;
 * then its revenue and expenses by account, for the whole area or the program or offering an offering's row links to.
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
  bonus,
  view,
  onViewChange,
}: ProgramAreaReportProps) {
  const [ownView, setOwnView] = useState<ReportView>("net");
  const viewFor = onViewChange ?? setOwnView;
  const shown = hasBonus(offerings, bonus) ? (view ?? ownView) : "net";
  const [ownShow, setOwnShow] = useState<StatementFor>(null);
  const showFor = onShowChange ?? setOwnShow;
  const [ownDay, setOwnDay] = useState<string | null>(null);
  const [ownPer, setOwnPer] = useState<Per>("overall");
  const own = warnings.filter((w) => w.area === areaKey);
  return (
    <>
      <div className="grid gap-2">
        <AreaInputs
          area={area}
          notes={notes}
          programs={programs}
          offerings={offerings}
          fixedCosts={fixedCosts}
          staffTime={staffTime}
          warnings={warnings}
          year={year}
        />
      </div>
      <WarningsSection
        // The organization's boats are looked into on the plan's Calendar, beside every area's blocks, though its own
        // calendar still marks them on its blocks.
        warnings={own.filter((w) => !isFleet(w))}
        onDay={(d) => (onDayChange ?? setOwnDay)(d)}
      />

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
        controls={
          <>
            {shown === "net" && <PerSelect per={per ?? ownPer} onChange={onPerChange ?? setOwnPer} />}
            {hasBonus(offerings, bonus) && <ViewSwitch view={shown} onChange={viewFor} />}
          </>
        }
      >
        {shown === "bonus" ? (
          <BonusOfferingsTable
            offerings={offerings}
            lines={lines}
            bonus={bonus!}
            year={year}
            linkTo={(to) => ({
              href: "#revenue-and-expenses",
              onClick: (e) => {
                e.preventDefault();
                showFor(to);
                document.getElementById("revenue-and-expenses")?.scrollIntoView({ block: "start" });
              },
            })}
          />
        ) : (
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
        )}
      </ReportSection>

      <AreaStatement
        area={area}
        areaKey={areaKey}
        explained={explained}
        bonus={bonus}
        view={shown}
        onView={viewFor}
        offerings={offerings}
        lines={lines}
        show={show === undefined ? ownShow : show}
        onShow={showFor}
      />
    </>
  );
}
