import { describe, expect, it } from "vitest";
import { pageTitle } from "../src/model/page-title.ts";

describe("pageTitle", () => {
  it.each([
    [[], "CYC Sail Team"],
    [["Planning"], "Planning | CYC Sail Team"],
    [["Planning", "2027 Plan"], "Planning > 2027 Plan | CYC Sail Team"],
    [["Planning", "2027 Plan", "Calendar"], "Planning > 2027 Plan > Calendar | CYC Sail Team"],
  ])("names %j", (path, title) => {
    expect(pageTitle(path)).toBe(title);
  });
});
