import { createFileRoute } from "@tanstack/react-router";
import { NO_CAMP } from "@/components/catalog/offering-camps";
import { OfferingGrid } from "@/components/catalog/offering-grid";
import { NoticePage } from "@/components/shell/notice-page";
import { useOfferingActions, useSessionActions, WithSessions, type WithSessionsData } from "./-catalog";

export const Route = createFileRoute("/catalog/offerings_/$campId")({
  component: CampPage,
});

function CampPage() {
  const { campId } = Route.useParams();
  return <WithSessions>{(loaded) => <Camp campId={campId} {...loaded} />}</WithSessions>;
}

function Camp({ campId, catalog, data, registrations, permissions }: WithSessionsData & { campId: string }) {
  const sessionActions = useSessionActions(permissions);
  const offeringActions = useOfferingActions(permissions);
  const camp = data.camps.find((c) => c.id === campId) ?? null;
  if (campId !== NO_CAMP && !camp) {
    return <NoticePage title="There's no camp here" />;
  }
  return (
    <OfferingGrid
      camp={camp}
      data={data}
      offerings={catalog.offerings}
      products={catalog.products}
      registrations={registrations}
      sessionActions={sessionActions}
      offeringActions={offeringActions}
    />
  );
}
