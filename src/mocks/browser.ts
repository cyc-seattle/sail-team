import { setupWorker } from "msw/browser";
import { appDirectus } from "@/directus/app";
import {
  communityParent,
  parentPermissions,
  planner,
  plannerPermissions,
  teamParent,
  teamPermissions,
} from "./fixtures";
import { handlers, type MockSession } from "./handlers";

// Who `mise run dev` signs in as: a planner who is also a parent on a team, or, with `?as=team` or `?as=community` once,
// a parent on a team or on none, kept for the tab.
const sessions: Record<string, MockSession> = {
  planner: { me: planner, permissions: plannerPermissions },
  team: { me: teamParent, permissions: teamPermissions },
  community: { me: communityParent, permissions: parentPermissions },
};

function mockSession(): MockSession {
  const asked = new URLSearchParams(window.location.search).get("as");
  if (asked && asked in sessions) {
    sessionStorage.setItem("sail-team:mock-as", asked);
  }
  return sessions[sessionStorage.getItem("sail-team:mock-as") ?? ""] ?? sessions["planner"]!;
}

/** Answers Directus's requests from made-up data in `mise run dev`. vite.config.ts serves the worker in dev only. */
export async function startMocks() {
  await setupWorker(...handlers(appDirectus().url, mockSession())).start({
    serviceWorker: { url: "/_app/mockServiceWorker.js", options: { scope: "/" } },
    onUnhandledFrame: "bypass",
  });
}
