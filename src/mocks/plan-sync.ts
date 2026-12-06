// What the plan-to-catalog sync reads, made up: the catalog offerings Budget, the plan in force for 2027, plans, with
// a few values the catalog has otherwise, a schedule and activities, and a week another 2027 draft plans.
import { catalogTables } from "./catalog";
import { catalogOfferings, ids, tables } from "./plans";

type Row = Record<string, unknown>;

const summerCamp = "camp-summer-2027";
const budgetPlans = [ids.summerBudget, ids.doublehandedBudget, ids.opsBudget];
const inWeek9 = (o: Row) => (o["plan_session_id"] as { name: string } | null)?.name === "Week 9";
// Budget plans Week 9 with no catalog offerings yet, which the sync offers to add.
const planOfferings = tables["plan_offerings"]!.map((o) =>
  budgetPlans.includes(o["plan_id"] as string) && inWeek9(o) ? { ...o, offering_id: null } : o,
);
const planned = planOfferings.filter((o) => budgetPlans.includes(o["plan_id"] as string) && o["offering_id"] !== null);
const offeringOf = (o: Row) => (o["offering_id"] as { id: string }).id;

// Values the catalog has that the plan in force changed, by the offering's name. Sea Otters Week 1 isn't in a term
// yet, which the sync offers to set (cyc-seattle/platform#457).
const differs: Record<string, Row> = {
  "Guppies Week 2": { price_cents: 37_500 },
  "Sea Otters Week 1": { capacity: 8, term_id: null },
};
const planTerms = tables["plan_terms"]!;
// Each catalog offering is in its plan offering's term, as Sync from plan put it.
const catalogTerm = (o: Row) => {
  const name = planTerms.find((t) => t["id"] === (o["term_id"] as { id: string } | string | null))?.["name"];
  return name ? `term:2027 ${name as string}` : null;
};

// Budget's planned sessions are in the catalog already, but Week 9, which it plans with no catalog offering yet, and
// the catalog's Week 3 ends a day earlier than planned.
const planSessions = tables["plan_sessions"]!.map((s) =>
  budgetPlans.includes(s["plan_id"] as string) && s["name"] !== "Week 9"
    ? { ...s, session_id: `session:${s["name"]}` }
    : s,
);
// The catalog's own sessions stand in for those it has, so a change to one shows everywhere.
const catalogSessions = catalogTables["sessions"]!;
const synced: Row[] = [
  ...new Map(
    planSessions
      .filter((s) => s["session_id"])
      .map((s) => [
        s["session_id"],
        {
          id: s["session_id"],
          name: s["name"],
          starts_on: s["starts_on"],
          ends_on: s["name"] === "Week 3" ? "2027-07-08" : s["ends_on"],
          clubspot_camp_id: summerCamp,
          // Linked to Clubspot's week of the same name; Clubspot's Week 3 ends a day later than the catalog's.
          clubspot_session_id: /^Week \d+$/.test(s["name"] as string)
            ? `cs-2027-w${(s["name"] as string).slice(5)}`
            : null,
          archived_at: null,
        },
      ]),
  ).values(),
].filter((s) => !catalogSessions.some((c) => c["id"] === s["id"]));
const sessions = [...catalogSessions, ...synced];

const classIn2027 = (program: string) =>
  (catalogTables["clubspot_classes"]!.find((c) => c["camp_id"] === summerCamp && c["name"] === program)?.["id"] as
    string | undefined) ?? null;

const sessionOf = (id: unknown) => sessions.find((s) => s["id"] === id) ?? null;
const planSessionId = (o: Row) => (o["plan_session_id"] as { id: string } | null)?.id;

const catalogRows: Row[] = planned.map((o) => {
  const catalog = catalogOfferings.get(offeringOf(o))!;
  return {
    id: catalog.id,
    product_id: catalog.product_id,
    session_id: sessionOf(planSessions.find((s) => s["id"] === planSessionId(o))?.["session_id"]),
    capacity: o["capacity"],
    price_cents: o["price_cents"],
    archived_at: null,
    confirmed_count: 6,
    // Each program's offerings are linked to its class in the summer camp, where Clubspot has one.
    clubspot_class_id: classIn2027(catalog.name.replace(/ Week \d+$/, "")),
    term_id: catalogTerm(o),
    ...differs[catalog.name],
  };
});

// A week only the "Two coaches" draft plans, with sailors already registered, which the sync offers to archive.
const cut = { id: "catalog:Guppies Week 10", product_id: catalogRows[0]!["product_id"], name: "Guppies Week 10" };
catalogRows.push({
  id: cut.id,
  product_id: cut.product_id,
  session_id: sessionOf("session:Week 10"),
  capacity: 12,
  price_cents: 39_500,
  archived_at: null,
  confirmed_count: 4,
  clubspot_class_id: null,
});
const cutPlanned: Row = {
  id: "plan-offering-guppies-week-10",
  plan_id: ids.summerTwo,
  // Its product as the other Guppies weeks read it, with its program, which the reports group it by.
  offering_id: {
    id: cut.id,
    session_id: { name: cut.name },
    product_id: (
      tables["plan_offerings"]!.find((o) => ((o["offering_id"] as Row)["product_id"] as Row)["id"] === cut.product_id)![
        "offering_id"
      ] as Row
    )["product_id"],
  },
  starts_on: "2027-08-23",
  ends_on: "2027-08-27",
  capacity: 12,
  price_cents: 39_500,
};

// Guppies Week 1 already has its activities, one ending earlier than the plan says, and its schedule.
const week1 = catalogOfferings.get("catalog:Guppies Week 1")!;
const week1Planned = planned.find((o) => offeringOf(o) === week1.id)!;
const week1Activities = tables["plan_activities"]!.filter((a) => a["offering_id"] === week1Planned["id"]);
const activities: Row[] = week1Activities.map((a, i) => ({
  id: `activity-guppies-week-1-${i}`,
  offering_id: week1.id,
  date: a["date"],
  start_time: a["start_time"],
  end_time: i === 2 ? "11:30:00" : a["end_time"],
  archived_at: null,
  // Its first day is already in a block, under another name; the plan's other blocks have none yet.
  block_id: i === 0 ? "activity-block-guppies-week-1" : null,
}));
// A Saturday practice the plan dropped, in a block the plan doesn't have.
activities.push({
  id: "activity-guppies-week-1-saturday",
  offering_id: week1.id,
  date: "2027-06-26",
  start_time: "09:00:00",
  end_time: "12:00:00",
  archived_at: null,
  block_id: "activity-block-saturday",
});
const activityBlocks: Row[] = [
  { id: "activity-block-guppies-week-1", date: week1Activities[0]!["date"], name: "Morning", archived_at: null },
  { id: "activity-block-saturday", date: "2027-06-26", name: "Saturday dock", archived_at: null },
];

/** The sync's tables, which come before the others': offerings and plan offerings with the sync's added. */
export const planSyncTables: Record<string, Row[]> = {
  offering_schedule: [],
  activities,
  activity_blocks: activityBlocks,
  // The catalog's own, but those the plan in force already has for the same program and session.
  offerings: [
    ...catalogTables["offerings"]!.filter(
      (o) => !catalogRows.some((r) => r["product_id"] === o["product_id"] && r["session_id"] === o["session_id"]),
    ),
    ...catalogRows,
  ],
  plan_offerings: [...planOfferings, cutPlanned],
  plan_sessions: planSessions,
  sessions,
};
