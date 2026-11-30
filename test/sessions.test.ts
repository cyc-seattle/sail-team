import { describe, expect, it } from "vitest";
import {
  addRegistrations,
  clubspotSessionLabel,
  freeClubspotSessions,
  sessionLabel,
  sessionsIn,
  sortCamps,
  spanOf,
  type CatalogSession,
  type ClubspotCamp,
  type SessionsData,
} from "../src/model/sessions.ts";

const camp = (id: string, start_date: string | null): ClubspotCamp => ({
  id,
  name: id,
  start_date,
  end_date: null,
  archived: false,
  registration_status: null,
  registration_closed: false,
});

const session = (
  id: string,
  starts_on: string,
  ends_on: string,
  clubspot_camp_id: string | null,
  fields: Partial<CatalogSession> = {},
): CatalogSession => ({
  id,
  name: id,
  starts_on,
  ends_on,
  clubspot_camp_id,
  clubspot_session_id: null,
  archived_at: null,
  ...fields,
});

const data: SessionsData = {
  camps: [camp("summer-2026", "2026-06-22"), camp("summer-2027", "2027-06-21"), camp("teams-2027", "2027-03-01")],
  sessions: [
    session("Week 10", "2027-08-23", "2027-08-27", "summer-2027"),
    session("Week 2", "2027-06-28", "2027-07-02", "summer-2027", { clubspot_session_id: "cs-2" }),
    session("Week 1", "2027-06-21", "2027-06-25", "summer-2027", { clubspot_session_id: "cs-1" }),
    session("Week 11", "2027-08-30", "2027-09-03", "summer-2027", { archived_at: "2026-11-01T00:00:00Z" }),
    session("Thanksgiving", "2027-11-26", "2027-11-28", null),
  ],
  clubspotSessions: [
    { id: "cs-2", camp_id: "summer-2027", name: "Week 2", start_date: "2027-06-28", end_date: "2027-07-02" },
    { id: "cs-1", camp_id: "summer-2027", name: "Week 1", start_date: "2027-06-21", end_date: "2027-06-25" },
    { id: "cs-3", camp_id: "summer-2027", name: "Week 3", start_date: "2027-07-05", end_date: "2027-07-09" },
    { id: "cs-x", camp_id: "other", name: "Elsewhere", start_date: null, end_date: null },
  ],
  classes: [],
};

describe("sessionsIn", () => {
  it("gives a camp's sessions by the day they start, leaving out archived ones unless asked", () => {
    expect(sessionsIn(data, "summer-2027", false).map((s) => s.name)).toEqual(["Week 1", "Week 2", "Week 10"]);
    expect(sessionsIn(data, "summer-2027", true).map((s) => s.name)).toEqual([
      "Week 1",
      "Week 2",
      "Week 10",
      "Week 11",
    ]);
  });

  it("gives the sessions in no camp yet for none", () => {
    expect(sessionsIn(data, null, false).map((s) => s.name)).toEqual(["Thanksgiving"]);
  });
});

describe("sortCamps", () => {
  it("puts the newest camp first", () => {
    expect(sortCamps(data.camps).map((c) => c.id)).toEqual(["summer-2027", "teams-2027", "summer-2026"]);
  });
});

describe("freeClubspotSessions", () => {
  it("offers the camp's sessions no other session links to, by date, keeping the session's own", () => {
    const week1 = data.sessions.find((s) => s.id === "Week 1")!;
    expect(freeClubspotSessions(data, "summer-2027", week1).map((c) => c.id)).toEqual(["cs-1", "cs-3"]);
    expect(freeClubspotSessions(data, "summer-2027", null).map((c) => c.id)).toEqual(["cs-3"]);
  });
});

describe("spanOf", () => {
  it("gives the first and last day of some sessions", () => {
    expect(spanOf(sessionsIn(data, "summer-2027", false))).toEqual({ from: "2027-06-21", to: "2027-08-27" });
    expect(spanOf([])).toEqual({ from: null, to: null });
  });
});

describe("labels and counts", () => {
  it("names a session with its dates", () => {
    expect(sessionLabel(data.sessions[0]!)).toBe("Week 10, Aug 23, 2027 to Aug 27, 2027");
  });

  it("names a Clubspot session by what Clubspot has", () => {
    expect(clubspotSessionLabel(data.clubspotSessions[3]!)).toBe("Elsewhere");
    expect(clubspotSessionLabel({ ...data.clubspotSessions[3]!, name: null })).toBe("Unnamed session");
  });

  it("adds registrations", () => {
    expect(addRegistrations({ confirmed: 3, waitlist: 1 }, { confirmed: 2, waitlist: 0 })).toEqual({
      confirmed: 5,
      waitlist: 1,
    });
  });
});
