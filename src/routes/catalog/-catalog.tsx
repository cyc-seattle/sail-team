import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { FormActions } from "@/components/catalog/registration-forms-list";
import type { OfferingActions, SessionActions } from "@/components/catalog/menus";
import { NoAccess } from "@/components/shell/no-access";
import { canRead, canWrite, type Permissions } from "@/directus/access";
import { catalogQuery, type Catalog } from "@/directus/catalog";
import {
  archiveForm,
  archiveOffering,
  archiveSession,
  createForm,
  createOffering,
  createSession,
  deleteSession,
  sessionsQuery,
  updateForm,
  updateOffering,
  updateSession,
} from "@/directus/sessions";
import { useSession } from "@/directus/use-session";
import type { CatalogOffering } from "@/model/catalog";
import type {
  CatalogSession,
  FormInput,
  OfferingInput,
  RegistrationForm,
  SessionInput,
  SessionsData,
} from "@/model/sessions";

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

/** A Catalog page's content, from the catalog and its sessions and registration forms. */
export function WithSessions({
  children,
}: {
  children: (catalog: Catalog, sessions: SessionsData, permissions: Permissions | undefined) => ReactNode;
}) {
  return <WithCatalog>{(catalog) => <SessionsLoaded catalog={catalog}>{children}</SessionsLoaded>}</WithCatalog>;
}

function SessionsLoaded({
  catalog,
  children,
}: {
  catalog: Catalog;
  children: (catalog: Catalog, sessions: SessionsData, permissions: Permissions | undefined) => ReactNode;
}) {
  const session = useSession();
  const permissions = session.kind === "signed-in" ? session.permissions : undefined;
  const { data } = useSuspenseQuery(sessionsQuery(permissions));
  return children(catalog, data, permissions);
}

/** Reads the catalog again after a change, its sessions and forms with it. */
export function useRefreshCatalog() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["catalog"] });
}

/** What the person may do to sessions, and how, refreshing the catalog after each change. */
export function useSessionActions(permissions: Permissions | undefined): SessionActions {
  const refresh = useRefreshCatalog();
  const then =
    <A extends unknown[]>(write: (...args: A) => Promise<void>) =>
    async (...args: A) => {
      await write(...args);
      await refresh();
    };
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
  const refresh = useRefreshCatalog();
  const then =
    <A extends unknown[]>(write: (...args: A) => Promise<void>) =>
    async (...args: A) => {
      await write(...args);
      await refresh();
    };
  return {
    canCreate: canWrite(permissions, "offerings", "create"),
    canUpdate: canWrite(permissions, "offerings", "update"),
    clubspot: canRead(permissions, "clubspot_classes"),
    onCreate: then(createOffering),
    onUpdate: then((o: CatalogOffering, input: OfferingInput) => updateOffering(o.id, input)),
    onArchive: then((o: CatalogOffering, archived: boolean) => archiveOffering(o.id, archived)),
  };
}

/** What the person may do to registration forms, and how. */
export function useFormActions(permissions: Permissions | undefined): FormActions {
  const refresh = useRefreshCatalog();
  const then =
    <A extends unknown[]>(write: (...args: A) => Promise<void>) =>
    async (...args: A) => {
      await write(...args);
      await refresh();
    };
  return {
    canCreate: canWrite(permissions, "registration_forms", "create"),
    canUpdate: canWrite(permissions, "registration_forms", "update"),
    clubspot: canRead(permissions, "clubspot_camps"),
    onCreate: then(createForm),
    onUpdate: then((f: RegistrationForm, input: FormInput) => updateForm(f.id, input)),
    onArchive: then((f: RegistrationForm, archived: boolean) => archiveForm(f.id, archived)),
  };
}
