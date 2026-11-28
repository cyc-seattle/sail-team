import { createFileRoute, redirect } from "@tanstack/react-router";

// Each program area's team had its own page here. Race teams have their own ids, so old links land on the person's
// own team.
export const Route = createFileRoute("/roster/$teamId")({
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/roster", search, replace: true });
  },
});
