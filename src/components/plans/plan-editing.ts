import { createContext, useContext } from "react";
import type { FieldRef, HeldEdits, HeldTable, HeldValue } from "@/model/held-edits";

/**
 * What a report may change, a Program Plan's or Assumptions, and the changes held until Apply. Without it, the report
 * is read only.
 */
export interface PlanEditing {
  edits: HeldEdits;
  hold: (ref: FieldRef, was: HeldValue, value: HeldValue, error?: string) => void;
  /** Lets go of every change held on one row, such as a row added and not wanted after all. */
  drop: (table: HeldTable, id: string) => void;
  /** The Operations Plan's staff levels, to choose from. */
  staffLevels: { id: string; name: string }[];
  /** Which values the person may change. */
  can: {
    settings: boolean;
    fixedCosts: boolean;
    staffTime: boolean;
    offerings: boolean;
    /** The Operations Plan's rates, on Assumptions. */
    rates: boolean;
    /** Each bonus's rates for each program, on Assumptions. */
    bonuses: boolean;
    /** Each salaried position's pay, on Assumptions. */
    positions: boolean;
    /** The rest of the Operations Plan's inputs, on Assumptions. */
    levelRates: boolean;
    /** Each salaried position's hours, what they're charged to, and the position. */
    salariedHours: boolean;
    addSalariedHours: boolean;
    removeSalariedHours: boolean;
    payrollTaxes: boolean;
    charges: boolean;
    boatRates: boolean;
    /** What each boat provider's boats cost a day, by class. */
    providerRates: boolean;
    closedDays: boolean;
  };
  /** Saves the area's notes, or a program's by its row's id, as soon as they're written; absent when they can't be. */
  saveAreaNotes?: ((notes: string[]) => Promise<void>) | undefined;
  saveProgramNotes?: ((id: string, notes: string[]) => Promise<void>) | undefined;
}

const EditingContext = createContext<PlanEditing | null>(null);

export const PlanEditingProvider = EditingContext.Provider;

/** What may be changed on this report, or null when it's read only. */
export const usePlanEditing = () => useContext(EditingContext);
