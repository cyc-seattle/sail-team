import { createFileRoute } from "@tanstack/react-router";
import { CatalogPage } from "@/components/catalog/catalog-page";
import { useCanSync } from "@/directus/use-can-sync";
import { OfferingsTable, type GroupBy } from "@/components/catalog/offerings-table";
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
  const canSync = useCanSync();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const today = seattleToday();
  return (
    <WithOfferings today={today}>
      {({ catalog, data, registrations, planned, clubspot }) => (
        <CatalogPage current="offerings" canSync={canSync}>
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
          />
        </CatalogPage>
      )}
    </WithOfferings>
  );
}
