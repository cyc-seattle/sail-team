import { customEndpoint } from "@directus/sdk";
import { queryOptions } from "@tanstack/react-query";
import { appDirectus } from "./app.ts";

/** Something that went wrong on a page of the website, and how often. */
export interface WebsiteProblem {
  /** The page's path. */
  page: string;
  /** A 404, any other error status, or what a visitor's browser reported: a script, a file, or a blocked address. */
  kind: "not-found" | "status" | "script" | "file" | "blocked";
  /** The status, or the script's error. Empty for the rest. */
  message: string;
  /** The file that failed, or the address that was blocked. */
  source: string;
  /** The page that linked to it, if the browser said. */
  referrer: string;
  times: number;
  last_seen: string;
}

export interface WebsiteDomain {
  domain: string;
  /** Null when there's no recent uptime check. */
  working: boolean | null;
  visitors: number | null;
  last_visitor: string | null;
  renews: string | null;
}

/** Visits by where they came from and the page they started on, the most first. */
export interface WebsiteVisits {
  /** `title` is empty for an address that isn't a page. */
  pages: { source: string; page: string; title: string; visits: number }[];
  /** Those that followed a link to another site, by its domain. */
  links: { source: string; page: string; domain: string; visits: number }[];
}

/** Whether a problem happened on a page of `site`, or came from a link on it. */
export const isAbout = (problem: WebsiteProblem, page: string, site: string): boolean =>
  problem.page === page || problem.referrer.split(/[?#]/)[0] === site + page;

/** How the website is doing, from platform's `monitoring` endpoint. A section Google didn't answer for is null. */
export interface WebsiteMonitoring {
  problems: WebsiteProblem[] | null;
  /** By week, each from its Monday, the oldest first. */
  visitors: { week: string; visitors: number; views: number }[] | null;
  /** By day, the oldest first, for a range short enough to show each day. */
  visitors_by_day?: { day: string; visitors: number; views: number }[] | null;
  visits: WebsiteVisits | null;
  /** The website's own domain, then each that redirects to it. */
  domains: WebsiteDomain[];
}

/** How many weeks back the endpoint can look. */
export const monitoringWeeks = [4, 8, 26, 52] as const;
export type MonitoringWeeks = (typeof monitoringWeeks)[number];

/** How far back the pages look, kept in the address: 8 weeks, unless it says. */
export const weeksSearch = (weeks: MonitoringWeeks): { weeks?: MonitoringWeeks } => (weeks === 8 ? {} : { weeks });

export const websiteMonitoringQuery = (weeks: MonitoringWeeks) =>
  queryOptions({
    queryKey: ["monitoring", "website", weeks],
    queryFn: () =>
      appDirectus().client.request(
        customEndpoint<WebsiteMonitoring>({ path: "/monitoring/website", method: "GET", params: { weeks } }),
      ),
  });
