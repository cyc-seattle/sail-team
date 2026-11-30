// An offering's session gives its name, dates and Clubspot camp (cyc-seattle/platform#430). Reads take them
// through the session, and hand the rest of the app an offering with them as its own.

/** The session's name and dates, which a household can read too, for a read of offerings beside its own fields. */
export const SESSION_DATES = ["session_id.name", "session_id.starts_on", "session_id.ends_on"];

/** Those and the session's camp, which only staff can read, such as for the catalog. */
export const SESSION_FIELDS = [...SESSION_DATES, "session_id.clubspot_camp_id"];

export interface WithSession {
  session_id?: {
    id?: string;
    name: string;
    starts_on: string;
    ends_on: string;
    clubspot_camp_id?: string | null;
  } | null;
}

export interface SessionFields {
  name: string;
  starts_on: string | null;
  ends_on: string | null;
  clubspot_camp_id: string | null;
}

/** An offering with its session's name, dates and camp as its own. One with no session has none. */
export function throughSession<T extends WithSession>({
  session_id: session,
  ...offering
}: T): Omit<T, "session_id"> & SessionFields {
  return {
    ...offering,
    name: session?.name ?? "",
    starts_on: session?.starts_on ?? null,
    ends_on: session?.ends_on ?? null,
    clubspot_camp_id: session?.clubspot_camp_id ?? null,
  };
}
