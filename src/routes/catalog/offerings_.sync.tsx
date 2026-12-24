import { createFileRoute, redirect } from "@tanstack/react-router";

/** Where Sync from plan was before it had its own tab, so old links still work. */
export const Route = createFileRoute("/catalog/offerings_/sync")({
  validateSearch: (search: Record<string, unknown>): { year?: number } =>
    typeof search["year"] === "number" ? { year: search["year"] } : {},
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/catalog/sync", search, replace: true });
  },
});
