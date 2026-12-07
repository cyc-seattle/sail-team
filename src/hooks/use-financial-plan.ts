import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { financialPlanQuery, planStampQuery } from "@/directus/financial-plans";
import { changedSince, refreshEvery, stuckAfterMs } from "@/model/financial-plans";

/**
 * A Financial Plan, read again, with its inputs, whenever platform calculates its numbers again, and whether they've
 * been missing long enough to say they couldn't be calculated. Only when they were calculated is checked every few
 * seconds (cyc-seattle/platform#426).
 */
export function useFinancialPlan(setId: string) {
  const queryClient = useQueryClient();
  const [stuck, setStuck] = useState(false);
  const { data, dataUpdatedAt } = useSuspenseQuery(financialPlanQuery(setId));
  const every = refreshEvery(data, stuck);
  const stamp = useQuery({
    ...planStampQuery(setId),
    enabled: every !== false,
    refetchInterval: (q) => (q.state.status === "error" ? false : every),
  });
  const changed = !!data && changedSince(data, dataUpdatedAt, { value: stamp.data, readAt: stamp.dataUpdatedAt });
  useEffect(() => {
    if (!changed) {
      return;
    }
    void queryClient.invalidateQueries({ queryKey: financialPlanQuery(setId).queryKey, exact: true });
    void queryClient.invalidateQueries({ queryKey: ["plan-inputs", setId] });
  }, [changed, queryClient, setId]);
  const missing = !!data && !data.results;
  useEffect(() => {
    if (!missing) {
      return;
    }
    const timer = setTimeout(() => setStuck(true), stuckAfterMs);
    return () => {
      clearTimeout(timer);
      setStuck(false);
    };
  }, [missing, setId]);
  return { data, stuck: missing && stuck };
}
