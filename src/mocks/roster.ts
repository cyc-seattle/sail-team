// A made-up club's teams, for local work and tests. Never real club members.
import { planner } from "./fixtures";

const doublehanded = { id: "00000000-0000-4000-8000-000000000731", name: "Doublehanded" };
const singlehanded = { id: "00000000-0000-4000-8000-000000000732", name: "Singlehanded" };
const summer = { id: "00000000-0000-4000-8000-000000000733", name: "Summer" };

// The program groups, as a tree: Junior Race Teams, which isn't a race team, holds Doublehanded Race Team, with its
// pods, and Opti Race Team.
const group = (n: number, name: string, kind: "group" | "race_team", parent: string | null, sort: number) => ({
  id: `00000000-0000-4000-8000-00000000076${n}`,
  name,
  kind,
  parent_id: parent,
  sort,
  archived_at: null,
  website_slug: null as string | null,
});
const juniors = { ...group(0, "Junior Race Teams", "group", null, 1), website_slug: "race-teams" };
const dhTeam = {
  ...group(1, "Doublehanded Race Team", "race_team", juniors.id, 1),
  website_slug: "doublehanded-race-team",
};
const jPodGroup = group(2, "J-Pod", "race_team", dhTeam.id, 1);
const kPodGroup = group(3, "K-Pod", "race_team", dhTeam.id, 2);
const optiGroup = { ...group(4, "Opti Race Team", "race_team", juniors.id, 2), website_slug: "opti-race-team" };
const camps = { ...group(5, "Summer Camps", "group", null, 2), website_slug: "summer-camps" };
// An old team, archived, which no page shows.
const oldTeam = { ...group(6, "Laser Race Team", "race_team", juniors.id, 3), archived_at: "2025-12-01T00:00:00Z" };
const programGroups = [juniors, dhTeam, jPodGroup, kPodGroup, optiGroup, camps, oldTeam];

const googleGroup = (n: number, email: string, name: string) => ({
  id: `00000000-0000-4000-8000-00000000078${n}`,
  email,
  name,
});
const raceTeam = (n: number, of: (typeof programGroups)[number], google: ReturnType<typeof googleGroup> | null) => ({
  id: `00000000-0000-4000-8000-00000000077${n}`,
  program_group_id: of,
  google_group_id: google,
});
const raceTeams = [
  raceTeam(1, dhTeam, googleGroup(1, "doublehanded@example.org", "Doublehanded Race Team")),
  raceTeam(2, jPodGroup, googleGroup(2, "j-pod@example.org", "J-Pod")),
  raceTeam(3, kPodGroup, null),
  raceTeam(4, optiGroup, googleGroup(4, "opti-team@example.org", "Opti Race Team")),
  raceTeam(6, oldTeam, null),
];

const jPod = "00000000-0000-4000-8000-000000000701";
const camp = "00000000-0000-4000-8000-000000000702";
const kPod = "00000000-0000-4000-8000-000000000703";
const optiTeam = "00000000-0000-4000-8000-000000000704";
const jFall = "00000000-0000-4000-8000-000000000711";
const campSummer = "00000000-0000-4000-8000-000000000712";
const kFall = "00000000-0000-4000-8000-000000000713";
const optiFall = "00000000-0000-4000-8000-000000000714";
const jSpring = "00000000-0000-4000-8000-000000000718";
// Sign-ups that aren't on a team, so Household has more to show than the rosters do.
const clinic = "00000000-0000-4000-8000-000000000705";
const keelboat = "00000000-0000-4000-8000-000000000706";
const clinicWinter = "00000000-0000-4000-8000-000000000715";
const campLongAgo = "00000000-0000-4000-8000-000000000716";
const keelboatSpring = "00000000-0000-4000-8000-000000000717";

export const rosterIds = {
  doublehanded: dhTeam.id,
  jPod: jPodGroup.id,
  kPod: kPodGroup.id,
  opti: optiGroup.id,
  juniors: juniors.id,
  raceTeams: Object.fromEntries(raceTeams.map((t) => [t.program_group_id.name, t.id])),
  me: "00000000-0000-4000-8000-000000000721",
  child: "00000000-0000-4000-8000-000000000722",
  teammate: "00000000-0000-4000-8000-000000000723",
  teammateGuardian: "00000000-0000-4000-8000-000000000724",
  adultSailor: "00000000-0000-4000-8000-000000000725",
  coParent: "00000000-0000-4000-8000-000000000726",
  household: "00000000-0000-4000-8000-000000000741",
};

/** Each login's person, as `directus_users.person_id` links them. */
export const logins: Record<string, string> = { [planner.id]: rosterIds.me };

// Mia has three guardians, so a roster shows how several read.
const miasSecond = "00000000-0000-4000-8000-000000000727";
const miasThird = "00000000-0000-4000-8000-000000000728";

// Dates move with today, so the rosters stay current.
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

// The known schools a sailor's school is picked from.
const schools = Object.fromEntries(
  [
    "Ballard High School",
    "Eastlake High School",
    "Garfield High School",
    "Harbor View Middle School",
    "Lakeside Middle School",
    "Lincoln High School",
    "Roosevelt High School",
  ].map((name, i) => [name, { id: `00000000-0000-4000-8000-00000000050${i}`, name }]),
);

/** A picked school, as Directus returns `school_id` with its fields asked for. */
const picked = (name: string | null) => ({ school_id: name ? schools[name]! : null, school: null });

const person = (id: string, first: string, last: string, rest: Record<string, unknown> = {}) => ({
  id,
  first_name: first,
  last_name: last,
  email: null,
  phone: null,
  school_id: null,
  school: null,
  display_name: null,
  date_of_birth: null,
  household_id: null,
  share_contact: null,
  ...rest,
});

const program = (
  id: string,
  name: string,
  area: { id: string; name: string },
  programGroup: (typeof programGroups)[number] | null,
) => ({
  id,
  name,
  product_id: { id: `${id}-product`, program_area_id: area },
  program_group_id: programGroup,
});

// More made-up sailors, each with one guardian, so a team is long enough to see how it reads.
const more = [
  ["Mia", "Cleat", "Lakeside Middle School", "K"],
  ["Noor", "Jibe", "Lakeside Middle School", "K"],
  ["Theo", "Batten", "Eastlake High School", "K"],
  ["Ivy", "Gunwale", "Eastlake High School", "J"],
  ["Ola", "Tack", null, "J"],
  ["Sol", "Rudder", "Harbor View Middle School", "K"],
] as const;
const moreId = (i: number, guardian = false) => `00000000-0000-4000-8000-0000000008${guardian ? 5 : 0}${i}`;

export const rosterTables: Record<string, Record<string, unknown>[]> = {
  schools: Object.values(schools),
  program_groups: programGroups,
  race_teams: raceTeams,
  google_groups: raceTeams.flatMap((t) => (t.google_group_id ? [t.google_group_id] : [])),
  programs: [
    program(jPod, "J-Pod", doublehanded, jPodGroup),
    program(kPod, "K-Pod", doublehanded, kPodGroup),
    program(optiTeam, "Opti Race Team", singlehanded, optiGroup),
    program(camp, "Summer Camp", summer, camps),
    program(clinic, "Winter Race Clinic", singlehanded, null),
    program(keelboat, "Adult Keelboat Basics", summer, null),
  ],
  offerings: [
    { id: jFall, product_id: `${jPod}-product`, starts_on: day(-30), ends_on: day(40) },
    { id: jSpring, product_id: `${jPod}-product`, starts_on: day(100), ends_on: day(170) },
    { id: kFall, product_id: `${kPod}-product`, starts_on: day(-30), ends_on: day(40) },
    { id: optiFall, product_id: `${optiTeam}-product`, starts_on: day(-30), ends_on: day(40) },
    { id: campSummer, product_id: `${camp}-product`, starts_on: day(-120), ends_on: day(-110) },
    { id: clinicWinter, product_id: `${clinic}-product`, starts_on: day(60), ends_on: day(110) },
    { id: campLongAgo, product_id: `${camp}-product`, starts_on: day(-490), ends_on: day(-480) },
    { id: keelboatSpring, product_id: `${keelboat}-product`, starts_on: day(150), ends_on: day(180) },
  ],
  registrations: [
    { id: "r1", person_id: rosterIds.child, offering_id: jFall, status: "confirmed" },
    { id: "r2", person_id: rosterIds.teammate, offering_id: jFall, status: "confirmed" },
    { id: "r3", person_id: rosterIds.adultSailor, offering_id: kFall, status: "confirmed" },
    { id: "r4", person_id: rosterIds.child, offering_id: campSummer, status: "confirmed" },
    { id: "r5", person_id: rosterIds.teammate, offering_id: optiFall, status: "confirmed" },
    { id: "r6", person_id: rosterIds.child, offering_id: clinicWinter, status: "waitlist" },
    { id: "r7", person_id: rosterIds.child, offering_id: campLongAgo, status: "confirmed" },
    { id: "r8", person_id: rosterIds.child, offering_id: kFall, status: "cancelled" },
    { id: "r9", person_id: rosterIds.me, offering_id: keelboatSpring, status: "confirmed" },
    { id: "r20", person_id: rosterIds.coParent, offering_id: keelboatSpring, status: "confirmed" },
    ...more.map(([, , , pod], i) => ({
      id: `r${10 + i}`,
      person_id: moreId(i),
      offering_id: pod === "J" ? jFall : kFall,
      status: "confirmed",
    })),
  ],
  contacts: [
    { subject_id: rosterIds.child, contact_id: rosterIds.me, relationship_type: "guardian" },
    { subject_id: rosterIds.child, contact_id: rosterIds.coParent, relationship_type: "guardian" },
    { subject_id: rosterIds.teammate, contact_id: rosterIds.teammateGuardian, relationship_type: "guardian" },
    ...more.map((_, i) => ({ subject_id: moreId(i), contact_id: moreId(i, true), relationship_type: "guardian" })),
    { subject_id: moreId(0), contact_id: miasSecond, relationship_type: "guardian" },
    { subject_id: moreId(0), contact_id: miasThird, relationship_type: "guardian" },
  ],
  people: [
    person(rosterIds.me, planner.first_name!, planner.last_name!, {
      email: planner.email,
      phone: "+1 206 555 0110",
      share_contact: true,
      household_id: rosterIds.household,
    }),
    person(rosterIds.coParent, "Sam", "Tiller", {
      email: "sam@example.org",
      phone: "+1 206 555 0111",
      household_id: rosterIds.household,
    }),
    person(rosterIds.child, "Ada", "Tiller", {
      ...picked("Lakeside Middle School"),
      display_name: "Addie Tiller",
      date_of_birth: "2013-05-01",
      household_id: rosterIds.household,
    }),
    person(miasSecond, "Jordan", "Cleat"),
    person(miasThird, "Sam", "Rivera", { email: "sam.rivera@example.org", share_contact: true }),
    person(rosterIds.teammate, "Kai", "Halyard", picked("Harbor View Middle School")),
    person(rosterIds.teammateGuardian, "Lee", "Halyard"),
    person(rosterIds.adultSailor, "Ren", "Mainsheet", {
      email: "ren@example.org",
      phone: "+1 206 555 0177",
      share_contact: true,
    }),
    ...more.flatMap(([first, last, school], i) => [
      person(moreId(i), first, last, picked(school)),
      person(moreId(i, true), i % 2 ? "Jo" : "Alex", last, {
        ...(i % 2 === 0 && { email: `${last.toLowerCase()}@example.org`, phone: `+1 206 555 01${50 + i}` }),
      }),
    ]),
  ],
};

// A household holds its members, as Directus returns them for `members.*`. They're the same rows as `people`, so a
// change to one shows in both.
rosterTables["households"] = [
  {
    id: rosterIds.household,
    share_contact: true,
    members: rosterTables["people"]!.filter((p) => p["household_id"] === rosterIds.household),
  },
];
