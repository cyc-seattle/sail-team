import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { OfferingActions, SessionActions } from "@/components/catalog/menus";
import { NoAccess } from "@/components/shell/no-access";
import { canRead, canWrite, type Permissions } from "@/directus/access";
import { catalogQuery, type Catalog } from "@/directus/catalog";
import {
  archiveOffering,
  archiveSession,
  createOffering,
  createSession,
  deleteSession,
  offeringRegistrationsQuery,
  sessionsQuery,
  setClubspotClass,
  updateOffering,
  updateSession,
} from "@/directus/sessions";
import { useSession } from "@/directus/use-session";
import type { CatalogOffering } from "@/model/catalog";
import type { CatalogSession, OfferingInput, Registrations, SessionInput, SessionsData } from "@/model/sessions";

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

/** What a Catalog page with sessions loads: the catalog, its sessions, and each offering's registrations. */
export interface WithSessionsData {
  catalog: Catalog;
  data: SessionsData;
  registrations: Map<string, Registrations> | null;
  permissions: Permissions | undefined;
}

/** A Catalog page's content, from the catalog, its sessions, and each offering's registrations. */
export function WithSessions({ children }: { children: (loaded: WithSessionsData) => ReactNode }) {
  return <WithCatalog>{(catalog) => <SessionsLoaded catalog={catalog}>{children}</SessionsLoaded>}</WithCatalog>;
}

function SessionsLoaded({
  catalog,
  children,
}: {
  catalog: Catalog;
  children: (loaded: WithSessionsData) => ReactNode;
}) {
  const session = useSession();
  const permissions = session.kind === "signed-in" ? session.permissions : undefined;
  const { data } = useSuspenseQuery(sessionsQuery(permissions));
  const { data: registrations } = useSuspenseQuery(offeringRegistrationsQuery(permissions));
  return children({ catalog, data, registrations, permissions });
}

/** Reads the catalog again after a change, its sessions with it. */
export function useRefreshCatalog() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["catalog"] });
}

/** Runs a write, then reads the catalog again. */
function useThen() {
  const refresh = useRefreshCatalog();
  return <A extends unknown[]>(write: (...args: A) => Promise<void>) =>
    async (...args: A) => {
      await write(...args);
      await refresh();
    };
}

/** What the person may do to sessions, and how. */
export function useSessionActions(permissions: Permissions | undefined): SessionActions {
  const then = useThen();
  return {
    canCreate: canWrite(permissions, "sessions", "create"),
    canUpdate: canWrite(permissions, "sessions", "update"),
    canDelete: canWrite(permissions, "sessions", "delete"),
    clubspot: canRead(permissions, "clubspot_sessions"),
    onCreate: then(createSession),
    onUpdate: then((s: CatalogSession, input: SessionInput) => updateSession(s.id, input)),
    onArchive: then((s: CatalogSession, archived: boolean) => archiveSession(s.id, archived)),
    onDelete: then((s: CatalogSession) => deleteSession(s.id)),
  };
}

/** What the person may do to offerings, and how. */
export function useOfferingActions(permissions: Permissions | undefined): OfferingActions {
  const then = useThen();
  return {
    canCreate: canWrite(permissions, "offerings", "create"),
    canUpdate: canWrite(permissions, "offerings", "update"),
    clubspot: canRead(permissions, "clubspot_classes"),
    onCreate: then(createOffering),
    onUpdate: then((o: CatalogOffering, input: Pick<OfferingInput, "price_cents" | "capacity">) =>
      updateOffering(o.id, input),
    ),
    onArchive: then((o: CatalogOffering, archived: boolean) => archiveOffering(o.id, archived)),
    onSetClass: then((os: CatalogOffering[], classId: string | null) =>
      setClubspotClass(
        os.map((o) => o.id),
        classId,
      ),
    ),
  };
}
