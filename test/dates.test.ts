import { describe, expect, it } from "vitest";
import { formatDate, formatRecent } from "../src/model/dates.ts";

describe("formatDate", () => {
  it("writes the date in Seattle's time", () => {
    expect(formatDate("2027-03-03T18:00:00Z")).toBe("March 3, 2027");
    // Early on March 4 in UTC is still March 3 in Seattle.
    expect(formatDate("2027-03-04T05:00:00Z")).toBe("March 3, 2027");
  });

  it("is empty for no timestamp", () => {
    expect(formatDate(null)).toBe("");
  });
});

describe("formatRecent", () => {
  // 1 AM in Seattle on February 24, already 9 AM in UTC.
  const now = new Date("2027-02-24T09:00:00Z");

  it.each([
    ["2027-02-24T08:12:00Z", "Today, 12:12 AM"],
    ["2027-02-24T07:40:00Z", "Yesterday, 11:40 PM"],
    ["2027-02-22T19:05:00Z", "Feb 22, 11:05 AM"],
  ])("says %s as %s", (timestamp, shown) => {
    expect(formatRecent(timestamp, now)).toBe(shown);
  });
});
