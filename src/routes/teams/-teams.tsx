import { canSeeTeams, type Permissions } from "@/directus/access";
import { useSession } from "@/directus/use-session";
import { withFilters, type RosterFilters } from "@/model/roster";

/** The signed-in person's permissions, or undefined, and whether they can open Teams at all. */
export function useTeamsAccess(): { permissions: Permissions | undefined; allowed: boolean } {
  const session = useSession();
  const permissions = session.kind === "signed-in" ? session.permissions : undefined;
  return { permissions, allowed: canSeeTeams(permissions) };
}

/** A roster's filters from its address. The team is the page's own, so it's never in the address. */
export const rosterSearch = (search: Record<string, unknown>): Omit<RosterFilters, "team"> =>
  withFilters({}, { division: search["division"], school: search["school"], q: search["q"] });
