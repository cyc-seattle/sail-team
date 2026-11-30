import { useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { NoAccess } from "@/components/shell/no-access";
import { canRead, type Permissions } from "@/directus/access";
import { catalogQuery, type Catalog } from "@/directus/catalog";
import {
  clubspotQuery,
  offeringRegistrationsQuery,
  plannedOfferingsQuery,
  sessionsQuery,
  type ClubspotData,
  type PlannedOffering,
} from "@/directus/sessions";
import { useSession } from "@/directus/use-session";
import type { Registrations, SessionsData } from "@/model/sessions";

/** A Catalog page's content, from the catalog, for someone who can read it; otherwise a page saying they can't. */
export function WithCatalog({ children }: { children: (catalog: Catalog) => ReactNode }) {
  const session = useSession();
  const permissions = session.kind === "signed-in" ? session.permissions : undefined;
  if (!canRead(permissions, "accounts")) {
    return <NoAccess what="the catalog" />;
  }
  return <Loaded permissions={permissions}>{children}</Loaded>;
}

function Loaded({
  permissions,
  children,
}: {
  permissions: Parameters<typeof catalogQuery>[0];
  children: (catalog: Catalog) => ReactNode;
}) {
  const { data } = useSuspenseQuery(catalogQuery(permissions));
  return children(data);
}

/** What Catalog's Offerings loads beside the catalog, as far as the person can read it. */
export interface OfferingsData {
  catalog: Catalog;
  data: SessionsData;
  registrations: Map<string, Registrations> | null;
  planned: Map<string, PlannedOffering> | null;
  clubspot: ClubspotData | null;
  permissions: Permissions | undefined;
}

/** Catalog's Offerings content: the catalog, its sessions, registrations, the plan in force, and Clubspot's. */
export function WithOfferings({ today, children }: { today: string; children: (loaded: OfferingsData) => ReactNode }) {
  return (
    <WithCatalog>
      {(catalog) => (
        <OfferingsLoaded catalog={catalog} today={today}>
          {children}
        </OfferingsLoaded>
      )}
    </WithCatalog>
  );
}

function OfferingsLoaded({
  catalog,
  today,
  children,
}: {
  catalog: Catalog;
  today: string;
  children: (loaded: OfferingsData) => ReactNode;
}) {
  const session = useSession();
  const permissions = session.kind === "signed-in" ? session.permissions : undefined;
  const [{ data }, { data: registrations }, { data: planned }, { data: clubspot }] = useSuspenseQueries({
    queries: [
      sessionsQuery(permissions),
      offeringRegistrationsQuery(permissions),
      plannedOfferingsQuery(permissions, today),
      // Checking against Clubspot needs its caps, which only some read.
      canRead(permissions, "clubspot_entry_caps") ? clubspotQuery : { queryKey: ["no-clubspot"], queryFn: () => null },
    ],
  });
  return children({ catalog, data, registrations, planned, clubspot, permissions });
}
