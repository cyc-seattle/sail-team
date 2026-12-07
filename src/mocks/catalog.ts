// Made-up catalog details, for local work and tests. Never real club data.
import { tables } from "./plans";
import { rosterTables } from "./roster";

type Row = Record<string, unknown>;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Where each account goes on Form 990, as the catalog's `form_990_lines` has it, for those the plans leave out. */
const form990: Record<string, [string, string, string]> = {
  "5010": ["IX", "7", "Other salaries and wages"],
  "5030": ["IX", "7", "Other salaries and wages"],
  "5020": ["IX", "10", "Payroll taxes"],
  "6110": ["IX", "23", "Insurance"],
  "6310": ["IX", "16", "Occupancy"],
};

/** Part VIII's lines the plans' accounts name, by line. */
const revenueLines: Record<string, string> = {
  "1f": "All other contributions, gifts, grants",
  "2a": "Program service revenue",
  "6a": "Rents",
  "10b": "Cost of goods sold",
};

const accounts: Row[] = [
  ...tables["accounts"]!.map(({ form_990_part, form_990_line, ...a }) => {
    const [part, line, name] =
      form_990_part === "VIII"
        ? ["VIII", form_990_line as string, revenueLines[form_990_line as string] ?? ""]
        : (form990[a["number"] as string] ?? []);
    return { ...a, form_990_line_id: part ? { id: `${part} ${line}`, part, line, name } : null };
  }),
  {
    id: id(37),
    number: "4110",
    name: "Summer camp refunds",
    type: "revenue",
    form_990_line_id: null,
    default_function: "program",
    included_in_mtdc: true,
    parent_id: null,
    contra_account_id: id(21),
    retired: false,
  },
  {
    id: id(38),
    number: "5120",
    name: "Launch fuel",
    type: "expense",
    form_990_line_id: null,
    default_function: "program",
    included_in_mtdc: true,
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

const session = (
  id: string,
  name: string,
  [starts_on, ends_on]: [string, string],
  clubspot_camp_id: string | null,
  clubspot_session_id: string | null = null,
  archived_at: string | null = null,
): Row => ({ id, name, starts_on, ends_on, clubspot_camp_id, clubspot_session_id, archived_at });

/**
 * The catalog's sessions. The summer weeks and the race teams' seasons are the ones the plan in force makes. The
 * winter clinics and Thanksgiving are planned before their camp is made in Clubspot.
 */
const sessions: Row[] = [
  session("session:Week 1", "Week 1", ["2027-06-21", "2027-06-25"], "camp-summer-2027", "cs-2027-w1"),
  session("session:Week 2", "Week 2", ["2027-06-28", "2027-07-02"], "camp-summer-2027", "cs-2027-w2"),
  session("session:Week 10", "Week 10", ["2027-08-23", "2027-08-27"], "camp-summer-2027"),
  session("session:Week 11", "Week 11", ["2027-08-30", "2027-09-03"], "camp-summer-2027", null, "2026-11-02T00:00:00Z"),
  session("session:Spring", "Spring", ["2027-03-02", "2027-05-18"], "camp-teams-2027", "cs-2027-spring"),
  session("session:Fall", "Fall", ["2027-09-07", "2027-11-09"], "camp-teams-2027"),
  session("session:Jan 9th - 10th", "Jan 9th - 10th", ["2027-01-09", "2027-01-10"], null),
  session("session:Thanksgiving", "Nov 26th - 28th", ["2027-11-26", "2027-11-28"], null),
  session("session:2026 Week 1", "Week 1", ["2026-06-22", "2026-06-26"], "camp-summer-2026", "cs-2026-w1"),
];
const sessionRow = (id: string) => sessions.find((s) => s["id"] === id)!;

const camp = (id: string, name: string, start_date: string, end_date: string, fields: Row = {}): Row => ({
  id,
  name,
  start_date,
  end_date,
  archived: false,
  registration_status: "open",
  registration_closed: false,
  ...fields,
});

const camps: Row[] = [
  camp("camp-summer-2027", "2027 Summer Sailing Camps", "2027-06-21", "2027-09-03"),
  camp("camp-teams-2027", "2027 Race Teams", "2027-03-01", "2027-11-30"),
  camp("camp-adult-2027", "2027 Adult Learn to Sail", "2027-04-01", "2027-09-30", { registration_status: "scheduled" }),
  camp("camp-summer-2026", "2026 Summer Sailing Camps", "2026-06-22", "2026-08-28", { registration_closed: true }),
  camp("camp-summer-2025", "2025 Summer Sailing Camps", "2025-06-23", "2025-08-29", {
    archived: true,
    registration_closed: true,
  }),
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
  { id: "cs-2026-w2", camp_id: "camp-summer-2026", name: "Week 2", start_date: "2026-06-29", end_date: "2026-07-03" },
];

const summerClasses = ["Guppies", "Sea Otters", "Opti Camp", "Sailqube Camp", "420 Camp", "Keelboat Camp"];
/** What each summer class costs in Clubspot, each week. */
const summerPrices: Record<string, number> = {
  Guppies: 39_500,
  "Sea Otters": 39_500,
  "Opti Camp": 52_500,
  "Sailqube Camp": 52_500,
  "420 Camp": 61_000,
  "Keelboat Camp": 65_000,
};
const clubspotClasses: Row[] = [
  ...summerClasses.map((name) => ({ id: `class-2027-${name}`, camp_id: "camp-summer-2027", name })),
  { id: "class-2027-jpod", camp_id: "camp-teams-2027", name: "J-Pod" },
  { id: "class-2026-Guppies", camp_id: "camp-summer-2026", name: "Guppies" },
  { id: "class-2026-Opti Camp", camp_id: "camp-summer-2026", name: "Opti Camp" },
];

/** Each summer class's cap, as the catalog has it, but Guppies, whose cap Clubspot sets at 12 in Week 1. */
const summerCaps: Record<string, number> = {
  Guppies: 10,
  "Sea Otters": 12,
  "Opti Camp": 16,
  "Sailqube Camp": 12,
  "420 Camp": 12,
  "Keelboat Camp": 8,
};

/**
 * Which classes each Clubspot session offers, its cap, and its fee: every summer class every week, but 420 Camp in
 * Week 3. Keelboat Camp costs more in Week 10.
 */
const sessionClasses: [string, string, number, number][] = [
  ...Array.from({ length: 11 }, (_, i) => `cs-2027-w${i + 1}`).flatMap((s) =>
    summerClasses
      .filter((c) => !(s === "cs-2027-w3" && c === "420 Camp"))
      .map((c): [string, string, number, number] => [
        s,
        `class-2027-${c}`,
        s === "cs-2027-w1" && c === "Guppies" ? 12 : summerCaps[c]!,
        s === "cs-2027-w10" && c === "Keelboat Camp" ? 70_000 : summerPrices[c]!,
      ]),
  ),
  ["cs-2027-spring", "class-2027-jpod", 15, 145_000],
  ["cs-2027-fall", "class-2027-jpod", 15, 145_000],
  ["cs-2026-w1", "class-2026-Guppies", 12, 37_500],
  ["cs-2026-w1", "class-2026-Opti Camp", 16, 50_000],
  ["cs-2026-w2", "class-2026-Guppies", 12, 37_500],
];

/** How many signed up for each class in each session, confirmed and waitlisted, made up. */
const signUps: Record<string, [number, number]> = {
  "cs-2027-w1|class-2027-Guppies": [12, 3],
  "cs-2027-w1|class-2027-Sea Otters": [5, 0],
  "cs-2027-w1|class-2027-Opti Camp": [14, 0],
  "cs-2027-w2|class-2027-Guppies": [9, 0],
  "cs-2027-w2|class-2027-Keelboat Camp": [6, 2],
  "cs-2027-spring|class-2027-jpod": [11, 0],
  "cs-2026-w1|class-2026-Guppies": [12, 1],
  "cs-2026-w1|class-2026-Opti Camp": [15, 0],
  "cs-2026-w2|class-2026-Guppies": [10, 0],
};

const entries: Row[] = Object.entries(signUps).flatMap(([key, [confirmed, waitlist]]) => {
  const [session_id, class_id] = key.split("|");
  return [
    ...Array.from({ length: confirmed }, (_, i) => ({ id: `${key}|c${i}`, session_id, class_id, status: "confirmed" })),
    ...Array.from({ length: waitlist }, (_, i) => ({ id: `${key}|w${i}`, session_id, class_id, status: "waitlist" })),
  ];
});

/**
 * The catalog's terms (cyc-seattle/platform#457): 2027's from the plan in force, but the whole year's, which Sync from
 * plan offers to add, and a Fall that ends earlier than the plan's; and 2026's Summer.
 */
const term = (year: number, name: string | null, starts_on: string, ends_on: string): Row => ({
  id: `term:${year}${name ? ` ${name}` : ""}`,
  year,
  name,
  starts_on,
  ends_on,
  archived_at: null,
});
const terms: Row[] = [
  term(2027, "Spring", "2027-03-01", "2027-06-15"),
  term(2027, "Summer", "2027-06-16", "2027-08-31"),
  term(2027, "Fall", "2027-09-01", "2027-11-22"),
  term(2026, "Summer", "2026-06-15", "2026-08-31"),
];
/** Each session's term, by its id; the winter clinics' is the whole year's, which the catalog lacks so far. */
const termOfSession: Record<string, string | null> = {
  "session:Spring": "term:2027 Spring",
  "session:Fall": "term:2027 Fall",
  "session:Jan 9th - 10th": null,
  "session:Thanksgiving": null,
  "session:2026 Week 1": "term:2026 Summer",
};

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
  term_id: sessionId in termOfSession ? termOfSession[sessionId] : "term:2027 Summer",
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
    offering(1, "Guppies", "session:Week 1", 39500, 12, "class-2027-Guppies"),
    offering(2, "Guppies", "session:Week 2", 39500, 10, "class-2027-Guppies"),
    offering(3, "Guppies", "session:Week 10", 39500, 10),
    offering(4, "J-Pod", "session:Fall", 145000, 15),
    offering(5, "J-Pod", "session:Spring", 145000, 15, "class-2027-jpod"),
    offering(6, "Opti Camp", "session:Week 1", 52500, 16, "class-2027-Opti Camp"),
    offering(7, "Guppies", "session:2026 Week 1", 37500, 12, "class-2026-Guppies"),
    offering(8, "Opti Camp", "session:Week 2", 52500, 16, null, "2026-11-01T00:00:00Z"),
    offering(9, "Opti Camp", "session:Jan 9th - 10th", 18000, 8),
    ...rosterTables["offerings"]!,
  ],
  sessions,
  terms,
  clubspot_camps: camps,
  clubspot_sessions: clubspotSessions,
  clubspot_classes: clubspotClasses,
  clubspot_session_classes: sessionClasses.map(([session_id, class_id, , fee_cents]) => ({
    id: `${session_id}|${class_id}`,
    session_id,
    class_id,
    fee_cents,
  })),
  clubspot_entry_caps: sessionClasses.map(([session_id, class_id, cap]) => ({
    id: `cap|${session_id}|${class_id}`,
    session_id,
    class_id,
    cap,
  })),
  clubspot_registration_entries: entries,
  qualifications,
  // Level 2 also meets a Level 1 requirement.
  qualification_covers: [{ id: id(9450), qualification_id: id(9401), covers_id: id(9400) }],
};

/**
 * The registrations Clubspot's sign-ups make for `offerings`: each entry in an offering's Clubspot session and class
 * is one, as clubspot-sync makes them.
 */
export function campRegistrations(offerings: Row[]): Row[] {
  return offerings.flatMap((o) => {
    const session = o["session_id"] as Row | null;
    return entries
      .filter((e) => e["session_id"] === session?.["clubspot_session_id"] && e["class_id"] === o["clubspot_class_id"])
      .map((e) => ({ id: `registration|${String(e["id"])}`, offering_id: o["id"], status: e["status"] }));
  });
}
