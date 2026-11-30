import { formatDays } from "./dates.ts";

/** What families sign up on at once, such as 2027 Summer Sailing Camps: one Clubspot camp. */
export interface RegistrationForm {
  id: string;
  name: string;
  /** When families can sign up. */
  opens_on: string | null;
  clubspot_camp_id: string | null;
  archived_at: string | null;
}

/** What a family signs up for, such as Week 8 or Fall, with its dates: one Clubspot session. */
export interface CatalogSession {
  id: string;
  name: string;
  starts_on: string;
  ends_on: string;
  registration_form_id: string | null;
  clubspot_session_id: string | null;
  archived_at: string | null;
}

/** A camp in Clubspot, which a registration form is. */
export interface ClubspotCamp {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
}

/** A session in Clubspot, in one camp. */
export interface ClubspotSession {
  id: string;
  camp_id: string;
  name: string | null;
  start_date: string | null;
  end_date: string | null;
}

/** An age or skill group in a Clubspot camp, which an offering is sold as. */
export interface ClubspotClass {
  id: string;
  camp_id: string;
  name: string;
}

/** The registration forms, sessions, and what Clubspot has to link them to, as far as the person can read it. */
export interface SessionsData {
  forms: RegistrationForm[];
  sessions: CatalogSession[];
  camps: ClubspotCamp[];
  clubspotSessions: ClubspotSession[];
  classes: ClubspotClass[];
}

export type SessionInput = Pick<
  CatalogSession,
  "name" | "starts_on" | "ends_on" | "registration_form_id" | "clubspot_session_id"
>;
export type FormInput = Pick<RegistrationForm, "name" | "opens_on" | "clubspot_camp_id">;

/** An offering as its form sets it: one product in one session. */
export interface OfferingInput {
  product_id: string;
  session_id: string;
  price_cents: number | null;
  capacity: number | null;
  clubspot_class_id: string | null;
}

const byName = new Intl.Collator("en-US", { numeric: true, sensitivity: "base" });

/** Sessions by the day they start, then by name with numbers in order. */
export const sortSessions = (sessions: CatalogSession[]) =>
  [...sessions].sort((a, b) => a.starts_on.localeCompare(b.starts_on) || byName.compare(a.name, b.name));

/** Forms newest first, by the day they open, then by name. One that doesn't say when it opens comes first. */
export const sortForms = (forms: RegistrationForm[]) =>
  [...forms].sort(
    (a, b) => (b.opens_on ?? "9999").localeCompare(a.opens_on ?? "9999") || byName.compare(a.name, b.name),
  );

export const hasEnded = (session: CatalogSession, today: string) => session.ends_on < today;

/** A registration form, or the sessions on none, with its sessions in order. */
export interface FormGroup {
  form: RegistrationForm | null;
  sessions: CatalogSession[];
}

/**
 * Sessions under their registration form, newest form first, then those on none. Past and archived sessions are left
 * out unless asked for, and so is a form left with none.
 */
export function sessionsByForm(
  data: Pick<SessionsData, "forms" | "sessions">,
  today: string,
  show: { past: boolean; archived: boolean },
): FormGroup[] {
  const shown = sortSessions(
    data.sessions.filter((s) => (show.archived || s.archived_at === null) && (show.past || !hasEnded(s, today))),
  );
  const groups: FormGroup[] = sortForms(data.forms).map((form) => ({
    form,
    sessions: shown.filter((s) => s.registration_form_id === form.id),
  }));
  groups.push({ form: null, sessions: shown.filter((s) => !data.forms.some((f) => f.id === s.registration_form_id)) });
  return groups.filter((g) => g.sessions.length > 0);
}

/** "Week 3, Jun 22, 2027 to Jun 26, 2027": a session where only its name won't tell it from others. */
export const sessionLabel = (session: Pick<CatalogSession, "name" | "starts_on" | "ends_on">) =>
  `${session.name}, ${formatDays(session.starts_on, session.ends_on)}`;

/** A Clubspot session by its name and dates, which Clubspot may leave out. */
export function clubspotSessionLabel(session: ClubspotSession): string {
  const days = formatDays(session.start_date, session.end_date);
  return [session.name, days].filter(Boolean).join(", ") || "Unnamed session";
}

/** The camp a form is, if it's linked to one. */
export const campOf = (form: RegistrationForm | null | undefined, camps: ClubspotCamp[]) =>
  camps.find((c) => c.id === form?.clubspot_camp_id) ?? null;

/** The Clubspot sessions in `campId` no other session links to, so each stays one to one. */
export const freeClubspotSessions = (data: SessionsData, campId: string, session: CatalogSession | null) =>
  data.clubspotSessions
    .filter((c) => c.camp_id === campId)
    .filter((c) => !data.sessions.some((s) => s.id !== session?.id && s.clubspot_session_id === c.id))
    .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? ""));

/** The Clubspot camps no other form links to. */
export const freeCamps = (data: SessionsData, form: RegistrationForm | null) =>
  data.camps
    .filter((c) => !data.forms.some((f) => f.id !== form?.id && f.clubspot_camp_id === c.id))
    .sort((a, b) => (b.start_date ?? "").localeCompare(a.start_date ?? "") || byName.compare(a.name, b.name));
