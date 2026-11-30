import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { SessionView } from "@/components/catalog/session-view";
import { NoticePage } from "@/components/shell/notice-page";
import type { Permissions } from "@/directus/access";
import type { Catalog } from "@/directus/catalog";
import { seattleToday } from "@/model/roster";
import type { SessionsData } from "@/model/sessions";
import { useOfferingActions, useSessionActions, WithSessions } from "./-catalog";

export const Route = createFileRoute("/catalog/sessions_/$sessionId")({
  component: SessionPage,
});

function SessionPage() {
  const { sessionId } = Route.useParams();
  return (
    <WithSessions>
      {(catalog, data, permissions) => (
        <Session id={sessionId} catalog={catalog} data={data} permissions={permissions} />
      )}
    </WithSessions>
  );
}

function Session({
  id,
  catalog,
  data,
  permissions,
}: {
  id: string;
  catalog: Catalog;
  data: SessionsData;
  permissions: Permissions | undefined;
}) {
  const navigate = useNavigate();
  const actions = useSessionActions(permissions);
  const offeringActions = useOfferingActions(permissions);
  const session = data.sessions.find((s) => s.id === id);
  if (!session) {
    return <NoticePage title="There's no session here" />;
  }
  return (
    <SessionView
      session={session}
      data={data}
      offerings={catalog.offerings}
      products={catalog.products}
      today={seattleToday()}
      actions={actions}
      offeringActions={offeringActions}
      onDeleted={() => void navigate({ to: "/catalog/sessions" })}
    />
  );
}
