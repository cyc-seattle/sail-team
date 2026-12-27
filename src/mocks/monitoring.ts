import type { WebsiteMonitoring, WebsiteVisits } from "@/directus/monitoring";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Made-up visits, in any range. */
const visits: WebsiteVisits = {
  pages: [
    { source: "google", page: "/summer-camps", title: "Summer Camps", visits: 612 },
    { source: "google", page: "/", title: "CYC Community Sailing Center", visits: 431 },
    { source: "(direct)", page: "/", title: "CYC Community Sailing Center", visits: 318 },
    { source: "google", page: "/adult-sailing", title: "Adult Sailing Classes", visits: 246 },
    { source: "(direct)", page: "/calendar", title: "Calendar", visits: 164 },
    { source: "fb", page: "/summer-camps", title: "Summer Camps", visits: 128 },
    { source: "google", page: "/race-teams", title: "Junior Race Teams", visits: 91 },
    { source: "ig", page: "/adult-sailing", title: "Adult Sailing Classes", visits: 77 },
    { source: "newsletter", page: "/summer-camps", title: "Summer Camps", visits: 61 },
    { source: "flyer", page: "/", title: "CYC Community Sailing Center", visits: 54 },
    { source: "flyer", page: "/summer-camps", title: "Summer Camps", visits: 36 },
    { source: "example.org", page: "/adult-sailing", title: "Adult Sailing Classes", visits: 33 },
    { source: "newsletter", page: "/donate", title: "Donate", visits: 29 },
    { source: "(direct)", page: "/donate", title: "Donate", visits: 25 },
    { source: "google", page: "/event-details/spring-social", title: "", visits: 7 },
  ],
  links: [
    { source: "google", page: "/summer-camps", domain: "theclubspot.com", visits: 161 },
    { source: "google", page: "/summer-camps", domain: "maps.app.goo.gl", visits: 19 },
    { source: "google", page: "/", domain: "theclubspot.com", visits: 34 },
    { source: "google", page: "/", domain: "maps.app.goo.gl", visits: 42 },
    { source: "google", page: "/", domain: "www.instagram.com", visits: 17 },
    { source: "google", page: "/adult-sailing", domain: "theclubspot.com", visits: 57 },
    { source: "google", page: "/race-teams", domain: "theclubspot.com", visits: 18 },
    { source: "google", page: "/race-teams", domain: "example.com", visits: 6 },
    { source: "(direct)", page: "/", domain: "theclubspot.com", visits: 21 },
    { source: "(direct)", page: "/", domain: "maps.app.goo.gl", visits: 18 },
    { source: "(direct)", page: "/calendar", domain: "calendar.google.com", visits: 49 },
    { source: "(direct)", page: "/donate", domain: "www.paypal.com", visits: 12 },
    { source: "fb", page: "/summer-camps", domain: "theclubspot.com", visits: 27 },
    { source: "ig", page: "/adult-sailing", domain: "theclubspot.com", visits: 9 },
    { source: "flyer", page: "/", domain: "theclubspot.com", visits: 5 },
    { source: "flyer", page: "/summer-camps", domain: "theclubspot.com", visits: 9 },
    { source: "example.org", page: "/adult-sailing", domain: "theclubspot.com", visits: 6 },
    { source: "newsletter", page: "/summer-camps", domain: "theclubspot.com", visits: 24 },
    { source: "newsletter", page: "/donate", domain: "www.paypal.com", visits: 16 },
  ],
};

/** The website's figures for the last `weeks`, made up, ending at `now`. */
export function websiteMonitoring(weeks: number, now = new Date()): WebsiteMonitoring {
  const ago = (days: number, minutes = 0) => new Date(now.getTime() - days * DAY_MS - minutes * 60_000);
  const day = (date: Date) => date.toISOString().slice(0, 10);
  const sinceMonday = (now.getUTCDay() + 6) % 7;
  return {
    problems: [
      {
        page: "/summer-camps",
        kind: "blocked",
        message: "",
        source: "https://example.com/widget.js",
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
    visits,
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
