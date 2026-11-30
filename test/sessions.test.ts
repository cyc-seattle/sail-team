import { describe, expect, it } from "vitest";
import { compare } from "../src/model/offering-checks.ts";
import {
  addRegistrations,
  campStatus,
  registrationBar,
  registrationState,
  sortCamps,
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

describe("sortCamps", () => {
  it("puts the newest camp first", () => {
    expect(sortCamps(data.camps).map((c) => c.id)).toEqual(["summer-2027", "teams-2027", "summer-2026"]);
  });
});

describe("compare", () => {
  const offering = { price_cents: 39_500, capacity: 12 };
  const session = data.sessions.find((s) => s.id === "Week 1")!;
  const planned = {
    price_cents: 39_500,
    capacity: 12,
    session: { name: session.name, starts_on: session.starts_on, ends_on: session.ends_on },
  };
  const clubspot = {
    session: data.clubspotSessions.find((c) => c.id === "cs-1")!,
    class: { name: "Guppies" },
    offered: true,
    fee: 39_500,
    cap: 12,
  };

  it("finds nothing when the plan, the catalog and Clubspot agree", () => {
    expect(compare(offering, session, planned, clubspot)).toEqual({ fields: [], notes: [] });
  });

  it("puts each side's value beside the catalog's for a field that differs", () => {
    expect(compare(offering, session, { ...planned, price_cents: 41_000 }, { ...clubspot, cap: 10 }).fields).toEqual([
      { field: "price", values: { plan: "$410", catalog: "$395", clubspot: "$395" } },
      { field: "capacity", values: { plan: "12", catalog: "12", clubspot: "10" } },
    ]);
  });

  it("says what differs about the offering as a whole", () => {
    expect(compare(offering, session, undefined, { ...clubspot, class: null }).notes).toEqual([
      "Not in the active plan",
      "Not linked to a Clubspot class",
    ]);
    expect(compare(offering, session, planned, { ...clubspot, offered: false }).notes).toEqual([
      "Clubspot's Week 1 doesn't offer Guppies",
    ]);
  });

  it("compares nothing Clubspot doesn't say, nor anything with a side the person can't read", () => {
    expect(compare(offering, session, planned, { ...clubspot, fee: null, cap: null })).toEqual({
      fields: [],
      notes: [],
    });
    expect(compare({ price_cents: 1, capacity: 1 }, session, null, null)).toEqual({ fields: [], notes: [] });
  });
});

describe("registrationBar and registrationState", () => {
  it("lays the bar out on capacity, or on everyone when that's more", () => {
    expect(registrationBar({ confirmed: 6, waitlist: 2 }, 8)).toEqual({ within: 0.75, over: 0, waiting: 0.25 });
    expect(registrationBar({ confirmed: 12, waitlist: 3 }, 10)).toEqual({ within: 2 / 3, over: 2 / 15, waiting: 0.2 });
    expect(registrationBar({ confirmed: 5, waitlist: 0 }, null)).toEqual({ within: 0, over: 0, waiting: 0 });
  });

  it("calls out more confirmed than places, and a waitlist while places are left", () => {
    expect(registrationState({ confirmed: 13, waitlist: 0 }, 12)).toBe("over");
    expect(registrationState({ confirmed: 6, waitlist: 2 }, 8)).toBe("waiting");
    expect(registrationState({ confirmed: 8, waitlist: 2 }, 8)).toBe("ok");
    expect(registrationState({ confirmed: 5, waitlist: 1 }, null)).toBe("ok");
  });
});

describe("campStatus", () => {
  it("is Archived, Scheduled, Closed, or Open, in that order", () => {
    const c = data.camps[0]!;
    expect(campStatus({ ...c, archived: true, registration_status: "scheduled" })).toBe("Archived");
    expect(campStatus({ ...c, registration_status: "scheduled", registration_closed: true })).toBe("Scheduled");
    expect(campStatus({ ...c, registration_closed: true })).toBe("Closed");
    expect(campStatus({ ...c, registration_status: "closed" })).toBe("Closed");
    expect(campStatus(c)).toBe("Open");
  });
});

describe("addRegistrations", () => {
  it("adds two counts", () => {
    expect(addRegistrations({ confirmed: 3, waitlist: 1 }, { confirmed: 2, waitlist: 0 })).toEqual({
      confirmed: 5,
      waitlist: 1,
    });
  });
});
