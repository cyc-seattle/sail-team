import type { Decorator } from "@storybook/react-vite";
import { useState } from "react";
import { ApplyBar, type ApplyStatus } from "../src/components/plans/apply-bar";
import { PlanEditingProvider, type PlanEditing } from "../src/components/plans/plan-editing";
import { countHeld, heldErrors, hold, withoutRows, type HeldEdits } from "../src/model/held-edits";

/** Staff levels to choose from, as an Operations Plan sets them. */
export const storyStaffLevels = [
  { id: "junior-instructor", name: "Junior Instructor" },
  { id: "instructor", name: "Instructor" },
  { id: "senior-instructor", name: "Senior Instructor" },
  { id: "coach", name: "Coach" },
];

/**
 * Renders a story as a Plan Writer sees a draft's report, `can` changing what they may change, with the bar at its foot.
 * Apply holds nothing and saves nothing; notes are kept only in the story.
 */
export function withPlanEditing(can: Partial<PlanEditing["can"]> = {}): Decorator {
  return (Story) => {
    const [edits, setEdits] = useState<HeldEdits>({});
    const [status, setStatus] = useState<ApplyStatus>({ kind: "idle" });
    const editing: PlanEditing = {
      edits,
      hold: (ref, was, value, error) => setEdits((prev) => hold(prev, ref, was, value, error)),
      drop: (table, id) => setEdits((prev) => withoutRows(prev, table, [id])),
      staffLevels: storyStaffLevels,
      can: {
        settings: true,
        bonuses: false,
        fixedCosts: true,
        staffTime: true,
        offerings: true,
        rates: false,
        levelRates: false,
        salariedHours: false,
        addSalariedHours: false,
        removeSalariedHours: false,
        payrollTaxes: false,
        charges: false,
        providerRates: false,
        boatRates: false,
        closedDays: false,
        positions: false,
        ...can,
      },
      saveAreaNotes: async () => {},
      saveProgramNotes: async () => {},
    };
    return (
      <PlanEditingProvider value={editing}>
        <Story />
        <ApplyBar
          count={countHeld(edits)}
          errors={heldErrors(edits)}
          status={status}
          onApply={() => {
            setEdits({});
            setStatus({ kind: "recalculating" });
          }}
          onDiscard={() => setEdits({})}
        />
      </PlanEditingProvider>
    );
  };
}
