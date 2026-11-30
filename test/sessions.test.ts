import { describe, expect, it } from "vitest";
import {
  clubspotSessionLabel,
  freeCamps,
  freeClubspotSessions,
  sessionLabel,
  sessionsByForm,
  type CatalogSession,
  type RegistrationForm,
  type SessionsData,
} from "../src/model/sessions.ts";

const form = (id: string, opens_on: string | null, archived_at: string | null = null): RegistrationForm => ({
  id,
  name: id,
  opens_on,
  clubspot_camp_id: `camp-${id}`,
  archived_at,
});

const session = (
  id: string,
  starts_on: string,
  ends_on: string,
  registration_form_id: string | null,
  fields: Partial<CatalogSession> = {},
): CatalogSession => ({
  id,
  name: id,
  starts_on,
  ends_on,
  registration_form_id,
  clubspot_session_id: null,
  archived_at: null,
  ...fields,
});

const data: SessionsData = {
  forms: [form("summer-2026", "2026-01-15"), form("summer-2027", "2027-01-15"), form("clinics", null)],
  sessions: [
    session("Week 10", "2027-08-23", "2027-08-27", "summer-2027"),
    session("Week 2", "2027-06-28", "2027-07-02", "summer-2027", { clubspot_session_id: "cs-2" }),
    session("Week 1", "2027-06-21", "2027-06-25", "summer-2027", { clubspot_session_id: "cs-1" }),
    session("Week 11", "2027-08-30", "2027-09-03", "summer-2027", { archived_at: "2026-11-01T00:00:00Z" }),
    session("Last summer", "2026-06-22", "2026-06-26", "summer-2026"),
    session("Jan 9th - 10th", "2027-01-09", "2027-01-10", "clinics"),
    session("Thanksgiving", "2027-11-26", "2027-11-28", null),
  ],
  camps: [
    { id: "camp-summer-2027", name: "Summer 2027", start_date: "2027-06-21", end_date: "2027-09-03" },
    { id: "camp-new", name: "Adult 2027", start_date: "2027-04-01", end_date: null },
  ],
  clubspotSessions: [
    { id: "cs-2", camp_id: "camp-summer-2027", name: "Week 2", start_date: "2027-06-28", end_date: "2027-07-02" },
    { id: "cs-1", camp_id: "camp-summer-2027", name: "Week 1", start_date: "2027-06-21", end_date: "2027-06-25" },
    { id: "cs-3", camp_id: "camp-summer-2027", name: "Week 3", start_date: "2027-07-05", end_date: "2027-07-09" },
    { id: "cs-x", camp_id: "camp-other", name: "Elsewhere", start_date: null, end_date: null },
  ],
  classes: [],
};

const names = (groups: ReturnType<typeof sessionsByForm>) =>
  groups.map((g) => [g.form?.id ?? null, g.sessions.map((s) => s.name)]);

describe("sessionsByForm", () => {
  it("puts sessions under their form, newest form first, by the day they start, then those on none", () => {
    expect(names(sessionsByForm(data, "2026-11-30", { past: false, archived: false }))).toEqual([
      ["clinics", ["Jan 9th - 10th"]],
      ["summer-2027", ["Week 1", "Week 2", "Week 10"]],
      [null, ["Thanksgiving"]],
    ]);
  });

  it("shows past and archived sessions when asked", () => {
    const groups = sessionsByForm(data, "2026-11-30", { past: true, archived: true });
    expect(names(groups)).toContainEqual(["summer-2027", ["Week 1", "Week 2", "Week 10", "Week 11"]]);
    expect(names(groups)).toContainEqual(["summer-2026", ["Last summer"]]);
  });
});

describe("freeClubspotSessions", () => {
  it("offers the camp's sessions no other session links to, by date, keeping the session's own", () => {
    const week1 = data.sessions.find((s) => s.id === "Week 1")!;
    expect(freeClubspotSessions(data, "camp-summer-2027", week1).map((c) => c.id)).toEqual(["cs-1", "cs-3"]);
    expect(freeClubspotSessions(data, "camp-summer-2027", null).map((c) => c.id)).toEqual(["cs-3"]);
  });
});

describe("freeCamps", () => {
  it("offers the camps no other form links to", () => {
    expect(freeCamps(data, null).map((c) => c.id)).toEqual(["camp-new"]);
    expect(freeCamps(data, data.forms[1]!).map((c) => c.id)).toEqual(["camp-summer-2027", "camp-new"]);
  });
});

describe("labels", () => {
  it("names a session with its dates", () => {
    expect(sessionLabel(data.sessions[0]!)).toBe("Week 10, Aug 23, 2027 to Aug 27, 2027");
  });

  it("names a Clubspot session by what Clubspot has", () => {
    expect(clubspotSessionLabel(data.clubspotSessions[3]!)).toBe("Elsewhere");
    expect(clubspotSessionLabel({ ...data.clubspotSessions[3]!, name: null })).toBe("Unnamed session");
  });
});
