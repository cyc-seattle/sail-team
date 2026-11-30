import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CatalogPage } from "@/components/catalog/catalog-page";
import { OfferingsList } from "@/components/catalog/offerings-list";
import { buttonVariants } from "@/components/ui/button";
import { canWrite, type Permissions } from "@/directus/access";
import type { Catalog } from "@/directus/catalog";
import { useSession } from "@/directus/use-session";
import { seattleToday } from "@/model/roster";
import type { SessionsData } from "@/model/sessions";
import { useOfferingActions, WithSessions } from "./-catalog";

export const Route = createFileRoute("/catalog/offerings")({
  component: OfferingsPage,
});

function OfferingsPage() {
  const session = useSession();
  const permissions = session.kind === "signed-in" ? session.permissions : undefined;
  // Only a Catalog Writer can apply what the sync shows.
  const sync = canWrite(permissions, "offerings", "update") && (
    <Link to="/catalog/offerings/sync" className={buttonVariants({ variant: "outline" })}>
      Sync from plan
    </Link>
  );
  return (
    <WithSessions>
      {(catalog, data) => (
        <CatalogPage current="offerings">
          <Offerings catalog={catalog} data={data} permissions={permissions} sync={sync} />
        </CatalogPage>
      )}
    </WithSessions>
  );
}

function Offerings({
  catalog,
  data,
  permissions,
  sync,
}: {
  catalog: Catalog;
  data: SessionsData;
  permissions: Permissions | undefined;
  sync: ReactNode;
}) {
  const actions = useOfferingActions(permissions);
  return (
    <OfferingsList
      offerings={catalog.offerings}
      products={catalog.products}
      today={seattleToday()}
      actions={sync}
      edit={actions.canCreate || actions.canUpdate ? { data, actions } : undefined}
    />
  );
}
