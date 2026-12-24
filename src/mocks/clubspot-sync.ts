import type { ClubspotSyncInput } from "@/model/clubspot-sync";
import type { CatalogOffering } from "@/model/catalog";
import type { CatalogSession } from "@/model/sessions";

// Made up: 2027's summer, part linked to Clubspot. Week 1 matches one Clubspot session, Week 2 is linked but Guppies
// isn't, an adult week matches a session in two camps, and Week 3 isn't in Clubspot yet.

const session = (id: string, name: string, starts_on: string, ends_on: string, linked: string | null = null) =>
  ({
    id,
    name,
    starts_on,
    ends_on,
    clubspot_camp_id: linked ? "summer-2027" : null,
    clubspot_session_id: linked,
    archived_at: null,
  }) satisfies CatalogSession;

const offering = (id: string, product_id: string, session_id: string, clubspot_class_id: string | null = null) =>
  ({
    id,
    name: null,
    product_id,
    starts_on: null,
    ends_on: null,
    price_cents: 67_500,
    capacity: 12,
    archived_at: null,
    session_id,
    clubspot_class_id,
  }) satisfies CatalogOffering;

const camp = (id: string, name: string, archived = false) => ({
  id,
  name,
  start_date: null,
  end_date: null,
  archived,
  registration_status: "scheduled" as const,
  registration_closed: false,
});

export const clubspotSync: ClubspotSyncInput = {
  year: 2027,
  sessions: [
    session("w1", "Week 1", "2027-06-21", "2027-06-25"),
    session("w2", "Week 2", "2027-06-28", "2027-07-02", "cs-w2"),
    session("w3", "Week 3", "2027-07-05", "2027-07-09"),
    session("alts-1", "Session 1", "2027-04-20", "2027-05-13"),
  ],
  offerings: [
    offering("guppies-1", "guppies", "w1"),
    offering("teens-1", "teens", "w1"),
    offering("guppies-2", "guppies", "w2"),
    offering("teens-2", "teens", "w2", "teens"),
    offering("guppies-3", "guppies", "w3"),
    offering("alts-1", "alts", "alts-1"),
  ],
  products: [
    { id: "guppies", name: "Guppies", program_area_id: "summer" },
    { id: "teens", name: "Teen Adventure", program_area_id: "summer" },
    { id: "alts", name: "Adult Learn to Sail", program_area_id: "adult" },
  ],
  areas: [
    { id: "summer", name: "Summer" },
    { id: "adult", name: "Adult" },
  ],
  camps: [
    camp("summer-2027", "2027 Summer Sailing Camps"),
    camp("summer-2026", "2026 Summer Sailing Camps", true),
    camp("alts-2027", "2027 Adult Learn to Sail"),
    camp("alts-2027-private", "2027 Adult Learn to Sail (Private)"),
  ],
  clubspotSessions: [
    { id: "cs-w1", camp_id: "summer-2027", name: "Week 1", start_date: "2027-06-21", end_date: "2027-06-25" },
    { id: "cs-w2", camp_id: "summer-2027", name: "Week 2", start_date: "2027-06-28", end_date: "2027-07-02" },
    { id: "old-w1", camp_id: "summer-2026", name: "Week 1", start_date: "2027-06-21", end_date: "2027-06-25" },
    { id: "cs-alts-1", camp_id: "alts-2027", name: "Session 1", start_date: "2027-04-20", end_date: "2027-05-13" },
    { id: "cs-alts-p", camp_id: "alts-2027-private", name: "April", start_date: "2027-04-20", end_date: "2027-05-13" },
  ],
  classes: [
    { id: "guppies", camp_id: "summer-2027", name: "Guppies" },
    { id: "guppies-am", camp_id: "summer-2027", name: "Guppies AM" },
    { id: "teens", camp_id: "summer-2027", name: "Teen Adventure" },
    { id: "alts", camp_id: "alts-2027", name: "Adult Learn to Sail" },
  ],
  offered: new Set(["cs-w1|guppies", "cs-w1|teens", "cs-w2|guppies", "cs-w2|teens", "cs-alts-1|alts"]),
};
