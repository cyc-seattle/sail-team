import { createFileRoute, redirect } from "@tanstack/react-router";

// The page was at /rosters while the portal's own roster held /roster. Old links still land on the person's team.
export const Route = createFileRoute("/rosters/")({
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/roster", search, replace: true });
  },
});
