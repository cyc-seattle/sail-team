import { canWrite } from "./access.ts";
import { useSession } from "./use-session.ts";

/** Whether the person can apply Sync from plan: a Catalog Writer, who changes offerings. */
export function useCanSync(): boolean {
  const session = useSession();
  return session.kind === "signed-in" && canWrite(session.permissions, "offerings", "update");
}
