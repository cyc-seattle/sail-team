import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import { closedDays, doublehandedOfferings, doublehandedSchedule, summerOfferings, summerSchedule } from "./fixtures";
import { PlanCalendar } from "./plan-calendar";

const meta = {
  component: PlanCalendar,
  args: {
    areas: [
      { key: "summer", name: "Summer", blocks: summerSchedule, offerings: summerOfferings },
      { key: "doublehanded", name: "Doublehanded", blocks: doublehandedSchedule, offerings: doublehandedOfferings },
    ],
    closedDays,
    day: "2027-06-30",
    onDayChange: () => {},
  },
  // Keeps the day as the page keeps it in its address.
  render: function Render(args) {
    const [day, setDay] = useState(args.day);
    return <PlanCalendar {...args} day={day} onDayChange={setDay} />;
  },
} satisfies Meta<typeof PlanCalendar>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Every area's offerings over the year, and a day's blocks at their times. */
export const Calendar: Story = {};

/** Each area's row shows its participants each week, and the last row every program's. */
export const ParticipantsPerWeek: Story = {
  play: async ({ canvas }) => {
    const year = canvas.getByRole("group", { name: "Year" });
    await expect(year).toHaveTextContent("All programs");
    // Doublehanded's eight offerings: in its first week, J-Pod, K-Pod and L-Pod's spring offerings, 12 + 14 + 8.
    await expect(within(year).getAllByText("34").length).toBeGreaterThan(0);
  },
};

/**
 * Each activity shows its staff and boats, one to a line, and a block's setup and clean up are its own. Its programs sit
 * side by side in the catalog's order.
 */
export const ABlock: Story = {
  args: { day: "2027-06-29" },
  play: async ({ canvas }) => {
    const camp = canvas.getByRole("group", { name: "Summer Camp" });
    await expect(camp).toHaveTextContent("Guppies");
    await expect(camp).toHaveTextContent("Shared");
    await expect(camp).toHaveTextContent("6 powerboats");
    await expect(camp).toHaveTextContent("of 10 participants");
    const text = camp.textContent ?? "";
    await expect(text.indexOf("Guppies")).toBeLessThan(text.indexOf("Opti Camp"));
  },
};

/** An activity too short to show its staff and boats opens to them. */
export const AShortActivity: Story = {
  args: { day: "2027-06-29" },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getAllByRole("button", { name: /^Setup/ })[0]!);
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByRole("dialog", { name: /^Setup/ })).toHaveTextContent("4 Instructors");
  },
};

/** An overnight runs to the end of its day, and goes on the next morning. It lists its costs, such as its food. */
export const AnOvernight: Story = {
  args: { day: "2027-06-30" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/4:00 PM–9:00 AM/)).toBeVisible();
    // Its food is a cost, listed after its staff and boats.
    await expect(canvas.getByText("Food $450")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: /^Thu 1/ }));
    await expect(canvas.getByText("· Continued", { exact: false })).toBeVisible();
    await expect(canvas.getByText(/4:00 PM–9:00 AM/)).toBeVisible();
  },
};

/** A regatta day: the drive there and back are the team's own travel, hatched. */
export const ARegattaDay: Story = {
  args: { day: "2027-08-07" },
  play: async ({ canvas }) => {
    const day = canvas.getByRole("group", { name: "Islands Regatta" });
    await expect(day).toHaveTextContent("Travel");
    await expect(day).toHaveTextContent("2 powerboats");
    // A cost at one of the year's rates shows its quantity and the rate.
    await expect(day).toHaveTextContent("Hotel $600 (4 nights × $150)");
  },
};

/** A week is chosen from anywhere in its column, and a closed day says so. */
export const AClosedDay: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Week of Jul 5" }));
    await userEvent.click(canvas.getByRole("button", { name: "Mon 5 Closed" }));
    await expect(canvas.getByRole("heading", { name: /Closed for Independence Day, observed/ })).toBeVisible();
  },
};

/** A block of one activity is just that activity, with its participants, and its staff and boats one to a line. */
export const ABlockOfOne: Story = {
  args: { day: "2027-06-29" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("9 of 16 participants")).toBeVisible();
    await expect(canvas.getAllByText("4 sailor-owned 420s")[0]).toBeVisible();
  },
};

/**
 * A day's light shows beside its hours, unbroken, with a line and an icon at its sunrise and sunset, so a fall practice
 * shows it runs past dark. It opens to the day's dawns and dusks, its sunrise and sunset among them.
 */
export const AfterDark: Story = {
  args: { day: "2027-11-16" },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByText("Sunrise 7:16 AM")).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Daylight" }));
    const light = await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: "Daylight" });
    await expect(light).toHaveTextContent("Civil dusk5:05 PM");
    await expect(light).toHaveTextContent("Sunset4:31 PM");
  },
};

const kPod = doublehandedOfferings.find((o) => o.key === "K-Pod-Spring")!;
const pods = [
  ...doublehandedOfferings,
  { ...kPod, key: "K-Pod-Spring-2", session: "Tuesdays & Thursdays" },
  { ...kPod, key: "K-Pod-Spring-3", session: "Wednesdays & Thursdays" },
];
const at = (
  key: string,
  offering_id: string | null,
  kind: "practice" | "setup" | "clean_up",
  from: string,
  to: string,
  parts: string[],
) => ({
  key,
  offering_id,
  kind,
  start_time: from,
  end_time: to,
  on_water_minutes: kind === "practice" ? 120 : 0,
  parts,
});

/**
 * Five pods practicing together beside the staff and boats they share, as on a Friday in March, read across like any
 * activity. Each opens on hover to all of it, for what its column is too narrow to show.
 */
export const ASharedColumn: Story = {
  args: {
    day: "2027-03-05",
    areas: [
      {
        key: "doublehanded",
        name: "Doublehanded",
        offerings: pods,
        blocks: [
          {
            key: "pods",
            date: "2027-03-05",
            name: "Doublehanded Practice",
            activities: [
              at("setup", null, "setup", "16:15:00", "16:30:00", ["1 Coach", "1 Sailing Director"]),
              at("j", "J-Pod-Spring", "practice", "16:30:00", "18:30:00", []),
              at("k", "K-Pod-Spring", "practice", "16:30:00", "18:30:00", []),
              at("k2", "K-Pod-Spring-2", "practice", "16:30:00", "18:30:00", []),
              at("k3", "K-Pod-Spring-3", "practice", "16:30:00", "18:30:00", []),
              at("l", "L-Pod-Spring", "practice", "16:30:00", "18:30:00", []),
              at("shared", null, "practice", "16:30:00", "18:30:00", [
                "1 Coach",
                "1 Sailing Director",
                "10 FJs",
                "2 C420s",
                "2 powerboats",
              ]),
              at("clean", null, "clean_up", "18:30:00", "18:45:00", ["1 Coach", "1 Sailing Director"]),
            ],
          },
        ],
      },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    const shared = canvas.getByText("Shared").closest<HTMLElement>("[data-popup-open], div")!;
    await userEvent.hover(shared);
    const card = await within(canvasElement.ownerDocument.body).findByRole("dialog", {
      name: "Shared, 4:30 PM–6:30 PM",
    });
    for (const name of ["10 FJs", "2 C420s", "2 powerboats"]) {
      await expect(card).toHaveTextContent(name);
    }
  },
};
