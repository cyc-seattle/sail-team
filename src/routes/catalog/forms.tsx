import { createFileRoute } from "@tanstack/react-router";
import { CatalogPage } from "@/components/catalog/catalog-page";
import { RegistrationFormsList } from "@/components/catalog/registration-forms-list";
import type { Permissions } from "@/directus/access";
import type { SessionsData } from "@/model/sessions";
import { useFormActions, WithSessions } from "./-catalog";

export const Route = createFileRoute("/catalog/forms")({
  component: FormsPage,
});

function FormsPage() {
  return (
    <WithSessions>
      {(_, data, permissions) => (
        <CatalogPage current="forms">
          <Forms data={data} permissions={permissions} />
        </CatalogPage>
      )}
    </WithSessions>
  );
}

function Forms({ data, permissions }: { data: SessionsData; permissions: Permissions | undefined }) {
  return <RegistrationFormsList data={data} actions={useFormActions(permissions)} />;
}
