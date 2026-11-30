import type { ReactNode } from "react";
import { SectionPage } from "@/components/section-page";

const pages = [
  { key: "products", name: "Products", to: "/catalog" },
  { key: "sessions", name: "Sessions", to: "/catalog/sessions" },
  { key: "offerings", name: "Offerings", to: "/catalog/offerings" },
  { key: "forms", name: "Forms", to: "/catalog/forms" },
  { key: "accounts", name: "Accounts", to: "/catalog/accounts" },
  { key: "qualifications", name: "Qualifications", to: "/catalog/qualifications" },
];

export type CatalogPageKey = "products" | "sessions" | "offerings" | "forms" | "accounts" | "qualifications";

/** One page of the Catalog. */
export function CatalogPage({ current, children }: { current: CatalogPageKey; children: ReactNode }) {
  return (
    <SectionPage title="Catalog" pages={pages} current={current}>
      {children}
    </SectionPage>
  );
}
