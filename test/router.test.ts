import { createMemoryHistory, isRedirect } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { makeRouter } from "../src/router.ts";
import { Route as planRoute } from "../src/routes/plans/$planId/index.tsx";
import { Route as clubPlanRoute } from "../src/routes/plans/club/$setId/index.tsx";
import { Route as teamRoute } from "../src/routes/roster/$teamId.tsx";
import { Route as rostersRoute } from "../src/routes/rosters/index.tsx";

const resolve = (path: string) => {
  const router = makeRouter(createMemoryHistory({ initialEntries: [path] }));
  return router.matchRoutes(path).map((m) => m.routeId);
};

describe("the router", () => {
  it.each([
    ["/", "/"],
    ["/plans", "/plans/"],
    ["/roster", "/roster/"],
    ["/teams", "/teams/"],
    ["/teams/abc", "/teams/$teamId/"],
    ["/teams/abc/roster", "/teams/$teamId/roster"],
    ["/plans/financial/abc", "/plans/financial/$setId/"],
    ["/plans/financial/abc/def", "/plans/financial/$setId/$planId"],
    ["/roster/abc", "/roster/$teamId"],
    ["/plans/abc", "/plans/$planId/"],
    ["/plans/club/abc", "/plans/club/$setId/"],
  ])("serves %s with its page", (path, route) => {
    expect(resolve(path)).toEqual(["__root__", route]);
  });

  // router.load() doesn't follow a redirect outside a browser, so this calls the route's beforeLoad itself.
  it.each([
    ["/rosters, where the page used to be,", rostersRoute],
    ["a program area team's old page", teamRoute],
  ])("sends %s to /roster, which opens the person's own team's roster, keeping the search", (_, route) => {
    let thrown: unknown;
    try {
      (route.options.beforeLoad as (ctx: { search: object }) => void)({ search: { q: "kai" } });
    } catch (error) {
      thrown = error;
    }
    expect(isRedirect(thrown) && thrown.options).toMatchObject({ to: "/roster", search: { q: "kai" } });
  });

  it("sends a club plan's old address to its Financial Plan", () => {
    let thrown: unknown;
    try {
      (clubPlanRoute.options.beforeLoad as (ctx: { params: { setId: string } }) => void)({ params: { setId: "abc" } });
    } catch (error) {
      thrown = error;
    }
    expect(isRedirect(thrown) && [thrown.options.to, thrown.options.params]).toEqual([
      "/plans/financial/$setId",
      { setId: "abc" },
    ]);
  });

  it("sends a plan's old page, which plans no longer have, to the Financial Plans", () => {
    let thrown: unknown;
    try {
      (planRoute.options.beforeLoad as () => void)();
    } catch (error) {
      thrown = error;
    }
    expect(isRedirect(thrown) && thrown.options.to).toBe("/plans");
  });

  it("matches nothing but the root for a path it doesn't claim", () => {
    expect(resolve("/nowhere")).toEqual(["__root__"]);
  });
});
