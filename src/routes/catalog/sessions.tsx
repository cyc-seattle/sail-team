import { createFileRoute } from "@tanstack/react-router";
import { CatalogPage } from "@/components/catalog/catalog-page";
import { SessionsList } from "@/components/catalog/sessions-list";
import type { Permissions } from "@/directus/access";
import type { Catalog } from "@/directus/catalog";
import { seattleToday } from "@/model/roster";
import type { SessionsData } from "@/model/sessions";
import { useSessionActions, WithSessions } from "./-catalog";

export const Route = createFileRoute("/catalog/sessions")({
  component: SessionsPage,
});

function SessionsPage() {
  return (
    <WithSessions>
      {(catalog, data, permissions) => (
        <CatalogPage current="sessions">
          <Sessions catalog={catalog} data={data} permissions={permissions} />
        </CatalogPage>
      )}
    </WithSessions>
  );
}

function Sessions({
  catalog,
  data,
  permissions,
}: {
  catalog: Catalog;
  data: SessionsData;
  permissions: Permissions | undefined;
}) {
  return (
    <SessionsList
      data={data}
      offerings={catalog.offerings}
      products={catalog.products}
      today={seattleToday()}
      actions={useSessionActions(permissions)}
    />
  );
}
