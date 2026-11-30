import { createFileRoute } from "@tanstack/react-router";
import { CampGrid } from "@/components/clubspot/camp-grid";
import { NoticePage } from "@/components/shell/notice-page";
import { WithClubspot } from "./-clubspot";

export const Route = createFileRoute("/clubspot/camps/$campId")({
  component: CampPage,
});

function CampPage() {
  const { campId } = Route.useParams();
  return (
    <WithClubspot>
      {(data) => {
        const camp = data.camps.find((c) => c.id === campId);
        return camp ? <CampGrid camp={camp} data={data} /> : <NoticePage title="There's no camp here" />;
      }}
    </WithClubspot>
  );
}
