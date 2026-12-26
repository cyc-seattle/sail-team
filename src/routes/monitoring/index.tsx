import { createFileRoute, redirect } from "@tanstack/react-router";

/** Where Website's Monitoring was. */
export const Route = createFileRoute("/monitoring/")({
  beforeLoad: () => {
    throw redirect({ to: "/website", replace: true });
  },
});
