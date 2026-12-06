import { QueryClient } from "@tanstack/react-query";
import { setupServer } from "msw/node";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { financialPlanQuery, planStampQuery, workOutAgain } from "../src/directus/financial-plans.ts";
import { handlers } from "../src/mocks/handlers.ts";
import { ids } from "../src/mocks/plans.ts";
import { changedSince } from "../src/model/financial-plans.ts";

vi.stubGlobal("window", { location: { hostname: "example.org" } });
const server = setupServer(...handlers("https://directus.example.org"));
const requests: string[] = [];
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
  server.events.on("request:start", ({ request }) => requests.push(new URL(request.url).pathname));
});
afterAll(() => server.close());

describe("checking whether an open draft has changed", () => {
  it("asks Directus once, for when its numbers were worked out", async () => {
    const client = new QueryClient();
    const plan = await client.fetchQuery(financialPlanQuery(ids.twoCoaches));
    requests.length = 0;
    const stamp = await client.fetchQuery(planStampQuery(ids.twoCoaches));
    expect(requests).toEqual(["/items/plan_results"]);
    expect(stamp).toBe(plan!.results!.calculated_at);
  });

  it("has nothing for a plan whose numbers are still being worked out", async () => {
    expect(await new QueryClient().fetchQuery(planStampQuery(ids.threeCoaches))).toBeNull();
  });

  it("sees a change made elsewhere, then goes quiet once the draft is read again", async () => {
    const client = new QueryClient();
    const read = async () => {
      const plan = await client.fetchQuery({ ...financialPlanQuery(ids.twoCoaches), staleTime: 0 });
      return { plan: plan!, readAt: client.getQueryState(financialPlanQuery(ids.twoCoaches).queryKey)!.dataUpdatedAt };
    };
    const check = async () => {
      const value = await client.fetchQuery({ ...planStampQuery(ids.twoCoaches), staleTime: 0 });
      return { value, readAt: client.getQueryState(planStampQuery(ids.twoCoaches).queryKey)!.dataUpdatedAt };
    };
    let { plan, readAt } = await read();
    expect(changedSince(plan, readAt, await check())).toBe(false);

    await workOutAgain(ids.twoCoaches);
    expect(changedSince(plan, readAt, await check())).toBe(true);

    ({ plan, readAt } = await read());
    expect(changedSince(plan, readAt, await check())).toBe(false);
    expect(changedSince(plan, readAt, await check())).toBe(false);
  });
});
