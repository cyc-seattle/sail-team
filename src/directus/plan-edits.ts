import { createItems, deleteItems, updateItem, updateItemsBatch } from "@directus/sdk";
import type { HeldTable, HeldValue } from "@/model/held-edits";
import { appDirectus } from "./app.ts";

const client = () => appDirectus().client;

/** A Program Plan's notes, or one of its programs', saved as soon as they're written. */
export async function saveNotes(table: "plans" | "plan_programs", id: string, notes: string[]): Promise<void> {
  await client().request(updateItem(table, id, { notes: notes.length > 0 ? notes : null }));
}

/** Changed rows of one table, in one request, so they're applied together or not at all. */
export async function applyRows(table: HeldTable, rows: ({ id: string } & Record<string, HeldValue>)[]): Promise<void> {
  await client().request(updateItemsBatch(table, rows));
}

/** New rows of one table, in one request. */
export async function addRows(table: HeldTable, rows: Record<string, HeldValue>[]): Promise<void> {
  await client().request(createItems(table, rows));
}

/** Rows of one table removed, in one request. */
export async function removeRows(table: HeldTable, ids: string[]): Promise<void> {
  await client().request(deleteItems(table, ids));
}
