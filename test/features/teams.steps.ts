import { expect, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { formatPhone } from "../../src/model/phone.ts";
import { app, test } from "./fixtures";
import { hasRole, setRole, type Program, type RaceTeam, type Squad } from "./squad";
import { makeDirectusUser, type Visitor } from "./visitors";

// Steps for features/teams.feature, with made-up race teams, programs, and households (./squad.ts). Directus's rules
// decide what the visitor sees, so these check what the page shows, not what it asked for.

const { Given, When, Then } = createBdd(test);

interface Person {
  id: string;
  name: string;
  email?: string;
  phone?: string;
}

/** What the scenario's Givens made, for its Thens. A worker runs one scenario at a time. */
const scene: {
  program?: Program;
  /** The race team the child's program is on: the run's team, or a pod of it. */
  on?: RaceTeam | undefined;
  child?: Person;
  others: { sailor: Person; guardian: Required<Person>; shares: boolean }[];
  group?: string | undefined;
  /** The sailor in the team's second pod. */
  eastlake?: Person | undefined;
  /** Who holds a position on the team. */
  crew: { position: string; name: string }[];
} = {
  crew: [],
  others: [],
};

/** The visitor, a guardian of a child in a program on `on`: the run's team, one of its pods, or no team. */
async function guardianOf(squad: Squad, visitor: Visitor, on: "team" | "pod" | null, school?: string) {
  scene.others = [];
  scene.crew = [];
  scene.group = undefined;
  scene.eastlake = undefined;
  await makeDirectusUser(visitor);
  const me = await squad.visitorPerson(visitor);
  const team = on !== null;
  scene.on = on === "pod" ? await squad.pod("J-Pod") : on === "team" ? await squad.theTeam() : undefined;
  scene.program = await squad.program(team ? "J-Pod" : "Learn to sail", { on: scene.on ?? null });
  scene.child = await squad.child("Ada", { school: school ?? null });
  await squad.guardian(scene.child.id, me);
  await squad.household([me, scene.child.id], null);
  await squad.signUp(scene.child.id, scene.program);
  await hasRole(visitor, team ? "Team" : "Community");
}

async function another(squad: Squad, first: string, shares: boolean) {
  const sailor = await squad.child(first);
  const guardian = await squad.person(`${first}'s guardian`);
  await squad.guardian(sailor.id, guardian.id);
  await squad.household([sailor.id, guardian.id], shares);
  await squad.signUp(sailor.id, scene.program!);
  scene.others.push({ sailor, guardian, shares });
}

/** A sailor's row in the roster's table, which the journeys see at a laptop's size. */
const row = (page: Page, sailor: string) => page.getByRole("row").filter({ hasText: sailor });

/** The run's sailors the roster shows, by name. Other runs' teams can show too, so only the run's own rows count. */
async function shows(page: Page, run: string, sailors: string[]) {
  await expect(page.getByRole("row").filter({ hasText: `Halyard ${run}` })).toHaveCount(sailors.length);
  for (const sailor of sailors) {
    await expect(row(page, sailor)).toBeVisible();
  }
}

async function pick(page: Page, filter: "Division" | "School", option: string) {
  await page.getByRole("combobox", { name: filter }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

Given("I'm a guardian whose child is on a team", async ({ squad, visitor }) => {
  await guardianOf(squad, visitor, "team");
});

Given("I'm a guardian whose child is in a pod of a team, at Lakeside Middle School", async ({ squad, visitor }) => {
  await guardianOf(squad, visitor, "pod", "Lakeside Middle School");
});

Given("I'm a guardian whose child is in a program on no team", async ({ squad, visitor }) => {
  await guardianOf(squad, visitor, null);
});

Given("a teammate whose guardian shares their email and phone", async ({ squad }) => {
  await another(squad, "Kai", true);
});

Given("a teammate whose guardian doesn't share", async ({ squad }) => {
  await another(squad, "Ren", false);
});

Given(/^the (?:team|pod) has a Google Group$/, async ({ squad }) => {
  scene.group = await squad.googleGroup(scene.on!);
});

Given("the team has a Head Coach and a Parent Coordinator", async ({ squad }) => {
  const team = await squad.theTeam();
  for (const [position, first] of [
    ["Head Coach", "Riley"],
    ["Parent Coordinator", "Casey"],
  ] as const) {
    scene.crew.push({ position, ...(await squad.crewOn(team, position, first)) });
  }
});

Given("a second pod of the team, with a sailor at Eastlake High School", async ({ squad }) => {
  const kPod = await squad.program("K-Pod", { on: await squad.pod("K-Pod") });
  scene.eastlake = await squad.child("Mia", { school: "Eastlake High School" });
  await squad.signUp(scene.eastlake.id, kPod);
});

Given("I'm on the Crew", async ({ visitor }) => {
  scene.others = [];
  await makeDirectusUser(visitor);
  await setRole(visitor, "Crew");
});

Given("a team with a sailor whose guardian doesn't share", async ({ squad }) => {
  scene.on = await squad.theTeam();
  scene.program = await squad.program("J-Pod", { on: scene.on });
  await another(squad, "Ren", false);
});

/** The roster's heading is its team's name, with Roster the current page under it. */
async function onRoster(page: Page, squad: Squad) {
  await expect(page.getByRole("heading", { level: 1, name: squad.teamName })).toBeVisible();
  await expect(page.getByRole("link", { name: "Roster", exact: true })).toHaveAttribute("aria-current", "page");
}

// The roster's old address, which opens the person's own team's.
When("I open my team's roster", async ({ page, squad }) => {
  await page.goto(`${await app()}/roster`);
  await onRoster(page, squad);
});

When("I open the team's roster", async ({ page, squad }) => {
  await page.goto(`${await app()}/teams/${(await squad.theTeam()).groupId}/roster`);
  await onRoster(page, squad);
});

When("I open my child's team from Teams", async ({ page, squad }) => {
  await page.goto(`${await app()}/teams`);
  await page.getByRole("link", { name: squad.teamName, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: squad.teamName })).toBeVisible();
});

When("I open Teams", async ({ page }) => {
  await page.goto(`${await app()}/teams`);
});

Then("the team's page shows its Head Coach and its Parent Coordinator by name", async ({ page }) => {
  const crew = page.getByRole("table", { name: "Crew" });
  for (const { position, name } of scene.crew) {
    await expect(crew.getByRole("row").filter({ hasText: name })).toContainText(position);
  }
});

Then("the team's page links its Google Group's address", async ({ page }) => {
  await expect(page.getByRole("link", { name: scene.group! })).toHaveAttribute("href", `mailto:${scene.group!}`);
});

When(/^I search for (?:the sharing|that) guardian's name$/, async ({ page }) => {
  const { guardian } = scene.others.find((o) => o.shares) ?? scene.others[0]!;
  await page.getByRole("searchbox", { name: "Find a sailor or guardian" }).fill(guardian.name);
});

Then("the roster shows my child and both teammates", async ({ page, squad }) => {
  await shows(page, squad.run, [scene.child!.name, ...scene.others.map((o) => o.sailor.name)]);
});

Then("the roster shows the sharing guardian's email and phone", async ({ page }) => {
  const { sailor, guardian } = scene.others.find((o) => o.shares)!;
  await expect(row(page, sailor.name).getByRole("link", { name: guardian.email })).toHaveAttribute(
    "href",
    `mailto:${guardian.email}`,
  );
  await expect(row(page, sailor.name).getByRole("link", { name: formatPhone(guardian.phone!) })).toBeVisible();
});

Then("the roster says the other guardian hasn't shared", async ({ page }) => {
  const { sailor, guardian } = scene.others.find((o) => !o.shares)!;
  await expect(row(page, sailor.name).getByText(guardian.name)).toBeVisible();
  await expect(row(page, sailor.name).getByText("Hasn't shared their email and phone.")).toBeVisible();
  await expect(row(page, sailor.name).getByText(guardian.email)).toHaveCount(0);
});

Then("the roster is on my child's team", async ({ page, squad }) => {
  await onRoster(page, squad);
  expect(new URL(page.url()).pathname).toBe(`/teams/${(await squad.theTeam()).groupId}/roster`);
});

Then(
  "the roster shows my child and the sailor at Eastlake High School, with their schools",
  async ({ page, squad }) => {
    await shows(page, squad.run, [scene.child!.name, scene.eastlake!.name]);
    await expect(row(page, scene.child!.name).getByRole("cell", { name: "Lakeside Middle School" })).toBeVisible();
    await expect(row(page, scene.eastlake!.name).getByRole("cell", { name: "Eastlake High School" })).toBeVisible();
  },
);

Then("the roster links the pod's Google Group", async ({ page }) => {
  const group = scene.group!;
  const [name, domain] = group.split("@");
  await expect(page.getByRole("link", { name: group })).toHaveAttribute(
    "href",
    `https://groups.google.com/a/${domain}/g/${name}`,
  );
});

When("I pick the second pod", async ({ page, squad }) => {
  await pick(page, "Division", `K-Pod ${squad.run}`);
});

Then("the roster shows only the sailor at Eastlake High School", async ({ page, squad }) => {
  await shows(page, squad.run, [scene.eastlake!.name]);
});

When("I pick all divisions, and Lakeside Middle School", async ({ page }) => {
  await pick(page, "Division", "All divisions");
  await pick(page, "School", "Lakeside Middle School");
});

Then("the roster shows only my child", async ({ page, squad }) => {
  await shows(page, squad.run, [scene.child!.name]);
});

Then("the page's address keeps the filters, so I can share it", async ({ page, squad }) => {
  await expect(page).toHaveURL(/[?&]school=Lakeside(\+|%20)Middle(\+|%20)School(&|$)/);
  expect(new URL(page.url()).pathname).toBe(`/teams/${(await squad.theTeam()).groupId}/roster`);
  await page.reload();
  await expect(page.getByRole("combobox", { name: "School" })).toHaveText(/Lakeside Middle School/);
  await shows(page, squad.run, [scene.child!.name]);
});

Then("the roster shows only that guardian's child, with the guardian's email and phone", async ({ page, squad }) => {
  const { sailor, guardian } = scene.others.find((o) => o.shares)!;
  await shows(page, squad.run, [sailor.name]);
  await expect(row(page, sailor.name).getByRole("link", { name: guardian.email })).toBeVisible();
  await expect(row(page, sailor.name).getByRole("link", { name: formatPhone(guardian.phone!) })).toBeVisible();
});

Then("I don't see Teams in the menu", async ({ page }) => {
  // The sidebar on a laptop and the tab bar on a phone both start with Home.
  await expect(page.getByRole("navigation").getByRole("link", { name: "Home" }).first()).toBeVisible();
  await expect(page.getByRole("navigation").getByRole("link", { name: "Teams" })).toHaveCount(0);
});

Then("the page says I don't have access to teams", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "You don't have access to teams" })).toBeVisible();
});

Then("the roster shows that guardian's email and phone", async ({ page, squad }) => {
  const [{ sailor, guardian }] = scene.others as [(typeof scene.others)[number]];
  await shows(page, squad.run, [sailor.name]);
  await expect(row(page, sailor.name).getByRole("link", { name: guardian.email })).toBeVisible();
  await expect(row(page, sailor.name).getByRole("link", { name: formatPhone(guardian.phone!) })).toBeVisible();
});
