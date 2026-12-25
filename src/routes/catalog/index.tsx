import { createFileRoute } from "@tanstack/react-router";
import { CatalogPage } from "@/components/catalog/catalog-page";
import { useCanSync } from "@/directus/use-can-sync";
import { ProductsList } from "@/components/catalog/products-list";
import { WithCatalog } from "./-catalog";

export const Route = createFileRoute("/catalog/")({
  component: ProductsPage,
});

function ProductsPage() {
  const canSync = useCanSync();
  return (
    <WithCatalog>
      {(c) => (
        <CatalogPage current="products" canSync={canSync}>
          <ProductsList areas={c.areas} products={c.products} accounts={c.accounts} />
        </CatalogPage>
      )}
    </WithCatalog>
  );
}
