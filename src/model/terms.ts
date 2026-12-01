/**
 * A part of the year in a Financial Plan's Operations Plan, such as Spring, or the whole year, which has no name
 * (cyc-seattle/platform#251, #457). An offering is in one of them, by its id.
 */
export interface Term {
  key: string;
  name: string | null;
  starts_on: string;
  ends_on: string;
}

/** Terms by start date, then name. */
export const byStart = (terms: Term[]) =>
  [...terms].sort((a, b) => a.starts_on.localeCompare(b.starts_on) || (a.name ?? "").localeCompare(b.name ?? ""));
