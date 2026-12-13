import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ChangesBar } from "@/components/changes-bar";
import { FinancialPlanActions } from "@/components/plans/financial-plan-actions";
import { MoveActiveDialog } from "@/components/plans/move-active-dialog";
import { PlanEditingProvider } from "@/components/plans/plan-editing";
import { OlderNumbers } from "@/components/plans/older-numbers";
import { CheckpointsSection } from "@/components/plans/reports/checkpoints-section";
import { OperationsReport } from "@/components/plans/reports/operations-report";
import { FundraisingCapitalReport } from "@/components/plans/reports/fundraising-capital-report";
import { OverviewReport, type OverviewReportProps } from "@/components/plans/reports/overview-report";
import { ProgramAreaReport, type ProgramAreaReportProps } from "@/components/plans/reports/program-area-report";
import { PlanCalendar, type PlanCalendarProps } from "@/components/plans/reports/plan-calendar";
import { RatesReport } from "@/components/plans/reports/rates-report";
import { ReportPage } from "@/components/plans/reports/report-page";
import { NoAccess } from "@/components/shell/no-access";
import { NoticePage } from "@/components/shell/notice-page";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { canAdminPlans, canRead, canUpdateFields, canWrite } from "@/directus/access";
import {
  checkpointsQuery,
  engineQuery,
  moveActiveDate,
  saveCheckpoint,
  startFinancialPlan,
  updateFinancialPlan,
  workOutAgain,
  type FinancialPlan,
} from "@/directus/financial-plans";
import { planInputsQuery, type PlanInputs } from "@/directus/plan-inputs";
import { useSession } from "@/directus/use-session";
import { useFinancialPlan } from "@/hooks/use-financial-plan";
import { usePlanEdits } from "@/hooks/use-plan-edits";
import { fromOlderEngine, platformRelease } from "@/model/financial-plans";
import {
  capitalList,
  fundraisingOf,
  nonProgramOf,
  mtdcCostsOf,
  activityOf,
  operationsSplit,
  programRows,
  overviewRows,
  planWarnings,
  pnlRows,
  reportKey,
  reportName,
  reportsOf,
  withResults,
  withBonusesExplained,
  storageOf,
  yearOf,
  yearByReport,
} from "@/model/reports";

/**
 * One report of a Financial Plan, by its key: `overview`, `calendar`, `rates`, a Program Plan's id, `non-program`, or
 * `fundraising`.
 */
export function PlanReport({ setId, report }: { setId: string; report: string }) {
  const session = useSession();
  if (session.kind !== "signed-in" || !canRead(session.permissions, "plans")) {
    return <NoAccess what="plans" />;
  }
  return <Loaded setId={setId} report={report} />;
}

function Loaded({ setId, report }: { setId: string; report: string }) {
  const { data, stuck } = useFinancialPlan(setId);
  if (!data) {
    return <NoticePage title="There's no such Financial Plan" />;
  }
  return <Found data={data} stuck={stuck} report={report} />;
}

function Found({ data, stuck, report }: { data: FinancialPlan; stuck: boolean; report: string }) {
  const { data: inputs } = useQuery(planInputsQuery(data.set, data.plans));
  const session = useSession();
  const { editing, bar } = usePlanEdits(
    data,
    report,
    inputs,
    session.kind === "signed-in" ? session.permissions : undefined,
  );
  const setId = data.set.id;
  const checkpoint = data.set.status === "checkpoint";
  const reports = reportsOf(data.plans);
  if (!reports.some((r) => r.key === report)) {
    return <NoticePage title="There's no such report in this Financial Plan" />;
  }
  return (
    <ReportPage
      setId={setId}
      name={data.set.name}
      status={data.set.status}
      inForce={data.inForce}
      saved={checkpoint ? { at: data.set.date_created, by: null } : null}
      back={
        checkpoint && data.set.parent
          ? { to: `/plans/financial/${data.set.parent.id}`, label: data.set.parent.name }
          : undefined
      }
      reports={reports}
      current={report}
      wide={report === "calendar"}
      actions={<Actions plan={data} />}
      release={data.set.status !== "draft" ? platformRelease(data.results?.platform_version ?? null) : null}
      warnings={data.results ? planWarnings(data.results.warnings, data.plans) : []}
    >
      <Older plan={data} />
      {!data.results ? (
        <PendingNumbers stuck={stuck} />
      ) : !inputs ? (
        <p role="status" className="text-sm text-muted-foreground">
          Loading…
        </p>
      ) : (
        <PlanEditingProvider value={editing}>
          <Report plan={data} inputs={inputs} report={report} />
        </PlanEditingProvider>
      )}
      {report === "overview" && data.set.status === "draft" && <Checkpoints draftId={setId} />}
      <ChangesBar {...bar} />
    </ReportPage>
  );
}

/** A draft's checkpoints, at the foot of its Overview. */
function Checkpoints({ draftId }: { draftId: string }) {
  const { data } = useQuery(checkpointsQuery(draftId));
  return <CheckpointsSection checkpoints={data ?? []} />;
}

/** Says a draft's numbers came from an older engine, and lets someone who can edit it recalculate them. */
function Older({ plan }: { plan: FinancialPlan }) {
  const session = useSession();
  const queryClient = useQueryClient();
  const { data: engine } = useQuery(engineQuery);
  if (!fromOlderEngine(plan, engine)) {
    return null;
  }
  const permissions = session.kind === "signed-in" ? session.permissions : undefined;
  const canEdit = canUpdateFields(permissions, "financial_plans", ["name", "note"]);
  return (
    <OlderNumbers
      onWorkOut={
        canEdit
          ? async () => {
              await workOutAgain(plan.set.id);
              await queryClient.invalidateQueries({ queryKey: ["financial-plans"] });
              await queryClient.invalidateQueries({ queryKey: ["plan-inputs", plan.set.id] });
            }
          : undefined
      }
    />
  );
}

/** What a report shows while platform calculates a draft's numbers, or once it's given up. */
function PendingNumbers({ stuck }: { stuck: boolean }) {
  return stuck ? (
    <Alert>
      <AlertDescription>
        Its numbers couldn't be calculated. Check its plans for a mistake, or change something to try again.
      </AlertDescription>
    </Alert>
  ) : (
    <p role="status" className="text-sm text-muted-foreground">
      Calculating…
    </p>
  );
}

function Report({ plan, inputs, report }: { plan: FinancialPlan; inputs: PlanInputs; report: string }): ReactNode {
  const { set, plans } = plan;
  const results = plan.results!;
  const warnings = planWarnings(results.warnings, plans);
  const operations = plans.find((p) => p.kind === "operations");
  // Each program area's offerings with their results, by its report's key.
  const offerings = Object.fromEntries(
    Object.entries(inputs.offerings).map(([key, own]) => [key, withResults(own, results.pnl)]),
  );
  const areaPlans = plans
    .filter((p) => p.kind === "program_area")
    .sort((a, b) => reportName(a).localeCompare(reportName(b)));
  const operationsLines = results.lines.filter((l) => l.plan === operations?.id);
  const keyOf = (id: string | null) => {
    const plan = plans.find((p) => p.id === id);
    return plan ? reportKey(plan) : "non-program";
  };
  const byReport = yearByReport(results.lines, keyOf);
  if (report === "overview") {
    const rows = overviewRows(plans, results.lines, inputs.offerings);
    return (
      <Overview
        setId={set.id}
        note={set.note}
        notes={inputs.notes["rates"] ?? null}
        rows={rows}
        programs={Object.fromEntries(
          rows.map((row) => [row.report, programRows(row, offerings[row.report] ?? [], results.lines)]),
        )}
        operations={operationsSplit(operationsLines)}
        offerings={offerings}
        warnings={warnings}
        explained={pnlRows(results.pnl)}
        activity={activityOf(results.lines)}
        form990={{
          year: yearOf(results.lines),
          areas: [...areaPlans, ...(operations ? [operations] : [])].map((p) => ({
            key: reportKey(p),
            name: reportName(p),
            ...(byReport.get(reportKey(p)) ?? { program_service_cents: 0, program_cents: 0 }),
          })),
        }}
        positions={inputs.operations?.positions.map((p) => p.key) ?? []}
      />
    );
  }
  if (report === "calendar") {
    return (
      <CalendarReport
        areas={plans
          .filter((m) => m.kind === "program_area")
          .map((m) => ({
            key: reportKey(m),
            name: reportName(m),
            blocks: inputs.schedule[reportKey(m)] ?? [],
            offerings: inputs.offerings[reportKey(m)] ?? [],
          }))}
        closedDays={inputs.operations?.closedDays ?? []}
        warnings={warnings}
      />
    );
  }
  if (report === "rates") {
    return inputs.operations ? (
      <RatesReport assumptions={inputs.operations} storage={storageOf(results.lines, plans)} warnings={warnings} />
    ) : (
      <p className="text-sm text-muted-foreground">This Financial Plan has no Operations Plan yet.</p>
    );
  }
  if (report === "non-program") {
    return (
      <OperationsReport
        year={nonProgramOf(results.lines, (id) => keyOf(id) === "non-program")}
        warnings={warnings}
        mtdc={
          results.indirect && {
            costs: mtdcCostsOf(results.lines, (id) => keyOf(id) !== "non-program"),
            totals: results.indirect,
          }
        }
      />
    );
  }
  if (report === "fundraising") {
    return (
      <FundraisingCapitalReport
        fundraising={fundraisingOf(results.lines)}
        capital={capitalList(results, inputs.capital)}
        warnings={warnings}
      />
    );
  }
  const area = plans.find((p) => p.kind === "program_area" && reportKey(p) === report)!;
  const own = offerings[report] ?? [];
  const areaLines = results.lines.filter((l) => l.plan === area.id);
  return (
    <AreaReport
      area={reportName(area)}
      explained={pnlRows(results.pnl)}
      notes={area.notes ?? null}
      warnings={warnings}
      lines={withBonusesExplained(areaLines, own, results.bonuses)}
      programs={inputs.programs[report] ?? []}
      offerings={own}
      areaKey={report}
      schedule={inputs.schedule[report] ?? []}
      closedDays={inputs.operations?.closedDays ?? []}

      fixedCosts={inputs.fixedCosts[report] ?? []}
      staffTime={inputs.staffTime[report] ?? []}
      year={set.fiscal_year}
    />
  );
}

const reportRoute = getRouteApi("/plans/financial/$setId/$planId");

/**
 * A program area's report, with its calendar's day kept in the address. Choosing a day keeps the page where it is: the
 * router would scroll to the top of a new address.
 */
function AreaReport(
  props: Omit<ProgramAreaReportProps, "day" | "onDayChange" | "per" | "onPerChange" | "show" | "onShowChange">,
) {
  const { day, per, for: show } = reportRoute.useSearch();
  const navigate = reportRoute.useNavigate();
  return (
    <ProgramAreaReport
      {...props}
      day={day ?? null}
      onDayChange={(next) => void navigate({ search: (s) => ({ ...s, day: next }), replace: true, resetScroll: false })}
      per={per ?? "overall"}
      onPerChange={(next) =>
        void navigate({
          search: (s) => ({ ...s, per: next === "overall" ? undefined : next }),
          replace: true,
          resetScroll: false,
        })
      }
      show={show ?? null}
      onShowChange={(next) =>
        void navigate({ search: (s) => ({ ...s, for: next ?? undefined }), replace: true, resetScroll: false })
      }
    />
  );
}

const overviewRoute = getRouteApi("/plans/financial/$setId/");

/** The Overview, with whether Programs shows its money in all, or for each participant or hour, in the address. */
function Overview(props: Omit<OverviewReportProps, "per" | "onPerChange">) {
  const { per } = overviewRoute.useSearch();
  const navigate = overviewRoute.useNavigate();
  return (
    <OverviewReport
      {...props}
      per={per ?? "overall"}
      onPerChange={(next) =>
        void navigate({
          search: (s) => ({ ...s, per: next === "overall" ? undefined : next }),
          replace: true,
          resetScroll: false,
        })
      }
    />
  );
}

/** The Calendar, with its day kept in the address. */
function CalendarReport(props: Pick<PlanCalendarProps, "areas" | "closedDays" | "warnings">) {
  const { day } = reportRoute.useSearch();
  const navigate = reportRoute.useNavigate();
  return (
    <PlanCalendar
      {...props}
      dayHeading="h2"
      day={day ?? null}
      onDayChange={(next) => void navigate({ search: (s) => ({ ...s, day: next }), replace: true, resetScroll: false })}
    />
  );
}

/**
 * The plan's buttons: edit its name and note, duplicate it, save a checkpoint, freeze it, and make it active from a
 * date. A draft started from a checkpoint whose draft is active can take its place, for a Plan Admin.
 */
function Actions({ plan }: { plan: FinancialPlan }) {
  const session = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [started, setStarted] = useState<{ id: string; name: string } | null>(null);
  const permissions = session.kind === "signed-in" ? session.permissions : undefined;
  const canAdmin = canAdminPlans(permissions);
  const { set } = plan;
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["financial-plans"] }),
      queryClient.invalidateQueries({ queryKey: ["plan-inputs", set.id] }),
    ]);
  const open = (id: string) => navigate({ to: "/plans/financial/$setId", params: { setId: id } });
  // The draft a checkpoint recovers, while it's active or will be.
  const replaced =
    set.status === "checkpoint" && set.parent && plan.parentInForce && plan.parentInForce.when !== "past"
      ? { ...set.parent, from: plan.parentInForce.from }
      : null;
  return (
    <>
      <FinancialPlanActions
        set={set}
        canEdit={canUpdateFields(permissions, "financial_plans", ["name", "note"])}
        canCreate={canWrite(permissions, "financial_plans", "create")}
        canAdmin={canAdmin}
        onEdit={async ({ name, note }) => {
          await updateFinancialPlan(set.id, { name, note });
          await refresh();
        }}
        onStart={async (details) => {
          const id = await startFinancialPlan(plan, details);
          await refresh();
          if (canAdmin && replaced) {
            setStarted({ id, name: details.name });
            return;
          }
          await open(id);
        }}
        onCheckpoint={async (note) => {
          await saveCheckpoint(set.id, note);
          await queryClient.invalidateQueries({ queryKey: checkpointsQuery(set.id).queryKey });
        }}
        onFreeze={async () => {
          await updateFinancialPlan(set.id, { status: "frozen" });
          await refresh();
        }}
        onActivate={async (date) => {
          await updateFinancialPlan(set.id, { effective_from: date });
          await refresh();
        }}
      />
      {replaced && started && (
        <MoveActiveDialog
          from={replaced.name}
          to={started.name}
          date={replaced.from}
          open
          onOpenChange={(next) => {
            if (!next) {
              setStarted(null);
              void open(started.id);
            }
          }}
          onMove={async () => {
            await moveActiveDate(replaced.id, started.id, replaced.from);
            await refresh();
          }}
        />
      )}
    </>
  );
}
