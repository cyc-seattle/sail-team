import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CatalogPage } from "@/components/catalog/catalog-page";
import { ClubspotSyncReview } from "@/components/catalog/clubspot-sync-review";
import { NoAccess } from "@/components/shell/no-access";
import { canWrite } from "@/directus/access";
import { writeClubspotLink } from "@/directus/sessions";
import { useSession } from "@/directus/use-session";
import { sessionYears, type ClubspotLink } from "@/model/clubspot-sync";
import { seattleToday } from "@/model/roster";
import { WithOfferings } from "./-catalog";

export const Route = createFileRoute("/catalog/offerings_/clubspot")({
  validateSearch: (search: Record<string, unknown>): { year?: number } =>
    typeof search["year"] === "number" ? { year: search["year"] } : {},
  component: ClubspotSyncPage,
});

/** The catalog-to-Clubspot sync, for someone who can change offerings: a Catalog Writer. */
function ClubspotSyncPage() {
  const session = useSession();
  const permissions = session.kind === "signed-in" ? session.permissions : undefined;
  const { year } = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const today = seattleToday();
  if (!canWrite(permissions, "offerings", "update")) {
    return <NoAccess what="syncing to Clubspot" />;
  }
  const apply = async (links: ClubspotLink[]) => {
    const failed = new Map<string, string>();
    for (const link of links) {
      try {
        await writeClubspotLink(link);
      } catch (error) {
        failed.set(link.row_id, error instanceof Error ? error.message : String(error));
      }
    }
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
    return failed;
  };
  return (
    <WithOfferings today={today}>
      {({ catalog, data, clubspot, permissions: own }) => {
        const shown = year ?? Number(today.slice(0, 4));
        return (
          <CatalogPage current="offerings">
            <ClubspotSyncReview
              key={shown}
              input={{
                year: shown,
                offerings: catalog.offerings,
                sessions: data.sessions,
                products: catalog.products,
                areas: catalog.areas,
                camps: data.camps,
                clubspotSessions: data.clubspotSessions,
                classes: data.classes,
                offered: clubspot?.offered ?? new Set(),
              }}
              years={sessionYears(data.sessions)}
              onYear={(y) => void navigate({ search: { year: y } })}
              onApply={apply}
              missing={canWrite(own, "sessions", "update") ? [] : ["Catalog Writer"]}
            />
          </CatalogPage>
        );
      }}
    </WithOfferings>
  );
}
