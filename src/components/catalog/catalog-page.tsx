import type { ReactNode } from "react";
import { SectionPage } from "@/components/section-page";

const pages = [
  { key: "products", name: "Products", to: "/catalog" },
  { key: "offerings", name: "Offerings", to: "/catalog/offerings" },
  { key: "accounts", name: "Accounts", to: "/catalog/accounts" },
  { key: "qualifications", name: "Qualifications", to: "/catalog/qualifications" },
  { key: "sync", name: "Sync", to: "/catalog/sync" },
];

export type CatalogPageKey = "products" | "offerings" | "accounts" | "qualifications" | "sync";

/** One page of the Catalog. */
export function CatalogPage({
  current,
  canSync = false,
  children,
}: {
  current: CatalogPageKey;
  /** Whether it shows Sync: only to a Catalog Writer, who can apply it (`useCanSync`). */
  canSync?: boolean;
  children: ReactNode;
}) {
  return (
    <SectionPage title="Catalog" pages={pages.filter((p) => p.key !== "sync" || canSync)} current={current}>
      {children}
    </SectionPage>
  );
}
