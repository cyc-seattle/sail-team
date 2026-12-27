import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import type { WebsiteMonitoring } from "@/directus/monitoring";
import { websiteMonitoring } from "@/mocks/monitoring";
import { withRouter } from "../../../.storybook/with-router";
import { WebsitePage, type WebsitePageKey } from "./website-page";
import { MonitoringReport, ProblemsReport } from "./website-report";

const website = websiteMonitoring(8);

function Page({ current, website }: { current: WebsitePageKey; website: WebsiteMonitoring }) {
  const Report = current === "problems" ? ProblemsReport : MonitoringReport;
  return (
    <WebsitePage current={current} weeks={8} onWeeksChange={() => {}}>
      <Report website={website} />
    </WebsitePage>
  );
}

const meta = {
  component: Page,
  args: { website, current: "monitoring" },
  decorators: [withRouter("/website", ["/website/problems"])],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Page>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Who visits, and each domain's state. */
export const Monitoring: Story = {
  play: async ({ canvas }) => {
    const domains = within(await canvas.findByRole("table", { name: "Domains" }));
    await expect(domains.getByRole("row", { name: /example\.net/ })).toHaveTextContent("Failing");
    await expect(domains.getByRole("row", { name: /example\.org/ })).toHaveTextContent("Never");
    await expect(canvas.queryByRole("table", { name: "Problems" })).not.toBeInTheDocument();
  },
};

/** Every address is a link, and the website's own pages show as paths. */
export const Problems: Story = {
  args: { current: "problems" },
  play: async ({ canvas }) => {
    const problems = within(await canvas.findByRole("table", { name: "Problems" }));
    await expect(problems.getByRole("link", { name: "/adult-sailing" })).toHaveAttribute(
      "href",
      "https://cyccommunitysailing.org/adult-sailing",
    );
    await expect(problems.getByRole("link", { name: "www.google.com" })).toBeVisible();
    await expect(problems.getByRole("link", { name: "/_astro/dock.webp" })).toBeVisible();
  },
};

/** A long address stays on one line, cut short, and a column's heading sorts by it, then the other way. */
export const SortedProblems: Story = {
  args: { current: "problems" },
  play: async ({ canvas }) => {
    const table = await canvas.findByRole("table", { name: "Problems" });
    const times = () =>
      within(table)
        .getAllByRole("row")
        .slice(1)
        .map((r) => within(r).getAllByRole("cell")[3]!.textContent);
    await userEvent.click(within(table).getByRole("button", { name: "Times" }));
    await expect(times()).toEqual(["6", "4", "3", "2", "1"]);
    await userEvent.click(within(table).getByRole("button", { name: "Times" }));
    await expect(times()).toEqual(["1", "2", "3", "4", "6"]);
    await userEvent.click(within(table).getByRole("button", { name: "Page" }));
    await expect(within(table).getAllByRole("row")[1]).toHaveTextContent("/calendar");
  },
};

/** Four weeks show each day. */
export const ByDay: Story = {
  args: { website: websiteMonitoring(4) },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("figure", { name: "Visitors by day" })).toBeVisible();
  },
};

/** A website with nothing wrong. */
export const NoProblems: Story = {
  args: { current: "problems", website: { ...website, problems: [] } },
};

/** A website with no visitors yet. */
export const NoVisitors: Story = {
  args: {
    website: {
      ...website,
      pages: [],
      referrers: [],
      visitors: website.visitors!.map((w) => ({ ...w, visitors: 0, views: 0 })),
    },
  },
};

/** Google answered for none of it, so each section says so, and a domain's visitors stay blank. */
export const NoAnswer: Story = {
  args: {
    website: {
      problems: null,
      visitors: null,
      pages: null,
      referrers: null,
      domains: website.domains.map((d) => ({ ...d, working: null, visitors: null, last_visitor: null })),
    },
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findAllByText("Google didn't answer. Try again soon.")).toHaveLength(3);
    await expect(canvas.queryByText("Never")).not.toBeInTheDocument();
  },
};
