import { createFileRoute } from "@tanstack/react-router";
import { CatalogPage } from "@/components/catalog/catalog-page";
import { useCanSync } from "@/directus/use-can-sync";
import { QualificationsList } from "@/components/catalog/qualifications-list";
import { WithCatalog } from "./-catalog";

export const Route = createFileRoute("/catalog/qualifications")({
  component: QualificationsPage,
});

function QualificationsPage() {
  const canSync = useCanSync();
  return (
    <WithCatalog>
      {(c) => (
        <CatalogPage current="qualifications" canSync={canSync}>
          <QualificationsList qualifications={c.qualifications} />
        </CatalogPage>
      )}
    </WithCatalog>
  );
}
