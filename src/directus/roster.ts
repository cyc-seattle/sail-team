import { queryOptions } from "@tanstack/react-query";
import {
  buildTeams,
  currentOfferings,
  monthsBefore,
  seattleToday,
  type ContactRow,
  type OfferingRow,
  type PersonRow,
  type RegistrationRow,
} from "@/model/roster";
import { readableFields, type Permissions } from "./access.ts";
import { readAll, readByIds, readRaceTeams, readTeamPrograms, RECENT_MONTHS } from "./teams.ts";
import { SESSION_FIELDS, throughSession, type WithSession } from "./offering-session.ts";

/** The people fields the roster reads, with a picked school's name when the person may read schools. */
function personFields(permissions: Permissions): string[] {
  const own = readableFields(permissions, "people", [
    "id",
    "first_name",
    "last_name",
    "email",
    "phone",
    "school_id",
    "school",
  ]);
  const named = own.includes("school_id") && readableFields(permissions, "schools", ["name"]).length > 0;
  return [...own.filter((f) => f !== "school_id"), ...(named ? ["school_id.name"] : [])];
}

/** Every race team's roster the person can see, each a top-level team with its pods or programs as divisions. */
export const rosterQuery = (permissions: Permissions) =>
  queryOptions({
    queryKey: ["rosters"],
    queryFn: async () => {
      const today = seattleToday();
      const teams = await readRaceTeams(permissions);
      const programs = await readTeamPrograms(teams);
      const teamOfferings = currentOfferings(
        (
          await readByIds<Omit<OfferingRow, "starts_on" | "ends_on"> & WithSession>(
            "offerings",
            "product_id",
            [...new Set(programs.map((p) => p.productId))],
            ["id", "product_id", ...SESSION_FIELDS],
            { session_id: { ends_on: { _gte: monthsBefore(today, RECENT_MONTHS) } } },
          )
        ).map(throughSession),
        today,
      );
      const registrations = await readByIds<RegistrationRow>(
        "registrations",
        "offering_id",
        teamOfferings.map((o) => o.id),
        ["person_id", "offering_id", "status"],
        { status: { _eq: "confirmed" } },
      );
      const sailors = [...new Set(registrations.map((r) => r.person_id))];
      const contacts = await readByIds<ContactRow>(
        "contacts",
        "subject_id",
        sailors,
        ["subject_id", "contact_id", "relationship_type"],
        { relationship_type: { _eq: "guardian" } },
      );
      const people = await readByIds<PersonRow>(
        "people",
        "id",
        [...new Set([...sailors, ...contacts.map((c) => c.contact_id)])],
        personFields(permissions),
      );
      return buildTeams({ teams, programs, offerings: teamOfferings, registrations, contacts, people });
    },
  });

/** The signed-in person's own record's id, found by their login, so the roster opens on their team. */
export const myIdQuery = queryOptions({
  queryKey: ["rosters", "me"],
  queryFn: async (): Promise<string | null> =>
    (await readAll<{ id: string }>("people", ["id"], { id: { _eq: "$CURRENT_USER.person_id" } }))[0]?.id ?? null,
});
