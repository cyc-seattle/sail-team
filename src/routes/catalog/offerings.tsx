import { createFileRoute, Link } from "@tanstack/react-router";
import { CatalogPage } from "@/components/catalog/catalog-page";
import { OfferingCamps } from "@/components/catalog/offering-camps";
import { buttonVariants } from "@/components/ui/button";
import { canWrite } from "@/directus/access";
import { seattleToday } from "@/model/roster";
import { WithSessions } from "./-catalog";

export const Route = createFileRoute("/catalog/offerings")({
  component: OfferingsPage,
});

function OfferingsPage() {
  return (
    <WithSessions>
      {({ catalog, data, registrations, permissions }) => (
        <CatalogPage current="offerings">
          <OfferingCamps
            data={data}
            offerings={catalog.offerings}
            registrations={registrations}
            today={seattleToday()}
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
    </WithSessions>
  );
}
