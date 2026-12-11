import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { warnings } from "./fixtures";
import { WarningsSection } from "./warnings-section";

const meta = {
  component: WarningsSection,
  args: { warnings: warnings.filter((w) => w.area === "summer"), onDay: fn() },
} satisfies Meta<typeof WarningsSection>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A program area's warnings, one row for each kind, errors first, then the biggest. Each date opens that day on the calendar. */
export const ProgramArea: Story = {
  play: async ({ canvas, args }) => {
    const rows = canvas.getByRole("table", { name: "Warnings" }).querySelectorAll("tbody tr");
    await expect(rows[0]).toHaveTextContent("Too few powerboats");
    await expect(rows[0]).toHaveTextContent("Error");
    await userEvent.click(canvas.getByRole("button", { name: "Mon, Jul 5" }));
    await expect(args.onDay).toHaveBeenCalledWith("2027-07-05");
  },
};

/** The Overview's, about no program area, with no calendar to open. */
export const Overview: Story = {
  render: () => <WarningsSection warnings={warnings.filter((w) => w.area === "non-program")} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("table", { name: "Warnings" })).toHaveTextContent("Capital entered as a budget line");
  },
};

const fridays = [
  ...["03-05", "03-12", "03-19", "03-26", "04-02", "04-09", "04-23", "04-30", "05-07", "05-14", "05-21", "05-28"],
  ...["09-10", "09-17", "09-24", "10-01", "10-08", "10-15", "10-22", "10-29", "11-05"],
].map((d) => `2027-${d}`);
const regattas: [string, string][] = [
  ["Women's Clinic", "2027-03-06"],
  ["Gold TR Clinic", "2027-03-13"],
  ["RR #2 Gold", "2027-03-20"],
  ["RR #3", "2027-04-17"],
  ["TR Regatta", "2027-04-24"],
  ["Girls' Qualifier", "2027-05-01"],
  ["Singlehand Qualifier", "2027-05-08"],
  ["Keelboat Qualifier", "2027-05-22"],
  ["Mallory / Phebe King", "2027-06-05"],
  ["SSP Mayhem", "2027-09-18"],
  ["RR1 Fall Champs", "2027-09-25"],
  ["Cascadia Cup", "2027-10-09"],
];
const sundayOf = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const longDay = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "long", day: "numeric", timeZone: "UTC" });
const said = (date: string) => longDay.format(new Date(`${date}T00:00:00Z`)).replace(",", "");
let n = 0;
const warning = (code: string, date: string | null, message: string, severity: "error" | "warning" = "error") => ({
  key: `d${n++}`,
  code,
  category: "allocation" as const,
  severity,
  subject: null,
  area: "doublehanded",
  date,
  message,
});
const fall = (d: string) => d >= "2027-09-01";
/** A year like the 2027 plan's Doublehanded: the same shortages on every Friday practice and regatta weekend. */
const year = [
  ...fridays.flatMap((d) => [
    warning(
      "boats_seat_too_few",
      d,
      `Doublehanded Practice's boats seat 24 of the ${fall(d) ? 35 : 39} sailors expected.`,
    ),
    warning("short_of_boats", d, `Doublehanded Practice needs ${fall(d) ? 16 : 18} FJs. CSC has 10.`),
    warning("short_of_staff", d, `${said(d)}, 4:30 pm-6:30 pm: J Pod, K Pod and L Pod need 3 staff. They have 2.`),
    warning("short_of_powerboats", d, `${said(d)}, 4:30 pm-6:30 pm: ${fall(d) ? 3 : 4} powerboats needed. 2 given.`),
  ]),
  ...regattas.flatMap(([name, d]) =>
    [d, sundayOf(d)].flatMap((day) => [
      warning("boats_seat_too_few", day, `${name}'s boats seat 6 of the ${fall(d) ? 35 : 39} sailors expected.`),
      warning("short_of_powerboats", day, `${said(day)}, 10:00 am-4:00 pm: 3 powerboats needed. 1 given.`),
    ]),
  ),
  warning(
    "over_inventory_boats",
    "2027-06-22",
    "8 powerboats out: 6 for Summer Camp and 2 for Performance Clinic. CSC has 6.",
    "warning",
  ),
  warning(
    "over_inventory_boats",
    "2027-06-23",
    "8 powerboats out: 6 for Summer Camp and 2 for Performance Clinic. CSC has 6.",
    "warning",
  ),
  warning("closed_date", "2027-09-06", "Fall Opti Performance Clinics's clinic is on Labor Day.", "warning"),
  ...["Spring", "Summer", "Fall"].map((term) =>
    warning("never_breaks_even", null, `${term} Opti Race Team never breaks even.`, "warning"),
  ),
];

/** A year's warnings, one row for each kind: the same shortage every Friday is one row, which opens to each date. */
export const ManyDays: Story = {
  args: { warnings: year },
  play: async ({ canvas }) => {
    const rows = canvas.getByRole("table", { name: "Warnings" }).querySelectorAll("tbody tr");
    await expect(rows[0]).toHaveTextContent("Boats seat too few");
    await expect(rows[0]).toHaveTextContent("Fridays, Saturdays and Sundays, Mar 5 to Nov 5");
    await expect(rows[0]).toHaveTextContent("45");
    await userEvent.click(canvas.getByRole("button", { name: "Too few boats" }));
    await expect(canvas.getByRole("button", { name: "Fri, Mar 5" })).toBeVisible();
  },
};
