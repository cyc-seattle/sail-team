import { describe, expect, it } from "vitest";
import { canRead, canSeeTeams, canWrite } from "../src/directus/access.ts";
import { parentPermissions, plannerPermissions, teamPermissions } from "../src/mocks/fixtures.ts";

describe("canRead", () => {
  it("is true for a collection read in full or in part", () => {
    expect(canRead(plannerPermissions, "plans")).toBe(true);
    expect(canRead(parentPermissions, "people")).toBe(true);
  });

  it("is false for a collection the user can't read, or before permissions load", () => {
    expect(canRead(parentPermissions, "plans")).toBe(false);
    expect(canRead(undefined, "plans")).toBe(false);
  });
});

describe("canWrite", () => {
  it("is true for a Plan Writer starting or changing a Financial Plan", () => {
    expect(canWrite(plannerPermissions, "financial_plans", "create")).toBe(true);
    expect(canWrite(plannerPermissions, "financial_plans", "update")).toBe(true);
  });

  it("is false for a collection the user only reads, or before permissions load", () => {
    expect(canWrite(plannerPermissions, "accounts", "update")).toBe(false);
    expect(canWrite(undefined, "financial_plans", "create")).toBe(false);
  });
});

describe("canSeeTeams", () => {
  it("is true for a household on a team, who read the race teams", () => {
    expect(canSeeTeams(teamPermissions)).toBe(true);
  });

  it("is false for a household on no team, or before permissions load", () => {
    expect(canSeeTeams(parentPermissions)).toBe(false);
    expect(canSeeTeams(undefined)).toBe(false);
  });
});
