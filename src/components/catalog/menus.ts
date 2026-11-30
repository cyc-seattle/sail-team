import type { MenuItem } from "@/components/crew/row-menu";
import { refusalOf } from "@/directus/financial-plans";
import type { CatalogOffering, CatalogProduct } from "@/model/catalog";
import type { CatalogSession, OfferingInput, SessionInput } from "@/model/sessions";

export interface SessionActions {
  /** What the person may do, from `/permissions/me`. Directus still checks each request. */
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  /** Whether they read Clubspot's sessions, to link one. */
  clubspot: boolean;
  onCreate: (input: SessionInput) => Promise<void>;
  onUpdate: (session: CatalogSession, input: SessionInput) => Promise<void>;
  onArchive: (session: CatalogSession, archived: boolean) => Promise<void>;
  onDelete: (session: CatalogSession) => Promise<void>;
}

export interface OfferingActions {
  /** What the person may do, from `/permissions/me`. Directus still checks each request. */
  canCreate: boolean;
  canUpdate: boolean;
  /** Whether they read Clubspot's classes, to link one. */
  clubspot: boolean;
  onCreate: (input: OfferingInput) => Promise<void>;
  onUpdate: (offering: CatalogOffering, input: OfferingInput) => Promise<void>;
  onArchive: (offering: CatalogOffering, archived: boolean) => Promise<void>;
}

/** The programs in a session, by name, leaving out archived offerings. */
export function programsIn(
  session: CatalogSession,
  offerings: CatalogOffering[],
  products: CatalogProduct[],
): string[] {
  return offerings
    .filter((o) => o.session_id === session.id && o.archived_at === null)
    .map((o) => {
      const product = products.find((p) => p.id === o.product_id);
      return product?.programs[0]?.name ?? product?.name ?? "";
    })
    .sort((a, b) => a.localeCompare(b));
}

/** A session's menu: Edit, Archive or Bring back, and Delete while no offering is in it. */
export function sessionMenu(
  session: CatalogSession,
  inUse: boolean,
  actions: SessionActions,
  pick: (kind: "edit" | "delete") => void,
  failed: (reason: string) => void,
): MenuItem[] {
  const archive = (archived: boolean) => () =>
    actions.onArchive(session, archived).catch((error) => failed(refusalOf(error)));
  return [
    ...(actions.canUpdate ? [{ label: "Edit", onClick: () => pick("edit") }] : []),
    ...(actions.canUpdate
      ? [
          session.archived_at === null
            ? { label: "Archive", onClick: archive(true) }
            : { label: "Bring back", onClick: archive(false) },
        ]
      : []),
    ...(actions.canDelete && !inUse ? [{ label: "Delete", destructive: true, onClick: () => pick("delete") }] : []),
  ];
}

/** The menu items for an offering: Edit, and Archive or Bring back. */
export function offeringMenu(
  offering: CatalogOffering,
  actions: OfferingActions,
  edit: () => void,
  failed: (reason: string) => void,
): MenuItem[] {
  if (!actions.canUpdate) {
    return [];
  }
  const archive = (archived: boolean) => () =>
    actions.onArchive(offering, archived).catch((error) => failed(refusalOf(error)));
  return [
    { label: "Edit", onClick: edit },
    offering.archived_at === null
      ? { label: "Archive", onClick: archive(true) }
      : { label: "Bring back", onClick: archive(false) },
  ];
}
