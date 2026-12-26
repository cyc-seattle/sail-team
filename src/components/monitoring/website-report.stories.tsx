import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { websiteMonitoring } from "@/mocks/monitoring";
import { withRouter } from "../../../.storybook/with-router";
import { MonitoringPage } from "./monitoring-page";
import { WebsiteReport } from "./website-report";
import { WeeksSelect } from "./weeks-select";

const website = websiteMonitoring(8);

const meta = {
  component: WebsiteReport,
  args: { website },
  render: (args) => (
    <MonitoringPage current="website" actions={<WeeksSelect weeks={8} onChange={() => {}} />}>
      <WebsiteReport {...args} />
    </MonitoringPage>
  ),
  decorators: [withRouter("/monitoring", [])],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof WebsiteReport>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Every address is a link, and the website's own pages show as paths. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const problems = within(await canvas.findByRole("table", { name: "Problems" }));
    await expect(problems.getByRole("link", { name: "/adult-sailing" })).toHaveAttribute(
      "href",
      "https://cyccommunitysailing.org/adult-sailing",
    );
    await expect(problems.getByRole("link", { name: "www.google.com" })).toBeVisible();
    await expect(problems.getByRole("link", { name: "/_astro/dock.webp" })).toBeVisible();
    const domains = within(canvas.getByRole("table", { name: "Domains" }));
    await expect(domains.getByRole("row", { name: /example\.net/ })).toHaveTextContent("Failing");
    await expect(domains.getByRole("row", { name: /example\.org/ })).toHaveTextContent("Never");
  },
};

/** A website with nothing wrong and no visitors yet. */
export const Quiet: Story = {
  args: {
    website: {
      ...website,
      problems: [],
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
    await expect(await canvas.findAllByText("Google didn't answer. Try again soon.")).toHaveLength(4);
    await expect(canvas.queryByText("Never")).not.toBeInTheDocument();
  },
};
