// Made-up catalog details, for local work and tests. Never real club data.
import { tables } from "./plans";
import { rosterTables } from "./roster";

type Row = Record<string, unknown>;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Where each account goes on Form 990, by number. */
const form990: Record<string, [string, string]> = {
  "4100": ["VIII", "2a"],
  "4200": ["VIII", "2a"],
  "4500": ["VIII", "1f"],
  "5010": ["IX", "7"],
  "5030": ["IX", "7"],
  "5020": ["IX", "10"],
  "6110": ["IX", "23"],
  "6310": ["IX", "16"],
};

const accounts: Row[] = [
  ...tables["accounts"]!.map((a) => {
    const [part, line] = form990[a["number"] as string] ?? [null, null];
    return { ...a, form_990_part: part, form_990_line: line };
  }),
  {
    id: id(37),
    number: "4110",
    name: "Summer camp refunds",
    type: "revenue",
    form_990_part: null,
    form_990_line: null,
    default_function: "program",
    parent_id: null,
    contra_account_id: id(21),
    retired: false,
  },
  {
    id: id(38),
    number: "5120",
    name: "Launch fuel",
    type: "expense",
    form_990_part: null,
    form_990_line: null,
    default_function: "program",
    parent_id: null,
    contra_account_id: null,
    retired: true,
  },
];

/** Each program's details: its color, and its program group by name. */
const programDetails: Record<string, { color?: string; group?: string }> = {
  Guppies: { color: "#0274c7", group: "Summer Camps" },
  "J-Pod": { group: "J-Pod" },
  "Opti Camp": { color: "#e8a33d", group: "Summer Camps" },
};

/** A program group as Directus returns it with its race team and the race team's Google Group asked for. */
function programGroup(name: string | undefined): Row | null {
  const group = rosterTables["program_groups"]!.find((g) => g["name"] === name);
  if (!group) {
    return null;
  }
  const raceTeams = rosterTables["race_teams"]!.filter((t) => (t["program_group_id"] as Row)["id"] === group["id"]);
  return { ...group, race_teams: raceTeams.map((t) => ({ id: t["id"], google_group_id: t["google_group_id"] })) };
}

const products: Row[] = tables["products"]!.map((p) => {
  const name = p["name"] as string;
  const details = programDetails[name] ?? {};
  return {
    ...p,
    programs:
      p["kind"] === "program"
        ? [
            {
              id: `program-${p["id"] as string}`,
              name,
              color: details.color ?? null,
              program_group_id: programGroup(details.group),
            },
          ]
        : [],
  };
});

const productId = (name: string) => tables["products"]!.find((p) => p["name"] === name)!["id"] as string;

/** Registration forms, each one Clubspot camp once it's made there. The clinics aren't in Clubspot yet. */
const forms: Row[] = [
  {
    id: "form-summer-2027",
    name: "2027 Summer Sailing Camps",
    opens_on: "2027-01-15",
    clubspot_camp_id: "camp-summer-2027",
  },
  { id: "form-teams-2027", name: "2027 Race Teams", opens_on: "2026-12-01", clubspot_camp_id: "camp-teams-2027" },
  { id: "form-clinics-2027", name: "2027 Winter Clinics", opens_on: null, clubspot_camp_id: null },
  {
    id: "form-summer-2026",
    name: "2026 Summer Sailing Camps",
    opens_on: "2026-01-15",
    clubspot_camp_id: "camp-summer-2026",
  },
].map((f) => ({ ...f, archived_at: null }));

const session = (
  id: string,
  name: string,
  [starts_on, ends_on]: [string, string],
  registration_form_id: string | null,
  clubspot_session_id: string | null = null,
  archived_at: string | null = null,
): Row => ({ id, name, starts_on, ends_on, registration_form_id, clubspot_session_id, archived_at });

/** The catalog's sessions. The summer weeks and the race teams' seasons are the ones the plan in force makes. */
const sessions: Row[] = [
  session("session:Week 1", "Week 1", ["2027-06-21", "2027-06-25"], "form-summer-2027", "cs-2027-w1"),
  session("session:Week 2", "Week 2", ["2027-06-28", "2027-07-02"], "form-summer-2027", "cs-2027-w2"),
  session("session:Week 10", "Week 10", ["2027-08-23", "2027-08-27"], "form-summer-2027"),
  session("session:Week 11", "Week 11", ["2027-08-30", "2027-09-03"], "form-summer-2027", null, "2026-11-02T00:00:00Z"),
  session("session:Spring", "Spring", ["2027-03-02", "2027-05-18"], "form-teams-2027", "cs-2027-spring"),
  session("session:Fall", "Fall", ["2027-09-07", "2027-11-09"], "form-teams-2027"),
  session("session:Jan 9th - 10th", "Jan 9th - 10th", ["2027-01-09", "2027-01-10"], "form-clinics-2027"),
  session("session:Thanksgiving", "Nov 26th - 28th", ["2027-11-26", "2027-11-28"], null),
  session("session:2026 Week 1", "Week 1", ["2026-06-22", "2026-06-26"], "form-summer-2026", "cs-2026-w1"),
];
const sessionRow = (id: string) => sessions.find((s) => s["id"] === id)!;

const camps: Row[] = [
  { id: "camp-summer-2027", name: "2027 Summer Sailing Camps", start_date: "2027-06-21", end_date: "2027-09-03" },
  { id: "camp-teams-2027", name: "2027 Race Teams", start_date: "2027-03-01", end_date: "2027-11-30" },
  { id: "camp-summer-2026", name: "2026 Summer Sailing Camps", start_date: "2026-06-22", end_date: "2026-08-28" },
  { id: "camp-adult-2027", name: "2027 Adult Learn to Sail", start_date: "2027-04-01", end_date: "2027-09-30" },
];

const monday = (week: number) => new Date(Date.UTC(2027, 5, 21 + 7 * (week - 1))).toISOString().slice(0, 10);
const friday = (week: number) => new Date(Date.UTC(2027, 5, 25 + 7 * (week - 1))).toISOString().slice(0, 10);

const clubspotSessions: Row[] = [
  ...Array.from({ length: 11 }, (_, i) => ({
    id: `cs-2027-w${i + 1}`,
    camp_id: "camp-summer-2027",
    name: `Week ${i + 1}`,
    start_date: monday(i + 1),
    end_date: friday(i + 1),
  })),
  {
    id: "cs-2027-spring",
    camp_id: "camp-teams-2027",
    name: "Spring",
    start_date: "2027-03-02",
    end_date: "2027-05-18",
  },
  { id: "cs-2027-fall", camp_id: "camp-teams-2027", name: "Fall", start_date: "2027-09-07", end_date: "2027-11-09" },
  { id: "cs-2026-w1", camp_id: "camp-summer-2026", name: "Week 1", start_date: "2026-06-22", end_date: "2026-06-26" },
];

const clubspotClasses: Row[] = [
  ...["Guppies", "Sea Otters", "Opti Camp", "Sailqube Camp", "420 Camp", "Keelboat Camp", "Adventure Camp"].map(
    (name) => ({ id: `class-2027-${name}`, camp_id: "camp-summer-2027", name }),
  ),
  { id: "class-2027-jpod", camp_id: "camp-teams-2027", name: "J-Pod" },
  { id: "class-2026-Guppies", camp_id: "camp-summer-2026", name: "Guppies" },
];

const offering = (
  n: number,
  program: string,
  sessionId: string,
  price_cents: number | null,
  capacity: number | null,
  clubspot_class_id: string | null = null,
  archived_at: string | null = null,
) => ({
  id: id(9300 + n),
  product_id: productId(program),
  // The row itself, as the other tables' offerings hold it, so a change to the session shows through them.
  session_id: sessionRow(sessionId),
  price_cents,
  capacity,
  clubspot_class_id,
  archived_at,
});

const qualifications = [
  { id: id(9400), name: "US Sailing Level 1" },
  { id: id(9401), name: "US Sailing Level 2" },
  { id: id(9402), name: "Powerboat Safety" },
  { id: id(9403), name: "First Aid and CPR" },
  { id: id(9404), name: "SafeSport" },
];

/** The catalog's tables, as Directus returns them. */
export const catalogTables: Record<string, Row[]> = {
  accounts,
  products,
  // With the roster's, since Directus keeps them in one table.
  offerings: [
    offering(1, "Guppies", "session:Week 1", 67500, 12, "class-2027-Guppies"),
    offering(2, "Guppies", "session:Week 2", 67500, 12, "class-2027-Guppies"),
    offering(3, "Guppies", "session:Week 10", 67500, 12),
    offering(4, "J-Pod", "session:Fall", 61000, 15),
    offering(5, "J-Pod", "session:Spring", 85000, 15, "class-2027-jpod"),
    offering(6, "Opti Camp", "session:Week 1", 65050, null, "class-2027-Opti Camp"),
    offering(7, "Guppies", "session:2026 Week 1", null, 12, "class-2026-Guppies"),
    offering(8, "Opti Camp", "session:Week 2", 65000, 10, null, "2026-11-01T00:00:00Z"),
    offering(9, "Opti Camp", "session:Jan 9th - 10th", 18000, 8),
    ...rosterTables["offerings"]!,
  ],
  sessions,
  registration_forms: forms,
  clubspot_camps: camps,
  clubspot_sessions: clubspotSessions,
  clubspot_classes: clubspotClasses,
  qualifications,
  // Level 2 also meets a Level 1 requirement.
  qualification_covers: [{ id: id(9450), qualification_id: id(9401), covers_id: id(9400) }],
};
