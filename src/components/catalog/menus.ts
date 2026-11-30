import type { MenuItem } from "@/components/crew/row-menu";
import { refusalOf } from "@/directus/financial-plans";
import type { CatalogOffering } from "@/model/catalog";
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
  onUpdate: (offering: CatalogOffering, input: Pick<OfferingInput, "price_cents" | "capacity">) => Promise<void>;
  onArchive: (offering: CatalogOffering, archived: boolean) => Promise<void>;
  /** Sells a program's offerings in a camp as one Clubspot class, or none. */
  onSetClass: (offerings: CatalogOffering[], classId: string | null) => Promise<void>;
}

/** A session's menu: Edit, Archive or Bring back, and Delete while no offering is in it. */
export function sessionMenu(
  session: CatalogSession,
  inUse: boolean,
  actions: SessionActions,
  edit: () => void,
  remove: () => void,
  failed: (reason: string) => void,
): MenuItem[] {
  const archive = (archived: boolean) => () =>
    actions.onArchive(session, archived).catch((error) => failed(refusalOf(error)));
  return [
    ...(actions.canUpdate ? [{ label: "Edit", onClick: edit }] : []),
    ...(actions.canUpdate
      ? [
          session.archived_at === null
            ? { label: "Archive", onClick: archive(true) }
            : { label: "Bring back", onClick: archive(false) },
        ]
      : []),
    ...(actions.canDelete && !inUse ? [{ label: "Delete", destructive: true, onClick: remove }] : []),
  ];
}
