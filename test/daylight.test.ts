import { describe, expect, it } from "vitest";
import { daylightOn, formatMinutes } from "../src/model/daylight.ts";

const shown = (date: string) => {
  const d = daylightOn(date);
  return [d.nauticalDawn, d.dawn, d.sunrise, d.sunset, d.dusk, d.nauticalDusk].map(formatMinutes);
};

describe("daylightOn", () => {
  it("gives a day's nautical and civil dawn, sunrise, sunset, and civil and nautical dusk at CSC, in Seattle's time", () => {
    expect(shown("2027-06-21")).toEqual(["3:33 AM", "4:30 AM", "5:11 AM", "9:11 PM", "9:52 PM", "10:49 PM"]);
    expect(shown("2027-12-21")).toEqual(["6:39 AM", "7:19 AM", "7:55 AM", "4:20 PM", "4:56 PM", "5:35 PM"]);
  });

  it("moves an hour when daylight saving time starts", () => {
    expect(shown("2027-03-13")).toEqual(["5:20 AM", "5:56 AM", "6:26 AM", "6:12 PM", "6:42 PM", "7:18 PM"]);
    expect(shown("2027-03-14")).toEqual(["6:18 AM", "6:54 AM", "7:24 AM", "7:13 PM", "7:44 PM", "8:20 PM"]);
  });
});
