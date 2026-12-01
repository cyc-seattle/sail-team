// Made-up crew, for local work and tests. Never real club data.
import { catalogTables } from "./catalog";
import { ids, staffLevels } from "./plans";
import { rosterIds, rosterTables } from "./roster";

type Row = Record<string, unknown>;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// Dates move with today, so what's current and what's expiring stay that way.
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

const qualification = (name: string) => catalogTables["qualifications"]!.find((q) => q["name"] === name)!["id"];
const level1 = qualification("US Sailing Level 1");
const level2 = qualification("US Sailing Level 2");
const firstAid = qualification("First Aid and CPR");
const safeSport = qualification("SafeSport");

const raceTeam = (name: string) => rosterIds.raceTeams[name]!;
const summer = ids.summer;

const people: Row[] = [
  ["Alex", "Rivera"],
  ["Sam", "Chen"],
  ["Priya", "Patel"],
  ["Jordan", "Lee"],
  ["Casey", "Nguyen"],
  ["Morgan", "Park"],
  ["Taylor", "Brooks"],
  ["Riley", "Kim"],
  ["Pat", "Doe"],
  // In People, not yet on Crew, to add.
  ["Quinn", "Okafor"],
  ["Drew", "Santos"],
].map(([first, last], i) => ({
  id: id(9700 + i),
  first_name: first,
  last_name: last,
  email: `${first!.toLowerCase()}.${last!.toLowerCase()}@example.org`,
  phone: null,
  school_id: null,
  school: null,
  display_name: null,
  date_of_birth: null,
  household_id: null,
  share_contact: null,
}));
const person = (first: string) => people.find((p) => p["first_name"] === first)!;

// The lists on Our Crew.
const section = (n: number, title: string) => ({ id: id(9780 + n), title, sort: n });
const sections: Row[] = [
  section(1, "Staff"),
  section(2, "Doublehanded Coaches"),
  section(3, "Singlehanded Coaches"),
  section(4, "Instructors"),
  section(5, "Volunteers"),
];
const sectionId = (title: string) => sections.find((s) => s["title"] === title)!["id"];
const groupId = (name: string) => rosterTables["program_groups"]!.find((g) => g["name"] === name)!["id"];

let listings = 0;
/** On the lists on Our Crew and the program groups' pages named. */
const on = (...lists: string[]): Row[] =>
  lists.map((list) => {
    const isSection = sections.some((s) => s["title"] === list);
    return {
      id: id(9870 + listings++),
      section_id: isSection ? sectionId(list) : null,
      program_group_id: isSection ? null : groupId(list),
    };
  });

const member = (n: number, first: string, profile: Row = {}): Row => ({
  id: id(9720 + n),
  person_id: person(first),
  website_bio: null,
  website_photo: null,
  website_lists: [],
  ...profile,
});

const members: Row[] = [
  member(0, "Alex", {
    website_bio: "Alex has run CSC's sailing programs since 2019, after a decade coaching high school teams.",
    website_photo: id(9790),
    website_lists: on("Staff"),
  }),
  member(1, "Sam", { website_lists: on("Volunteers") }),
  member(2, "Priya", {
    website_bio: "Priya has coached the race team since 2023.",
    website_photo: id(9791),
    website_lists: on("Singlehanded Coaches", "Opti Race Team"),
  }),
  member(3, "Jordan"),
  member(4, "Casey"),
  member(5, "Morgan"),
  member(6, "Taylor", { website_lists: on("Staff") }),
  member(7, "Riley", { website_lists: on("Doublehanded Coaches", "Instructors", "Doublehanded Race Team") }),
  member(8, "Pat", { website_lists: on("Volunteers") }),
];
const memberId = (first: string) => members.find((m) => (m["person_id"] as Row)["first_name"] === first)!["id"];

const position = (n: number, name: string, needs: unknown[], description: string | null = null) => ({
  id: id(9740 + n),
  name,
  description,
  qualifications: needs.map((q, i) => ({ id: id(9760 + n * 5 + i), qualification_id: q })),
});

const positions: Row[] = [
  position(0, "Sailing Director", [firstAid, safeSport], "Runs every program. Hired by the CSC Board."),
  position(1, "Treasurer", [], "Keeps the books and the budget. Elected by the CSC Board, even years."),
  position(2, "Director 1A", [], "A seat on the CSC Board. Elected by members, odd years."),
  position(3, "Director 2A", []),
  position(4, "Head Coach", [firstAid, safeSport, level2]),
  position(5, "Sailing Instructor", [firstAid, safeSport, level1]),
  position(6, "Parent Coordinator", [safeSport], "Helps a team's coach with families, travel, and food."),
  position(7, "Area Director", [firstAid], "Runs one program area, such as Summer."),
];
const positionId = (name: string) => positions.find((p) => p["name"] === name)!["id"];

let terms = 0;
const term = (first: string, name: string, rest: Row = {}): Row => ({
  id: id(9800 + terms++),
  crew_member_id: memberId(first),
  position_id: positionId(name),
  race_team_id: null,
  program_area_id: null,
  starts_on: null,
  ends_on: null,
  note: null,
  staff_level_id: null,
  hourly_rate_cents: null,
  profit_share: false,
  ...rest,
});

const coach = id(98);
const instructor = id(95);

const crewTerms: Row[] = [
  term("Alex", "Sailing Director", { starts_on: "2019-03-01" }),
  term("Sam", "Treasurer", { starts_on: "2024-01-01", ends_on: "2026-12-31" }),
  term("Priya", "Head Coach", { starts_on: "2025-03-01", staff_level_id: id(99), profit_share: true }),
  term("Priya", "Parent Coordinator", { race_team_id: raceTeam("Opti Race Team") }),
  term("Priya", "Sailing Instructor", {
    starts_on: "2023-06-01",
    ends_on: "2025-02-28",
    staff_level_id: instructor,
  }),
  term("Jordan", "Sailing Instructor", { starts_on: "2026-06-01", staff_level_id: instructor }),
  term("Casey", "Parent Coordinator", { race_team_id: raceTeam("Doublehanded Race Team") }),
  term("Morgan", "Sailing Instructor", {
    starts_on: "2024-06-01",
    ends_on: day(-21),
    staff_level_id: coach,
    hourly_rate_cents: 3200,
    note: "Moved away.",
  }),
  term("Taylor", "Area Director", { program_area_id: summer, starts_on: "2025-01-01", staff_level_id: id(99) }),
  term("Riley", "Sailing Instructor", { starts_on: "2025-06-01", staff_level_id: instructor }),
  term("Pat", "Director 1A", { starts_on: "2024-07-01", ends_on: "2027-06-30" }),
  term("Riley", "Head Coach", { race_team_id: raceTeam("Doublehanded Race Team"), starts_on: "2026-03-01" }),
  term("Pat", "Parent Coordinator", { race_team_id: raceTeam("J-Pod"), starts_on: "2026-09-01" }),
  // Ended, so the team's page leaves it out.
  term("Jordan", "Parent Coordinator", {
    race_team_id: raceTeam("Doublehanded Race Team"),
    starts_on: "2025-09-01",
    ends_on: "2026-06-30",
  }),
];

let held = 0;
const holds = (
  first: string,
  qualificationId: unknown,
  earned: string,
  expires: string | null,
  note: string | null = null,
) => ({
  id: id(9850 + held++),
  crew_member_id: memberId(first),
  qualification_id: qualificationId,
  earned_on: earned,
  expires_on: expires,
  note,
});

const crewQualifications: Row[] = [
  holds("Alex", firstAid, day(-300), day(430)),
  holds("Alex", safeSport, day(-200), day(165)),
  holds("Priya", firstAid, day(-678), day(52), "Red Cross, certificate 4471-002"),
  holds("Priya", safeSport, day(-79), day(286)),
  holds("Priya", level2, "2022-05-14", null),
  holds("Jordan", firstAid, day(-100), day(630)),
  holds("Jordan", level1, "2026-05-02", null),
  holds("Jordan", safeSport, day(-400), day(-35)),
  holds("Morgan", firstAid, day(-500), day(230)),
  holds("Taylor", firstAid, day(-30), day(700)),
  // Level 2 meets Level 1 too.
  holds("Riley", level2, "2024-08-20", null),
  holds("Riley", firstAid, day(-60), day(670)),
  holds("Riley", safeSport, day(-60), day(305)),
];

/** Crew's tables, as Directus returns them. People are the rosters' and these, as one table. */
export const crewTables: Record<string, Row[]> = {
  people: [...rosterTables["people"]!, ...people],
  crew_members: members,
  crew_positions: positions,
  crew_terms: crewTerms,
  crew_qualifications: crewQualifications,
  website_crew_sections: sections,
  // Senior Instructor is archived, so the picker leaves it out.
  staff_levels: staffLevels.map((l) => ({
    ...l,
    archived_at: l.name === "Senior Instructor" ? "2026-01-01T00:00:00Z" : null,
  })),
};

/** A made-up photo for any file id, so `mise run dev` shows one where a crew member has it. */
export function photo(fileId: string): string {
  const hue = [...fileId].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="hsl(${hue} 40% 70%)"/><circle cx="60" cy="46" r="22" fill="hsl(${hue} 30% 45%)"/><rect x="24" y="76" width="72" height="44" rx="36" fill="hsl(${hue} 30% 45%)"/></svg>`;
}
