import type { SyncOffering } from "@cyc-seattle/platform/planning";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import type { PlanSync } from "@/directus/plan-sync";
import { PlanSyncReview } from "./plan-sync-review";

// Made up: Budget, the plan in force for 2027, and what the catalog lacks of it.
const offering = (id: string, fields: Partial<SyncOffering> = {}): SyncOffering => ({
  id,
  product_id: "guppies",
  session_id: null,
  name: "Week 1",
  clubspot_camp_id: "summer-camp",
  starts_on: "2027-06-21",
  ends_on: "2027-06-25",
  capacity: 12,
  price_cents: 39_500,
  archived_at: null,
  confirmed_count: 0,
  term_id: "summer",
  ...fields,
});
const empty = { fields: [], term: null, schedule: null, adds: [], changes: [], archives: [], skipped: [] };
const plan = {
  id: "budget",
  name: "Budget",
  fiscal_year: 2027,
  status: "frozen" as const,
  effective_from: "2026-12-15",
};

const ready: PlanSync = {
  state: "ready",
  year: 2027,
  years: [2027, 2026],
  plan,
  yearPlanIds: [],
  names: {
    products: [
      { id: "guppies", name: "Guppies", program_area_id: "summer" },
      { id: "j-pod", name: "J-Pod", program_area_id: "doublehanded" },
    ],
    areas: [
      { id: "summer", name: "Summer" },
      { id: "doublehanded", name: "Doublehanded" },
    ],
    camps: [{ id: "summer-camp", name: "2027 Summer Sailing Camps" }],
    planSessions: [],
    planOfferings: [],
    terms: [],
    sessions: [],
  },
  difference: {
    terms: [],
    sessions: [],
    makes: [],
    blocked: [],
    offerings: [
      {
        ...empty,
        offering: offering("week-1"),
        plan_offering_id: "p1",
        fields: [{ field: "price_cents", plan: 39_500, catalog: 37_500 }],
        schedule: {
          plan: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start_time: "09:00:00", end_time: "15:00:00" })),
          catalog: [],
        },
        adds: ["21", "22", "23", "24", "25"].map((d) => ({
          plan_activity_id: d,
          date: `2027-06-${d}`,
          start_time: "09:00:00",
          end_time: "15:00:00",
        })),
      },
      {
        ...empty,
        offering: offering("spring", {
          product_id: "j-pod",
          name: "Spring",
          clubspot_camp_id: null,
          starts_on: "2027-03-02",
        }),
        plan_offering_id: "p2",
        changes: [
          {
            activity_id: "a",
            date: "2027-03-02",
            start_time: "16:15:00",
            end_time: { catalog: "19:00:00", plan: "19:30:00" },
            restore: false,
          },
        ],
        archives: [{ activity_id: "b", date: "2027-03-04", start_time: "16:15:00" }],
        skipped: [{ plan_activity_id: "c", date: "2027-05-29" }],
      },
    ],
    archives: [
      offering("week-10", { name: "Week 10", starts_on: "2027-08-23", ends_on: "2027-08-27", confirmed_count: 4 }),
    ],
    blocks: [],
    blockWarnings: [],
  },
};

const meta = {
  component: PlanSyncReview,
  args: { sync: ready, onYear: fn(), onApply: fn(async () => new Map<string, string>()) },
} satisfies Meta<typeof PlanSyncReview>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Every difference, by area and offering, all ticked but the archive of a week with sailors registered. */
export const Ready: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Apply 9 changes" })).toBeEnabled();
    await expect(
      canvas.getByRole("checkbox", { name: /Archive: Offering not in the plan in force. 4 registered/ }),
    ).not.toBeChecked();
  },
};

/** Ticking an archive with registrations adds it to what's applied. */
export const TickAnArchive: Story = {
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole("checkbox", { name: /Archive: Offering not in the plan/ }));
    await userEvent.click(canvas.getByRole("button", { name: "Apply 10 changes" }));
    await waitFor(() => expect(args.onApply).toHaveBeenCalled());
    await expect((args.onApply as ReturnType<typeof fn>).mock.calls[0]![0]).toHaveLength(10);
  },
};

/** A row that couldn't be applied says why, and stays. */
export const Failed: Story = {
  args: { onApply: fn(async () => new Map([["week-1:price_cents", "You don't have permission to access this."]])) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Apply 9 changes" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Not applied: You don't have permission");
  },
};

const week9 = {
  key: "Week 9|2027-08-16|2027-08-20",
  plan_session_ids: ["plan-week-9"],
  name: "Week 9",
  starts_on: "2027-08-16",
  ends_on: "2027-08-20",
};

/** A week the catalog doesn't have yet: Guppies in it, with the new session it needs. */
export const NewSessions: Story = {
  args: {
    sync: {
      ...ready,
      names: {
        ...ready.names,
        planSessions: [{ id: "plan-week-9", name: "Week 9", starts_on: "2027-08-16", ends_on: "2027-08-20" }],
        planOfferings: [{ id: "p9", product_id: "guppies", plan_session_id: "plan-week-9" }],
      },
      difference: {
        terms: [],
        sessions: [{ kind: "make", planned: week9 }],
        makes: [
          {
            kind: "make",
            plan_offering_id: "p9",
            product_id: "guppies",
            session: { make: week9.key },
            capacity: 12,
            price_cents: 39_500,
            term: { term_id: "summer" },
            schedule: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start_time: "09:00:00", end_time: "15:00:00" })),
            adds: [],
            skipped: [],
          },
        ],
        blocked: [],
        offerings: [],
        archives: [],
        blocks: [],
        blockWarnings: [],
      },
    } as PlanSync,
  },
  play: async ({ canvas, args, userEvent }) => {
    const guppies = canvas.getByRole("region", { name: "Summer" });
    await expect(guppies).toHaveTextContent("Guppies Week 9");
    await expect(guppies).toHaveTextContent("Session: Week 9, Aug 16–20");
    await expect(canvas.queryByRole("region", { name: "Sessions" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Apply 2 changes" }));
    await waitFor(() => expect(args.onApply).toHaveBeenCalled());
  },
};

// Four new weeks of two summer programs, each week a session they share, beside the catalog's changes.
const weeks = [
  ["1", "2027-06-21", "2027-06-25"],
  ["2", "2027-06-28", "2027-07-02"],
  ["3", "2027-07-05", "2027-07-09"],
  ["4", "2027-07-12", "2027-07-16"],
] as const;
const newSummer: PlanSync = {
  ...ready,
  names: {
    ...ready.names,
    products: [...ready.names.products, { id: "teens", name: "Teen Adventure", program_area_id: "summer" }],
    planSessions: weeks.map(([n, from, to]) => ({ id: `plan-w${n}`, name: `Week ${n}`, starts_on: from, ends_on: to })),
    planOfferings: weeks.flatMap(([n]) =>
      ["guppies", "teens"].map((p) => ({ id: `${p}-${n}`, product_id: p, plan_session_id: `plan-w${n}` })),
    ),
  },
  difference: {
    ...ready.difference,
    offerings: ready.difference.offerings.slice(1),
    sessions: weeks.map(([n, from, to]) => ({
      kind: "make" as const,
      planned: { key: `w${n}`, plan_session_ids: [`plan-w${n}`], name: `Week ${n}`, starts_on: from, ends_on: to },
    })),
    makes: weeks.flatMap(([n]) =>
      ["guppies", "teens"].map((p) => ({
        kind: "make" as const,
        plan_offering_id: `${p}-${n}`,
        product_id: p,
        session: { make: `w${n}` },
        capacity: 12,
        price_cents: 67_500,
        term: { term_id: "summer" },
        schedule: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start_time: "09:00:00", end_time: "15:00:00" })),
        adds: [],
        skipped: [],
      })),
    ),
  },
};

/** A new summer: each program's new weeks, each with the session it needs, beside a changed spring. */
export const NewSummer: Story = {
  args: { sync: newSummer },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "Summer" })).toHaveTextContent("Teen Adventure Week 4");
  },
};

const tuesday = { id: "tuesday", date: "2027-03-02", name: "Tuesday", archived_at: null };
const practice = (offering_id: string, date: string, start_time = "16:15:00") => ({
  activity_id: `${offering_id}-${date}-${start_time}`,
  offering_id,
  date,
  start_time,
});

/**
 * The plan's blocks: one to make, one whose name and activities differ, one the plan no longer has, and one with a
 * practice on another day.
 */
export const Blocks: Story = {
  args: {
    sync: {
      ...ready,
      names: {
        ...ready.names,
        offerings: [
          { id: "spring", product_id: "j-pod", name: "Spring" },
          { id: "fj", product_id: "fj-team", name: "Spring" },
        ],
        products: [...ready.names.products, { id: "fj-team", name: "FJ Team", program_area_id: "doublehanded" }],
      },
      difference: {
        ...ready.difference,
        offerings: [],
        archives: [],
        blocks: [
          {
            kind: "change",
            plan_block_id: "plan-tuesday",
            block: tuesday,
            name: "Doublehanded Tuesday",
            restore: false,
            joins: [practice("fj", "2027-03-02")],
            leaves: [practice("spring", "2027-03-02", "18:00:00")],
          },
          {
            kind: "make",
            plan_block_id: "plan-thursday",
            date: "2027-03-04",
            name: "Doublehanded Thursday",
            activities: [practice("spring", "2027-03-04"), practice("fj", "2027-03-04")],
          },
          { kind: "archive", block: { id: "saturday", date: "2027-03-06", name: "Saturday", archived_at: null } },
        ],
        blockWarnings: [
          {
            plan_block_id: "plan-thursday",
            date: "2027-03-04",
            name: "Doublehanded Thursday",
            activities: [{ plan_activity_id: "x", date: "2027-03-05" }],
          },
        ],
      },
    } as PlanSync,
  },
  play: async ({ canvas, args, userEvent }) => {
    await expect(canvas.getByText("Doublehanded Tuesday, Tue, Mar 2")).toBeInTheDocument();
    await expect(
      canvas.getByRole("checkbox", { name: "Add: Activity block: J-Pod Spring, 4:15 pm; FJ Team Spring, 4:15 pm" }),
    ).toBeChecked();
    // Base UI's checkbox is a span, so it says it's disabled with aria-disabled.
    await expect(canvas.getByRole("checkbox", { name: /Check: The plan has activities/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Apply 5 changes" }));
    await waitFor(() => expect(args.onApply).toHaveBeenCalled());
  },
};

/** Someone without Plan Admin can review, but not apply, since applying writes the actuals back to the plan. */
export const MissingPolicy: Story = {
  args: { missing: ["Plan Admin"] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("You need Plan Admin to apply.");
    await expect(canvas.getByRole("button", { name: "Apply 9 changes" })).toBeDisabled();
  },
};

/** The plan in force is a draft, which syncs as a frozen one does, badged as a draft beside its name. */
export const Draft: Story = {
  args: { sync: { ...ready, plan: { ...plan, name: "2027 Plan", status: "draft" } } as PlanSync },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("2027 Plan")).toBeInTheDocument();
    await expect(canvas.getByText("Draft")).toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Apply 9 changes" })).toBeEnabled();
  },
};

/** No plan is in force for the year. */
export const NoneInForce: Story = { args: { sync: { state: "none", year: 2028, years: [2028, 2027] } } };

/** The catalog has everything. */
export const Nothing: Story = {
  args: {
    sync: {
      ...ready,
      difference: {
        terms: [],
        sessions: [],
        makes: [],
        blocked: [],
        offerings: [],
        archives: [],
        blocks: [],
        blockWarnings: [],
      },
    } as PlanSync,
  },
};

const term = (plan_term_id: string, name: string | null, starts_on: string, ends_on: string) => ({
  kind: "make" as const,
  planned: { plan_term_id, year: 2027, name, starts_on, ends_on },
});

/** A year's new terms, one line each, and a change to one the catalog has. */
export const Terms: Story = {
  args: {
    sync: {
      ...ready,
      difference: {
        ...ready.difference,
        offerings: [],
        archives: [],
        terms: [
          term("year", null, "2027-01-01", "2027-12-31"),
          term("spring", "Spring", "2027-03-01", "2027-06-04"),
          term("summer", "Summer", "2027-06-21", "2027-08-27"),
          {
            kind: "link" as const,
            planned: { plan_term_id: "fall", year: 2027, name: "Fall", starts_on: "2027-09-07", ends_on: "2027-11-20" },
            term: {
              id: "fall",
              year: 2027,
              name: "Fall",
              starts_on: "2027-09-07",
              ends_on: "2027-11-13",
              archived_at: null,
            },
            fields: [{ field: "ends_on" as const, plan: "2027-11-20", catalog: "2027-11-13" }],
          },
        ],
      },
    } as PlanSync,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox", { name: "Add: 2027 Summer, Jun 21–Aug 27" })).toBeChecked();
    await expect(canvas.getByRole("checkbox", { name: /Change: 2027 Fall: Last day/ })).toBeChecked();
  },
};

/** While it applies, the button and a bar under it say how far along it is. */
export const Applying: Story = {
  args: {
    onApply: fn(
      (_rows: unknown, _camps: unknown, onProgress?: (done: number) => void) =>
        new Promise<Map<string, string>>(() => onProgress?.(5)),
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Apply 9 changes" }));
    await expect(await canvas.findByRole("button", { name: "Applying 5 of 9…" })).toBeDisabled();
    await expect(canvas.getByRole("progressbar", { name: "Applying" })).toHaveAttribute(
      "aria-valuenow",
      "55.55555555555556",
    );
  },
};
