import { useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { NoAccess } from "@/components/shell/no-access";
import { canRead } from "@/directus/access";
import { clubspotQuery, type ClubspotData } from "@/directus/sessions";
import { useSession } from "@/directus/use-session";

/** A Clubspot page's content, for someone who reads Clubspot's camps; otherwise a page saying they can't. */
export function WithClubspot({ children }: { children: (data: ClubspotData) => ReactNode }) {
  const session = useSession();
  const permissions = session.kind === "signed-in" ? session.permissions : undefined;
  if (!canRead(permissions, "clubspot_camps")) {
    return <NoAccess what="Clubspot" />;
  }
  return <Loaded>{children}</Loaded>;
}

function Loaded({ children }: { children: (data: ClubspotData) => ReactNode }) {
  const { data } = useSuspenseQuery(clubspotQuery);
  return children(data);
}
