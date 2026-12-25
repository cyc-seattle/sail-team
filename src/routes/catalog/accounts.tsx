import { createFileRoute } from "@tanstack/react-router";
import { CatalogPage } from "@/components/catalog/catalog-page";
import { useCanSync } from "@/directus/use-can-sync";
import { AccountsList } from "@/components/catalog/accounts-list";
import { WithCatalog } from "./-catalog";

export const Route = createFileRoute("/catalog/accounts")({
  component: AccountsPage,
});

function AccountsPage() {
  const canSync = useCanSync();
  return (
    <WithCatalog>
      {(c) => (
        <CatalogPage current="accounts" canSync={canSync}>
          <AccountsList accounts={c.accounts} costAccounts={c.costAccounts} />
        </CatalogPage>
      )}
    </WithCatalog>
  );
}
