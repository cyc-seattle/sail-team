import { queryOptions } from "@tanstack/react-query";
import type {
  CatalogAccount,
  CatalogArea,
  CatalogOffering,
  CatalogProduct,
  CatalogProgram,
  CostAccount,
  Qualification,
} from "@/model/catalog";
import { canRead, type Permissions } from "./access.ts";
import { readAll } from "./plans.ts";
import { SESSION_FIELDS, type SessionFields, throughSession, type WithSession } from "./offering-session.ts";

export interface Catalog {
  areas: CatalogArea[];
  products: CatalogProduct[];
  offerings: CatalogOffering[];
  accounts: CatalogAccount[];
  costAccounts: CostAccount[];
  qualifications: Qualification[];
}

interface GroupRead {
  name: string;
  race_teams?: { google_group_id?: { name: string; email: string } | string | null }[] | null;
}
type ProgramRow = Omit<CatalogProgram, "group"> & { program_group_id: GroupRead | string | null };

/** The program fields to read: its group, and the group's race team and its Google Group, as far as the person may. */
function programFields(permissions: Permissions | undefined): string[] {
  const groups = canRead(permissions, "program_groups");
  const teams = groups && canRead(permissions, "race_teams");
  const google = teams && canRead(permissions, "google_groups");
  return [
    "programs.id",
    "programs.name",
    "programs.color",
    ...(groups ? ["programs.program_group_id.name"] : []),
    ...(teams ? ["programs.program_group_id.race_teams.id"] : []),
    ...(google
      ? [
          "programs.program_group_id.race_teams.google_group_id.name",
          "programs.program_group_id.race_teams.google_group_id.email",
        ]
      : []),
  ];
}

/** A program's group as the catalog shows it. A related row's id comes back alone when its fields can't be read. */
function groupOf(row: GroupRead | string | null): CatalogProgram["group"] {
  if (!row || typeof row !== "object") {
    return null;
  }
  const raceTeam = row.race_teams?.[0];
  const google = raceTeam?.google_group_id;
  return {
    name: row.name,
    raceTeam: raceTeam !== undefined,
    googleGroup: google && typeof google === "object" ? google : null,
  };
}
type ProductRow = Omit<CatalogProduct, "programs"> & { programs: ProgramRow[] };

/** Every row of `table`, or none when the person can't read it, so one page needn't wait on a table it doesn't show. */
const readIf = <T>(permissions: Permissions | undefined, table: string, fields: string[], filter?: object) =>
  canRead(permissions, table) ? readAll<T>(table, filter, fields) : Promise.resolve([] as T[]);

/** The catalog: program areas, products with their programs, offerings, the chart of accounts, and qualifications. */
export const catalogQuery = (permissions: Permissions | undefined) =>
  queryOptions({
    queryKey: ["catalog"],
    queryFn: async (): Promise<Catalog> => {
      const [areas, products, offerings, accounts, costAccounts, qualifications, covers] = await Promise.all([
        readIf<CatalogArea>(permissions, "program_areas", ["id", "name", "revenue_account_id"]),
        readIf<ProductRow>(permissions, "products", [
          "id",
          "name",
          "kind",
          "program_area_id",
          "revenue_account_id",
          ...programFields(permissions),
        ]),
        readIf<Omit<CatalogOffering, keyof SessionFields | "session_id"> & WithSession>(permissions, "offerings", [
          "id",
          "product_id",
          "price_cents",
          "capacity",
          "clubspot_class_id",
          "archived_at",
          "term_id",
          "session_id.id",
          ...SESSION_FIELDS,
        ]).then((rows) => rows.map((row) => ({ ...throughSession(row), session_id: row.session_id?.id ?? null }))),
        readIf<CatalogAccount>(permissions, "accounts", [
          "id",
          "number",
          "name",
          "type",
          "form_990_line_id.part",
          "form_990_line_id.line",
          "form_990_line_id.name",
          "included_in_mtdc",
          "default_function",
          "parent_id",
          "contra_account_id",
          "retired",
        ]),
        readIf<CostAccount>(permissions, "organization_cost_accounts", ["cost_type", "account_id"]),
        readIf<{ id: string; name: string }>(permissions, "qualifications", ["id", "name"]),
        readIf<{ qualification_id: string; covers_id: string }>(permissions, "qualification_covers", [
          "qualification_id",
          "covers_id",
        ]),
      ]);
      return {
        areas,
        products: products.map(({ programs, ...product }) => ({
          ...product,
          programs: (programs ?? []).map(({ program_group_id, ...program }) => ({
            ...program,
            group: groupOf(program_group_id),
          })),
        })),
        offerings,
        accounts,
        costAccounts,
        qualifications: qualifications.map((q) => ({
          ...q,
          covers: covers.filter((c) => c.qualification_id === q.id).map((c) => c.covers_id),
        })),
      };
    },
  });
