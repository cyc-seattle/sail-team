/** An account in the chart of accounts. */
export interface CatalogAccount {
  id: string;
  number: string;
  name: string;
  type: "revenue" | "expense" | "asset" | "liability" | "net_assets";
  /** Whether its costs count in MTDC, which indirect costs are allocated by. */
  included_in_mtdc: boolean;
  /** Its line on Form 990, from the catalog's `form_990_lines`, or none. */
  form_990_line_id: { part: string; line: string; name: string } | null;
  /** The functional-expense column a line booked here takes unless it sets its own. */
  default_function: "program" | "management" | "fundraising" | null;
  parent_id: string | null;
  /** The account this one offsets. */
  contra_account_id: string | null;
  /** Kept for history, and closed to new lines. */
  retired: boolean;
}

export interface CatalogProgram {
  id: string;
  name: string;
  color: string | null;
  /** Its program group, such as J-Pod. Null when it's in none, or the person can't read groups. */
  group: CatalogGroup | null;
}

/** A program group, whether it's a race team, and the race team's Google Group. */
export interface CatalogGroup {
  name: string;
  raceTeam: boolean;
  googleGroup: { name: string; email: string } | null;
}

/** A lasting thing the club sells, with its program details when it's a program. */
export interface CatalogProduct {
  id: string;
  name: string;
  kind: "program" | "charter" | "storage_lease" | "merchandise" | "event_hosting" | "other";
  program_area_id: string | null;
  /** Its own revenue account, for a product in no program area. */
  revenue_account_id: string | null;
  programs: CatalogProgram[];
}

export interface CatalogArea {
  id: string;
  name: string;
  revenue_account_id: string | null;
}

/** What CSC sells: one product for one dated period, such as Guppies week 3 of summer 2027. */
export interface CatalogOffering {
  id: string;
  name: string | null;
  product_id: string;
  starts_on: string | null;
  ends_on: string | null;
  price_cents: number | null;
  capacity: number | null;
  archived_at: string | null;
  /** The session it's sold in, which gives its name and dates. */
  session_id: string | null;
  /** Its class in Clubspot, once linked. */
  clubspot_class_id: string | null;
  /** Its term, such as 2026 Spring (cyc-seattle/platform#457). */
  term_id?: string | null;
}

export interface Qualification {
  id: string;
  name: string;
  /** The qualifications this one also meets a requirement for, by id. */
  covers: string[];
}

export interface CostAccount {
  cost_type: string;
  account_id: string;
}

export const accountTypes: { type: CatalogAccount["type"]; label: string }[] = [
  { type: "revenue", label: "Revenue" },
  { type: "expense", label: "Expenses" },
  { type: "asset", label: "Assets" },
  { type: "liability", label: "Liabilities" },
  { type: "net_assets", label: "Net assets" },
];

export const functionLabels: Record<NonNullable<CatalogAccount["default_function"]>, string> = {
  program: "Program services",
  management: "Management and general",
  fundraising: "Fundraising",
};

export const kindLabels: Record<CatalogProduct["kind"], string> = {
  program: "Program",
  charter: "Charter",
  storage_lease: "Storage lease",
  merchandise: "Merchandise",
  event_hosting: "Event hosting",
  other: "Other",
};

/** Each cost the planning engine calculates, in the order a P&L takes them, by its name in the app. */
export const costTypes: { type: string; label: string }[] = [
  { type: "coach_wages", label: "Coach wages" },
  { type: "salaries", label: "Salaries" },
  { type: "payroll_tax", label: "Payroll tax" },
  { type: "powerboats", label: "Powerboats" },
  { type: "boat_maintenance", label: "Boat upkeep" },
  { type: "resources", label: "Resources" },
  { type: "travel", label: "Travel" },
  { type: "cogs", label: "Cost of goods sold" },
  { type: "card_fees", label: "Card fees" },
];

const byName = new Intl.Collator("en-US", { numeric: true, sensitivity: "base" });

/** Accounts in chart order, by number. */
export const sortAccounts = (accounts: CatalogAccount[]) =>
  [...accounts].sort((a, b) => byName.compare(a.number, b.number));

/** "Part IX, line 7": where an account goes on Form 990, or empty when it doesn't say. */
export function form990({ form_990_line_id: line }: Pick<CatalogAccount, "form_990_line_id">): string {
  return line ? `Part ${line.part}, line ${line.line}` : "";
}

/** A program area, or the products in none, with its products in name order. */
export interface AreaGroup {
  area: CatalogArea | null;
  products: CatalogProduct[];
}

/** Products under their program area, areas by name, then the products in no area. Empty groups are left out. */
export function productsByArea(areas: CatalogArea[], products: CatalogProduct[]): AreaGroup[] {
  const sorted = [...products].sort((a, b) => byName.compare(a.name, b.name));
  const groups: AreaGroup[] = [...areas]
    .sort((a, b) => byName.compare(a.name, b.name))
    .map((area) => ({ area, products: sorted.filter((p) => p.program_area_id === area.id) }));
  groups.push({ area: null, products: sorted.filter((p) => !areas.some((a) => a.id === p.program_area_id)) });
  return groups.filter((g) => g.products.length > 0);
}
