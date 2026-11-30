import { createFileRoute, Link } from "@tanstack/react-router";
import { CatalogPage } from "@/components/catalog/catalog-page";
import { OfferingsTable, type GroupBy } from "@/components/catalog/offerings-table";
import { buttonVariants } from "@/components/ui/button";
import { canWrite } from "@/directus/access";
import { seattleToday } from "@/model/roster";
import { WithOfferings } from "./-catalog";

/** How the offerings are grouped, kept in the address: by camp unless it says otherwise. */
const offeringsSearch = (search: Record<string, unknown>): { group?: Exclude<GroupBy, "camp"> } =>
  search["group"] === "program" || search["group"] === "session" ? { group: search["group"] } : {};

export const Route = createFileRoute("/catalog/offerings")({
  validateSearch: offeringsSearch,
  component: OfferingsPage,
});

function OfferingsPage() {
  const { group } = Route.useSearch();
  const navigate = Route.useNavigate();
  const today = seattleToday();
  return (
    <WithOfferings today={today}>
      {({ catalog, data, registrations, planned, clubspot, permissions }) => (
        <CatalogPage current="offerings">
          <OfferingsTable
            offerings={catalog.offerings}
            products={catalog.products}
            sessions={data.sessions}
            camps={data.camps}
            clubspot={clubspot}
            registrations={registrations}
            planned={planned}
            today={today}
            groupBy={group ?? "camp"}
            onGroupBy={(next) => void navigate({ search: next === "camp" ? {} : { group: next }, replace: true })}
            actions={
              // Only a Catalog Writer can apply what the sync shows.
              canWrite(permissions, "offerings", "update") && (
                <Link to="/catalog/offerings/sync" className={buttonVariants({ variant: "outline" })}>
                  Sync from plan
                </Link>
              )
            }
          />
        </CatalogPage>
      )}
    </WithOfferings>
  );
}
