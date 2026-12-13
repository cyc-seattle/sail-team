import type { OperationsInputs } from "@/model/inputs";
import type { PlanWarning, StorageCost } from "@/model/reports";
import { OperationsInputsView } from "../inputs";
import { StorageReport } from "./storage-report";

/** The Operations Plan's inputs, which every plan in a Financial Plan uses and only a Plan Admin changes, and what storage costs. */
export function RatesReport({
  inputs,
  storage,
  warnings = [],
}: {
  inputs: OperationsInputs;
  storage: StorageCost[];
  /** Every warning in the Financial Plan; each shows on the row it names. */
  warnings?: PlanWarning[];
}) {
  return <OperationsInputsView inputs={inputs} warnings={warnings} storage={<StorageReport costs={storage} />} />;
}
