import { createFileRoute, Link } from "@tanstack/react-router";
import { CatalogPage } from "@/components/catalog/catalog-page";
import { OfferingsTable, type GroupBy } from "@/components/catalog/offerings-table";
import { buttonVariants } from "@/components/ui/button";
import { canWrite } from "@/directus/access";
import { seattleToday } from "@/model/roster";
import { WithOfferings } from "./-catalog";

/** The year shown, and how the offerings are grouped, kept in the address: this year, by camp, unless it says. */
function offeringsSearch(search: Record<string, unknown>): { year?: number; group?: Exclude<GroupBy, "camp"> } {
  const year = Number(search["year"]);
  return {
    ...(Number.isInteger(year) && year > 2000 && { year }),
    ...((search["group"] === "program" || search["group"] === "session" || search["group"] === "term") && {
      group: search["group"],
    }),
  };
}

export const Route = createFileRoute("/catalog/offerings")({
  validateSearch: offeringsSearch,
  component: OfferingsPage,
});

function OfferingsPage() {
  const search = Route.useSearch();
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
            terms={data.terms ?? []}
            camps={data.camps}
            clubspot={clubspot}
            registrations={registrations}
            planned={planned}
            year={search.year ?? Number(today.slice(0, 4))}
            onYear={(year) => void navigate({ search: { ...search, year }, replace: true })}
            groupBy={search.group ?? "camp"}
            onGroupBy={(next) =>
              void navigate({
                search: {
                  ...(search.year !== undefined && { year: search.year }),
                  ...(next !== "camp" && { group: next }),
                },
                replace: true,
              })
            }
            actions={
              // Only a Catalog Writer can apply what the sync shows.
              canWrite(permissions, "offerings", "update") && (
                <>
                  <Link to="/catalog/offerings/sync" className={buttonVariants({ variant: "outline" })}>
                    Sync from plan
                  </Link>
                  <Link to="/catalog/offerings/clubspot" className={buttonVariants({ variant: "outline" })}>
                    Sync to Clubspot
                  </Link>
                </>
              )
            }
          />
        </CatalogPage>
      )}
    </WithOfferings>
  );
}
