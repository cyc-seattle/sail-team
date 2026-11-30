import { createFileRoute } from "@tanstack/react-router";
import { CampsList } from "@/components/clubspot/camps-list";
import { ClubspotPage } from "@/components/clubspot/clubspot-page";
import { WithClubspot } from "./-clubspot";

export const Route = createFileRoute("/clubspot/")({
  component: CampsPage,
});

function CampsPage() {
  return (
    <WithClubspot>
      {(data) => (
        <ClubspotPage current="camps">
          <CampsList data={data} />
        </ClubspotPage>
      )}
    </WithClubspot>
  );
}
