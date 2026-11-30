import { createItem, deleteItem, updateItem } from "@directus/sdk";
import { queryOptions } from "@tanstack/react-query";
import type {
  CatalogSession,
  ClubspotCamp,
  ClubspotClass,
  ClubspotSession,
  FormInput,
  OfferingInput,
  RegistrationForm,
  SessionInput,
  SessionsData,
} from "@/model/sessions";
import { canRead, type Permissions } from "./access.ts";
import { appDirectus } from "./app.ts";
import { readAll } from "./plans.ts";

const readIf = <T>(permissions: Permissions | undefined, table: string, fields: string[]) =>
  canRead(permissions, table) ? readAll<T>(table, undefined, fields) : Promise.resolve([] as T[]);

/**
 * Every registration form and session, archived ones too, and Clubspot's camps, sessions and classes to link them to,
 * when the person can read Clubspot's.
 */
export const sessionsQuery = (permissions: Permissions | undefined) =>
  queryOptions({
    queryKey: ["catalog", "sessions"],
    queryFn: async (): Promise<SessionsData> => {
      const [forms, sessions, camps, clubspotSessions, classes] = await Promise.all([
        readIf<RegistrationForm>(permissions, "registration_forms", [
          "id",
          "name",
          "opens_on",
          "clubspot_camp_id",
          "archived_at",
        ]),
        readIf<CatalogSession>(permissions, "sessions", [
          "id",
          "name",
          "starts_on",
          "ends_on",
          "registration_form_id",
          "clubspot_session_id",
          "archived_at",
        ]),
        readIf<ClubspotCamp>(permissions, "clubspot_camps", ["id", "name", "start_date", "end_date"]),
        readIf<ClubspotSession>(permissions, "clubspot_sessions", ["id", "camp_id", "name", "start_date", "end_date"]),
        readIf<ClubspotClass>(permissions, "clubspot_classes", ["id", "camp_id", "name"]),
      ]);
      return { forms, sessions, camps, clubspotSessions, classes };
    },
  });

const client = () => appDirectus().client;
const now = () => new Date().toISOString();

export async function createSession(input: SessionInput): Promise<void> {
  await client().request(createItem("sessions", input));
}

export async function updateSession(id: string, input: SessionInput): Promise<void> {
  await client().request(updateItem("sessions", id, input));
}

/** Archives a session, or brings it back. */
export async function archiveSession(id: string, archived: boolean): Promise<void> {
  await client().request(updateItem("sessions", id, { archived_at: archived ? now() : null }));
}

/** Deletes a session made by mistake. Directus refuses one an offering is in. */
export async function deleteSession(id: string): Promise<void> {
  await client().request(deleteItem("sessions", id));
}

export async function createForm(input: FormInput): Promise<void> {
  await client().request(createItem("registration_forms", input));
}

export async function updateForm(id: string, input: FormInput): Promise<void> {
  await client().request(updateItem("registration_forms", id, input));
}

export async function archiveForm(id: string, archived: boolean): Promise<void> {
  await client().request(updateItem("registration_forms", id, { archived_at: archived ? now() : null }));
}

export async function createOffering(input: OfferingInput): Promise<void> {
  await client().request(createItem("offerings", input));
}

export async function updateOffering(id: string, input: OfferingInput): Promise<void> {
  await client().request(updateItem("offerings", id, input));
}

export async function archiveOffering(id: string, archived: boolean): Promise<void> {
  await client().request(updateItem("offerings", id, { archived_at: archived ? now() : null }));
}
