import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import {
  closedDays,
  doublehandedOfferings,
  doublehandedSchedule,
  summerOfferings,
  summerSchedule,
  warnings,
} from "./fixtures";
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

/** Each area's row shows its participants each week, and the first row every program's. */
export const ParticipantsPerWeek: Story = {
  play: async ({ canvas }) => {
    const year = canvas.getByRole("group", { name: "Year" });
    await expect(year.textContent!.indexOf("All programs")).toBeLessThan(year.textContent!.indexOf("Summer"));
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
    await expect(canvas.getAllByText("4 420s from Participants")[0]).toBeVisible();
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
  times?: Record<string, { start_time: string; end_time: string }>,
) => ({
  key,
  offering_id,
  kind,
  start_time: from,
  end_time: to,
  parts,
  ...(times && { times }),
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

const ilca = [
  { ...kPod, key: "ILCA-Spring", program: "ILCA", session: "Spring" },
  { ...kPod, key: "ILCA-4-Spring", program: "ILCA 4", session: "Spring" },
];
const camps = summerOfferings.filter((o) => /-(1|4)$/.test(o.key)).slice(0, 4);

/**
 * A weekday in spring and a camp day in summer, as planners set them up: each block's setup and clean up are 15 minutes,
 * before and after the practices, and each stays visible and opens to its staff.
 */
export const SetupAndCleanUp: Story = {
  args: {
    day: "2027-03-02",
    areas: [
      {
        key: "singlehanded",
        name: "Singlehanded",
        offerings: ilca,
        blocks: [
          {
            key: "ilca",
            date: "2027-03-02",
            name: "ILCA Practice",
            activities: [
              at("ilca-setup", null, "setup", "15:45:00", "16:00:00", ["1 Coach"]),
              at("ilca-7", "ILCA-Spring", "practice", "16:00:00", "18:30:00", ["1 Coach", "1 powerboat"]),
              at("ilca-4", "ILCA-4-Spring", "practice", "16:00:00", "18:30:00", ["1 Coach", "1 powerboat"]),
              at("ilca-clean", null, "clean_up", "18:30:00", "18:45:00", ["1 Coach"]),
            ],
          },
        ],
      },
      {
        key: "doublehanded",
        name: "Doublehanded",
        offerings: pods,
        blocks: [
          {
            key: "dh",
            date: "2027-03-02",
            name: "Doublehanded Practice",
            activities: [
              at("dh-setup", null, "setup", "16:15:00", "16:30:00", ["1 Coach", "1 Sailing Director"]),
              at("dh-j", "J-Pod-Spring", "practice", "16:30:00", "18:30:00", ["1 Coach"]),
              at("dh-k", "K-Pod-Spring", "practice", "16:30:00", "18:30:00", ["1 Coach"]),
              at("dh-clean", null, "clean_up", "18:30:00", "18:45:00", ["1 Coach", "1 Sailing Director"]),
            ],
          },
        ],
      },
      {
        key: "summer",
        name: "Summer",
        offerings: camps,
        blocks: [
          {
            key: "camp",
            date: "2027-06-29",
            name: "Summer Camp",
            activities: [
              at("camp-setup", null, "setup", "08:45:00", "09:00:00", ["4 Instructors"]),
              ...camps.map((o, i) => at(`camp-${i}`, o.key, "practice", "09:00:00", "16:00:00", ["2 Instructors"])),
              at("camp-boats", null, "practice", "09:00:00", "16:00:00", ["6 powerboats"]),
              at("camp-clean", null, "clean_up", "16:00:00", "16:15:00", ["4 Instructors"]),
            ],
          },
        ],
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button", { name: /^Setup/ })).toHaveLength(2);
    await expectReadable(canvas.getByRole("group", { name: "ILCA Practice" }));
    await expectReadable(canvas.getByRole("group", { name: "Doublehanded Practice" }));
  },
};

/**
 * A block's setup and clean up are tall enough for their name and times, inside the block, clear of its name above it
 * and of the activities beside and after them.
 */
async function expectReadable(block: HTMLElement) {
  const box = (e: Element) => e.getBoundingClientRect();
  const frame = box(block);
  const boxes = [...block.querySelectorAll<HTMLElement>("[data-slot=popover-trigger], [aria-haspopup]")];
  const around = boxes.filter((e) => /^(Setup|Clean up)/.test(e.textContent ?? ""));
  await expect(around).toHaveLength(2);
  const title = block.querySelector("span[aria-hidden]")!;
  for (const e of around) {
    const r = box(e);
    await expect(e).toBeVisible();
    await expect(r.height).toBeGreaterThanOrEqual(18);
    await expect(r.top).toBeGreaterThanOrEqual(frame.top);
    await expect(r.bottom).toBeLessThanOrEqual(frame.bottom);
    await expect(r.top).toBeGreaterThanOrEqual(box(title).bottom);
    for (const other of boxes.filter((o) => o !== e)) {
      const o = box(other);
      const overlaps = r.left < o.right && o.left < r.right && r.top < o.bottom && o.top < r.bottom;
      await expect(overlaps).toBe(false);
    }
  }
}

/** A camp day's setup before its camps and their shared powerboats, and its clean up after them. */
export const CampSetupAndCleanUp: Story = {
  args: { ...SetupAndCleanUp.args, day: "2027-06-29" },
  play: async ({ canvas }) => {
    await expectReadable(canvas.getByRole("group", { name: "Summer Camp" }));
  },
};

const optis = [
  { ...kPod, key: "Opti-Dev-Spring", program: "Opti Development", session: "Spring" },
  { ...kPod, key: "Opti-Race-Spring", program: "Opti Race Team", session: "Spring" },
];

/** A block that's short shows the worst of its warnings at its corner, which opens on hover to each one. */
export const AShortBlock: Story = {
  args: {
    day: "2027-03-01",
    areas: [
      {
        key: "singlehanded",
        name: "Singlehanded",
        offerings: optis,
        blocks: [
          {
            key: "opti-practice",
            date: "2027-03-01",
            name: "Opti Practice",
            activities: [
              at("opti-setup", null, "setup", "15:45:00", "16:00:00", ["1 Coach"]),
              at("opti-dev", "Opti-Dev-Spring", "practice", "16:00:00", "18:30:00", [
                "1 Coach",
                "10 SailQubes",
                "1 powerboat",
              ]),
              at("opti-race", "Opti-Race-Spring", "practice", "16:00:00", "18:30:00", [
                "1 Coach",
                "9 Optis",
                "1 powerboat",
              ]),
              at("opti-clean", null, "clean_up", "18:30:00", "18:45:00", ["1 Coach"]),
            ],
          },
        ],
      },
    ],
    warnings: [
      {
        key: "opti-powerboats",
        code: "short_of_powerboats",
        category: "allocation",
        severity: "error",
        subject: "opti-practice",
        area: "singlehanded",
        date: "2027-03-01",
        message:
          "Mon March 1, 4:00 pm-6:30 pm: Opti Practice needs 3 powerboats and has 2: 10 SailQubes at 8 per powerboat (1.25) and 8 Optis at 10 per powerboat (0.8).",
      },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.hover(canvas.getByRole("button", { name: "1 error" }));
    const card = await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: "1 error" });
    await expect(card).toHaveTextContent("Opti Practice needs 3 powerboats and has 2");
  },
};

/**
 * A block of one is drawn as its activity, so its mark follows the activity's name, and its warnings are with the rest
 * of it when it opens.
 */
export const AShortBlockOfOne: Story = {
  args: {
    day: "2027-06-30",
    warnings: [
      {
        key: "clinic-staff",
        code: "short_of_staff",
        category: "allocation",
        severity: "error",
        subject: "clinic-2027-06-30",
        area: "summer",
        date: "2027-06-30",
        message: "Wed June 30, 1:00 pm-4:00 pm: 2027 Summer Race Camp · Week 1 needs 2 staff. It has 1.",
      },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    // Its mark is read out after its name, as the day's is under its date.
    const clinic = canvas
      .getAllByText(", 1 error")
      .map((mark) => mark.closest<HTMLElement>("div")!)
      .find((box) => box.textContent!.startsWith("Race Camp"))!;
    await userEvent.hover(clinic);
    const card = await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: /^Race Camp, 1:00 PM/ });
    await expect(card).toHaveTextContent("needs 2 staff. It has 1.");
  },
};

/**
 * A warning about the organization's boats is about the day, not one block, so it's beside the date, and the blocks out
 * that day are below it.
 */
export const TheOrganizationsBoats: Story = {
  args: { day: "2027-07-12", warnings },
  play: async ({ canvas, canvasElement }) => {
    const heading = canvas.getByRole("heading", { name: /July 12/ });
    await userEvent.hover(within(heading.parentElement!).getByRole("button", { name: "1 warning" }));
    const list = await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: "1 warning" });
    await expect(list).toHaveTextContent("11 Sailqubes out at once. CSC has 8.");
    await expect(list).not.toHaveTextContent("needs 4 powerboats");
  },
};

/**
 * Staff and boats on an activity for less than all of it show their own times under them, after a bar of the activity's
 * time with theirs solid: powerboats out the middle two hours of a practice, and a coach who leaves an hour early. Those there
 * for all of it show no times.
 */
export const PartOfAnActivity: Story = {
  args: {
    day: "2027-03-02",
    areas: [
      {
        key: "doublehanded",
        name: "Doublehanded",
        offerings: doublehandedOfferings,
        blocks: [
          {
            key: "dh",
            date: "2027-03-02",
            name: "Doublehanded Practice",
            activities: [
              at("dh-setup", null, "setup", "16:15:00", "16:30:00", ["1 Coach", "1 Sailing Director"]),
              at("dh-j", "J-Pod-Spring", "practice", "16:30:00", "19:30:00", ["2 Coaches", "6 420s"]),
              at("dh-k", "K-Pod-Spring", "practice", "16:30:00", "19:30:00", ["1 Coach", "6 FJs"], {
                "1 Coach": { start_time: "16:30:00", end_time: "18:30:00" },
              }),
              at("dh-boats", null, "practice", "16:30:00", "19:30:00", ["1 Sailing Director", "2 powerboats"], {
                "2 powerboats": { start_time: "17:00:00", end_time: "19:00:00" },
              }),
              at("dh-clean", null, "clean_up", "19:30:00", "19:45:00", ["1 Coach", "1 Sailing Director"]),
            ],
          },
        ],
      },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    const practice = canvas.getByRole("group", { name: "Doublehanded Practice" });
    await expect(practice).toHaveTextContent(
      "2 powerboats, 5:00 PM–7:00 PM, starts 30 minutes in, ends 30 minutes early",
    );
    await expect(practice).toHaveTextContent("1 Coach, 4:30 PM–6:30 PM, ends 1 hour early");
    await expect(practice).not.toHaveTextContent("2 Coaches, ");
    // It shows when the activity opens, too.
    await userEvent.hover(canvas.getByText("Shared").closest<HTMLElement>("div")!);
    const card = await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: /^Shared/ });
    await expect(card).toHaveTextContent("5:00 PM–7:00 PM");
  },
};
