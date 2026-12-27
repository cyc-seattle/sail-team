import type { WebsiteMonitoring } from "@/directus/monitoring";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The website's figures for the last `weeks`, made up, ending at `now`. */
export function websiteMonitoring(weeks: number, now = new Date()): WebsiteMonitoring {
  const ago = (days: number, minutes = 0) => new Date(now.getTime() - days * DAY_MS - minutes * 60_000);
  const day = (date: Date) => date.toISOString().slice(0, 10);
  const sinceMonday = (now.getUTCDay() + 6) % 7;
  return {
    problems: [
      {
        page: "/summer-camps",
        kind: "file",
        message: "",
        source: "/_astro/dock.webp",
        referrer: "",
        times: 6,
        last_seen: ago(0, 5).toISOString(),
      },
      {
        page: "/program/learn-to-row",
        kind: "not-found",
        message: "",
        source: "",
        referrer: "https://cyccommunitysailing.org/adult-sailing",
        times: 4,
        last_seen: ago(1).toISOString(),
      },
      {
        page: "/calendar",
        kind: "script",
        message: "Can't find variable: weeks",
        source: "/_astro/calendar.js:12:8",
        referrer: "",
        times: 1,
        last_seen: ago(3).toISOString(),
      },
      {
        page: "/event-details/spring-social",
        kind: "not-found",
        message: "",
        source: "",
        referrer: "https://www.google.com/",
        times: 2,
        last_seen: ago(5).toISOString(),
      },
      {
        page: "/program-category/summer-sailing-camps-and-clinics/2025/registration/adventure-week-for-teens",
        kind: "not-found",
        message: "",
        source: "",
        referrer: "https://cyccommunitysailing.org/program/teen-adventure-camp-and-overnight-cruise",
        times: 3,
        last_seen: ago(8).toISOString(),
      },
    ],
    visitors: Array.from({ length: weeks }, (_, i) => {
      const visitors = 260 + ((i * 97) % 240);
      return {
        week: day(ago(sinceMonday + 7 * (weeks - 1 - i))),
        visitors,
        views: visitors * 3 + ((i * 53) % 190),
      };
    }),
    visitors_by_day:
      weeks === 4
        ? Array.from({ length: sinceMonday + 22 }, (_, i) => {
            const visitors = 24 + ((i * 37) % 53);
            return { day: day(ago(sinceMonday + 21 - i)), visitors, views: visitors * 3 + ((i * 53) % 40) };
          })
        : null,
    pages: [
      { path: "/", title: "Home", views: 2610 },
      { path: "/summer-camps", title: "Summer Camps", views: 1984 },
      { path: "/adult-sailing", title: "Adult Sailing", views: 1120 },
      { path: "/calendar", title: "Calendar", views: 873 },
      { path: "/race-teams", title: "Race Teams", views: 702 },
      { path: "/donate", title: "Donate", views: 214 },
    ],
    referrers: [
      { source: "google", visitors: 1320 },
      { source: "(direct)", visitors: 811 },
      { source: "newsletter", visitors: 296 },
      { source: "theclubspot.com", visitors: 184 },
      { source: "l.instagram.com", visitors: 97 },
    ],
    domains: [
      {
        domain: "cyccommunitysailing.org",
        working: true,
        visitors: 2811,
        last_visitor: day(now),
        renews: "2029-05-02",
      },
      { domain: "example.com", working: true, visitors: 9, last_visitor: day(ago(12)), renews: "2028-08-17" },
      { domain: "example.net", working: false, visitors: 1, last_visitor: day(ago(40)), renews: "2028-08-17" },
      { domain: "example.org", working: true, visitors: 0, last_visitor: null, renews: "2028-08-17" },
    ],
  };
}
